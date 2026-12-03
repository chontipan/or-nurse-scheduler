import {
  getDaysInMonth,
  getFestivalHolidays,
  getWeekdayIndex,
} from '../data/initialData';
import {
  type CoreRulesConfig,
  type CustomRule,
  DEFAULT_CORE_RULES,
  type DailyCoverage,
  type LeaveRequest,
  type MonthSchedule,
  type Nurse,
  type NurseStats,
  type ShiftCode,
  THAI_WEEKDAYS,
  type ValidationWarning,
  getShiftCategory,
  isOtShift,
} from '../types';

export function computeNurseStats(
  schedule: MonthSchedule,
  nurses: Nurse[]
): Record<number, NurseStats> {
  const daysInMonth = getDaysInMonth(schedule.yearBE, schedule.month);
  const result: Record<number, NurseStats> = {};

  for (const nurse of nurses) {
    const row = schedule.grid[nurse.id] ?? {};
    const stats: NurseStats = {
      nurseId: nurse.id,
      otCount: 0,
      morningOt: 0,
      afternoonOt: 0,
      nightOt: 0,
      otcCount: 0,
      uotCount: 0,
      sotCount: 0,
      leaveCount: 0,
      workdaysCount: 0,
    };

    for (let d = 1; d <= daysInMonth; d++) {
      const code = row[d];
      if (!code) continue;

      if (code === 'ลา') {
        stats.leaveCount++;
        continue;
      }

      if (code === 'ช' || code.startsWith('ช/') || code === 'ชOTc') {
        if (!schedule.holidays.includes(d)) {
          stats.workdaysCount++;
        }
      }

      if (isOtShift(code)) {
        stats.otCount++;
      }

      if (code === 'ชOT') stats.morningOt++;
      else if (code === 'บOT' || code === 'ช/บOT') stats.afternoonOt++;
      else if (code === 'ดOT' || code === 'ช/ดOT') stats.nightOt++;
      else if (code === 'OTc' || code === 'ชOTc') stats.otcCount++;
      else if (code === 'ช/บUOT') stats.uotCount++;
      else if (code === 'ชSOT' || code === 'บSOT' || code === 'ช/บSOT') stats.sotCount++;
    }

    result[nurse.id] = stats;
  }

  return result;
}

export function computeDailyCoverage(
  schedule: MonthSchedule,
  nurses: Nurse[]
): DailyCoverage[] {
  const daysInMonth = getDaysInMonth(schedule.yearBE, schedule.month);
  const holidaySet = new Set(schedule.holidays);
  const result: DailyCoverage[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const cov: DailyCoverage = {
      day: d,
      isHoliday: holidaySet.has(d),
      morningOt: 0,
      afternoonOt: 0,
      nightOt: 0,
      otc: 0,
      uot: 0,
      sot: 0,
    };

    for (const nurse of nurses) {
      const code = schedule.grid[nurse.id]?.[d];
      if (!code) continue;
      if (code === 'ชOT') cov.morningOt++;
      else if (code === 'บOT' || code === 'ช/บOT') cov.afternoonOt++;
      else if (code === 'ดOT' || code === 'ช/ดOT') cov.nightOt++;
      else if (code === 'OTc' || code === 'ชOTc') cov.otc++;
      else if (code === 'ช/บUOT') cov.uot++;
      else if (code === 'ชSOT' || code === 'บSOT' || code === 'ช/บSOT') cov.sot++;
    }

    result.push(cov);
  }

  return result;
}

function isHardNight(code: ShiftCode | undefined): boolean {
  return code === 'ดOT' || code === 'ช/ดOT';
}

function ruleMatchesNurse(rule: CustomRule, nurse: Nurse): boolean {
  if (!nurse.active) return false;
  if (rule.targetScope === 'ALL') return true;
  if (rule.targetScope === 'NURSE') return rule.nurseId === nurse.id;
  return nurse.roleGroup === rule.targetScope;
}

