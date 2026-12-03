import React, { useMemo } from 'react';
import { BookOpen } from 'lucide-react';
import { getDaysInMonth, getWeekdayIndex } from '../data/initialData';
import { type MonthSchedule, type Nurse, THAI_WEEKDAYS } from '../types';

interface LockBookViewProps {
  schedule: MonthSchedule;
  nurses: Nurse[];
  isFreeMode?: boolean;
}

export const LockBookView: React.FC<LockBookViewProps> = ({
  schedule,
  nurses,
  isFreeMode = false,
}) => {
  const daysInMonth = getDaysInMonth(schedule.yearBE, schedule.month);
  const holidaySet = useMemo(() => new Set(schedule.holidays), [schedule.holidays]);

  const rows = useMemo(() => {
    return Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
      const morning: Nurse[] = [];
      const afternoon: Nurse[] = [];
      const night: Nurse[] = [];
      const otc: Nurse[] = [];
      const uot: Nurse[] = [];
      const sot: Nurse[] = [];

      for (const n of nurses) {
        const code = schedule.grid[n.id]?.[day];
        if (!code) continue;
        if (code === 'ชOT') morning.push(n);
        else if (code === 'บOT' || code === 'ช/บOT') afternoon.push(n);
        else if (code === 'ดOT' || code === 'ช/ดOT') night.push(n);
        else if (code === 'OTc' || code === 'ชOTc') otc.push(n);
        else if (code === 'ช/บUOT') uot.push(n);
        else if (code === 'ชSOT' || code === 'บSOT' || code === 'ช/บSOT') sot.push(n);
      }

      return {
        day,
        isHoliday: holidaySet.has(day),
        dow: THAI_WEEKDAYS[getWeekdayIndex(schedule.yearBE, schedule.month, day)],
        morning,
        afternoon,
        night,
        otc,
        uot,
        sot,
      };
    });
  }, [daysInMonth, holidaySet, nurses, schedule]);

  const renderNurseChips = (list: Nurse[], badgeBg: string) => {
    if (list.length === 0) {
      return <span className="text-slate-300">-</span>;
    }
    return (
      <div className="flex flex-wrap gap-1">
        {list.map((n) => (
          <span
            key={n.id}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium ${badgeBg}`}
          >
            {!isFreeMode && n.lockId && (
              <span className="text-[10px] opacity-70 font-bold">L{n.lockId}</span>
            )}
            <span>{n.shortName}</span>
          </span>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-teal-600" />
          <h2 className="text-sm font-bold text-slate-800">
            {isFreeMode
              ? 'สรุปอัตรากำลังรายวัน (เช้า OT / บ่าย OT / ดึก OT / OTc / UOT / SOT)'
              : 'มุมมองสมุดล็อคทีมรายวัน (เหมือนสมุดจดมือ)'}
          </h2>
        </div>
        <div className="text-xs text-slate-500">
          {isFreeMode ? (
            'โหมดจัดอิสระรายบุคคล (ไม่ใช้ล็อค) · เรียงตามกลุ่มเวรในแต่ละวัน'
          ) : (
            <>
              เริ่มหมุนเวียนจาก <span className="font-semibold text-teal-700">ล็อค {schedule.startLockId}</span> · แสดงเลขล็อคหน้าชื่อ (L1–L21)
            </>
          )}
        </div>
      </div>

      <div className="overflow-auto max-h-[70vh] custom-scrollbar">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700">
            <tr>
              <th className="border-b border-r border-slate-200 px-3 py-2.5 text-center w-20">
                วันที่
              </th>
              <th className="border-b border-r border-slate-200 px-3 py-2.5 text-left min-w-[200px]">
                เวรเช้าวันหยุด (ชOT)
              </th>
              <th className="border-b border-r border-slate-200 px-3 py-2.5 text-left min-w-[220px]">
                เวรบ่าย (ช/บOT, บOT)
              </th>
              <th className="border-b border-r border-slate-200 px-3 py-2.5 text-left min-w-[200px]">
                เวรดึก (ช/ดOT, ดOT)
              </th>
              <th className="border-b border-slate-200 px-3 py-2.5 text-left min-w-[260px]">
                เวร OTc / คู่ UOT / SOT
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.day}
                className={r.isHoliday ? 'bg-rose-50/40' : 'bg-white hover:bg-slate-50'}
              >
                <td
                  className={`border-b border-r border-slate-200 px-3 py-2 text-center font-semibold ${
                    r.isHoliday ? 'text-rose-700 bg-rose-100/50' : 'text-slate-700'
                  }`}
                >
                  <div>{r.day}</div>
                  <div className="text-[10px] font-normal opacity-75">{r.dow}</div>
                </td>
                <td className="border-b border-r border-slate-200 px-3 py-2 align-top">
                  {r.isHoliday ? (
                    renderNurseChips(r.morning, 'bg-sky-100 text-sky-800')
                  ) : (
                    <span className="text-slate-300 text-[11px]">วันราชการ</span>
                  )}
                </td>
                <td className="border-b border-r border-slate-200 px-3 py-2 align-top">
                  {renderNurseChips(r.afternoon, 'bg-amber-100 text-amber-800')}
                </td>
                <td className="border-b border-r border-slate-200 px-3 py-2 align-top">
                  {renderNurseChips(r.night, 'bg-violet-100 text-violet-800')}
                </td>
                <td className="border-b border-slate-200 px-3 py-2 align-top space-y-1">
                  {r.otc.length > 0 && (
                    <div className="flex items-start gap-1.5">
                      <span className="text-[10px] font-bold text-emerald-700 w-8 shrink-0 pt-0.5">
                        OTc:
                      </span>
                      {renderNurseChips(r.otc, 'bg-emerald-100 text-emerald-800')}
                    </div>
                  )}
                  {r.uot.length > 0 && (
                    <div className="flex items-start gap-1.5">
                      <span className="text-[10px] font-bold text-pink-700 w-8 shrink-0 pt-0.5">
                        UOT:
                      </span>
                      {renderNurseChips(r.uot, 'bg-pink-100 text-pink-800')}
                    </div>
                  )}
                  {r.sot.length > 0 && (
                    <div className="flex items-start gap-1.5">
                      <span className="text-[10px] font-bold text-orange-700 w-8 shrink-0 pt-0.5">
                        SOT:
                      </span>
                      {renderNurseChips(r.sot, 'bg-orange-100 text-orange-800')}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
