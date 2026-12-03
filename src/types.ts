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

export interface MonthSchedule {
  yearBE: number;
  month: number; // 1..12
  holidays: number[];
  startLockId: number;
  grid: Record<number, Record<number, ShiftCode>>; // nurseId -> day -> ShiftCode
}

export type WarningSeverity = 'error' | 'warning' | 'info';

export interface ValidationWarning {
  id: string;
  severity: WarningSeverity;
  category: 'staffing' | 'fatigue' | 'leave' | 'fairness';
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
