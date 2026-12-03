export type ShiftCode =
  | 'ช'
  | '0'
  | 'ชOT'
  | 'บOT'
  | 'ดOT'
  | 'ช/บOT'
  | 'ช/ดOT'
  | 'OTc'
  | 'ชOTc'
  | 'ช/บUOT'
  | 'ชSOT'
  | 'บSOT'
  | 'ช/บSOT'
  | 'ลา';

export type RoleGroup = 'LOCK' | 'OTC' | 'SOT' | 'NO_OT';

export interface Nurse {
  id: number;
  name: string;
  shortName: string;
  position: string;
  roleGroup: RoleGroup;
  lockId: number | null;
  uotPairId: number | null;
  canDoSot: boolean;
  canDoOtc: boolean;
  otcLightOnly?: boolean;
  active: boolean;
}

export interface LeaveRequest {
  id: string;
  nurseId: number;
  yearBE: number;
  month: number; // 1..12
  day: number; // 1..31
  reason?: string;
}

export interface LockTransfer {
  id: string;
  nurseId: number;
  fromDay: number;
  toLockId: number;
  yearBE: number;
  month: number;
}

export interface SwapLog {
  id: string;
  day: number;
  nurseAId: number;
  nurseBId: number;
  shiftA: ShiftCode;
  shiftB: ShiftCode;
  mode: 'plan' | 'actual';
  timestamp: string;
}

export interface MonthSchedule {
  yearBE: number;
  month: number; // 1..12
  holidays: number[];
  startLockId: number;
  grid: Record<number, Record<number, ShiftCode>>; // nurseId -> day -> ShiftCode
  actualGrid?: Record<number, Record<number, ShiftCode>>;
  swapLogs?: SwapLog[];
}

export type WarningSeverity = 'error' | 'warning' | 'info';

export type ShiftCategory =
  | 'NIGHT'
  | 'MORNING_HOLIDAY'
  | 'AFTERNOON'
  | 'OTC'
  | 'SOT'
  | 'UOT';

export type CustomRuleType =
  | 'MAX_OT_PER_MONTH'
  | 'FORBID_SHIFT'
  | 'FORBID_WEEKDAY'
  | 'MAX_CONSECUTIVE_OT'
  | 'AVOID_PAIR_SAME_SHIFT';

export type RuleTargetScope = 'ALL' | RoleGroup | 'NURSE';

export interface OtRatesConfig {
  standard: number;
  otc: number;
  uot: number;
  sot: number;
}

export type SchedulingMode = 'FREE' | 'LOCK';

export interface CoreRulesConfig {
  schedulingMode?: SchedulingMode;
  totalLocks: number;
  holidayMorningTarget: number;
  afternoonTarget: number;
  nightTarget: number;
  otcTarget: number;
  sotWorkdayTarget: number;
  sotHolidayTarget: number;
  enableUotPairs: boolean;
  enableLightOtcMonday: boolean;
  sotPrimaryMaxShifts: number;
  avoidConsecutiveNight: boolean;
  avoidNightToHolidayMorning: boolean;
  checkFairnessSpread: boolean;
  maxLockOtSpread: number;
  balanceHolidaysAcrossMonths: boolean;
  avoidBackToBackHoliday: boolean;
  balanceFestivalHolidays: boolean;
  avoidRepeatFestivalYearly: boolean;
  otRates: OtRatesConfig;
}

export const DEFAULT_CORE_RULES: CoreRulesConfig = {
  schedulingMode: 'FREE',
  totalLocks: 21,
  holidayMorningTarget: 6,
  afternoonTarget: 6,
  nightTarget: 5,
  otcTarget: 3,
  sotWorkdayTarget: 1,
  sotHolidayTarget: 2,
  enableUotPairs: true,
  enableLightOtcMonday: true,
  sotPrimaryMaxShifts: 6,
  avoidConsecutiveNight: true,
  avoidNightToHolidayMorning: true,
  checkFairnessSpread: true,
  maxLockOtSpread: 4,
  balanceHolidaysAcrossMonths: true,
  avoidBackToBackHoliday: true,
  balanceFestivalHolidays: true,
  avoidRepeatFestivalYearly: true,
  otRates: {
    standard: 750,
    otc: 750,
    uot: 750,
    sot: 750,
  },
};

export interface NurseCarryOver {
  totalOt: number;
  holidayOt: number;
  festivalOt: number;
  nightOt: number;
  lastDayWasNight: boolean;
  festivalLastYearByName?: Record<string, number>;
}

export interface FestivalHolidayInfo {
  day: number;
  name: string;
  isMajorFestival: boolean;
}

export type CarryOverStats = Record<number, NurseCarryOver>;

export interface CustomRule {
  id: string;
  name: string;
  enabled: boolean;
  severity: 'error' | 'warning';
  type: CustomRuleType;
  targetScope: RuleTargetScope;
  nurseId?: number;
  nurseIdB?: number;
  maxValue?: number;
  shiftCategory?: ShiftCategory;
  weekday?: number;
}

export function getShiftCategory(code: ShiftCode | undefined): ShiftCategory | null {
  if (!code) return null;
  if (code === 'ชOT') return 'MORNING_HOLIDAY';
  if (code === 'บOT' || code === 'ช/บOT') return 'AFTERNOON';
  if (code === 'ดOT' || code === 'ช/ดOT') return 'NIGHT';
  if (code === 'OTc' || code === 'ชOTc') return 'OTC';
  if (code === 'ชSOT' || code === 'บSOT' || code === 'ช/บSOT') return 'SOT';
  if (code === 'ช/บUOT') return 'UOT';
  return null;
}

export function getShiftRate(
  code: ShiftCode | undefined,
  rates: OtRatesConfig = DEFAULT_CORE_RULES.otRates
): number {
  if (!code || code === 'ช' || code === '0' || code === 'ลา') return 0;
  if (code === 'OTc' || code === 'ชOTc') return rates.otc;
  if (code === 'ช/บUOT') return rates.uot;
  if (code === 'ชSOT' || code === 'บSOT' || code === 'ช/บSOT') return rates.sot;
  return rates.standard;
}

export interface ValidationWarning {
  id: string;
  severity: WarningSeverity;
  category: 'staffing' | 'fatigue' | 'leave' | 'fairness' | 'custom';
  day?: number;
  nurseId?: number;
  message: string;
}

export interface NurseStats {
  nurseId: number;
  otCount: number;
  morningOt: number;
  afternoonOt: number;
  nightOt: number;
  otcCount: number;
  uotCount: number;
  sotCount: number;
  leaveCount: number;
  workdaysCount: number;
}

export interface DailyCoverage {
  day: number;
  isHoliday: boolean;
  morningOt: number;
  afternoonOt: number;
  nightOt: number;
  otc: number;
  uot: number;
  sot: number;
}

export const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
] as const;

export const THAI_WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] as const;

export const ALL_SHIFT_CODES: ShiftCode[] = [
  'ช',
  '0',
  'ชOT',
  'บOT',
  'ดOT',
  'ช/บOT',
  'ช/ดOT',
  'ชOTc',
  'OTc',
  'ช/บUOT',
  'ช/บSOT',
  'ชSOT',
  'บSOT',
  'ลา',
];

export function isOtShift(code: ShiftCode | undefined): boolean {
  if (!code) return false;
  return code !== 'ช' && code !== '0' && code !== 'ลา';
}
