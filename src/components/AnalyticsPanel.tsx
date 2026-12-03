import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CalendarRange,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { getDaysInMonth, getFestivalHolidays } from '../data/initialData';
import {
  type CoreRulesConfig,
  DEFAULT_CORE_RULES,
  type MonthSchedule,
  type Nurse,
  THAI_MONTHS,
  type ValidationWarning,
  getShiftRate,
  isOtShift,
} from '../types';
import { computeNurseStats } from '../engine/validator';
import { getRoleGroupBadge } from '../utils/shiftStyles';

interface AnalyticsPanelProps {
  schedule: MonthSchedule;
  allSchedules: Record<string, MonthSchedule>;
  nurses: Nurse[];
  warnings: ValidationWarning[];
  rulesConfig?: CoreRulesConfig;
  viewMode?: 'plan' | 'actual';
  isFreeMode?: boolean;
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({
  schedule,
  allSchedules,
  nurses,
  warnings,
  rulesConfig = DEFAULT_CORE_RULES,
  viewMode = 'plan',
  isFreeMode: isFreeModeProp,
}) => {
  const isFreeMode =
    isFreeModeProp ?? (rulesConfig.schedulingMode ?? 'FREE') === 'FREE';
  const [sortBy, setSortBy] = useState<'total' | 'holiday' | 'festival' | 'night' | 'id'>(
    'festival'
  );
  const effectiveSchedule = useMemo(() => {
    if (viewMode === 'actual' && schedule.actualGrid) {
      return { ...schedule, grid: schedule.actualGrid };
    }
    return schedule;
  }, [schedule, viewMode]);

  const stats = useMemo(
    () => computeNurseStats(effectiveSchedule, nurses),
    [effectiveSchedule, nurses]
  );

  const summary = useMemo(() => {
    const otNurses = nurses.filter((n) => n.active && n.roleGroup !== 'NO_OT');
    const lockNurses = nurses.filter((n) => n.active && n.roleGroup === 'LOCK');
    const totalOt = Object.values(stats).reduce((acc, s) => acc + s.otCount, 0);
    const avgOt = otNurses.length > 0 ? totalOt / otNurses.length : 0;
    const lockOts = lockNurses.map((n) => stats[n.id]?.otCount ?? 0);
    const lockMin = lockOts.length > 0 ? Math.min(...lockOts) : 0;
    const lockMax = lockOts.length > 0 ? Math.max(...lockOts) : 0;
    const errorCount = warnings.filter((w) => w.severity === 'error').length;

    const daysInM = getDaysInMonth(effectiveSchedule.yearBE, effectiveSchedule.month);
    let totalBudgetBaht = 0;
    for (const n of nurses) {
      const row = effectiveSchedule.grid[n.id];
      if (!row) continue;
      for (let d = 1; d <= daysInM; d++) {
        totalBudgetBaht += getShiftRate(row[d], rulesConfig.otRates);
      }
    }

    return {
      totalOt,
      totalBudgetBaht,
      otNurseCount: otNurses.length,
      avgOt,
      lockMin,
      lockMax,
      errorCount,
    };
  }, [nurses, stats, warnings, effectiveSchedule, rulesConfig.otRates]);

  const maxOtInDept = useMemo(() => {
    const vals = Object.values(stats).map((s) => s.otCount);
    return Math.max(1, ...vals);
  }, [stats]);

  const sortedForChart = useMemo(() => {
    return [...nurses]
      .filter((n) => n.roleGroup !== 'NO_OT')
      .sort(
        (a, b) =>
          (stats[b.id]?.otCount ?? 0) - (stats[a.id]?.otCount ?? 0) || a.id - b.id
      );
  }, [nurses, stats]);

  // Multi-month cumulative fairness computation
  const multiMonthData = useMemo(() => {
    const ordered = Object.values(allSchedules).sort(
      (a, b) => a.yearBE * 12 + a.month - (b.yearBE * 12 + b.month)
    );
    const monthCount = ordered.length;
    const rangeLabel =
      monthCount === 0
        ? '-'
        : monthCount === 1
          ? `${THAI_MONTHS[ordered[0].month - 1]} ${ordered[0].yearBE}`
          : `${THAI_MONTHS[ordered[0].month - 1]} ${ordered[0].yearBE} – ${THAI_MONTHS[ordered[monthCount - 1].month - 1]} ${ordered[monthCount - 1].yearBE}`;

    const rows = nurses
      .filter((n) => n.active && n.roleGroup !== 'NO_OT')
      .map((n) => {
        let totalOt = 0;
        let holidayOt = 0;
        let festivalOt = 0;
        let nightOt = 0;
        let totalBaht = 0;
        for (const sched of ordered) {
          const daysInM = getDaysInMonth(sched.yearBE, sched.month);
          const holSet = new Set(sched.holidays);
          const festSet = new Set(
            getFestivalHolidays(sched.yearBE, sched.month).map((f) => f.day)
          );
          const row = sched.grid[n.id];
          if (!row) continue;
          for (let d = 1; d <= daysInM; d++) {
            const code = row[d];
            if (!isOtShift(code)) continue;
            totalOt++;
            totalBaht += getShiftRate(code, rulesConfig.otRates);
            if (holSet.has(d)) holidayOt++;
            if (festSet.has(d)) festivalOt++;
            if (code === 'ดOT' || code === 'ช/ดOT') nightOt++;
          }
        }
        return {
          nurse: n,
          totalOt,
          holidayOt,
          festivalOt,
          nightOt,
          totalBaht,
          avgPerMonth: monthCount > 0 ? totalOt / monthCount : 0,
        };
      });

    const lockRows = rows.filter((r) => r.nurse.roleGroup === 'LOCK');
    const lockTotals = lockRows.map((r) => r.totalOt);
    const lockHolidays = lockRows.map((r) => r.holidayOt);
    const lockFestivals = lockRows.map((r) => r.festivalOt);

    const sortedRows = [...rows].sort((a, b) => {
      if (sortBy === 'id') return a.nurse.id - b.nurse.id;
      if (sortBy === 'total') return b.totalOt - a.totalOt || a.nurse.id - b.nurse.id;
      if (sortBy === 'night') return b.nightOt - a.nightOt || a.nurse.id - b.nurse.id;
      if (sortBy === 'festival') {
        return (
          b.festivalOt - a.festivalOt ||
          b.holidayOt - a.holidayOt ||
          a.nurse.id - b.nurse.id
        );
      }
      return b.holidayOt - a.holidayOt || b.totalOt - a.totalOt || a.nurse.id - b.nurse.id;
    });

    return {
      monthCount,
      rangeLabel,
      lockTotalMin: lockTotals.length ? Math.min(...lockTotals) : 0,
      lockTotalMax: lockTotals.length ? Math.max(...lockTotals) : 0,
      lockHolidayMin: lockHolidays.length ? Math.min(...lockHolidays) : 0,
      lockHolidayMax: lockHolidays.length ? Math.max(...lockHolidays) : 0,
      lockFestivalMin: lockFestivals.length ? Math.min(...lockFestivals) : 0,
      lockFestivalMax: lockFestivals.length ? Math.max(...lockFestivals) : 0,
      rows: sortedRows,
    };
  }, [allSchedules, nurses, sortBy]);

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs text-slate-500">จำนวนเวร OT รวมเดือนนี้</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">
            {summary.totalOt} <span className="text-sm font-normal text-slate-500">เวร</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {(summary.totalOt * 8).toLocaleString()} ชม. · งบประมาณ{' '}
            <span className="font-semibold text-emerald-700">
              {summary.totalBudgetBaht.toLocaleString()} บาท
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs text-slate-500">ค่าเฉลี่ยต่อคน (เดือนนี้)</div>
          <div className="text-2xl font-bold text-teal-700 mt-1">
            {summary.avgOt.toFixed(1)}{' '}
            <span className="text-sm font-normal text-slate-500">เวร/คน</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            พยาบาลที่ขึ้น OT {summary.otNurseCount} คน
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs text-slate-500">
            {isFreeMode ? 'ช่วงเวรกลุ่มเวรหลัก (เดือนนี้)' : 'ช่วงเวรกลุ่ม 21 ล็อค (เดือนนี้)'}
          </div>
          <div className="text-2xl font-bold text-blue-700 mt-1">
            {summary.lockMin} – {summary.lockMax}{' '}
            <span className="text-sm font-normal text-slate-500">เวร</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            ความต่าง {summary.lockMax - summary.lockMin} เวร
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs text-slate-500">ผลการตรวจกฎความถูกต้อง</div>
          <div
            className={`text-2xl font-bold mt-1 ${
              summary.errorCount > 0
                ? 'text-rose-600'
                : warnings.length > 0
                  ? 'text-amber-600'
                  : 'text-emerald-600'
            }`}
          >
            {warnings.length === 0 ? 'ผ่าน 100%' : `${warnings.length} รายการ`}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            ข้อผิดพลาดรุนแรง: {summary.errorCount} รายการ
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Workload Bar List */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-800">
              ภาระงานเวร OT รายบุคคล (เดือนที่เลือก)
            </h3>
          </div>
          <div className="p-4 space-y-2 max-h-[48vh] overflow-auto custom-scrollbar">
            {sortedForChart.map((n) => {
              const s = stats[n.id];
              const ot = s?.otCount ?? 0;
              const pct = Math.round((ot / maxOtInDept) * 100);
              const badge = getRoleGroupBadge(
                n.roleGroup,
                n.lockId,
                n.uotPairId,
                n.otcLightOnly,
                isFreeMode
              );
              const barColor =
                n.roleGroup === 'OTC'
                  ? 'bg-emerald-500'
                  : n.roleGroup === 'SOT'
                    ? 'bg-orange-500'
                    : 'bg-teal-500';
              return (
                <div key={n.id} className="flex items-center gap-2 text-xs">
                  <div className="w-7 text-right text-slate-400 shrink-0">#{n.id}</div>
                  <div className="w-28 truncate font-medium text-slate-700 shrink-0">
                    {n.shortName}
                  </div>
                  <span
                    className={`w-20 text-center px-1.5 py-0.5 rounded border text-[10px] shrink-0 ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                  <div className="flex-1 bg-slate-100 rounded-full h-3 overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full transition-all ${barColor}`}
                    />
                  </div>
                  <div className="w-10 text-right font-bold text-slate-700 shrink-0">
                    {ot} เวร
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Validation Warnings List */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-slate-800">
                รายการตรวจสอบกฎและข้อสังเกต
              </h3>
            </div>
            <span className="text-xs text-slate-500">{warnings.length} รายการ</span>
          </div>

          <div className="p-4 space-y-2 max-h-[48vh] overflow-auto custom-scrollbar flex-1">
            {warnings.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-emerald-600">
                <CheckCircle2 className="w-10 h-10 mb-2 opacity-80" />
                <div className="font-semibold text-sm">
                  ไม่พบข้อขัดแย้งหรือเวรขาด
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  อัตรากำลังครบทุกวันและไม่มีเวรดึกชนเช้าวันหยุด
                </div>
              </div>
            ) : (
              warnings.map((w) => {
                const style =
                  w.severity === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : w.severity === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-sky-50 border-sky-200 text-sky-800';
                const Icon =
                  w.severity === 'error'
                    ? AlertCircle
                    : w.severity === 'warning'
                      ? AlertTriangle
                      : Info;
                return (
                  <div
                    key={w.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs ${style}`}
                  >
                    <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{w.message}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Multi-Month Cumulative Fairness Panel */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarRange className="w-4 h-4 text-teal-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                สรุปยอดสะสมข้ามเดือน (Multi-Month Fairness)
              </h3>
              <p className="text-[11px] text-slate-500">
                รวมข้อมูล {multiMonthData.monthCount} เดือนที่จัดไว้แล้ว ({multiMonthData.rangeLabel})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-semibold">
              {isFreeMode ? 'OT สะสม (เวรหลัก)' : 'OT สะสม (กลุ่มล็อค)'}: {multiMonthData.lockTotalMin}–{multiMonthData.lockTotalMax} เวร
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 font-semibold">
              {isFreeMode ? 'วันหยุดสะสม (เวรหลัก)' : 'วันหยุดสะสม (กลุ่มล็อค)'}: {multiMonthData.lockHolidayMin}–{multiMonthData.lockHolidayMax} เวร
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
              {isFreeMode ? 'เทศกาลสะสม (เวรหลัก)' : 'เทศกาลสะสม (กลุ่มล็อค)'}: {multiMonthData.lockFestivalMin}–{multiMonthData.lockFestivalMax} เวร
            </span>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'total' | 'holiday' | 'festival' | 'night' | 'id'
                )
              }
              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
            >
              <option value="festival">เรียงตามวันหยุดเทศกาลสะสม</option>
              <option value="holiday">เรียงตามวันหยุดสะสม</option>
              <option value="total">เรียงตาม OT สะสมรวม</option>
              <option value="night">เรียงตามเวรดึกสะสม</option>
              <option value="id">เรียงตามลำดับ (#)</option>
            </select>
          </div>
        </div>

        <div className="overflow-auto max-h-[45vh] custom-scrollbar">
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700">
              <tr>
                <th className="border-b border-r border-slate-200 px-2 py-2 text-center w-12">
                  #
                </th>
                <th className="border-b border-r border-slate-200 px-3 py-2 text-left">
                  ชื่อ - นามสกุล
                </th>
                <th className="border-b border-r border-slate-200 px-2 py-2 text-center">
                  {isFreeMode ? 'กลุ่มงาน' : 'กลุ่ม/ล็อค'}
                </th>
                <th className="border-b border-r border-slate-200 px-3 py-2 text-center">
                  OT สะสมรวม
                </th>
                <th className="border-b border-r border-slate-200 px-3 py-2 text-center">
                  เวรวันหยุดสะสม
                </th>
                <th className="border-b border-r border-slate-200 px-3 py-2 text-center">
                  เทศกาลสะสม ★
                </th>
                <th className="border-b border-r border-slate-200 px-3 py-2 text-center">
                  เวรดึกสะสม
                </th>
                <th className="border-b border-r border-slate-200 px-3 py-2 text-center">
                  งบประมาณสะสม (บ.)
                </th>
                <th className="border-b border-slate-200 px-3 py-2 text-center">
                  เฉลี่ย / เดือน
                </th>
              </tr>
            </thead>
            <tbody>
              {multiMonthData.rows.map((r) => {
                const badge = getRoleGroupBadge(
                  r.nurse.roleGroup,
                  r.nurse.lockId,
                  r.nurse.uotPairId,
                  r.nurse.otcLightOnly,
                  isFreeMode
                );
                return (
                  <tr key={r.nurse.id} className="hover:bg-slate-50">
                    <td className="border-b border-r border-slate-200 px-2 py-1.5 text-center text-slate-500">
                      {r.nurse.id}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-1.5 font-medium text-slate-800">
                      {r.nurse.name}
                    </td>
                    <td className="border-b border-r border-slate-200 px-2 py-1.5 text-center">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-1.5 text-center font-bold text-slate-800">
                      {r.totalOt}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-1.5 text-center font-semibold text-rose-700">
                      {r.holidayOt}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-1.5 text-center font-semibold text-amber-700">
                      {r.festivalOt}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-1.5 text-center font-semibold text-violet-700">
                      {r.nightOt}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-1.5 text-center font-semibold text-emerald-700">
                      {r.totalBaht.toLocaleString()}
                    </td>
                    <td className="border-b border-slate-200 px-3 py-1.5 text-center text-slate-600">
                      {r.avgPerMonth.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
