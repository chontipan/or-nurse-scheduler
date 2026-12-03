import { getDaysInMonth, getWeekdayIndex } from '../data/initialData';
import {
  type CoreRulesConfig,
  type CustomRule,
  DEFAULT_CORE_RULES,
  type LeaveRequest,
  type LockTransfer,
  type MonthSchedule,
  type Nurse,
  type ShiftCode,
  getShiftCategory,
  isOtShift,
} from '../types';

export interface GenerateScheduleParams {
  yearBE: number;
  month: number;
  holidays: number[];
  startLockId: number;
  nurses: Nurse[];
  leaves: LeaveRequest[];
  transfers: LockTransfer[];
  rulesConfig?: CoreRulesConfig;
  customRules?: CustomRule[];
}

export interface GenerateScheduleResult {
  schedule: MonthSchedule;
  nextStartLockId: number;
}

function isHardNightShift(code: ShiftCode | undefined): boolean {
  return code === 'ดOT' || code === 'ช/ดOT';
}

function isSotShift(code: ShiftCode | undefined): boolean {
  return code === 'ชSOT' || code === 'บSOT' || code === 'ช/บSOT';
}

function ruleAppliesToNurse(rule: CustomRule, nurse: Nurse): boolean {
  if (rule.type === 'AVOID_PAIR_SAME_SHIFT') {
    return nurse.id === rule.nurseId || nurse.id === rule.nurseIdB;
  }
  if (rule.targetScope === 'ALL') return true;
  if (rule.targetScope === 'NURSE') return rule.nurseId === nurse.id;
  return nurse.roleGroup === rule.targetScope;
}

function violatesCustomRules(
  nurse: Nurse,
  day: number,
  shift: ShiftCode,
  grid: Record<number, Record<number, ShiftCode>>,
  otCounts: Record<number, number>,
  customRules: CustomRule[],
  yearBE: number,
  month: number
): boolean {
  if (customRules.length === 0) return false;
  const shiftIsOt = isOtShift(shift);
  const shiftCat = getShiftCategory(shift);
  const dow = getWeekdayIndex(yearBE, month, day);

  for (const rule of customRules) {
    if (!rule.enabled) continue;
    if (!ruleAppliesToNurse(rule, nurse)) continue;

    switch (rule.type) {
      case 'MAX_OT_PER_MONTH': {
        const maxVal = rule.maxValue ?? 99;
        if (shiftIsOt && (otCounts[nurse.id] ?? 0) >= maxVal) {
          return true;
        }
        break;
      }
      case 'FORBID_SHIFT': {
        if (rule.shiftCategory && shiftCat === rule.shiftCategory) {
          return true;
        }
        break;
      }
      case 'FORBID_WEEKDAY': {
        if (shiftIsOt && rule.weekday !== undefined && dow === rule.weekday) {
          return true;
        }
        break;
      }
      case 'MAX_CONSECUTIVE_OT': {
        if (shiftIsOt) {
          const maxStreak = rule.maxValue ?? 99;
          let streak = 0;
          for (let d = day - 1; d >= 1; d--) {
            if (isOtShift(grid[nurse.id]?.[d])) streak++;
            else break;
          }
          for (let d = day + 1; d <= 31; d++) {
            if (isOtShift(grid[nurse.id]?.[d])) streak++;
            else break;
          }
          if (streak >= maxStreak) {
            return true;
          }
        }
        break;
      }
      case 'AVOID_PAIR_SAME_SHIFT': {
        const otherId = nurse.id === rule.nurseId ? rule.nurseIdB : rule.nurseId;
        if (otherId && shiftCat) {
          const otherCat = getShiftCategory(grid[otherId]?.[day]);
          if (otherCat && otherCat === shiftCat) {
            return true;
          }
        }
        break;
      }
    }
  }

  return false;
}

