import React, { useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Info,
} from 'lucide-react';
import type { MonthSchedule, Nurse, ValidationWarning } from '../types';
import { computeNurseStats } from '../engine/validator';
import { getRoleGroupBadge } from '../utils/shiftStyles';

interface AnalyticsPanelProps {
  schedule: MonthSchedule;
  nurses: Nurse[];
  warnings: ValidationWarning[];
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({
  schedule,
  nurses,
  warnings,
}) => {
  const stats = useMemo(() => computeNurseStats(schedule, nurses), [schedule, nurses]);

  const summary = useMemo(() => {
    const otNurses = nurses.filter((n) => n.active && n.roleGroup !== 'NO_OT');
    const lockNurses = nurses.filter((n) => n.active && n.roleGroup === 'LOCK');
    const totalOt = Object.values(stats).reduce((acc, s) => acc + s.otCount, 0);
    const avgOt = otNurses.length > 0 ? totalOt / otNurses.length : 0;
    const lockOts = lockNurses.map((n) => stats[n.id]?.otCount ?? 0);
    const lockMin = lockOts.length > 0 ? Math.min(...lockOts) : 0;
    const lockMax = lockOts.length > 0 ? Math.max(...lockOts) : 0;
    const errorCount = warnings.filter((w) => w.severity === 'error').length;
    return {
      totalOt,
      otNurseCount: otNurses.length,
      avgOt,
      lockMin,
      lockMax,
      errorCount,
    };
  }, [nurses, stats, warnings]);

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

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs text-slate-500">จำนวนเวร OT รวมทั้งแผนก</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">
            {summary.totalOt} <span className="text-sm font-normal text-slate-500">เวร</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            คิดเป็น {(summary.totalOt * 8).toLocaleString()} ชั่วโมง OT
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs text-slate-500">ค่าเฉลี่ยต่อคน (ผู้ขึ้น OT)</div>
          <div className="text-2xl font-bold text-teal-700 mt-1">
            {summary.avgOt.toFixed(1)}{' '}
            <span className="text-sm font-normal text-slate-500">เวร/คน</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            พยาบาลที่ขึ้น OT {summary.otNurseCount} คน
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs text-slate-500">ช่วงเวรกลุ่ม 21 ล็อค (63 คน)</div>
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
              ภาระงานเวร OT รายบุคคล (เรียงจากมากไปน้อย)
            </h3>
          </div>
          <div className="p-4 space-y-2 max-h-[56vh] overflow-auto custom-scrollbar">
            {sortedForChart.map((n) => {
              const s = stats[n.id];
              const ot = s?.otCount ?? 0;
              const pct = Math.round((ot / maxOtInDept) * 100);
              const badge = getRoleGroupBadge(
                n.roleGroup,
                n.lockId,
                n.uotPairId,
                n.otcLightOnly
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

          <div className="p-4 space-y-2 max-h-[56vh] overflow-auto custom-scrollbar flex-1">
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
    </div>
  );
};
