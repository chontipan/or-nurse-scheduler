import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Database,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { type ShiftCode } from '../types';
import { getShiftCellClass } from '../utils/shiftStyles';

type TargetTab = 'grid' | 'lockbook' | 'nurses' | 'rules' | 'analytics';

interface GuidePanelProps {
  onNavigateTab: (tab: TargetTab) => void;
}

const SHIFT_LEGEND: {
  code: ShiftCode;
  title: string;
  time: string;
  group: string;
}[] = [
  { code: 'ช', title: 'เวรเช้าวันราชการ (ปกติ)', time: '08.00 – 16.00 น.', group: 'ทุกคน' },
  { code: '0', title: 'วันหยุด (เสาร์-อาทิตย์ / นักขัตฤกษ์)', time: 'พักเวร', group: 'ทุกคน' },
  { code: 'ชOT', title: 'เวรเช้าวันหยุด (OT)', time: '08.00 – 16.00 น.', group: '21 ล็อค (6 คน/วัน)' },
  { code: 'บOT', title: 'เวรบ่ายวันหยุด (OT)', time: '16.00 – 24.00 น.', group: '21 ล็อค (6 คน/วัน)' },
  { code: 'ช/บOT', title: 'เช้าปกติ + ต่อ OT บ่าย (วันราชการ)', time: '08.00 – 24.00 น.', group: '21 ล็อค (6 คน/วัน)' },
  { code: 'ดOT', title: 'เวรดึกวันหยุด (OT)', time: '24.00 – 08.00 น.', group: '21 ล็อค (1 ล็อค + เสริม 2)' },
  { code: 'ช/ดOT', title: 'เช้าปกติ + ต่อ OT ดึก (วันราชการ)', time: '08.00–16.00 + 24.00–08.00 น.', group: '21 ล็อค (1 ล็อค + เสริม 2)' },
  { code: 'ชOTc', title: 'เวรให้บริการ 3 เวร / เวรตาม (วันราชการ)', time: 'ครอบคลุมทั้งวัน', group: 'กลุ่ม OTc (3+ คน/วัน)' },
  { code: 'OTc', title: 'เวรให้บริการ 3 เวร / เวรตาม (วันหยุด)', time: 'ครอบคลุมทั้งวัน', group: 'กลุ่ม OTc (3+ คน/วัน)' },
  { code: 'ช/บUOT', title: 'เวรบ่าย OT พิเศษ (จับคู่)', time: '16.00 – 24.00 น.', group: '4 คู่ UOT (วันราชการ)' },
  { code: 'ช/บSOT', title: 'เวรผ่าตัดยุ่งยากซับซ้อน (วันราชการ)', time: '08.00 – 24.00 น.', group: 'กลุ่ม SOT (1 คน/วัน)' },
  { code: 'ชSOT', title: 'เวรผ่าตัดยุ่งยากซับซ้อน เช้าวันหยุด', time: '08.00 – 16.00 น.', group: 'กลุ่ม SOT (วันหยุด 1 คน)' },
  { code: 'บSOT', title: 'เวรผ่าตัดยุ่งยากซับซ้อน บ่ายวันหยุด', time: '16.00 – 24.00 น.', group: 'กลุ่ม SOT (วันหยุด 1 คน)' },
  { code: 'ลา', title: 'วันลา / ขอหยุดล่วงหน้า', time: 'งดจัด OT อัตโนมัติ', group: 'ตามที่บันทึกในแท็บ วันลา' },
];

