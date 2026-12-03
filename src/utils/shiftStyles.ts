import type { RoleGroup, ShiftCode } from '../types';

export function getShiftCellClass(code: ShiftCode | undefined): string {
  switch (code) {
    case 'ช':
      return 'bg-white text-slate-500 hover:bg-slate-50';
    case '0':
      return 'bg-slate-100 text-slate-400 hover:bg-slate-200';
    case 'ลา':
      return 'bg-rose-100 text-rose-700 font-semibold border-rose-200';
    case 'ชOT':
      return 'bg-sky-100 text-sky-800 font-semibold';
    case 'บOT':
    case 'ช/บOT':
      return 'bg-amber-100 text-amber-800 font-semibold';
    case 'ดOT':
    case 'ช/ดOT':
      return 'bg-violet-100 text-violet-800 font-semibold';
    case 'OTc':
    case 'ชOTc':
      return 'bg-emerald-100 text-emerald-800 font-semibold';
    case 'ช/บUOT':
      return 'bg-pink-100 text-pink-800 font-semibold';
    case 'ชSOT':
    case 'บSOT':
    case 'ช/บSOT':
      return 'bg-orange-100 text-orange-800 font-semibold';
    default:
      return 'bg-white text-slate-400';
  }
}

export function getRoleGroupBadge(
  roleGroup: RoleGroup,
  lockId: number | null,
  uotPairId: number | null,
  otcLightOnly?: boolean,
  isFreeMode = false
): { label: string; className: string } {
  if (roleGroup === 'LOCK') {
    if (isFreeMode) {
      return {
        label: uotPairId ? `เวรหลัก · UOT${uotPairId}` : 'เวรหลัก',
        className: uotPairId
          ? 'bg-pink-50 text-pink-700 border-pink-200'
          : 'bg-blue-50 text-blue-700 border-blue-200',
      };
    }
    return {
      label: uotPairId ? `ล็อค ${lockId} · UOT${uotPairId}` : `ล็อค ${lockId}`,
      className: uotPairId
        ? 'bg-pink-50 text-pink-700 border-pink-200'
        : 'bg-blue-50 text-blue-700 border-blue-200',
    };
  }
  if (roleGroup === 'OTC') {
    return {
      label: otcLightOnly ? 'OTc (จ.)' : 'OTc',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (roleGroup === 'SOT') {
    return {
      label: 'SOT',
      className: 'bg-orange-50 text-orange-700 border-orange-200',
    };
  }
  return {
    label: 'ไม่ขึ้น OT',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  };
}
