import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  CalendarOff,
  CopyCheck,
  Search,
  X,
} from 'lucide-react';
import {
  getDaysInMonth,
  getFestivalHolidays,
  getWeekdayIndex,
} from '../data/initialData';
import {
  ALL_SHIFT_CODES,
  type CoreRulesConfig,
  DEFAULT_CORE_RULES,
  type MonthSchedule,
  type Nurse,
  type ShiftCode,
  THAI_WEEKDAYS,
} from '../types';
import { computeDailyCoverage, computeNurseStats } from '../engine/validator';
import { getRoleGroupBadge, getShiftCellClass } from '../utils/shiftStyles';

export type FilterKey = 'ALL' | 'LOCK' | 'OTC' | 'UOT' | 'SOT' | 'NO_OT';

interface ScheduleGridProps {
  schedule: MonthSchedule;
  nurses: Nurse[];
  rulesConfig?: CoreRulesConfig;
  viewMode: 'plan' | 'actual';
  onViewModeChange: (mode: 'plan' | 'actual') => void;
  onCellChange: (nurseId: number, day: number, shift: ShiftCode) => void;
  onSwapShift: (nurseAId: number, nurseBId: number, day: number) => void;
  onResetActualFromPlan: () => void;
  onOpenPersonalCalendar: (nurseId: number) => void;
  onToggleHoliday: (day: number) => void;
  isFreeMode?: boolean;
}