export const GuidePanel: React.FC<GuidePanelProps> = ({ onNavigateTab }) => {
  return (
    <div className="space-y-4">
      {/* Banner */}
      <div className="bg-gradient-to-r from-teal-700 to-emerald-600 rounded-xl p-5 text-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-medium mb-2">
              <BookOpen className="w-3.5 h-3.5" />
              คู่มือการใช้งานระบบจัดเวรพยาบาลห้องผ่าตัด (รพ.ลำปาง · แบบ คต.2)
            </div>
            <h2 className="text-lg sm:text-xl font-bold">
              ใช้งานง่ายใน 5 ขั้นตอน — จัดอัตโนมัติ เกลี่ยวันหยุด-เทศกาล และบันทึกเป็นไฟล์ Excel ใช้ต่อข้ามเดือน
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('grid')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-teal-800 text-xs font-bold hover:bg-teal-50 shadow-xs cursor-pointer"
          >
            <CalendarDays className="w-4 h-4" />
            กลับไปหน้าตารางเวร
          </button>
        </div>
      </div>

      {/* Section 1: 5-Step Monthly Workflow */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
          <Sparkles className="w-4 h-4 text-teal-600" />
          <h3 className="text-sm font-bold text-slate-800">
            1. ขั้นตอนการทำงานจริงในแต่ละเดือน
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
          {[
            {
              step: '1',
              title: 'เปิดไฟล์เดิม / เลือกเดือน',
              desc: 'ถ้าทำต่อจากเดือนก่อนหรือย้ายเครื่อง กด "เปิดไฟล์ฐานข้อมูล" เลือกไฟล์ Excel (.xlsx) หรือ .json ที่เคยเซฟไว้ สถิติเดิมจะกลับมาครบ',
              tab: null as TargetTab | null,
              btnLabel: '',
            },
            {
              step: '2',
              title: 'กรอกวันลา / ย้ายล็อค',
              desc: 'บันทึกวันลาล่วงหน้า ย้ายล็อคกลางเดือน หรือกด "+ เพิ่มพยาบาลใหม่" (ถ้ามี) ระบบจะเว้นวันลาให้อัตโนมัติ',
              tab: 'nurses' as TargetTab,
              btnLabel: 'ไปแท็บ พยาบาล & วันลา',
            },
            {
              step: '3',
              title: 'กด "จัดเดือนถัดไป ▶"',
              desc: 'หรือกด "รันต่อเนื่อง 3/6/12 เดือน" ระบบจะต่อล็อคจากเดือนก่อน เช็กรอยต่อเวรดึกสิ้นเดือน และเกลี่ยวันหยุด-เทศกาลให้เท่ากัน',
              tab: 'grid' as TargetTab,
              btnLabel: 'ดูที่หน้าตารางเวร',
            },
            {
              step: '4',
              title: 'ตรวจกฎ & แลกเวร',
              desc: 'ดูกราฟสมดุลและงบประมาณ OT หากมีคนแลกเวรจริงระหว่างเดือน ให้สลับไปโหมด "ปฏิบัติงานจริง (Actual)" แล้วคลิกช่องเพื่อแลกเวร 1 คลิก',
              tab: 'analytics' as TargetTab,
              btnLabel: 'ไปแท็บ สรุป & ตรวจกฎ',
            },
            {
              step: '5',
              title: 'บันทึก Excel & ส่ง LINE',
              desc: 'กด "บันทึก Excel (คต.2)" จะได้ไฟล์ 3 แท็บสี (มาตรฐาน/แผน/จริง) พร้อมฐานข้อมูลในตัว และใช้ "ดูเวรส่วนตัว" ส่ง LINE หรือ .ics ให้ทีม',
              tab: 'lockbook' as TargetTab,
              btnLabel: 'ดูมุมมองสมุดล็อค',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex flex-col justify-between gap-2.5"
            >
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="w-6 h-6 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center text-xs shrink-0">
                    {item.step}
                  </span>
                  <div className="font-bold text-slate-800">{item.title}</div>
                </div>
                <p className="text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
              {item.tab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab(item.tab!)}
                  className="inline-flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-teal-700 font-semibold hover:bg-teal-50 cursor-pointer"
                >
                  <span>{item.btnLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Shift Codes & Colors */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-800">
              2. ความหมายรหัสเวรและสัญลักษณ์สีในตาราง
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-semibold">
            <span>★</span>
            <span>หัวตารางสีเหลืองอำพัน = วันหยุดเทศกาล/นักขัตฤกษ์ (ระบบเกลี่ยให้เท่ากันข้ามปี)</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
          {SHIFT_LEGEND.map((item) => (
            <div
              key={item.code}
              className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 bg-slate-50/40"
            >
              <span
                className={`w-16 h-8 rounded-md border border-slate-200 flex items-center justify-center text-xs shrink-0 ${getShiftCellClass(
                  item.code
                )}`}
              >
                {item.code}
              </span>
              <div className="min-w-0">
                <div className="font-semibold text-slate-800 truncate">{item.title}</div>
                <div className="text-[11px] text-slate-500">
                  {item.time} · {item.group}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 3 & 4: File Database + FAQ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Section 3: File Database */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Database className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-800">
              3. วิธีเก็บข้อมูลข้ามเครื่อง (ไม่ต้องพึ่งเบราว์เซอร์อย่างเดียว)
            </h3>
          </div>

          <div className="space-y-2.5 text-xs text-slate-700">
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5">
              <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-emerald-900">
                  แบบที่ 1: ใช้ไฟล์ Excel (แบบ คต.2) เป็นฐานข้อมูลในตัว (แนะนำ)
                </div>
                <p className="mt-1 leading-relaxed text-emerald-900/90">
                  ทุกครั้งที่กด <strong>บันทึก Excel (คต.2)</strong> ระบบจะสร้างไฟล์ตารางส่งตรวจ 3 แท็บสี
                  พร้อมฝังชีตซ่อนชื่อ <code>_DB</code> เก็บรายชื่อ วันลา กฎ และสถิติย้อนหลังทุกเดือนไว้ในไฟล์เดียวกัน
                  เดือนหน้าหรือย้ายเครื่องแค่กด <strong>เปิดไฟล์ฐานข้อมูล</strong> แล้วเลือกไฟล์ Excel นี้ก็ทำต่อได้ทันที
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5">
              <FileText className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-800">
                  แบบที่ 2: ไฟล์ข้อความสำรองข้อมูล (<code>.json</code>)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600">
                  กดปุ่ม <strong>.json</strong> เพื่อเซฟไฟล์ข้อความขนาดเล็กไว้ในโฟลเดอร์ Google Drive / LINE / Flash Drive
                  และเปิดกลับมาด้วยปุ่ม <strong>เปิดไฟล์ฐานข้อมูล</strong> ได้เช่นกัน
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-indigo-50/70 border border-indigo-200 flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-indigo-900">
                  แบบที่ 3: บันทึกอัตโนมัติในเบราว์เซอร์ (<code>localStorage</code>)
                </div>
                <p className="mt-1 leading-relaxed text-indigo-900/80">
                  ระหว่างทำงานบนเครื่องเดิม ระบบเซฟให้อัตโนมัติทุกคลิก ปิดแท็บแล้วเปิดใหม่ข้อมูลไม่หาย
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: FAQ & Shortcuts */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <HelpCircle className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-800">
              4. คำถามที่พบบ่อย (FAQ) & ปุ่มลัดตั้งค่า
            </h3>
          </div>

          <div className="space-y-2.5 text-xs">
            {[
              {
                q: 'จะเพิ่มกฎเฉพาะ เช่น ห้ามพยาบาลบางคนขึ้นเวรดึก หรือจำกัด OT สูงสุดทำยังไง?',
                a: 'ไปที่แท็บ "ตั้งค่ากฎ" → ฝั่งขวา "เพิ่มกฎใหม่ด้วยตนเอง" เลือกประเภทกฎและชื่อพยาบาล แล้วกดเพิ่ม จากนั้นกด "จัดเวรใหม่ตามกฎนี้"',
                tab: 'rules' as TargetTab,
                btn: 'เปิดหน้า ตั้งค่ากฎ',
              },
              {
                q: 'ถ้าหลังประกาศเวรแล้ว มีพยาบาลขอแลกเวรหรือลาป่วยกะทันหัน ต้องแก้ตรงไหน?',
                a: 'ในหน้า "ตารางเวร" ให้สลับปุ่มด้านบนซ้ายจาก "แผนเวร (Plan)" เป็น "ปฏิบัติงานจริง (Actual)" แล้วคลิกช่องเวรเพื่อแก้ไขหรือแลกเวร แผนเดิมจะไม่ถูกทับ และตอน Export Excel แท็บ "จริง พยาบาล" จะอัปเดตให้ตรงตามจริง',
                tab: 'grid' as TargetTab,
                btn: 'ไปที่ ตารางเวร',
              },
              {
                q: 'ทำไมบางเดือนวันหยุดของแต่ละคนยังเหลื่อมกันเล็กน้อย?',
                a: 'เนื่องจากบางคนอยู่ใน 4 คู่เวรบ่ายพิเศษ (ช/บUOT) ซึ่งได้ OT เพิ่มเดือนละ 4–5 เวร แต่ระบบได้เกลี่ยเวรวันหยุดและวันเทศกาลสะสมข้ามเดือนให้แล้ว ดูยอดสะสมรายปีได้ที่แท็บ "สรุปภาระงาน & ตรวจกฎ"',
                tab: 'analytics' as TargetTab,
                btn: 'ดูสรุปสะสมข้ามเดือน',
              },
              {
                q: 'จะย้ายพยาบาลเข้าล็อคอื่นกลางเดือน หรือเพิ่มพยาบาลบรรจุใหม่ทำยังไง?',
                a: 'ไปที่แท็บ "พยาบาล & วันลา" ด้านบนมีปุ่ม "+ เพิ่มพยาบาลใหม่" และด้านขวาของหน้าจอมีกล่อง "ย้ายล็อคทีมกลางเดือน" ที่ระบุวันที่มีผลได้เหมือนสมุดจดมือ',
                tab: 'nurses' as TargetTab,
                btn: 'ไปหน้า พยาบาล & วันลา',
              },
            ].map((faq) => (
              <div
                key={faq.q}
                className="p-3 rounded-lg border border-slate-200 bg-slate-50/40 space-y-1.5"
              >
                <div className="font-bold text-slate-800">{faq.q}</div>
                <p className="text-slate-600 leading-relaxed">{faq.a}</p>
                <button
                  type="button"
                  onClick={() => onNavigateTab(faq.tab)}
                  className="inline-flex items-center gap-1 text-teal-700 font-semibold hover:underline cursor-pointer"
                >
                  <span>{faq.btn}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