export function validateSchedule(
  schedule: MonthSchedule,
  nurses: Nurse[],
  leaves: LeaveRequest[],
  rulesConfig: CoreRulesConfig = DEFAULT_CORE_RULES,
  customRules: CustomRule[] = [],
  allSchedules?: Record<string, MonthSchedule>
): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];
  const daysInMonth = getDaysInMonth(schedule.yearBE, schedule.month);
  const coverage = computeDailyCoverage(schedule, nurses);
  const stats = computeNurseStats(schedule, nurses);
  const nurseById = new Map(nurses.map((n) => [n.id, n]));

  // 1. Daily staffing checks
  for (const c of coverage) {
    if (c.isHoliday && c.morningOt < rulesConfig.holidayMorningTarget) {
      warnings.push({
        id: `staff-m-${c.day}`,
        severity: 'error',
        category: 'staffing',
        day: c.day,
        message: `วันที่ ${c.day} (วันหยุด): เวรเช้า OT มี ${c.morningOt}/${rulesConfig.holidayMorningTarget} คน`,
      });
    }
    if (c.afternoonOt < rulesConfig.afternoonTarget) {
      warnings.push({
        id: `staff-a-${c.day}`,
        severity: 'error',
        category: 'staffing',
        day: c.day,
        message: `วันที่ ${c.day}: เวรบ่าย OT มี ${c.afternoonOt}/${rulesConfig.afternoonTarget} คน`,
      });
    }
    if (c.nightOt < rulesConfig.nightTarget) {
      warnings.push({
        id: `staff-n-${c.day}`,
        severity: 'error',
        category: 'staffing',
        day: c.day,
        message: `วันที่ ${c.day}: เวรดึก OT มี ${c.nightOt}/${rulesConfig.nightTarget} คน`,
      });
    }
    if (c.otc < rulesConfig.otcTarget) {
      warnings.push({
        id: `staff-otc-${c.day}`,
        severity: 'warning',
        category: 'staffing',
        day: c.day,
        message: `วันที่ ${c.day}: เวร OTc มี ${c.otc}/${rulesConfig.otcTarget} คน`,
      });
    }
    const targetSot = c.isHoliday
      ? rulesConfig.sotHolidayTarget
      : rulesConfig.sotWorkdayTarget;
    if (c.sot < targetSot) {
      warnings.push({
        id: `staff-sot-${c.day}`,
        severity: 'warning',
        category: 'staffing',
        day: c.day,
        message: `วันที่ ${c.day}: เวร SOT มี ${c.sot}/${targetSot} คน`,
      });
    }
  }

  // 2. Fatigue checks
  for (const nurse of nurses) {
    const row = schedule.grid[nurse.id] ?? {};
    for (let d = 1; d < daysInMonth; d++) {
      const today = row[d];
      const tomorrow = row[d + 1];
      if (!isHardNight(today)) continue;

      if (rulesConfig.avoidNightToHolidayMorning && tomorrow === 'ชOT') {
        warnings.push({
          id: `fatigue-m-${nurse.id}-${d}`,
          severity: 'warning',
          category: 'fatigue',
          day: d + 1,
          nurseId: nurse.id,
          message: `${nurse.shortName} (#${nurse.id}): ลงเวรดึกวันที่ ${d} ต่อด้วย ชOT วันที่ ${d + 1}`,
        });
      } else if (rulesConfig.avoidConsecutiveNight && isHardNight(tomorrow)) {
        warnings.push({
          id: `fatigue-n-${nurse.id}-${d}`,
          severity: 'warning',
          category: 'fatigue',
          day: d + 1,
          nurseId: nurse.id,
          message: `${nurse.shortName} (#${nurse.id}): ลงเวรดึกติดกันวันที่ ${d} และ ${d + 1}`,
        });
      }
    }
  }

  // 3. Leave conflict checks
  for (const lv of leaves) {
    if (lv.yearBE === schedule.yearBE && lv.month === schedule.month) {
      const code = schedule.grid[lv.nurseId]?.[lv.day];
      if (isOtShift(code)) {
        const n = nurseById.get(lv.nurseId);
        warnings.push({
          id: `leave-${lv.nurseId}-${lv.day}`,
          severity: 'error',
          category: 'leave',
          day: lv.day,
          nurseId: lv.nurseId,
          message: `${n?.shortName ?? `#${lv.nurseId}`} ขอลาวันที่ ${lv.day} แต่มีเวร OT (${code})`,
        });
      }
    }
  }

  // 4. Fairness check within LOCK group
  if (rulesConfig.checkFairnessSpread) {
    const lockOts = nurses
      .filter((n) => n.active && n.roleGroup === 'LOCK')
      .map((n) => stats[n.id]?.otCount ?? 0);
    if (lockOts.length > 0) {
      const minOt = Math.min(...lockOts);
      const maxOt = Math.max(...lockOts);
      if (maxOt - minOt > rulesConfig.maxLockOtSpread) {
        warnings.push({
          id: 'fairness-lock-spread',
          severity: 'info',
          category: 'fairness',
          message: `ความต่างเวร OT ในกลุ่มล็อคอยู่ที่ ${minOt}–${maxOt} เวร (ต่างกัน ${maxOt - minOt} เวร, เกินเกณฑ์ ${rulesConfig.maxLockOtSpread} เวร)`,
        });
      }
    }
  }

  // 4b. Avoid repeating the exact same festival holiday as the previous year
  if ((rulesConfig.avoidRepeatFestivalYearly ?? true) && allSchedules) {
    const currFests = getFestivalHolidays(schedule.yearBE, schedule.month);
    if (currFests.length > 0) {
      const prevYearFestNurses: Record<string, Set<number>> = {};
      for (const s of Object.values(allSchedules)) {
        if (s.yearBE !== schedule.yearBE - 1) continue;
        for (const f of getFestivalHolidays(s.yearBE, s.month)) {
          if (!prevYearFestNurses[f.name]) prevYearFestNurses[f.name] = new Set();
          for (const n of nurses) {
            if (isOtShift(s.grid[n.id]?.[f.day])) {
              prevYearFestNurses[f.name].add(n.id);
            }
          }
        }
      }

      const currMonthFestNurses: Record<string, Set<number>> = {};
      for (const f of currFests) {
        if (!currMonthFestNurses[f.name]) currMonthFestNurses[f.name] = new Set();
        for (const n of nurses) {
          if (isOtShift(schedule.grid[n.id]?.[f.day])) {
            currMonthFestNurses[f.name].add(n.id);
          }
        }
      }

      for (const f of currFests) {
        const prevSet = prevYearFestNurses[f.name];
        if (!prevSet || prevSet.size === 0) continue;
        const currSet = currMonthFestNurses[f.name] ?? new Set<number>();

        for (const n of nurses) {
          if (!n.active) continue;
          if (!isOtShift(schedule.grid[n.id]?.[f.day])) continue;
          if (!prevSet.has(n.id)) continue;

          const hasFreshPeer = nurses.some(
            (other) =>
              other.active &&
              other.roleGroup === n.roleGroup &&
              !(other.roleGroup === 'OTC' && other.otcLightOnly) &&
              !prevSet.has(other.id) &&
              !currSet.has(other.id)
          );
          if (hasFreshPeer) {
            warnings.push({
              id: `fest-repeat-${n.id}-${f.day}`,
              severity: 'warning',
              category: 'fairness',
              day: f.day,
              nurseId: n.id,
              message: `[ห้ามซ้ำเทศกาลข้ามปี] ${n.shortName} (#${n.id}) ขึ้นเวร ${f.name} วันที่ ${f.day} ซ้ำกับปี ${schedule.yearBE - 1}`,
            });
          }
        }
      }
    }
  }

  // 5. Evaluate enabled Custom Rules
  for (const rule of customRules) {
    if (!rule.enabled) continue;

    if (rule.type === 'AVOID_PAIR_SAME_SHIFT') {
      if (!rule.nurseId || !rule.nurseIdB) continue;
      const nA = nurseById.get(rule.nurseId);
      const nB = nurseById.get(rule.nurseIdB);
      for (let d = 1; d <= daysInMonth; d++) {
        const catA = getShiftCategory(schedule.grid[rule.nurseId]?.[d]);
        const catB = getShiftCategory(schedule.grid[rule.nurseIdB]?.[d]);
        if (catA && catB && catA === catB) {
          warnings.push({
            id: `custom-${rule.id}-${d}`,
            severity: rule.severity,
            category: 'custom',
            day: d,
            message: `[${rule.name}] วันที่ ${d}: ${nA?.shortName ?? `#${rule.nurseId}`} และ ${nB?.shortName ?? `#${rule.nurseIdB}`} ขึ้นกะเดียวกัน (${schedule.grid[rule.nurseId]?.[d]})`,
          });
        }
      }
      continue;
    }

    const matchingNurses = nurses.filter((n) => ruleMatchesNurse(rule, n));

    for (const n of matchingNurses) {
      if (rule.type === 'MAX_OT_PER_MONTH') {
        const maxVal = rule.maxValue ?? 99;
        const count = stats[n.id]?.otCount ?? 0;
        if (count > maxVal) {
          warnings.push({
            id: `custom-${rule.id}-${n.id}`,
            severity: rule.severity,
            category: 'custom',
            nurseId: n.id,
            message: `[${rule.name}] ${n.shortName} (#${n.id}) มีเวร OT ${count} เวร (เกินกำหนด ${maxVal} เวร)`,
          });
        }
      } else if (rule.type === 'FORBID_SHIFT') {
        for (let d = 1; d <= daysInMonth; d++) {
          const code = schedule.grid[n.id]?.[d];
          if (rule.shiftCategory && getShiftCategory(code) === rule.shiftCategory) {
            warnings.push({
              id: `custom-${rule.id}-${n.id}-${d}`,
              severity: rule.severity,
              category: 'custom',
              day: d,
              nurseId: n.id,
              message: `[${rule.name}] ${n.shortName} (#${n.id}) วันที่ ${d} มีเวรต้องห้าม (${code})`,
            });
          }
        }
      } else if (rule.type === 'FORBID_WEEKDAY') {
        for (let d = 1; d <= daysInMonth; d++) {
          const code = schedule.grid[n.id]?.[d];
          const dow = getWeekdayIndex(schedule.yearBE, schedule.month, d);
          if (isOtShift(code) && rule.weekday !== undefined && dow === rule.weekday) {
            warnings.push({
              id: `custom-${rule.id}-${n.id}-${d}`,
              severity: rule.severity,
              category: 'custom',
              day: d,
              nurseId: n.id,
              message: `[${rule.name}] ${n.shortName} (#${n.id}) มีเวร OT วัน${THAI_WEEKDAYS[dow]}ที่ ${d} (${code})`,
            });
          }
        }
      } else if (rule.type === 'MAX_CONSECUTIVE_OT') {
        const maxStreak = rule.maxValue ?? 99;
        let streak = 0;
        for (let d = 1; d <= daysInMonth; d++) {
          if (isOtShift(schedule.grid[n.id]?.[d])) {
            streak++;
            if (streak === maxStreak + 1) {
              warnings.push({
                id: `custom-${rule.id}-${n.id}-${d}`,
                severity: rule.severity,
                category: 'custom',
                day: d,
                nurseId: n.id,
                message: `[${rule.name}] ${n.shortName} (#${n.id}) ขึ้น OT ติดต่อกันเกิน ${maxStreak} วัน (ถึงวันที่ ${d})`,
              });
            }
          } else {
            streak = 0;
          }
        }
      }
    }
  }

  return warnings;
}
