import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import {
  type CoreRulesConfig,
  type CustomRule,
  DEFAULT_CORE_RULES,
  type LeaveRequest,
  type LockTransfer,
  type MonthSchedule,
  type Nurse,
} from '../types';

export interface DatabasePayload {
  version: number;
  exportedAt: string;
  nurses: Nurse[];
  leaves: LeaveRequest[];
  transfers: LockTransfer[];
  rulesConfig: CoreRulesConfig;
  customRules: CustomRule[];
  schedules: Record<string, MonthSchedule>;
  yearBE: number;
  month: number;
}

export const DB_SHEET_NAME = '_DB';
export const DB_CHUNK_SIZE = 30000;

export function exportJsonDatabase(payload: DatabasePayload): void {
  const mm = String(payload.month).padStart(2, '0');
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  saveAs(blob, `ฐานข้อมูลเวรพยาบาล_OR_${mm}_${payload.yearBE}.json`);
}

function normalizePayload(raw: unknown): Partial<DatabasePayload> {
  if (!raw || typeof raw !== 'object') {
    throw new Error('โครงสร้างข้อมูลไม่ถูกต้อง');
  }
  const obj = raw as Partial<DatabasePayload>;
  if (!Array.isArray(obj.nurses) || obj.nurses.length === 0) {
    throw new Error('ไม่พบข้อมูลรายชื่อพยาบาลในไฟล์นี้');
  }
  if (!obj.schedules || typeof obj.schedules !== 'object') {
    throw new Error('ไม่พบข้อมูลตารางเวรในไฟล์นี้');
  }

  return {
    version: obj.version ?? 1,
    exportedAt: obj.exportedAt ?? new Date().toISOString(),
    nurses: obj.nurses,
    leaves: Array.isArray(obj.leaves) ? obj.leaves : [],
    transfers: Array.isArray(obj.transfers) ? obj.transfers : [],
    rulesConfig: {
      ...DEFAULT_CORE_RULES,
      ...(obj.rulesConfig ?? {}),
      otRates: {
        ...DEFAULT_CORE_RULES.otRates,
        ...(obj.rulesConfig?.otRates ?? {}),
      },
    },
    customRules: Array.isArray(obj.customRules) ? obj.customRules : [],
    schedules: obj.schedules,
    yearBE: typeof obj.yearBE === 'number' ? obj.yearBE : 2569,
    month: typeof obj.month === 'number' ? obj.month : 12,
  };
}

export async function importDatabaseFromFile(
  file: File
): Promise<{ payload: Partial<DatabasePayload>; sourceType: 'excel-db' | 'json' }> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.json') || lower.endsWith('.txt')) {
    const text = await file.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('ไม่สามารถอ่านไฟล์ JSON/Text ได้ กรุณาตรวจสอบรูปแบบไฟล์');
    }
    return { payload: normalizePayload(parsed), sourceType: 'json' };
  }

  if (lower.endsWith('.xlsx')) {
    const buffer = await file.arrayBuffer();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const dbSheet = wb.getWorksheet(DB_SHEET_NAME);
    if (!dbSheet) {
      throw new Error(
        'ไม่พบฐานข้อมูล (_DB) ในไฟล์ Excel นี้ — กรุณาเลือกไฟล์ Excel ที่ Export จากระบบนี้ หรือไฟล์สำรอง .json'
      );
    }

    const chunks: string[] = [];
    for (let r = 2; r <= dbSheet.rowCount; r++) {
      const val = dbSheet.getRow(r).getCell(1).value;
      if (typeof val === 'string' && val.length > 0) {
        chunks.push(val);
      } else if (val && typeof val === 'object' && 'richText' in val) {
        const rt = (val as { richText: { text: string }[] }).richText;
        chunks.push(rt.map((t) => t.text).join(''));
      }
    }

    if (chunks.length === 0) {
      throw new Error('ข้อมูลในชีต _DB ว่างเปล่า');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(chunks.join(''));
    } catch {
      throw new Error('ข้อมูลฐานข้อมูลในไฟล์ Excel เสียหายหรือไม่สมบูรณ์');
    }
    return { payload: normalizePayload(parsed), sourceType: 'excel-db' };
  }

  throw new Error('รองรับเฉพาะไฟล์ .xlsx (ที่ Export จากระบบ) หรือไฟล์ .json / .txt');
}
