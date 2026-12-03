import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarOff, Search, X } from 'lucide-react';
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
  onCellChange: (nurseId: number, day: number, shift: ShiftCode) => void;
  onToggleHoliday: (day: number) => void;
}

export const ScheduleGrid: React.FC<ScheduleGridProps> = ({
  schedule,
  nurses,
  rulesConfig = DEFAULT_CORE_RULES,
  onCellChange,
  onToggleHoliday,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [selectedLock, setSelectedLock] = useState<number | 'ALL'>('ALL');
  const [activeCell, setActiveCell] = useState<{
    nurseId: number;
    day: number;
    top: number;
    left: number;
  } | null>(null);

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
    () => computeNurseStats(schedule, nurses),
    [schedule, nurses]
  );
  const coverage = useMemo(
    () => computeDailyCoverage(schedule, nurses),
    [schedule, nurses]
  );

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
    const top = Math.min(rect.bottom + 4, window.innerHeight - 280);
    const left = Math.min(rect.left, window.innerWidth - 270);
    setActiveCell({ nurseId, day, top, left });
  };

  const activeNurse = activeCell
    ? nurses.find((n) => n.id === activeCell.nurseId)
    : undefined;

  return (
    <div className="space-y-3">
      {/* Toolbar: Search + Filter chips + Legend */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อ, ลำดับ..."
              className="w-full pl-9 pr-8 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['ALL', `ทั้งหมด (${counts.ALL})`],
                ['LOCK', `21 ล็อค (${counts.LOCK})`],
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
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  filter === key
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}

            <select
              value={selectedLock}
              onChange={(e) =>
                setSelectedLock(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
              }
              className="ml-1 px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ALL">ทุกล็อค (1–21)</option>
              {Array.from({ length: 21 }, (_, i) => i + 1).map((lid) => (
                <option key={lid} value={lid}>
                  ล็อค {lid}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <CalendarOff className="w-3.5 h-3.5 text-rose-500" />
              <span>คลิกที่หัววันที่เพื่อสลับวันหยุด (ปัจจุบันหยุด {schedule.holidays.length} วัน)</span>
            </span>
            <span className="text-slate-300">|</span>
            <span>คลิกช่องเวรเพื่อแก้ไขด้วยตนเอง</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-medium">ชOT</span>
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">บOT / ช/บOT</span>
            <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 font-medium">ดOT / ช/ดOT</span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-medium">OTc / ชOTc</span>
            <span className="px-1.5 py-0.5 rounded bg-pink-100 text-pink-800 font-medium">ช/บUOT</span>
            <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 font-medium">SOT</span>
            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-medium">ลา</span>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-auto max-h-[68vh] custom-scrollbar relative">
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
                  กลุ่ม/ล็อค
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
                  nurse.otcLightOnly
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
                      <div className="font-medium text-slate-800 truncate max-w-[180px]" title={nurse.name}>
                        {nurse.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate max-w-[180px]">
                        {nurse.position}
                      </div>
                    </td>
                    <td className="sticky left-[232px] z-10 bg-white group-hover:bg-teal-50/80 border-b border-r border-slate-300 px-1.5 py-1.5 text-center">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>

                    {days.map((d) => {
                      const code = schedule.grid[nurse.id]?.[d];
                      return (
                        <td
                          key={d}
                          className="border-b border-r border-slate-200 p-0.5 text-center"
                        >
                          <button
                            type="button"
                            onClick={(e) => openPopover(e, nurse.id, d)}
                            className={`w-full h-7 rounded text-[11px] leading-none flex items-center justify-center transition-all cursor-pointer hover:ring-2 hover:ring-teal-400 ${getShiftCellClass(
                              code
                            )}`}
                          >
                            {code ?? '-'}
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

      {/* Shift Picker Popover */}
      {activeCell && activeNurse && (
        <div
          ref={popoverRef}
          style={{ top: activeCell.top, left: activeCell.left }}
          className="fixed z-50 w-64 bg-white rounded-xl border border-slate-200 shadow-xl p-3"
        >
          <div className="flex items-start justify-between gap-2 pb-2 mb-2 border-b border-slate-100">
            <div>
              <div className="text-xs font-bold text-slate-800">
                #{activeNurse.id} {activeNurse.shortName}
              </div>
              <div className="text-[11px] text-slate-500">
                วันที่ {activeCell.day} ({holidaySet.has(activeCell.day) ? 'วันหยุด' : 'วันราชการ'})
              </div>
            </div>
            <button
              onClick={() => setActiveCell(null)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {ALL_SHIFT_CODES.map((code) => {
              const current = schedule.grid[activeCell.nurseId]?.[activeCell.day];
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
        </div>
      )}
    </div>
  );
};
