import React, { useMemo, useState } from 'react';
import { saveAs } from 'file-saver';
import {
  Calendar,
  CalendarPlus,
  Check,
  Copy,
  X,
} from 'lucide-react';
import {
  getDaysInMonth,
  getFestivalHolidays,
  getWeekdayIndex,
} from '../data/initialData';
import {
  type CoreRulesConfig,
  type MonthSchedule,
  type Nurse,
  THAI_MONTHS,
  THAI_WEEKDAYS,
  getShiftRate,
  isOtShift,
} from '../types';
import { getShiftCellClass } from '../utils/shiftStyles';

interface PersonalCalendarModalProps {
  nurseId: number;
  nurses: Nurse[];
  schedule: MonthSchedule;
  viewMode: 'plan' | 'actual';
  rulesConfig: CoreRulesConfig;
  onSelectNurse: (id: number) => void;
  onClose: () => void;
}

export const PersonalCalendarModal: React.FC<PersonalCalendarModalProps> = ({
  nurseId,
  nurses,
  schedule,
  viewMode,
  rulesConfig,
  onSelectNurse,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const nurse = nurses.find((n) => n.id === nurseId) ?? nurses[0];
  const daysInMonth = getDaysInMonth(schedule.yearBE, schedule.month);
  const firstDow = getWeekdayIndex(schedule.yearBE, schedule.month, 1);
  const holidaySet = useMemo(() => new Set(schedule.holidays), [schedule.holidays]);
  const festivalMap = useMemo(
    () =>
      new Map(
        getFestivalHolidays(schedule.yearBE, schedule.month).map((f) => [f.day, f])
      ),
    [schedule.yearBE, schedule.month]
  );

  const activeGrid =
    viewMode === 'actual' && schedule.actualGrid ? schedule.actualGrid : schedule.grid;

  const calendarStats = useMemo(() => {
    let otCount = 0;
    let holidayOt = 0;
    let festivalOt = 0;
    let estimatedBaht = 0;
    const otList: { day: number; dow: string; code: string; fest?: string }[] = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const code = activeGrid[nurse.id]?.[d];
      if (!isOtShift(code)) continue;
      otCount++;
      if (holidaySet.has(d)) holidayOt++;
      const fest = festivalMap.get(d);
      if (fest) festivalOt++;
      estimatedBaht += getShiftRate(code, rulesConfig.otRates);
      const dow = THAI_WEEKDAYS[getWeekdayIndex(schedule.yearBE, schedule.month, d)];
      otList.push({ day: d, dow, code: code!, fest: fest?.name });
    }

    return { otCount, holidayOt, festivalOt, estimatedBaht, otList };
  }, [activeGrid, nurse.id, daysInMonth, holidaySet, festivalMap, rulesConfig.otRates, schedule.yearBE, schedule.month]);

  const handleCopyLine = async () => {
    const monthTitle = `${THAI_MONTHS[schedule.month - 1]} ${schedule.yearBE}`;
    const modeLabel = viewMode === 'actual' ? 'ปฏิบัติงานจริง' : 'แผนเวร';
    const lines = [
      `📅 ตารางเวร ${nurse.name} (${modeLabel})`,
      `เดือน ${monthTitle} · ห้องผ่าตัด รพ.ลำปาง`,
      `รวม OT ${calendarStats.otCount} เวร (ประมาณ ${calendarStats.estimatedBaht.toLocaleString()} บ.)`,
      '--------------------',
      ...(calendarStats.otList.length > 0
        ? calendarStats.otList.map(
            (item) =>
              `• วันที่ ${item.day} (${item.dow}): ${item.code}${
                item.fest ? ` ★${item.fest}` : ''
              }`
          )
        : ['• ไม่มีเวร OT ในเดือนนี้']),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadIcs = () => {
    const yearCE = schedule.yearBE - 543;
    const mm = String(schedule.month).padStart(2, '0');
    const pad2 = (n: number) => String(n).padStart(2, '0');

    const events: string[] = [];
    for (const item of calendarStats.otList) {
      const dd = pad2(item.day);
      const dateStr = `${yearCE}${mm}${dd}`;
      const nextDate = new Date(yearCE, schedule.month - 1, item.day + 1);
      const nextStr = `${nextDate.getFullYear()}${pad2(nextDate.getMonth() + 1)}${pad2(nextDate.getDate())}`;

      events.push(
        [
          'BEGIN:VEVENT',
          `UID:or-nurse-${nurse.id}-${dateStr}-${item.code}@lampang-or`,
          `DTSTAMP:${yearCE}${mm}01T000000Z`,
          `DTSTART;VALUE=DATE:${dateStr}`,
          `DTEND;VALUE=DATE:${nextStr}`,
          `SUMMARY:เวร OR: ${item.code} (${nurse.shortName})`,
          `DESCRIPTION:${nurse.name} - ${item.code}${item.fest ? ` (${item.fest})` : ''}`,
          'END:VEVENT',
        ].join('\r\n')
      );
    }

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//OR Nurse Scheduler//Lampang Hospital//TH',
      'CALSCALE:GREGORIAN',
      ...events,
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    saveAs(blob, `เวร_${nurse.shortName}_${mm}_${schedule.yearBE}.ics`);
  };

  const emptyPrefix = Array.from({ length: firstDow }, (_, i) => i);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-teal-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-800">
                ปฏิทินเวรส่วนตัว · {THAI_MONTHS[schedule.month - 1]} {schedule.yearBE}
              </h2>
              <p className="text-[11px] text-slate-500">
                โหมด: {viewMode === 'actual' ? 'ปฏิบัติงานจริง (Actual)' : 'แผนเวร (Plan)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={nurse.id}
              onChange={(e) => onSelectNurse(Number(e.target.value))}
              className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white max-w-[220px]"
            >
              {nurses.map((n) => (
                <option key={n.id} value={n.id}>
                  #{n.id} {n.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 overflow-auto space-y-3 custom-scrollbar">
          {/* Summary Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200">
              <div className="text-teal-700 text-[11px]">เวร OT เดือนนี้</div>
              <div className="text-lg font-bold text-teal-900">
                {calendarStats.otCount} เวร
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200">
              <div className="text-rose-700 text-[11px]">OT วันหยุด</div>
              <div className="text-lg font-bold text-rose-900">
                {calendarStats.holidayOt} เวร
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-amber-700 text-[11px]">OT วันเทศกาล ★</div>
              <div className="text-lg font-bold text-amber-900">
                {calendarStats.festivalOt} เวร
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-emerald-700 text-[11px]">ค่าตอบแทนประมาณ</div>
              <div className="text-lg font-bold text-emerald-900">
                {calendarStats.estimatedBaht.toLocaleString()} บ.
              </div>
            </div>
          </div>

          {/* 7-Column Calendar Grid */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="grid grid-cols-7 bg-slate-100 border-b border-slate-200 text-center text-xs font-bold text-slate-700">
              {THAI_WEEKDAYS.map((wd, i) => (
                <div
                  key={wd}
                  className={`py-2 ${i === 0 || i === 6 ? 'text-rose-700' : ''}`}
                >
                  {wd}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 bg-slate-200 gap-px">
              {emptyPrefix.map((i) => (
                <div key={`empty-${i}`} className="bg-slate-50 min-h-[66px]" />
              ))}
              {days.map((d) => {
                const code = activeGrid[nurse.id]?.[d];
                const isHol = holidaySet.has(d);
                const fest = festivalMap.get(d);
                return (
                  <div
                    key={d}
                    className={`min-h-[66px] p-1.5 flex flex-col justify-between ${
                      fest ? 'bg-amber-50/70' : isHol ? 'bg-rose-50/40' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`font-bold ${
                          fest
                            ? 'text-amber-800'
                            : isHol
                              ? 'text-rose-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {d}
                        {fest && <span className="ml-0.5">★</span>}
                      </span>
                      {fest && (
                        <span
                          className="text-[9px] text-amber-700 truncate max-w-[60px]"
                          title={fest.name}
                        >
                          {fest.name}
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-1 py-1 rounded text-center text-xs ${getShiftCellClass(
                        code
                      )}`}
                    >
                      {code ?? '-'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500">
            ส่งต่อตารางเวรเข้าแชท LINE หรือบันทึกแจ้งเตือนลงปฏิทินมือถือได้ทันที
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLine}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'คัดลอกแล้ว!' : 'คัดลอกสรุปเวรส่ง LINE'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadIcs}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>ลงปฏิทินมือถือ (.ics)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
