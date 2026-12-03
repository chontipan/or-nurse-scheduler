import { getDaysInMonth } from '../data/initialData';
import {
  type DailyCoverage,
  type LeaveRequest,
  type MonthSchedule,
  type Nurse,
  type NurseStats,
  type ShiftCode,
  type ValidationWarning,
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

export function validateSchedule(
  schedule: MonthSchedule,
  nurses: Nurse[],
  leaves: LeaveRequest[]
): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];
  const daysInMonth = getDaysInMonth(schedule.yearBE, schedule.month);
  const coverage = computeDailyCoverage(schedule, nurses);
  const stats = computeNurseStats(schedule, nurses);

  // 1. Daily staffing checks
  for (const c of coverage) {
    if (c.isHoliday && c.morningOt < 6) {
      warnings.push({
        id: `staff-m-${c.day}`,
        severity: 'error',
        category: 'staffing',
        day: c.day,
        message: `วันที่ ${c.day} (วันหยุด): เวรเช้า OT มี ${c.morningOt}/6 คน`,
      });
    }
    if (c.afternoonOt < 6) {
      warnings.push({
        id: `staff-a-${c.day}`,
        severity: 'error',
        category: 'staffing',
        day: c.day,
        message: `วันที่ ${c.day}: เวรบ่าย OT มี ${c.afternoonOt}/6 คน`,
      });
    }
    if (c.nightOt < 5) {
      warnings.push({
        id: `staff-n-${c.day}`,
        severity: 'error',
        category: 'staffing',
        day: c.day,
        message: `วันที่ ${c.day}: เวรดึก OT มี ${c.nightOt}/5 คน`,
      });
    }
    if (c.otc < 3) {
      warnings.push({
        id: `staff-otc-${c.day}`,
        severity: 'warning',
        category: 'staffing',
        day: c.day,
        message: `วันที่ ${c.day}: เวร OTc มี ${c.otc}/3 คน`,
      });
    }
    const targetSot = c.isHoliday ? 2 : 1;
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

  // 2. Fatigue checks: Night shift followed by morning holiday or another night shift
  for (const nurse of nurses) {
    const row = schedule.grid[nurse.id] ?? {};
    for (let d = 1; d < daysInMonth; d++) {
      const today = row[d];
      const tomorrow = row[d + 1];
      if (isHardNight(today) && (tomorrow === 'ชOT' || isHardNight(tomorrow))) {
        warnings.push({
          id: `fatigue-${nurse.id}-${d}`,
          severity: 'warning',
          category: 'fatigue',
          day: d + 1,
          nurseId: nurse.id,
          message: `${nurse.shortName} (#${nurse.id}): ลงเวรดึกวันที่ ${d} ต่อด้วย ${tomorrow} วันที่ ${d + 1}`,
        });
      }
    }
  }

  // 3. Leave conflict checks
  const nurseById = new Map(nurses.map((n) => [n.id, n]));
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
  const lockOts = nurses
    .filter((n) => n.active && n.roleGroup === 'LOCK')
    .map((n) => stats[n.id]?.otCount ?? 0);
  if (lockOts.length > 0) {
    const minOt = Math.min(...lockOts);
    const maxOt = Math.max(...lockOts);
    if (maxOt - minOt > 4) {
      warnings.push({
        id: 'fairness-lock-spread',
        severity: 'info',
        category: 'fairness',
        message: `ความต่างเวร OT ในกลุ่ม 21 ล็อคอยู่ที่ ${minOt}–${maxOt} เวร (ต่างกัน ${maxOt - minOt} เวร)`,
      });
    }
  }

  return warnings;
}
