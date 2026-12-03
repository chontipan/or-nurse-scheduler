import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { getDaysInMonth, getWeekdayIndex } from '../data/initialData';
import {
  type MonthSchedule,
  type Nurse,
  type ShiftCode,
  THAI_MONTHS,
  THAI_WEEKDAYS,
  isOtShift,
} from '../types';
import {
  DB_CHUNK_SIZE,
  DB_SHEET_NAME,
  type DatabasePayload,
} from './fileDatabase';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF94A3B8' } },
  left: { style: 'thin', color: { argb: 'FF94A3B8' } },
  bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
  right: { style: 'thin', color: { argb: 'FF94A3B8' } },
};

function getShiftFillColor(code: ShiftCode | undefined): string | null {
  if (!code || code === 'ช') return null;
  if (code === '0') return 'FFF1F5F9';
  if (code === 'ลา') return 'FFFEE2E2';
  if (code === 'ชOT') return 'FFDBEAFE';
  if (code === 'บOT' || code === 'ช/บOT') return 'FFFEF3C7';
  if (code === 'ดOT' || code === 'ช/ดOT') return 'FFEDE9FE';
  if (code === 'OTc' || code === 'ชOTc') return 'FFD1FAE5';
  if (code === 'ช/บUOT') return 'FFFCE7F3';
  if (code === 'ชSOT' || code === 'บSOT' || code === 'ช/บSOT') return 'FFFFEDD5';
  return null;
}

function buildWorksheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  tabColorArgb: string,
  titlePrefix: string,
  schedule: MonthSchedule,
  nurses: Nurse[],
  mode: 'standard' | 'plan' | 'actual'
) {
  const ws = wb.addWorksheet(sheetName, {
    properties: { tabColor: { argb: tabColorArgb } },
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const daysInMonth = getDaysInMonth(schedule.yearBE, schedule.month);
  const holidaySet = new Set(schedule.holidays);
  const monthLabel = `${THAI_MONTHS[schedule.month - 1]} ${schedule.yearBE}`;
  const totalDayCols = daysInMonth;
  const otColIdx = 4 + totalDayCols;
  const otHoursColIdx = mode === 'actual' ? otColIdx + 1 : null;
  const lastColIdx = otHoursColIdx ?? otColIdx;

  // Column widths
  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 28;
  ws.getColumn(3).width = 26;
  for (let d = 1; d <= totalDayCols; d++) {
    ws.getColumn(3 + d).width = 6.2;
  }
  ws.getColumn(otColIdx).width = 7;
  if (otHoursColIdx) {
    ws.getColumn(otHoursColIdx).width = 8;
  }

  // Row 1: แบบ คต.2
  const r1 = ws.getRow(1);
  r1.getCell(lastColIdx).value = 'แบบ คต.2';
  r1.getCell(lastColIdx).font = { name: 'TH SarabunPSK', size: 14, bold: true };
  r1.getCell(lastColIdx).alignment = { horizontal: 'right' };

  // Row 2: Title + Holiday count
  const r2 = ws.getRow(2);
  r2.getCell(1).value = `${titlePrefix} ประจำเดือน ${monthLabel}`;
  r2.getCell(1).font = { name: 'TH SarabunPSK', size: 16, bold: true };
  r2.getCell(lastColIdx - 2).value = `หยุด ${schedule.holidays.length} วัน`;
  r2.getCell(lastColIdx - 2).font = { name: 'TH SarabunPSK', size: 14, bold: true };

  // Row 3: Header (ลำดับ, ชื่อ - นามสกุล, ตำแหน่ง, 1..N, OT เวร, [OT ชม.])
  const r3 = ws.getRow(3);
  r3.height = 22;
  r3.getCell(1).value = 'ลำดับ';
  r3.getCell(2).value = 'ชื่อ - นามสกุล';
  r3.getCell(3).value = 'ตำแหน่ง';
  for (let d = 1; d <= totalDayCols; d++) {
    r3.getCell(3 + d).value = d;
  }
  r3.getCell(otColIdx).value = 'OT เวร';
  if (otHoursColIdx) {
    r3.getCell(otHoursColIdx).value = 'OT ชม.';
  }

  // Row 4: Weekdays
  const r4 = ws.getRow(4);
  r4.height = 20;
  ws.mergeCells(3, 1, 4, 1);
  ws.mergeCells(3, 2, 4, 2);
  ws.mergeCells(3, 3, 4, 3);
  for (let d = 1; d <= totalDayCols; d++) {
    const dow = getWeekdayIndex(schedule.yearBE, schedule.month, d);
    r4.getCell(3 + d).value = THAI_WEEKDAYS[dow];
  }

  // Style header rows 3-4
  for (let rowIdx = 3; rowIdx <= 4; rowIdx++) {
    const row = ws.getRow(rowIdx);
    for (let c = 1; c <= lastColIdx; c++) {
      const cell = row.getCell(c);
      const dayNum = c - 3;
      const isHol = dayNum >= 1 && dayNum <= totalDayCols && holidaySet.has(dayNum);
      cell.font = { name: 'TH SarabunPSK', size: 13, bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = THIN_BORDER;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isHol ? 'FFFEE2E2' : 'FFE2E8F0' },
      };
    }
  }

  // Nurse rows
  nurses.forEach((nurse, idx) => {
    const rIdx = 5 + idx;
    const row = ws.getRow(rIdx);
    row.height = 19;

    row.getCell(1).value = nurse.id;
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(2).value = nurse.name;
    row.getCell(2).alignment = { horizontal: 'left', vertical: 'middle' };
    row.getCell(3).value = nurse.position;
    row.getCell(3).alignment = { horizontal: 'left', vertical: 'middle' };

    for (let c = 1; c <= 3; c++) {
      row.getCell(c).font = { name: 'TH SarabunPSK', size: 13 };
      row.getCell(c).border = THIN_BORDER;
    }

    let otCount = 0;
    for (let d = 1; d <= totalDayCols; d++) {
      const cell = row.getCell(3 + d);
      const isHol = holidaySet.has(d);
      let code: ShiftCode;

      if (mode === 'standard') {
        code = isHol ? '0' : 'ช';
      } else if (mode === 'actual') {
        const sourceGrid = schedule.actualGrid ?? schedule.grid;
        code = sourceGrid[nurse.id]?.[d] ?? (isHol ? '0' : 'ช');
      } else {
        code = schedule.grid[nurse.id]?.[d] ?? (isHol ? '0' : 'ช');
      }

      if (isOtShift(code)) {
        otCount++;
      }

      cell.value = code === '0' ? 0 : code;
      cell.font = {
        name: 'TH SarabunPSK',
        size: 12,
        bold: isOtShift(code),
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = THIN_BORDER;

      const fillHex = getShiftFillColor(code);
      if (fillHex) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: fillHex },
        };
      }
    }

    const otCell = row.getCell(otColIdx);
    otCell.value = mode === 'standard' ? '-' : otCount > 0 ? otCount : '-';
    otCell.font = { name: 'TH SarabunPSK', size: 13, bold: true };
    otCell.alignment = { horizontal: 'center', vertical: 'middle' };
    otCell.border = THIN_BORDER;

    if (otHoursColIdx) {
      const hrCell = row.getCell(otHoursColIdx);
      hrCell.value = otCount > 0 ? otCount * 8 : '-';
      hrCell.font = { name: 'TH SarabunPSK', size: 13 };
      hrCell.alignment = { horizontal: 'center', vertical: 'middle' };
      hrCell.border = THIN_BORDER;
    }
  });

  // Footer notes (หมายเหตุ)
  const noteStart = 5 + nurses.length + 1;
  const notes = [
    'หมายเหตุ: 1. ชOT บOT ดOT = เวรให้บริการ ที่มีเวรเดียว คือ เวรเช้า (08.00 น. - 16.00 น.) หรือเวรบ่าย (16.00 น. - 24.00 น.) หรือเวรดึก (24.00 น. - 08.00 น. ของวันถัดไป) เวร OR วันหยุด ชOT บOT ดOT',
    '2. ช/บOT ช/ดOT = เวรให้บริการ ที่มีสองเวรติดกัน คือเวรบ่าย (16.00 น. - 24.00 น.) และเวรดึก (24.00 น. - 08.00 น. ของวันถัดไป) เวร OR วันราชการ ช/บOT ช/ดOT และเวรเฉพาะผ่าตัดยุ่งยากซับซ้อน ช/บOTs',
    '3. OTc = เวรให้บริการที่มี 3 เวร คือ เวรเช้า (08.00 น. - 16.00 น.) เวรบ่าย (16.00 น. - 24.00 น.) และเวรดึก (24.00 น. - 08.00 น. ของวันถัดไป) และวันราชการ (ชOTc)',
  ];

  notes.forEach((text, i) => {
    const r = ws.getRow(noteStart + i);
    r.getCell(2).value = text;
    r.getCell(2).font = { name: 'TH SarabunPSK', size: 12 };
  });

  // Signature lines
  const sigRow = ws.getRow(noteStart + 5);
  sigRow.getCell(2).value = 'ลงชื่อ..............................................ผู้จัดเวร';
  sigRow.getCell(Math.floor(lastColIdx / 2)).value =
    'ลงชื่อ..............................................ผู้ตรวจสอบ';
  sigRow.getCell(lastColIdx - 6).value =
    'ลงชื่อ..............................................ผู้อนุมัติ';
  for (const col of [2, Math.floor(lastColIdx / 2), lastColIdx - 6]) {
    sigRow.getCell(col).font = { name: 'TH SarabunPSK', size: 13 };
  }

  // Form code
  const formRow = ws.getRow(noteStart + 7);
  formRow.getCell(lastColIdx - 3).value = 'FM-10000-427  Rev.0 25/04/68';
  formRow.getCell(lastColIdx - 3).font = { name: 'TH SarabunPSK', size: 11, italic: true };

  ws.views = [{ state: 'frozen', xSplit: 3, ySplit: 4 }];
}