export function generateSchedule(params: GenerateScheduleParams): GenerateScheduleResult {
  const {
    yearBE,
    month,
    holidays,
    startLockId,
    nurses,
    leaves,
    transfers,
    rulesConfig = DEFAULT_CORE_RULES,
    customRules = [],
  } = params;

  const daysInMonth = getDaysInMonth(yearBE, month);
  const holidaySet = new Set(holidays);
  const sortedHolidays = Array.from(holidaySet)
    .filter((d) => d >= 1 && d <= daysInMonth)
    .sort((a, b) => a - b);

  const totalLocks = Math.max(1, rulesConfig.totalLocks || 21);

  // Build leave lookup: `${nurseId}-${day}`
  const leaveSet = new Set<string>();
  for (const lv of leaves) {
    if (lv.yearBE === yearBE && lv.month === month) {
      leaveSet.add(`${lv.nurseId}-${lv.day}`);
    }
  }

  // Step 1: Initialize baseline grid (ช on workdays, 0 on holidays, ลา on leaves)
  const grid: Record<number, Record<number, ShiftCode>> = {};
  const otCounts: Record<number, number> = {};

  for (const nurse of nurses) {
    grid[nurse.id] = {};
    otCounts[nurse.id] = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      if (leaveSet.has(`${nurse.id}-${d}`)) {
        grid[nurse.id][d] = 'ลา';
      } else if (holidaySet.has(d)) {
        grid[nurse.id][d] = '0';
      } else {
        grid[nurse.id][d] = 'ช';
      }
    }
  }

  const isAvailableForShift = (nurse: Nurse, day: number, shift: ShiftCode): boolean => {
    if (!nurse.active) return false;
    const cell = grid[nurse.id]?.[day];
    if (cell !== 'ช' && cell !== '0') return false;
    return !violatesCustomRules(
      nurse,
      day,
      shift,
      grid,
      otCounts,
      customRules,
      yearBE,
      month
    );
  };

  const workedNightYesterday = (nurseId: number, day: number): boolean => {
    if (day <= 1) return false;
    return isHardNightShift(grid[nurseId]?.[day - 1]);
  };

  const assignShift = (nurseId: number, day: number, shift: ShiftCode) => {
    grid[nurseId][day] = shift;
    if (isOtShift(shift)) {
      otCounts[nurseId] = (otCounts[nurseId] ?? 0) + 1;
    }
  };

  const getEffectiveLockId = (nurse: Nurse, day: number): number | null => {
    const applicable = transfers
      .filter(
        (t) =>
          t.nurseId === nurse.id &&
          t.yearBE === yearBE &&
          t.month === month &&
          t.fromDay <= day
      )
      .sort((a, b) => b.fromDay - a.fromDay);

    if (applicable.length > 0) {
      return applicable[0].toLockId;
    }
    return nurse.lockId;
  };

  const getLockMembers = (lockId: number, day: number): Nurse[] =>
    nurses.filter(
      (n) => n.active && n.roleGroup === 'LOCK' && getEffectiveLockId(n, day) === lockId
    );

  const lockNurses = nurses.filter((n) => n.active && n.roleGroup === 'LOCK');

  const pickFallbackLockNurses = (
    day: number,
    count: number,
    shift: ShiftCode,
    avoidNightFatigue: boolean
  ): Nurse[] => {
    if (count <= 0) return [];
    const candidates = lockNurses
      .filter((n) => isAvailableForShift(n, day, shift))
      .filter((n) => !avoidNightFatigue || !workedNightYesterday(n.id, day))
      .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);

    if (candidates.length >= count) {
      return candidates.slice(0, count);
    }

    if (avoidNightFatigue) {
      const pickedIds = new Set(candidates.map((c) => c.id));
      const extra = lockNurses
        .filter((n) => !pickedIds.has(n.id) && isAvailableForShift(n, day, shift))
        .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);
      return [...candidates, ...extra].slice(0, count);
    }

    return candidates;
  };

  // Step 2: Assign Lock Teams sequentially
  let lockCursor = startLockId >= 1 && startLockId <= totalLocks ? startLockId : 1;
  const takeNextLock = (): number => {
    const current = lockCursor;
    lockCursor = (lockCursor % totalLocks) + 1;
    return current;
  };

  for (let d = 1; d <= daysInMonth; d++) {
    const isHoliday = holidaySet.has(d);

    if (isHoliday) {
      // Morning OT
      const mTarget = Math.max(0, rulesConfig.holidayMorningTarget);
      if (mTarget > 0) {
        const mLocksCount = Math.max(1, Math.ceil(mTarget / 3));
        const mLocks = Array.from({ length: mLocksCount }, () => takeNextLock());
        let mAssigned = 0;
        for (const lid of mLocks) {
          for (const n of getLockMembers(lid, d)) {
            if (
              mAssigned < mTarget &&
              isAvailableForShift(n, d, 'ชOT') &&
              (!rulesConfig.avoidNightToHolidayMorning || !workedNightYesterday(n.id, d))
            ) {
              assignShift(n.id, d, 'ชOT');
              mAssigned++;
            }
          }
        }
        if (mAssigned < mTarget) {
          for (const n of pickFallbackLockNurses(
            d,
            mTarget - mAssigned,
            'ชOT',
            rulesConfig.avoidNightToHolidayMorning
          )) {
            assignShift(n.id, d, 'ชOT');
            mAssigned++;
          }
        }
      }

      // Afternoon OT
      const aTarget = Math.max(0, rulesConfig.afternoonTarget);
      if (aTarget > 0) {
        const aLocksCount = Math.max(1, Math.ceil(aTarget / 3));
        const aLocks = Array.from({ length: aLocksCount }, () => takeNextLock());
        let aAssigned = 0;
        for (const lid of aLocks) {
          for (const n of getLockMembers(lid, d)) {
            if (aAssigned < aTarget && isAvailableForShift(n, d, 'บOT')) {
              assignShift(n.id, d, 'บOT');
              aAssigned++;
            }
          }
        }
        if (aAssigned < aTarget) {
          for (const n of pickFallbackLockNurses(d, aTarget - aAssigned, 'บOT', false)) {
            assignShift(n.id, d, 'บOT');
            aAssigned++;
          }
        }
      }

      // Night OT
      const nTarget = Math.max(0, rulesConfig.nightTarget);
      if (nTarget > 0) {
        const nLocksCount = Math.max(1, Math.floor(nTarget / 3) || 1);
        const nLocks = Array.from({ length: nLocksCount }, () => takeNextLock());
        let nAssigned = 0;
        for (const lid of nLocks) {
          for (const n of getLockMembers(lid, d)) {
            if (
              nAssigned < nTarget &&
              isAvailableForShift(n, d, 'ดOT') &&
              (!rulesConfig.avoidConsecutiveNight || !workedNightYesterday(n.id, d))
            ) {
              assignShift(n.id, d, 'ดOT');
              nAssigned++;
            }
          }
        }
        if (nAssigned < nTarget) {
          for (const n of pickFallbackLockNurses(
            d,
            nTarget - nAssigned,
            'ดOT',
            rulesConfig.avoidConsecutiveNight
          )) {
            assignShift(n.id, d, 'ดOT');
            nAssigned++;
          }
        }
      }
    } else {
      // Workday Afternoon OT
      const aTarget = Math.max(0, rulesConfig.afternoonTarget);
      if (aTarget > 0) {
        const aLocksCount = Math.max(1, Math.ceil(aTarget / 3));
        const aLocks = Array.from({ length: aLocksCount }, () => takeNextLock());
        let aAssigned = 0;
        for (const lid of aLocks) {
          for (const n of getLockMembers(lid, d)) {
            if (aAssigned < aTarget && isAvailableForShift(n, d, 'ช/บOT')) {
              assignShift(n.id, d, 'ช/บOT');
              aAssigned++;
            }
          }
        }
        if (aAssigned < aTarget) {
          for (const n of pickFallbackLockNurses(d, aTarget - aAssigned, 'ช/บOT', false)) {
            assignShift(n.id, d, 'ช/บOT');
            aAssigned++;
          }
        }
      }

      // Workday Night OT
      const nTarget = Math.max(0, rulesConfig.nightTarget);
      if (nTarget > 0) {
        const nLocksCount = Math.max(1, Math.floor(nTarget / 3) || 1);
        const nLocks = Array.from({ length: nLocksCount }, () => takeNextLock());
        let nAssigned = 0;
        for (const lid of nLocks) {
          for (const n of getLockMembers(lid, d)) {
            if (
              nAssigned < nTarget &&
              isAvailableForShift(n, d, 'ช/ดOT') &&
              (!rulesConfig.avoidConsecutiveNight || !workedNightYesterday(n.id, d))
            ) {
              assignShift(n.id, d, 'ช/ดOT');
              nAssigned++;
            }
          }
        }
        if (nAssigned < nTarget) {
          for (const n of pickFallbackLockNurses(
            d,
            nTarget - nAssigned,
            'ช/ดOT',
            rulesConfig.avoidConsecutiveNight
          )) {
            assignShift(n.id, d, 'ช/ดOT');
            nAssigned++;
          }
        }
      }
    }
  }

  // Step 3: Assign OTc group
  const coreOtcNurses = nurses.filter(
    (n) => n.active && n.roleGroup === 'OTC' && !n.otcLightOnly
  );
  const lightOtcNurses = nurses.filter(
    (n) => n.active && n.roleGroup === 'OTC' && n.otcLightOnly
  );
  const fallbackOtcNurses = nurses.filter(
    (n) => n.active && n.roleGroup !== 'OTC' && n.canDoOtc
  );
  const otcTarget = Math.max(0, rulesConfig.otcTarget);

  for (let d = 1; d <= daysInMonth; d++) {
    const isHoliday = holidaySet.has(d);
    const dow = getWeekdayIndex(yearBE, month, d);
    const otcCode: ShiftCode = isHoliday ? 'OTc' : 'ชOTc';

    if (rulesConfig.enableLightOtcMonday && !isHoliday && dow === 1) {
      for (const ln of lightOtcNurses) {
        if (isAvailableForShift(ln, d, 'ชOTc')) {
          assignShift(ln.id, d, 'ชOTc');
        }
      }
    }

    if (otcTarget > 0) {
      const availableCore = coreOtcNurses
        .filter((n) => isAvailableForShift(n, d, otcCode))
        .sort((a, b) => {
          const aPrev = d > 1 && isOtShift(grid[a.id][d - 1]) ? 0.5 : 0;
          const bPrev = d > 1 && isOtShift(grid[b.id][d - 1]) ? 0.5 : 0;
          const diff = otCounts[a.id] + aPrev - (otCounts[b.id] + bPrev);
          return diff !== 0 ? diff : a.id - b.id;
        });

      let otcAssigned = 0;
      for (const n of availableCore.slice(0, otcTarget)) {
        assignShift(n.id, d, otcCode);
        otcAssigned++;
      }

      if (otcAssigned < otcTarget) {
        const availableFallback = fallbackOtcNurses
          .filter((n) => isAvailableForShift(n, d, otcCode))
          .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);
        for (const n of availableFallback.slice(0, otcTarget - otcAssigned)) {
          assignShift(n.id, d, otcCode);
        }
      }
    }
  }

  // Step 4: Assign UOT pairs on workdays
  if (rulesConfig.enableUotPairs) {
    const pairIds = Array.from(
      new Set(
        nurses
          .filter((n) => n.active && n.uotPairId !== null)
          .map((n) => n.uotPairId as number)
      )
    ).sort((a, b) => a - b);

    let pairCursor = 0;
    if (pairIds.length > 0) {
      for (let d = 1; d <= daysInMonth; d++) {
        if (holidaySet.has(d)) continue;

        for (let attempt = 0; attempt < pairIds.length; attempt++) {
          const idx = (pairCursor + attempt) % pairIds.length;
          const pid = pairIds[idx];
          const pairMembers = nurses.filter((n) => n.active && n.uotPairId === pid);

          if (
            pairMembers.length === 2 &&
            pairMembers.every(
              (m) =>
                isAvailableForShift(m, d, 'ช/บUOT') &&
                (!rulesConfig.avoidNightToHolidayMorning || !workedNightYesterday(m.id, d))
            )
          ) {
            // Also verify pair members don't violate AVOID_PAIR_SAME_SHIFT with each other
            assignShift(pairMembers[0].id, d, 'ช/บUOT');
            if (isAvailableForShift(pairMembers[1], d, 'ช/บUOT')) {
              assignShift(pairMembers[1].id, d, 'ช/บUOT');
              pairCursor = (idx + 1) % pairIds.length;
              break;
            } else {
              // Rollback first member if second conflicted (e.g. AVOID_PAIR_SAME_SHIFT)
              grid[pairMembers[0].id][d] = 'ช';
              otCounts[pairMembers[0].id] = Math.max(0, otCounts[pairMembers[0].id] - 1);
            }
          }
        }
      }
    }
  }

  // Step 5: Assign SOT
  const sotPrimary = nurses.filter((n) => n.active && n.roleGroup === 'SOT');
  const sotSecondary = nurses.filter(
    (n) => n.active && n.canDoSot && n.roleGroup !== 'SOT'
  );

  const pickSotNurse = (day: number, shift: ShiftCode): Nurse | null => {
    const primaryAvail = sotPrimary
      .filter(
        (n) =>
          isAvailableForShift(n, day, shift) &&
          (day === 1 || !isSotShift(grid[n.id][day - 1])) &&
          otCounts[n.id] < rulesConfig.sotPrimaryMaxShifts
      )
      .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);

    if (primaryAvail.length > 0) {
      return primaryAvail[0];
    }

    const secondaryAvail = sotSecondary
      .filter(
        (n) =>
          isAvailableForShift(n, day, shift) &&
          (!rulesConfig.avoidNightToHolidayMorning || !workedNightYesterday(n.id, day)) &&
          (day === 1 || !isSotShift(grid[n.id][day - 1]))
      )
      .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);

    if (secondaryAvail.length > 0) {
      return secondaryAvail[0];
    }

    const relaxed = [...sotPrimary, ...sotSecondary]
      .filter((n) => isAvailableForShift(n, day, shift))
      .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);

    return relaxed[0] ?? null;
  };

  for (let d = 1; d <= daysInMonth; d++) {
    const isHoliday = holidaySet.has(d);
    if (isHoliday) {
      const target = Math.max(0, rulesConfig.sotHolidayTarget);
      for (let i = 0; i < target; i++) {
        const shift: ShiftCode = i % 2 === 0 ? 'ชSOT' : 'บSOT';
        const picked = pickSotNurse(d, shift);
        if (picked) assignShift(picked.id, d, shift);
      }
    } else {
      const target = Math.max(0, rulesConfig.sotWorkdayTarget);
      for (let i = 0; i < target; i++) {
        const picked = pickSotNurse(d, 'ช/บSOT');
        if (picked) assignShift(picked.id, d, 'ช/บSOT');
      }
    }
  }

  return {
    schedule: {
      yearBE,
      month,
      holidays: sortedHolidays,
      startLockId,
      grid,
    },
    nextStartLockId: lockCursor,
  };
}
