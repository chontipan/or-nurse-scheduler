import {
  getDaysInMonth,
  getFestivalHolidays,
  getWeekdayIndex,
} from '../data/initialData';
import {
  type CarryOverStats,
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
  carryOver?: CarryOverStats;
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

export function computeCarryOverStats(
  schedules: Record<string, MonthSchedule>,
  nurses: Nurse[],
  targetYearBE: number,
  targetMonth: number
): CarryOverStats {
  const result: CarryOverStats = {};
  for (const n of nurses) {
    result[n.id] = {
      totalOt: 0,
      holidayOt: 0,
      festivalOt: 0,
      nightOt: 0,
      lastDayWasNight: false,
      festivalLastYearByName: {},
    };
  }

  const targetOrder = targetYearBE * 12 + targetMonth;
  const allPriorSchedules = Object.values(schedules)
    .filter((s) => s.yearBE * 12 + s.month < targetOrder)
    .sort((a, b) => a.yearBE * 12 + a.month - (b.yearBE * 12 + b.month));
  const recentSchedules = allPriorSchedules.slice(-12);

  for (const sched of recentSchedules) {
    const daysInMonth = getDaysInMonth(sched.yearBE, sched.month);
    const holidaySet = new Set(sched.holidays);
    const festivalDaySet = new Set(
      getFestivalHolidays(sched.yearBE, sched.month).map((f) => f.day)
    );
    for (const n of nurses) {
      const row = sched.grid[n.id];
      if (!row) continue;
      for (let d = 1; d <= daysInMonth; d++) {
        const code = row[d];
        if (!isOtShift(code)) continue;
        result[n.id].totalOt++;
        if (holidaySet.has(d)) result[n.id].holidayOt++;
        if (festivalDaySet.has(d)) result[n.id].festivalOt++;
        if (isHardNightShift(code)) result[n.id].nightOt++;
      }
    }
  }

  // Record the most recent BE year each nurse worked each named festival holiday across all prior years
  for (const sched of allPriorSchedules) {
    const fests = getFestivalHolidays(sched.yearBE, sched.month);
    if (fests.length === 0) continue;
    for (const n of nurses) {
      const row = sched.grid[n.id];
      if (!row) continue;
      const map = result[n.id].festivalLastYearByName!;
      for (const f of fests) {
        if (isOtShift(row[f.day])) {
          map[f.name] = Math.max(map[f.name] ?? 0, sched.yearBE);
        }
      }
    }
  }

  // Check immediately preceding month's last day for night-to-morning boundary protection
  const prevMonth = targetMonth === 1 ? 12 : targetMonth - 1;
  const prevYear = targetMonth === 1 ? targetYearBE - 1 : targetYearBE;
  const prevSched = recentSchedules.find(
    (s) => s.yearBE === prevYear && s.month === prevMonth
  );
  if (prevSched) {
    const lastDay = getDaysInMonth(prevSched.yearBE, prevSched.month);
    for (const n of nurses) {
      const lastCode = prevSched.grid[n.id]?.[lastDay];
      if (isHardNightShift(lastCode)) {
        result[n.id].lastDayWasNight = true;
      }
    }
  }

  return result;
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
    carryOver,
  } = params;

  const daysInMonth = getDaysInMonth(yearBE, month);
  const holidaySet = new Set(holidays);
  const monthFestivals = getFestivalHolidays(yearBE, month);
  const festivalDaySet = new Set(monthFestivals.map((f) => f.day));
  const festivalNameByDay = new Map(monthFestivals.map((f) => [f.day, f.name]));
  const avoidRepeatFestivalYearly = rulesConfig.avoidRepeatFestivalYearly ?? true;
  const sortedHolidays = Array.from(holidaySet)
    .filter((d) => d >= 1 && d <= daysInMonth)
    .sort((a, b) => a - b);

  const totalLocks = Math.max(1, rulesConfig.totalLocks || 21);

  const leaveSet = new Set<string>();
  for (const lv of leaves) {
    if (lv.yearBE === yearBE && lv.month === month) {
      leaveSet.add(`${lv.nurseId}-${lv.day}`);
    }
  }

  // Step 1: Initialize baseline grid (ช on workdays, 0 on holidays, ลา on leaves)
  const grid: Record<number, Record<number, ShiftCode>> = {};
  const otCounts: Record<number, number> = {};
  const nightOtCounts: Record<number, number> = {};
  const holidayOtCounts: Record<number, number> = {};
  const lastHolidayOtDay: Record<number, number> = {};
  const festivalOtCounts: Record<number, number> = {};
  const lastFestivalOtDay: Record<number, number> = {};

  for (const nurse of nurses) {
    grid[nurse.id] = {};
    otCounts[nurse.id] = 0;
    nightOtCounts[nurse.id] = 0;
    holidayOtCounts[nurse.id] = 0;
    lastHolidayOtDay[nurse.id] = -99;
    festivalOtCounts[nurse.id] = 0;
    lastFestivalOtDay[nurse.id] = -99;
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
    if (day === 1) {
      return Boolean(carryOver?.[nurseId]?.lastDayWasNight);
    }
    return isHardNightShift(grid[nurseId]?.[day - 1]);
  };

  const assignShift = (nurseId: number, day: number, shift: ShiftCode) => {
    grid[nurseId][day] = shift;
    if (isOtShift(shift)) {
      otCounts[nurseId] = (otCounts[nurseId] ?? 0) + 1;
      if (isHardNightShift(shift)) {
        nightOtCounts[nurseId] = (nightOtCounts[nurseId] ?? 0) + 1;
      }
      if (holidaySet.has(day)) {
        holidayOtCounts[nurseId] = (holidayOtCounts[nurseId] ?? 0) + 1;
        lastHolidayOtDay[nurseId] = day;
      }
      if (festivalDaySet.has(day)) {
        festivalOtCounts[nurseId] = (festivalOtCounts[nurseId] ?? 0) + 1;
        lastFestivalOtDay[nurseId] = day;
      }
    }
  };

  const effectiveTotalScore = (nurse: Nurse): number => {
    const pastOt = carryOver?.[nurse.id]?.totalOt ?? 0;
    const uotWeight = nurse.uotPairId && rulesConfig.enableUotPairs ? 4 : 0;
    return pastOt + (otCounts[nurse.id] ?? 0) + uotWeight;
  };

  const effectiveNightScore = (nurse: Nurse): number => {
    const pastNight = carryOver?.[nurse.id]?.nightOt ?? 0;
    return pastNight + (nightOtCounts[nurse.id] ?? 0);
  };

  const effectiveHolidayScore = (nurse: Nurse): number => {
    const pastHol = carryOver?.[nurse.id]?.holidayOt ?? 0;
    return pastHol + (holidayOtCounts[nurse.id] ?? 0);
  };

  const effectiveFestivalScore = (nurse: Nurse): number => {
    const pastFest = carryOver?.[nurse.id]?.festivalOt ?? 0;
    return pastFest + (festivalOtCounts[nurse.id] ?? 0);
  };

  const festivalPenaltyForNurse = (nurse: Nurse, day: number): number => {
    const festName = festivalNameByDay.get(day);
    if (!festName) return 0;

    let penalty = 0;
    if (rulesConfig.balanceFestivalHolidays) {
      const sameFestStreak =
        lastFestivalOtDay[nurse.id] > 0 && day - lastFestivalOtDay[nurse.id] <= 3
          ? 2000
          : 0;
      penalty += effectiveFestivalScore(nurse) * 40 + sameFestStreak;
    }

    if (avoidRepeatFestivalYearly) {
      const prevYear = carryOver?.[nurse.id]?.festivalLastYearByName?.[festName];
      if (prevYear !== undefined) {
        const yearsAgo = yearBE - prevYear;
        if (yearsAgo === 1) {
          penalty += 50000;
        } else if (yearsAgo === 2) {
          penalty += 5000;
        } else if (yearsAgo >= 3) {
          penalty += Math.round(500 / yearsAgo);
        }
      }
    }

    return penalty;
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

  const selectLockCandidates = (
    day: number,
    count: number,
    shift: ShiftCode,
    avoidNightFatigue: boolean,
    scoreCandidate: (n: Nurse) => number
  ): Nurse[] => {
    if (count <= 0) return [];
    const candidates = lockNurses
      .filter((n) => isAvailableForShift(n, day, shift))
      .filter((n) => !avoidNightFatigue || !workedNightYesterday(n.id, day))
      .sort((a, b) => scoreCandidate(a) - scoreCandidate(b) || a.id - b.id);

    if (candidates.length >= count) {
      return candidates.slice(0, count);
    }

    if (avoidNightFatigue) {
      const pickedIds = new Set(candidates.map((c) => c.id));
      const extra = lockNurses
        .filter((n) => !pickedIds.has(n.id) && isAvailableForShift(n, day, shift))
        .sort((a, b) => scoreCandidate(a) - scoreCandidate(b) || a.id - b.id);
      return [...candidates, ...extra].slice(0, count);
    }

    return candidates;
  };

  const pickFallbackLockNurses = (
    day: number,
    count: number,
    shift: ShiftCode,
    avoidNightFatigue: boolean
  ): Nurse[] => {
    const isHoliday = holidaySet.has(day);
    return selectLockCandidates(day, count, shift, avoidNightFatigue, (n) => {
      let score = effectiveTotalScore(n) + festivalPenaltyForNurse(n, day);
      if (isHardNightShift(shift)) {
        score += effectiveNightScore(n) * 3;
      }
      if (isHoliday && rulesConfig.balanceHolidaysAcrossMonths) {
        score += effectiveHolidayScore(n) * 5;
        if (
          rulesConfig.avoidBackToBackHoliday &&
          lastHolidayOtDay[n.id] > 0 &&
          day - lastHolidayOtDay[n.id] <= 6
        ) {
          score += 1000;
        }
      }
      return score;
    });
  };

  const pickIndividualMainNurses = (
    day: number,
    target: number,
    shift: ShiftCode,
    avoidNightFatigue: boolean
  ): Nurse[] => {
    const isHoliday = holidaySet.has(day);
    return selectLockCandidates(day, target, shift, avoidNightFatigue, (n) => {
      let score = effectiveTotalScore(n) * 10 + festivalPenaltyForNurse(n, day);
      if (isHardNightShift(shift)) {
        score += effectiveNightScore(n) * 5;
      }
      if (isHoliday && rulesConfig.balanceHolidaysAcrossMonths) {
        score += effectiveHolidayScore(n) * 10;
        if (
          rulesConfig.avoidBackToBackHoliday &&
          lastHolidayOtDay[n.id] > 0 &&
          day - lastHolidayOtDay[n.id] <= 6
        ) {
          score += 1000;
        }
      }
      if (day > 1 && isOtShift(grid[n.id]?.[day - 1])) {
        score += 15;
      }
      score += ((n.id * 17 + day * 31) % 97) * 0.001;
      return score;
    });
  };

  // Step 2: Assign Main OR Shifts (Free Individual Mode or Lock Team Mode)
  const isFreeMode = (rulesConfig.schedulingMode ?? 'FREE') === 'FREE';
  let lockCursor = startLockId >= 1 && startLockId <= totalLocks ? startLockId : 1;
  const takeNextLock = (): number => {
    const current = lockCursor;
    lockCursor = (lockCursor % totalLocks) + 1;
    return current;
  };

  const pickHolidayLocks = (
    day: number,
    count: number,
    usedLocksToday: Set<number>,
    avoidNightYesterday: boolean
  ): number[] => {
    if (!rulesConfig.balanceHolidaysAcrossMonths) {
      return Array.from({ length: count }, () => takeNextLock());
    }

    const scored: { lid: number; score: number }[] = [];
    for (let lid = 1; lid <= totalLocks; lid++) {
      if (usedLocksToday.has(lid)) continue;
      const members = getLockMembers(lid, day);
      if (members.length === 0) continue;

      const avgHoliday =
        members.reduce((sum, m) => sum + effectiveHolidayScore(m), 0) / members.length;
      const avgTotal =
        members.reduce((sum, m) => sum + effectiveTotalScore(m), 0) / members.length;
      const avgFestival =
        rulesConfig.balanceFestivalHolidays && festivalDaySet.has(day)
          ? members.reduce((sum, m) => sum + effectiveFestivalScore(m), 0) /
            members.length
          : 0;

      let penalty = 0;
      const festName = festivalNameByDay.get(day);
      if (avoidRepeatFestivalYearly && festName) {
        for (const m of members) {
          const prevYear = carryOver?.[m.id]?.festivalLastYearByName?.[festName];
          if (prevYear === yearBE - 1) {
            penalty += 50000;
          } else if (prevYear === yearBE - 2) {
            penalty += 5000;
          }
        }
      }
      if (
        rulesConfig.balanceFestivalHolidays &&
        festivalDaySet.has(day) &&
        members.some(
          (m) => lastFestivalOtDay[m.id] > 0 && day - lastFestivalOtDay[m.id] <= 3
        )
      ) {
        penalty += 2000;
      }
      if (
        rulesConfig.avoidBackToBackHoliday &&
        members.some((m) => lastHolidayOtDay[m.id] > 0 && day - lastHolidayOtDay[m.id] <= 6)
      ) {
        penalty += 1000;
      }
      if (avoidNightYesterday && members.some((m) => workedNightYesterday(m.id, day))) {
        penalty += 500;
      }

      const tieBreaker = ((lid - lockCursor + totalLocks) % totalLocks) * 0.01;
      scored.push({
        lid,
        score: avgFestival * 40 + avgHoliday * 10 + avgTotal + penalty + tieBreaker,
      });
    }

    scored.sort((a, b) => a.score - b.score);
    const chosen = scored.slice(0, count).map((s) => s.lid);
    for (const lid of chosen) usedLocksToday.add(lid);
    return chosen;
  };

  for (let d = 1; d <= daysInMonth; d++) {
    const isHoliday = holidaySet.has(d);

    if (isFreeMode) {
      if (isHoliday) {
        for (const n of pickIndividualMainNurses(
          d,
          Math.max(0, rulesConfig.holidayMorningTarget),
          'ชOT',
          rulesConfig.avoidNightToHolidayMorning
        )) {
          assignShift(n.id, d, 'ชOT');
        }
        for (const n of pickIndividualMainNurses(
          d,
          Math.max(0, rulesConfig.afternoonTarget),
          'บOT',
          false
        )) {
          assignShift(n.id, d, 'บOT');
        }
        for (const n of pickIndividualMainNurses(
          d,
          Math.max(0, rulesConfig.nightTarget),
          'ดOT',
          rulesConfig.avoidConsecutiveNight
        )) {
          assignShift(n.id, d, 'ดOT');
        }
      } else {
        for (const n of pickIndividualMainNurses(
          d,
          Math.max(0, rulesConfig.afternoonTarget),
          'ช/บOT',
          false
        )) {
          assignShift(n.id, d, 'ช/บOT');
        }
        for (const n of pickIndividualMainNurses(
          d,
          Math.max(0, rulesConfig.nightTarget),
          'ช/ดOT',
          rulesConfig.avoidConsecutiveNight
        )) {
          assignShift(n.id, d, 'ช/ดOT');
        }
      }
      continue;
    }

    if (isHoliday) {
      const usedLocksToday = new Set<number>();

      // Morning OT
      const mTarget = Math.max(0, rulesConfig.holidayMorningTarget);
      if (mTarget > 0) {
        const mLocksCount = Math.max(1, Math.ceil(mTarget / 3));
        const mLocks = pickHolidayLocks(
          d,
          mLocksCount,
          usedLocksToday,
          rulesConfig.avoidNightToHolidayMorning
        );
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
        const aLocks = pickHolidayLocks(d, aLocksCount, usedLocksToday, false);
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
        const nLocks = pickHolidayLocks(
          d,
          nLocksCount,
          usedLocksToday,
          rulesConfig.avoidConsecutiveNight
        );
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
          const aScore =
            (carryOver?.[a.id]?.totalOt ?? 0) +
            otCounts[a.id] +
            festivalPenaltyForNurse(a, d) +
            (isHoliday && rulesConfig.balanceHolidaysAcrossMonths
              ? effectiveHolidayScore(a) * 3
              : 0) +
            (d > 1 && isOtShift(grid[a.id][d - 1]) ? 0.5 : 0);
          const bScore =
            (carryOver?.[b.id]?.totalOt ?? 0) +
            otCounts[b.id] +
            festivalPenaltyForNurse(b, d) +
            (isHoliday && rulesConfig.balanceHolidaysAcrossMonths
              ? effectiveHolidayScore(b) * 3
              : 0) +
            (d > 1 && isOtShift(grid[b.id][d - 1]) ? 0.5 : 0);
          return aScore !== bScore ? aScore - bScore : a.id - b.id;
        });

      let otcAssigned = 0;
      for (const n of availableCore.slice(0, otcTarget)) {
        assignShift(n.id, d, otcCode);
        otcAssigned++;
      }

      if (otcAssigned < otcTarget) {
        const availableFallback = fallbackOtcNurses
          .filter((n) => isAvailableForShift(n, d, otcCode))
          .sort((a, b) => effectiveTotalScore(a) - effectiveTotalScore(b) || a.id - b.id);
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
            assignShift(pairMembers[0].id, d, 'ช/บUOT');
            if (isAvailableForShift(pairMembers[1], d, 'ช/บUOT')) {
              assignShift(pairMembers[1].id, d, 'ช/บUOT');
              pairCursor = (idx + 1) % pairIds.length;
              break;
            } else {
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
    const isHoliday = holidaySet.has(day);
    const primaryAvail = sotPrimary
      .filter(
        (n) =>
          isAvailableForShift(n, day, shift) &&
          (day === 1 || !isSotShift(grid[n.id][day - 1])) &&
          otCounts[n.id] < rulesConfig.sotPrimaryMaxShifts
      )
      .sort(
        (a, b) =>
          (carryOver?.[a.id]?.totalOt ?? 0) +
          otCounts[a.id] +
          festivalPenaltyForNurse(a, day) +
          (isHoliday ? effectiveHolidayScore(a) * 3 : 0) -
          ((carryOver?.[b.id]?.totalOt ?? 0) +
            otCounts[b.id] +
            festivalPenaltyForNurse(b, day) +
            (isHoliday ? effectiveHolidayScore(b) * 3 : 0)) || a.id - b.id
      );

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
      .sort(
        (a, b) =>
          effectiveTotalScore(a) +
          festivalPenaltyForNurse(a, day) +
          (isHoliday ? effectiveHolidayScore(a) * 3 : 0) -
          (effectiveTotalScore(b) +
            festivalPenaltyForNurse(b, day) +
            (isHoliday ? effectiveHolidayScore(b) * 3 : 0)) || a.id - b.id
      );

    if (secondaryAvail.length > 0) {
      return secondaryAvail[0];
    }

    const relaxed = [...sotPrimary, ...sotSecondary]
      .filter((n) => isAvailableForShift(n, day, shift))
      .sort((a, b) => effectiveTotalScore(a) - effectiveTotalScore(b) || a.id - b.id);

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