export async function exportScheduleToExcel(
  schedule: MonthSchedule,
  nurses: Nurse[],
  fullDbPayload?: DatabasePayload
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ระบบจัดเวรพยาบาลห้องผ่าตัด โรงพยาบาลลำปาง';
  wb.created = new Date();

  const mm = String(schedule.month).padStart(2, '0');
  const yy = String(schedule.yearBE).slice(-2);

  buildWorksheet(
    wb,
    'มาตรฐาน พยาบาล',
    'FFFFFF00',
    'ตารางเวรการปฏิบัติงานมาตรฐาน พยาบาล กลุ่มการพยาบาลห้องผ่าตัด',
    schedule,
    nurses,
    'standard'
  );

  buildWorksheet(
    wb,
    `พยาบาล ${mm}.${yy}`,
    'FFD946EF',
    'ตารางเวรการปฏิบัติงาน พยาบาล กลุ่มการพยาบาลห้องผ่าตัด',
    schedule,
    nurses,
    'plan'
  );

  buildWorksheet(
    wb,
    'จริง พยาบาล',
    'FF38BDF8',
    'ตารางเวรการปฏิบัติงานนอกเวลาราชการ พยาบาล กลุ่มการพยาบาลห้องผ่าตัด ปฏิบัติงานจริง',
    schedule,
    nurses,
    'actual'
  );

  if (fullDbPayload) {
    const dbSheet = wb.addWorksheet(DB_SHEET_NAME, {
      state: 'hidden',
      properties: { tabColor: { argb: 'FF94A3B8' } },
    });
    dbSheet.getRow(1).getCell(1).value =
      'OR_NURSE_SCHEDULER_DB_V1 (Do not edit manually)';
    const json = JSON.stringify(fullDbPayload);
    let rowIdx = 2;
    for (let i = 0; i < json.length; i += DB_CHUNK_SIZE) {
      dbSheet.getRow(rowIdx).getCell(1).value = json.slice(i, i + DB_CHUNK_SIZE);
      rowIdx++;
    }
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  saveAs(blob, `ตารางเวรพยาบาล_OR_แบบคต2_${mm}_${schedule.yearBE}.xlsx`);
}