export const ScheduleGrid: React.FC<ScheduleGridProps> = ({
  schedule,
  nurses,
  rulesConfig = DEFAULT_CORE_RULES,
  viewMode,
  onViewModeChange,
  onCellChange,
  onSwapShift,
  onResetActualFromPlan,
  onOpenPersonalCalendar,
  onToggleHoliday,
  isFreeMode: isFreeModeProp,
}) => {
  const isFreeMode =
    isFreeModeProp ?? (rulesConfig.schedulingMode ?? 'FREE') === 'FREE';
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [selectedLock, setSelectedLock] = useState<number | 'ALL'>('ALL');
  const [activeCell, setActiveCell] = useState<{
    nurseId: number;
    day: number;
    top: number;
    left: number;
  } | null>(null);
  const [swapTargetId, setSwapTargetId] = useState<number>(0);

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setActiveCell(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const effectiveSchedule = useMemo(() => {
    if (viewMode === 'actual' && schedule.actualGrid) {
      return { ...schedule, grid: schedule.actualGrid };
    }
    return schedule;
  }, [schedule, viewMode]);

  const daysInMonth = getDaysInMonth(schedule.yearBE, schedule.month);
  const days = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth]
  );
  const holidaySet = useMemo(() => new Set(schedule.holidays), [schedule.holidays]);
  const festivalMap = useMemo(
    () =>
      new Map(
        getFestivalHolidays(schedule.yearBE, schedule.month).map((f) => [f.day, f])
      ),
    [schedule.yearBE, schedule.month]
  );

  const nurseStats = useMemo(
    () => computeNurseStats(effectiveSchedule, nurses),
    [effectiveSchedule, nurses]
  );
  const coverage = useMemo(
    () => computeDailyCoverage(effectiveSchedule, nurses),
    [effectiveSchedule, nurses]
  );

  const actualDiffCount = useMemo(() => {
    if (!schedule.actualGrid) return 0;
    let diff = 0;
    for (const n of nurses) {
      for (const d of days) {
        const p = schedule.grid[n.id]?.[d];
        const a = schedule.actualGrid[n.id]?.[d];
        if (a && a !== p) diff++;
      }
    }
    return diff;
  }, [schedule, nurses, days]);

  const filteredNurses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return nurses.filter((n) => {
      if (filter === 'LOCK' && n.roleGroup !== 'LOCK') return false;
      if (filter === 'OTC' && n.roleGroup !== 'OTC') return false;
      if (filter === 'UOT' && n.uotPairId === null) return false;
      if (filter === 'SOT' && n.roleGroup !== 'SOT') return false;
      if (filter === 'NO_OT' && n.roleGroup !== 'NO_OT') return false;
      if (selectedLock !== 'ALL' && n.lockId !== selectedLock) return false;
      if (q) {
        return (
          n.name.toLowerCase().includes(q) ||
          n.shortName.toLowerCase().includes(q) ||
          String(n.id).includes(q)
        );
      }
      return true;
    });
  }, [nurses, filter, selectedLock, search]);

  const counts = useMemo(
    () => ({
      ALL: nurses.length,
      LOCK: nurses.filter((n) => n.roleGroup === 'LOCK').length,
      OTC: nurses.filter((n) => n.roleGroup === 'OTC').length,
      UOT: nurses.filter((n) => n.uotPairId !== null).length,
      SOT: nurses.filter((n) => n.roleGroup === 'SOT').length,
      NO_OT: nurses.filter((n) => n.roleGroup === 'NO_OT').length,
    }),
    [nurses]
  );

  const openPopover = (e: React.MouseEvent<HTMLButtonElement>, nurseId: number, day: number) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const top = Math.min(rect.bottom + 4, window.innerHeight - 360);
    const left = Math.min(rect.left, window.innerWidth - 290);
    const defaultSwap = nurses.find((n) => n.active && n.id !== nurseId)?.id ?? 0;
    setSwapTargetId(defaultSwap);
    setActiveCell({ nurseId, day, top, left });
  };

  const activeNurse = activeCell
    ? nurses.find((n) => n.id === activeCell.nurseId)
    : undefined;

  return (
    <div className="space-y-3">
      {/* Toolbar: Plan/Actual toggle + Search + Filter chips + Personal Calendar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Plan vs Actual Segmented Pill + Personal Calendar Button */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center bg-slate-100 rounded-lg p-1">
              <button
                type="button"
                onClick={() => onViewModeChange('plan')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'plan'
                    ? 'bg-white text-teal-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                แผนเวร (Plan)
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('actual')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  viewMode === 'actual'
                    ? 'bg-sky-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>ปฏิบัติงานจริง (Actual)</span>
                {actualDiffCount > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      viewMode === 'actual'
                        ? 'bg-white/25 text-white'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    แก้ {actualDiffCount}
                  </span>
                )}
              </button>
            </div>

            {viewMode === 'actual' && (
              <button
                type="button"
                onClick={onResetActualFromPlan}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 text-sky-700 text-xs font-medium hover:bg-sky-100 cursor-pointer"
              >
                <CopyCheck className="w-3.5 h-3.5" />
                คัดลอกแผนมาเป็นจริง
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onOpenPersonalCalendar(
                  filteredNurses[0]?.id ?? nurses[0]?.id ?? 1
                )
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition-colors cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              ดูเวรส่วนตัว (ปฏิทิน / LINE)
            </button>
          </div>

          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อ, ลำดับ..."
              className="w-full pl-9 pr-8 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filter chips + Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['ALL', `ทั้งหมด (${counts.ALL})`],
                ['LOCK', isFreeMode ? `เวรหลัก (${counts.LOCK})` : `21 ล็อค (${counts.LOCK})`],
                ['OTC', `OTc (${counts.OTC})`],
                ['UOT', `คู่ UOT (${counts.UOT})`],
                ['SOT', `SOT (${counts.SOT})`],
                ['NO_OT', `ไม่ขึ้น OT (${counts.NO_OT})`],
              ] as [FilterKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  setFilter(key);
                  if (key !== 'LOCK' && key !== 'ALL') setSelectedLock('ALL');
                }}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  filter === key
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}

            {!isFreeMode && (
              <select
                value={selectedLock}
                onChange={(e) =>
                  setSelectedLock(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                }
                className="ml-1 px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="ALL">ทุกล็อค (1–21)</option>
                {Array.from(
                  { length: Math.max(1, rulesConfig.totalLocks || 21) },
                  (_, i) => i + 1
                ).map((lid) => (
                  <option key={lid} value={lid}>
                    ล็อค {lid}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1 mr-1">
              <CalendarOff className="w-3.5 h-3.5 text-rose-500" />
              <span>คลิกวันที่สลับวันหยุด · คลิกชื่อดูปฏิทิน · คลิกช่องแก้/แลกเวร</span>
            </span>
            <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-medium">ชOT</span>
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">บOT / ช/บOT</span>
            <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 font-medium">ดOT / ช/ดOT</span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-medium">OTc</span>
            <span className="px-1.5 py-0.5 rounded bg-pink-100 text-pink-800 font-medium">ช/บUOT</span>
            <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 font-medium">SOT</span>
            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-medium">ลา</span>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-auto max-h-[65vh] custom-scrollbar relative">
          <table className="border-collapse text-xs w-max min-w-full">
            <thead className="sticky top-0 z-20 bg-slate-100">
              <tr>
                <th className="sticky left-0 z-30 bg-slate-100 border-b border-r border-slate-200 px-2 py-2 text-center w-10 min-w-[40px]">
                  #
                </th>
                <th className="sticky left-[40px] z-30 bg-slate-100 border-b border-r border-slate-200 px-2.5 py-2 text-left w-48 min-w-[192px]">
                  ชื่อ - นามสกุล
                </th>
                <th className="sticky left-[232px] z-30 bg-slate-100 border-b border-r border-slate-300 px-2 py-2 text-center w-24 min-w-[96px]">
                  {isFreeMode ? 'กลุ่มงาน' : 'กลุ่ม/ล็อค'}
                </th>
                {days.map((d) => {
                  const isHol = holidaySet.has(d);
                  const fest = festivalMap.get(d);
                  const dow = getWeekdayIndex(schedule.yearBE, schedule.month, d);
                  return (
                    <th
                      key={d}
                      onClick={() => onToggleHoliday(d)}
                      title={
                        fest
                          ? `วันที่ ${d} (${fest.name}) — คลิกเพื่อสลับเป็น${isHol ? 'วันราชการ' : 'วันหยุด'}`
                          : `คลิกเพื่อสลับวันที่ ${d} เป็น${isHol ? 'วันราชการ' : 'วันหยุด'}`
                      }
                      className={`border-b border-r border-slate-200 px-1 py-1 text-center cursor-pointer select-none transition-colors min-w-[48px] w-12 ${
                        fest
                          ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                          : isHol
                            ? 'bg-rose-100/90 text-rose-800 hover:bg-rose-200'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <div className="font-bold leading-tight">
                        {d}
                        {fest && <span className="text-amber-600 ml-0.5">★</span>}
                      </div>
                      <div className="text-[10px] opacity-80">{THAI_WEEKDAYS[dow]}</div>
                    </th>
                  );
                })}
                <th className="sticky right-0 z-30 bg-slate-200 border-b border-l border-slate-300 px-2 py-2 text-center min-w-[60px]">
                  OT เวร
                </th>
              </tr>
            </thead>

            <tbody>
              {filteredNurses.map((nurse) => {
                const badge = getRoleGroupBadge(
                  nurse.roleGroup,
                  nurse.lockId,
                  nurse.uotPairId,
                  nurse.otcLightOnly,
                  isFreeMode
                );
                const stats = nurseStats[nurse.id];
                return (
                  <tr
                    key={nurse.id}
                    className={`group hover:bg-teal-50/40 ${
                      !nurse.active ? 'opacity-50' : ''
                    }`}
                  >
                    <td className="sticky left-0 z-10 bg-white group-hover:bg-teal-50/80 border-b border-r border-slate-200 px-2 py-1.5 text-center text-slate-500 font-medium">
                      {nurse.id}
                    </td>
                    <td className="sticky left-[40px] z-10 bg-white group-hover:bg-teal-50/80 border-b border-r border-slate-200 px-2.5 py-1.5 text-left">
                      <button
                        type="button"
                        onClick={() => onOpenPersonalCalendar(nurse.id)}
                        title="คลิกเพื่อดูปฏิทินเวรส่วนตัว / ส่ง LINE"
                        className="w-full text-left flex items-center justify-between gap-1 group/name cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-slate-800 group-hover/name:text-teal-700 truncate max-w-[162px]">
                            {nurse.name}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[162px]">
                            {nurse.position}
                          </div>
                        </div>
                        <Calendar className="w-3.5 h-3.5 text-teal-600 opacity-0 group-hover/name:opacity-100 shrink-0 transition-opacity" />
                      </button>
                    </td>
                    <td className="sticky left-[232px] z-10 bg-white group-hover:bg-teal-50/80 border-b border-r border-slate-300 px-1.5 py-1.5 text-center">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>

                    {days.map((d) => {
                      const code = effectiveSchedule.grid[nurse.id]?.[d];
                      const planCode = schedule.grid[nurse.id]?.[d];
                      const isModifiedInActual =
                        viewMode === 'actual' &&
                        Boolean(schedule.actualGrid) &&
                        code !== planCode;
                      return (
                        <td
                          key={d}
                          className="border-b border-r border-slate-200 p-0.5 text-center"
                        >
                          <button
                            type="button"
                            onClick={(e) => openPopover(e, nurse.id, d)}
                            title={
                              isModifiedInActual
                                ? `แก้ไขจากแผนเดิม (${planCode ?? '-'})`
                                : undefined
                            }
                            className={`relative w-full h-7 rounded text-[11px] leading-none flex items-center justify-center transition-all cursor-pointer hover:ring-2 hover:ring-teal-400 ${getShiftCellClass(
                              code
                            )} ${isModifiedInActual ? 'ring-2 ring-amber-400' : ''}`}
                          >
                            {code ?? '-'}
                            {isModifiedInActual && (
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 absolute top-0.5 right-0.5" />
                            )}
                          </button>
                        </td>
                      );
                    })}

                    <td className="sticky right-0 z-10 bg-slate-50 group-hover:bg-teal-50 border-b border-l border-slate-300 px-2 py-1.5 text-center font-bold text-slate-700">
                      {stats?.otCount ? stats.otCount : '-'}
                    </td>
                  </tr>
                );
              })}

              {filteredNurses.length === 0 && (
                <tr>
                  <td
                    colSpan={daysInMonth + 4}
                    className="py-10 text-center text-slate-400 text-sm"
                  >
                    ไม่พบรายชื่อพยาบาลที่ตรงกับตัวกรอง
                  </td>
                </tr>
              )}
            </tbody>

            {/* Daily Coverage Summary Footer */}
            <tfoot className="sticky bottom-0 z-20 bg-slate-50 border-t-2 border-slate-300 shadow-inner">
              {(
                [
                  {
                    label: `เช้า OT (หยุด ${rulesConfig.holidayMorningTarget})`,
                    getValue: (c: (typeof coverage)[number]) => c.morningOt,
                    getTarget: (c: (typeof coverage)[number]) =>
                      c.isHoliday ? rulesConfig.holidayMorningTarget : 0,
                    bg: 'text-sky-700',
                  },
                  {
                    label: `บ่าย OT (${rulesConfig.afternoonTarget})`,
                    getValue: (c: (typeof coverage)[number]) => c.afternoonOt,
                    getTarget: () => rulesConfig.afternoonTarget,
                    bg: 'text-amber-700',
                  },
                  {
                    label: `ดึก OT (${rulesConfig.nightTarget})`,
                    getValue: (c: (typeof coverage)[number]) => c.nightOt,
                    getTarget: () => rulesConfig.nightTarget,
                    bg: 'text-violet-700',
                  },
                  {
                    label: `OTc (${rulesConfig.otcTarget}+)`,
                    getValue: (c: (typeof coverage)[number]) => c.otc,
                    getTarget: () => rulesConfig.otcTarget,
                    bg: 'text-emerald-700',
                  },
                  {
                    label: 'UOT (คู่ 2)',
                    getValue: (c: (typeof coverage)[number]) => c.uot,
                    getTarget: () => 0,
                    bg: 'text-pink-700',
                  },
                  {
                    label: `SOT (${rulesConfig.sotWorkdayTarget}/${rulesConfig.sotHolidayTarget})`,
                    getValue: (c: (typeof coverage)[number]) => c.sot,
                    getTarget: (c: (typeof coverage)[number]) =>
                      c.isHoliday
                        ? rulesConfig.sotHolidayTarget
                        : rulesConfig.sotWorkdayTarget,
                    bg: 'text-orange-700',
                  },
                ] as const
              ).map((row) => (
                <tr key={row.label} className="bg-slate-50/95">
                  <td
                    colSpan={3}
                    className={`sticky left-0 z-30 bg-slate-100 border-b border-r border-slate-300 px-3 py-1 text-right font-semibold ${row.bg}`}
                  >
                    {row.label}
                  </td>
                  {coverage.map((c) => {
                    const val = row.getValue(c);
                    const target = row.getTarget(c);
                    const isShort = target > 0 && val < target;
                    return (
                      <td
                        key={c.day}
                        className={`border-b border-r border-slate-200 py-1 text-center font-semibold ${
                          isShort
                            ? 'bg-rose-100 text-rose-700'
                            : val > 0
                              ? row.bg
                              : 'text-slate-300'
                        }`}
                      >
                        {val > 0 ? val : '-'}
                      </td>
                    );
                  })}
                  <td className="sticky right-0 z-30 bg-slate-100 border-b border-l border-slate-300 px-2 py-1 text-center text-slate-500 font-semibold">
                    {coverage.reduce((sum, c) => sum + row.getValue(c), 0)}
                  </td>
                </tr>
              ))}
            </tfoot>
          </table>
        </div>
      </div>

      {/* Shift Picker + Quick Swap Popover */}
      {activeCell && activeNurse && (
        <div
          ref={popoverRef}
          style={{ top: activeCell.top, left: activeCell.left }}
          className="fixed z-50 w-72 bg-white rounded-xl border border-slate-200 shadow-xl p-3 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
            <div>
              <div className="text-xs font-bold text-slate-800">
                #{activeNurse.id} {activeNurse.shortName}
              </div>
              <div className="text-[11px] text-slate-500">
                วันที่ {activeCell.day} ({holidaySet.has(activeCell.day) ? 'วันหยุด' : 'วันราชการ'})
                · โหมด{viewMode === 'actual' ? 'ปฏิบัติงานจริง' : 'แผนเวร'}
              </div>
            </div>
            <button
              onClick={() => setActiveCell(null)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {ALL_SHIFT_CODES.map((code) => {
              const current = effectiveSchedule.grid[activeCell.nurseId]?.[activeCell.day];
              return (
                <button
                  key={code}
                  onClick={() => {
                    onCellChange(activeCell.nurseId, activeCell.day, code);
                    setActiveCell(null);
                  }}
                  className={`py-1.5 px-1 rounded-lg text-xs border transition-all cursor-pointer ${
                    current === code
                      ? 'ring-2 ring-teal-500 border-teal-500 ' + getShiftCellClass(code)
                      : 'border-slate-200 ' + getShiftCellClass(code)
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>

          {/* Quick 1-click Swap */}
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
              <ArrowLeftRight className="w-3 h-3 text-teal-600" />
              <span>แลกเวรวันนี้กับ...</span>
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={swapTargetId}
                onChange={(e) => setSwapTargetId(Number(e.target.value))}
                className="flex-1 min-w-0 px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {nurses
                  .filter((n) => n.active && n.id !== activeCell.nurseId)
                  .map((n) => {
                    const targetShift =
                      effectiveSchedule.grid[n.id]?.[activeCell.day] ?? '-';
                    return (
                      <option key={n.id} value={n.id}>
                        #{n.id} {n.shortName} ({targetShift})
                      </option>
                    );
                  })}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (swapTargetId && swapTargetId !== activeCell.nurseId) {
                    onSwapShift(activeCell.nurseId, swapTargetId, activeCell.day);
                    setActiveCell(null);
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 shrink-0 cursor-pointer"
              >
                แลกเวร
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
