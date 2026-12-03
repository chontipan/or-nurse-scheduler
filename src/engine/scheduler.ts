import { getDaysInMonth, getWeekdayIndex } from '../data/initialData';
import {
  type LeaveRequest,
  type LockTransfer,
  type MonthSchedule,
  type Nurse,
  type ShiftCode,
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

export function generateSchedule(params: GenerateScheduleParams): GenerateScheduleResult {
  const { yearBE, month, holidays, startLockId, nurses, leaves, transfers } = params;
  const daysInMonth = getDaysInMonth(yearBE, month);
  const holidaySet = new Set(holidays);
  const sortedHolidays = Array.from(holidaySet)
    .filter((d) => d >= 1 && d <= daysInMonth)
    .sort((a, b) => a - b);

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

  const isAvailableForOt = (nurse: Nurse, day: number): boolean => {
    if (!nurse.active) return false;
    const cell = grid[nurse.id]?.[day];
    return cell === 'ช' || cell === '0';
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

  // Helper to pick fallback LOCK nurses with lowest OT count and no night fatigue
  const pickFallbackLockNurses = (
    day: number,
    count: number,
    avoidNightFatigue: boolean
  ): Nurse[] => {
    if (count <= 0) return [];
    const candidates = lockNurses
      .filter((n) => isAvailableForOt(n, day))
      .filter((n) => !avoidNightFatigue || !workedNightYesterday(n.id, day))
      .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);

    if (candidates.length >= count) {
      return candidates.slice(0, count);
    }

    // If avoiding fatigue left too few, supplement with remaining available lock nurses
    if (avoidNightFatigue) {
      const pickedIds = new Set(candidates.map((c) => c.id));
      const extra = lockNurses
        .filter((n) => !pickedIds.has(n.id) && isAvailableForOt(n, day))
        .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);
      return [...candidates, ...extra].slice(0, count);
    }

    return candidates;
  };

  // Step 2: Assign 21 Lock Teams sequentially
  let lockCursor = startLockId >= 1 && startLockId <= 21 ? startLockId : 1;
  const takeNextLock = (): number => {
    const current = lockCursor;
    lockCursor = (lockCursor % 21) + 1;
    return current;
  };

  for (let d = 1; d <= daysInMonth; d++) {
    const isHoliday = holidaySet.has(d);

    if (isHoliday) {
      // Morning OT: 2 locks = 6 nurses
      const mLocks = [takeNextLock(), takeNextLock()];
      let mAssigned = 0;
      for (const lid of mLocks) {
        for (const n of getLockMembers(lid, d)) {
          if (mAssigned < 6 && isAvailableForOt(n, d) && !workedNightYesterday(n.id, d)) {
            assignShift(n.id, d, 'ชOT');
            mAssigned++;
          }
        }
      }
      if (mAssigned < 6) {
        for (const n of pickFallbackLockNurses(d, 6 - mAssigned, true)) {
          assignShift(n.id, d, 'ชOT');
          mAssigned++;
        }
      }

      // Afternoon OT: 2 locks = 6 nurses
      const aLocks = [takeNextLock(), takeNextLock()];
      let aAssigned = 0;
      for (const lid of aLocks) {
        for (const n of getLockMembers(lid, d)) {
          if (aAssigned < 6 && isAvailableForOt(n, d)) {
            assignShift(n.id, d, 'บOT');
            aAssigned++;
          }
        }
      }
      if (aAssigned < 6) {
        for (const n of pickFallbackLockNurses(d, 6 - aAssigned, false)) {
          assignShift(n.id, d, 'บOT');
          aAssigned++;
        }
      }

      // Night OT: 1 lock (3 nurses) + 2 extra = 5 nurses
      const nLock = takeNextLock();
      let nAssigned = 0;
      for (const n of getLockMembers(nLock, d)) {
        if (nAssigned < 5 && isAvailableForOt(n, d) && !workedNightYesterday(n.id, d)) {
          assignShift(n.id, d, 'ดOT');
          nAssigned++;
        }
      }
      if (nAssigned < 5) {
        for (const n of pickFallbackLockNurses(d, 5 - nAssigned, true)) {
          assignShift(n.id, d, 'ดOT');
          nAssigned++;
        }
      }
    } else {
      // Workday Afternoon OT: 2 locks = 6 nurses (ช/บOT)
      const aLocks = [takeNextLock(), takeNextLock()];
      let aAssigned = 0;
      for (const lid of aLocks) {
        for (const n of getLockMembers(lid, d)) {
          if (aAssigned < 6 && isAvailableForOt(n, d)) {
            assignShift(n.id, d, 'ช/บOT');
            aAssigned++;
          }
        }
      }
      if (aAssigned < 6) {
        for (const n of pickFallbackLockNurses(d, 6 - aAssigned, false)) {
          assignShift(n.id, d, 'ช/บOT');
          aAssigned++;
        }
      }

      // Workday Night OT: 1 lock (3 nurses) + 2 extra = 5 nurses (ช/ดOT)
      const nLock = takeNextLock();
      let nAssigned = 0;
      for (const n of getLockMembers(nLock, d)) {
        if (nAssigned < 5 && isAvailableForOt(n, d) && !workedNightYesterday(n.id, d)) {
          assignShift(n.id, d, 'ช/ดOT');
          nAssigned++;
        }
      }
      if (nAssigned < 5) {
        for (const n of pickFallbackLockNurses(d, 5 - nAssigned, true)) {
          assignShift(n.id, d, 'ช/ดOT');
          nAssigned++;
        }
      }
    }
  }

  // Step 3: Assign OTc group (3 core OTc/day + light OTc on Mondays)
  const coreOtcNurses = nurses.filter(
    (n) => n.active && n.roleGroup === 'OTC' && !n.otcLightOnly
  );
  const lightOtcNurses = nurses.filter(
    (n) => n.active && n.roleGroup === 'OTC' && n.otcLightOnly
  );
  const fallbackOtcNurses = nurses.filter(
    (n) => n.active && n.roleGroup !== 'OTC' && n.canDoOtc
  );

  for (let d = 1; d <= daysInMonth; d++) {
    const isHoliday = holidaySet.has(d);
    const dow = getWeekdayIndex(yearBE, month, d);
    const otcCode: ShiftCode = isHoliday ? 'OTc' : 'ชOTc';

    // Light OTc on Mondays (non-holiday)
    if (!isHoliday && dow === 1) {
      for (const ln of lightOtcNurses) {
        if (isAvailableForOt(ln, d)) {
          assignShift(ln.id, d, 'ชOTc');
        }
      }
    }

    // Core OTc: 3 nurses/day balanced by lowest OT count
    const availableCore = coreOtcNurses
      .filter((n) => isAvailableForOt(n, d))
      .sort((a, b) => {
        // Slight penalty for working yesterday to spread days evenly
        const aPrev = d > 1 && isOtShift(grid[a.id][d - 1]) ? 0.5 : 0;
        const bPrev = d > 1 && isOtShift(grid[b.id][d - 1]) ? 0.5 : 0;
        const diff = otCounts[a.id] + aPrev - (otCounts[b.id] + bPrev);
        return diff !== 0 ? diff : a.id - b.id;
      });

    let otcAssigned = 0;
    for (const n of availableCore.slice(0, 3)) {
      assignShift(n.id, d, otcCode);
      otcAssigned++;
    }

    if (otcAssigned < 3) {
      const availableFallback = fallbackOtcNurses
        .filter((n) => isAvailableForOt(n, d))
        .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);
      for (const n of availableFallback.slice(0, 3 - otcAssigned)) {
        assignShift(n.id, d, otcCode);
      }
    }
  }

  // Step 4: Assign 4 UOT pairs (ช/บUOT) on workdays when both pair members are free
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
            (m) => isAvailableForOt(m, d) && !workedNightYesterday(m.id, d)
          )
        ) {
          for (const m of pairMembers) {
            assignShift(m.id, d, 'ช/บUOT');
          }
          pairCursor = (idx + 1) % pairIds.length;
          break;
        }
      }
    }
  }

  // Step 5: Assign SOT (1 ช/บSOT on workdays; 1 ชSOT + 1 บSOT on holidays)
  const sotPrimary = nurses.filter((n) => n.active && n.roleGroup === 'SOT');
  const sotSecondary = nurses.filter(
    (n) => n.active && n.canDoSot && n.roleGroup !== 'SOT'
  );

  const pickSotNurse = (day: number): Nurse | null => {
    const primaryAvail = sotPrimary
      .filter(
        (n) =>
          isAvailableForOt(n, day) &&
          (day === 1 || !isSotShift(grid[n.id][day - 1])) &&
          otCounts[n.id] < 6
      )
      .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);

    if (primaryAvail.length > 0) {
      return primaryAvail[0];
    }

    const secondaryAvail = sotSecondary
      .filter(
        (n) =>
          isAvailableForOt(n, day) &&
          !workedNightYesterday(n.id, day) &&
          (day === 1 || !isSotShift(grid[n.id][day - 1]))
      )
      .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);

    if (secondaryAvail.length > 0) {
      return secondaryAvail[0];
    }

    // Last resort: any active canDoSot nurse free today
    const relaxed = [...sotPrimary, ...sotSecondary]
      .filter((n) => isAvailableForOt(n, day))
      .sort((a, b) => otCounts[a.id] - otCounts[b.id] || a.id - b.id);

    return relaxed[0] ?? null;
  };

  for (let d = 1; d <= daysInMonth; d++) {
    const isHoliday = holidaySet.has(d);
    if (isHoliday) {
      const mSot = pickSotNurse(d);
      if (mSot) assignShift(mSot.id, d, 'ชSOT');
      const aSot = pickSotNurse(d);
      if (aSot) assignShift(aSot.id, d, 'บSOT');
    } else {
      const wdSot = pickSotNurse(d);
      if (wdSot) assignShift(wdSot.id, d, 'ช/บSOT');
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
