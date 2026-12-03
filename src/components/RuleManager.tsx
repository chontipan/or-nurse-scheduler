import React, { useMemo, useState } from 'react';
import {
  Check,
  Pencil,
  Plus,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  type CoreRulesConfig,
  type CustomRule,
  type CustomRuleType,
  DEFAULT_CORE_RULES,
  type Nurse,
  type RuleTargetScope,
  type ShiftCategory,
  THAI_WEEKDAYS,
} from '../types';

interface RuleManagerProps {
  rulesConfig: CoreRulesConfig;
  customRules: CustomRule[];
  nurses: Nurse[];
  onUpdateCoreRules: (next: CoreRulesConfig) => void;
  onResetCoreRules: () => void;
  onAddCustomRule: (rule: Omit<CustomRule, 'id'>) => void;
  onUpdateCustomRule: (id: string, patch: Partial<CustomRule>) => void;
  onDeleteCustomRule: (id: string) => void;
  onApplyAndRegenerate: () => void;
}

const RULE_TYPE_LABELS: Record<CustomRuleType, string> = {
  MAX_OT_PER_MONTH: 'จำกัดจำนวนเวร OT สูงสุดต่อเดือน',
  FORBID_SHIFT: 'ห้ามลงกะ/ประเภทเวรที่ระบุ',
  FORBID_WEEKDAY: 'ห้ามขึ้นเวร OT ในวันประจำสัปดาห์',
  MAX_CONSECUTIVE_OT: 'จำกัดจำนวนวันขึ้น OT ติดต่อกันสูงสุด',
  AVOID_PAIR_SAME_SHIFT: 'ห้ามพยาบาล 2 คนขึ้นกะเดียวกันในวันเดียวกัน',
};

const SHIFT_CATEGORY_LABELS: Record<ShiftCategory, string> = {
  NIGHT: 'เวรดึก (ดOT / ช/ดOT)',
  MORNING_HOLIDAY: 'เวรเช้าวันหยุด (ชOT)',
  AFTERNOON: 'เวรบ่าย (บOT / ช/บOT)',
  OTC: 'เวร OTc (OTc / ชOTc)',
  SOT: 'เวรผ่าตัดซับซ้อน (SOT)',
  UOT: 'เวรบ่ายพิเศษ (ช/บUOT)',
};

const TARGET_SCOPE_LABELS: Record<RuleTargetScope, string> = {
  ALL: 'พยาบาลทุกคน',
  LOCK: 'กลุ่ม 21 ล็อคทีม',
  OTC: 'กลุ่ม OTc',
  SOT: 'กลุ่ม SOT',
  NO_OT: 'กลุ่มไม่ขึ้น OT',
  NURSE: 'ระบุพยาบาลรายคน',
};

function buildDefaultRuleName(
  type: CustomRuleType,
  scope: RuleTargetScope,
  nurseId: number | undefined,
  nurseIdB: number | undefined,
  maxValue: number,
  shiftCategory: ShiftCategory,
  weekday: number,
  nurseById: Map<number, Nurse>
): string {
  const targetLabel =
    scope === 'NURSE'
      ? nurseById.get(nurseId ?? 0)?.shortName ?? `#${nurseId}`
      : TARGET_SCOPE_LABELS[scope];

  switch (type) {
    case 'MAX_OT_PER_MONTH':
      return `${targetLabel}: OT ไม่เกิน ${maxValue} เวร/เดือน`;
    case 'FORBID_SHIFT':
      return `${targetLabel}: งด${SHIFT_CATEGORY_LABELS[shiftCategory].split(' ')[0]}`;
    case 'FORBID_WEEKDAY':
      return `${targetLabel}: งด OT วัน${THAI_WEEKDAYS[weekday]}`;
    case 'MAX_CONSECUTIVE_OT':
      return `${targetLabel}: OT ติดกันไม่เกิน ${maxValue} วัน`;
    case 'AVOID_PAIR_SAME_SHIFT': {
      const a = nurseById.get(nurseId ?? 0)?.shortName ?? `#${nurseId}`;
      const b = nurseById.get(nurseIdB ?? 0)?.shortName ?? `#${nurseIdB}`;
      return `ห้าม ${a} คู่ ${b} กะเดียวกัน`;
    }
  }
}

export const RuleManager: React.FC<RuleManagerProps> = ({
  rulesConfig,
  customRules,
  nurses,
  onUpdateCoreRules,
  onResetCoreRules,
  onAddCustomRule,
  onUpdateCustomRule,
  onDeleteCustomRule,
  onApplyAndRegenerate,
}) => {
  const nurseById = useMemo(() => new Map(nurses.map((n) => [n.id, n])), [nurses]);
  const activeNurses = useMemo(() => nurses.filter((n) => n.active), [nurses]);

  // Custom rule form state (supports both create & edit)
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleType, setRuleType] = useState<CustomRuleType>('FORBID_SHIFT');
  const [targetScope, setTargetScope] = useState<RuleTargetScope>('NURSE');
  const [nurseId, setNurseId] = useState<number>(activeNurses[4]?.id ?? 5);
  const [nurseIdB, setNurseIdB] = useState<number>(activeNurses[5]?.id ?? 6);
  const [maxValue, setMaxValue] = useState<number>(8);
  const [shiftCategory, setShiftCategory] = useState<ShiftCategory>('NIGHT');
  const [weekday, setWeekday] = useState<number>(5);
  const [severity, setSeverity] = useState<'error' | 'warning'>('warning');
  const [customName, setCustomName] = useState<string>('');

  const suggestedName = useMemo(
    () =>
      buildDefaultRuleName(
        ruleType,
        targetScope,
        nurseId,
        nurseIdB,
        maxValue,
        shiftCategory,
        weekday,
        nurseById
      ),
    [ruleType, targetScope, nurseId, nurseIdB, maxValue, shiftCategory, weekday, nurseById]
  );

  const resetForm = () => {
    setEditingRuleId(null);
    setRuleType('FORBID_SHIFT');
    setTargetScope('NURSE');
    setNurseId(activeNurses[4]?.id ?? 5);
    setNurseIdB(activeNurses[5]?.id ?? 6);
    setMaxValue(8);
    setShiftCategory('NIGHT');
    setWeekday(5);
    setSeverity('warning');
    setCustomName('');
  };

  const handleStartEdit = (rule: CustomRule) => {
    setEditingRuleId(rule.id);
    setRuleType(rule.type);
    setTargetScope(rule.targetScope);
    setNurseId(rule.nurseId ?? activeNurses[0]?.id ?? 1);
    setNurseIdB(rule.nurseIdB ?? activeNurses[1]?.id ?? 2);
    setMaxValue(rule.maxValue ?? 8);
    setShiftCategory(rule.shiftCategory ?? 'NIGHT');
    setWeekday(rule.weekday ?? 5);
    setSeverity(rule.severity);
    setCustomName(rule.name);
  };

  const handleSubmitCustomRule = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Omit<CustomRule, 'id'> = {
      name: customName.trim() || suggestedName,
      enabled: true,
      severity,
      type: ruleType,
      targetScope: ruleType === 'AVOID_PAIR_SAME_SHIFT' ? 'NURSE' : targetScope,
      nurseId:
        ruleType === 'AVOID_PAIR_SAME_SHIFT' || targetScope === 'NURSE'
          ? nurseId
          : undefined,
      nurseIdB: ruleType === 'AVOID_PAIR_SAME_SHIFT' ? nurseIdB : undefined,
      maxValue:
        ruleType === 'MAX_OT_PER_MONTH' || ruleType === 'MAX_CONSECUTIVE_OT'
          ? Math.max(1, maxValue)
          : undefined,
      shiftCategory: ruleType === 'FORBID_SHIFT' ? shiftCategory : undefined,
      weekday: ruleType === 'FORBID_WEEKDAY' ? weekday : undefined,
    };

    if (editingRuleId) {
      onUpdateCustomRule(editingRuleId, payload);
    } else {
      onAddCustomRule(payload);
    }
    resetForm();
  };

  const setNumField = (key: keyof CoreRulesConfig, value: string, min = 0, max = 99) => {
    const num = Math.min(max, Math.max(min, Number(value) || 0));
    onUpdateCoreRules({ ...rulesConfig, [key]: num });
  };

  const isFreeMode = (rulesConfig.schedulingMode ?? 'FREE') === 'FREE';

  const isCoreModified =
    JSON.stringify(rulesConfig) !== JSON.stringify(DEFAULT_CORE_RULES);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* Left: Section A — Editable Core Rules */}
      <div className="xl:col-span-6 bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-teal-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-800">
                แก้ไขกฎพื้นฐาน (Core Rules)
              </h2>
              <p className="text-[11px] text-slate-500">
                ปรับโควตาคนต่อกะ รูปแบบการจัดเวร และกฎการพักเวรของระบบอัตโนมัติ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isCoreModified && (
              <button
                type="button"
                onClick={onResetCoreRules}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                คืนค่ากฎมาตรฐาน
              </button>
            )}
            <button
              type="button"
              onClick={onApplyAndRegenerate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 shadow-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              จัดเวรใหม่ตามกฎนี้
            </button>
          </div>
        </div>

        {/* Scheduling Mode Switch */}
        <div className="p-3 rounded-xl border border-teal-200 bg-teal-50/50 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-teal-900">
              รูปแบบการจัดเวรหลัก
            </span>
            <span className="text-[11px] text-teal-700">
              {isFreeMode
                ? 'แนะนำ: กระจายเวรและวันหยุดรายคนได้สมดุลที่สุด'
                : 'จัดหมุนเวียนตามทีม 21 ล็อคแบบดั้งเดิม'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdateCoreRules({ ...rulesConfig, schedulingMode: 'FREE' })
              }
              className={`px-3 py-2 rounded-lg text-left border transition-colors cursor-pointer ${
                isFreeMode
                  ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="text-xs font-bold">
                จัดอิสระรายบุคคล (ไม่ใช้ล็อค)
              </div>
              <div
                className={`text-[10px] mt-0.5 ${
                  isFreeMode ? 'text-teal-50' : 'text-slate-500'
                }`}
              >
                คัดเลือกทีละคนจากยอด OT วันหยุด และเทศกาลที่น้อยที่สุด
              </div>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateCoreRules({ ...rulesConfig, schedulingMode: 'LOCK' })
              }
              className={`px-3 py-2 rounded-lg text-left border transition-colors cursor-pointer ${
                !isFreeMode
                  ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="text-xs font-bold">จัดตาม 21 ล็อคทีม</div>
              <div
                className={`text-[10px] mt-0.5 ${
                  !isFreeMode ? 'text-teal-50' : 'text-slate-500'
                }`}
              >
                จับกลุ่มพยาบาล 2–3 คนต่อล็อคแล้วหมุนเวียนตามสมุดล็อค
              </div>
            </button>
          </div>
        </div>

        {/* Numeric Quotas */}
        <div>
          <h3 className="text-xs font-bold text-slate-700 mb-2">
            {isFreeMode
              ? '1. โควตาอัตรากำลังต่อกะ'
              : '1. โควตาอัตรากำลังและจำนวนล็อค'}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {(
              [
                ...(isFreeMode
                  ? []
                  : [['totalLocks', 'จำนวนล็อคทีมทั้งหมด', 1, 30]]),
                ['holidayMorningTarget', 'เช้าวันหยุด (ชOT) / วัน', 0, 20],
                ['afternoonTarget', 'เวรบ่าย (ช/บOT, บOT) / วัน', 0, 20],
                ['nightTarget', 'เวรดึก (ช/ดOT, ดOT) / วัน', 0, 20],
                ['otcTarget', 'เวร OTc หลัก / วัน', 0, 15],
                ['sotWorkdayTarget', 'เวร SOT วันราชการ / วัน', 0, 10],
                ['sotHolidayTarget', 'เวร SOT วันหยุด / วัน', 0, 10],
                ['sotPrimaryMaxShifts', 'เพดานกลุ่ม SOT หลัก (เวร/ด.)', 1, 31],
                [
                  'maxLockOtSpread',
                  isFreeMode
                    ? 'เกณฑ์ต่าง OT สูงสุดในกลุ่มเวรหลัก'
                    : 'เกณฑ์ต่าง OT สูงสุดในล็อค',
                  1,
                  20,
                ],
              ] as [keyof CoreRulesConfig, string, number, number][]
            ).map(([key, label, min, max]) => (
              <label
                key={key}
                className="block p-2.5 rounded-lg border border-slate-200 bg-slate-50/50"
              >
                <span className="block text-[11px] text-slate-600 mb-1">{label}</span>
                <input
                  type="number"
                  min={min}
                  max={max}
                  value={rulesConfig[key] as number}
                  onChange={(e) => setNumField(key, e.target.value, min, max)}
                  className="w-full px-2.5 py-1 text-sm font-semibold text-slate-800 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Boolean Toggles */}
        <div>
          <h3 className="text-xs font-bold text-slate-700 mb-2">
            2. เงื่อนไขการจัดเวรและการแจ้งเตือน
          </h3>
          <div className="space-y-2">
            {(
              [
                ['enableUotPairs', 'เปิดจัดคู่เวรบ่ายพิเศษ (ช/บUOT) ในวันราชการ'],
                ['enableLightOtcMonday', 'เปิดจัด OTc เสริมวันจันทร์ (นางพวงพิกุล)'],
                ['avoidConsecutiveNight', 'ห้ามขึ้นเวรดึกติดกัน 2 คืน (ดOT / ช/ดOT)'],
                ['avoidNightToHolidayMorning', 'ห้ามขึ้นเวรดึกต่อด้วยเวรเช้าวันหยุด (ชOT)'],
                ['balanceHolidaysAcrossMonths', 'เกลี่ยเวรวันหยุดและยอด OT สะสมข้ามเดือนอัตโนมัติ'],
                ['avoidBackToBackHoliday', 'หลีกเลี่ยงการจัดเวรวันหยุดติดกัน 2 สุดสัปดาห์ซ้อน'],
                ['balanceFestivalHolidays', 'เกลี่ยวันหยุดเทศกาล/นักขัตฤกษ์ให้เท่าเทียมข้ามปี (เช่น ปีใหม่–สงกรานต์ไม่ซ้ำคนเดิม)'],
                ['avoidRepeatFestivalYearly', 'ห้ามจัดเวรวันหยุดเทศกาลเดิมซ้ำคนเดิมในปีถัดไป (เช่น ปีใหม่/สงกรานต์/วันแม่/วันพ่อ ไม่ซ้ำคนเดิมทุกปี)'],
                [
                  'checkFairnessSpread',
                  isFreeMode
                    ? 'แจ้งเตือนเมื่อส่วนต่างเวร OT ในกลุ่มเวรหลักเกินเกณฑ์'
                    : 'แจ้งเตือนเมื่อส่วนต่างเวร OT ในกลุ่มล็อคเกินเกณฑ์',
                ],
              ] as [keyof CoreRulesConfig, string][]
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <span className="text-xs text-slate-700 font-medium">{label}</span>
                <input
                  type="checkbox"
                  checked={
                    key === 'avoidRepeatFestivalYearly'
                      ? (rulesConfig[key] ?? true)
                      : Boolean(rulesConfig[key])
                  }
                  onChange={(e) =>
                    onUpdateCoreRules({ ...rulesConfig, [key]: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                />
              </label>
            ))}
          </div>
        </div>

        {/* OT Rates */}
        <div>
          <h3 className="text-xs font-bold text-slate-700 mb-2">
            3. เรตค่าตอบแทน OT (บาท / เวร)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(
              [
                ['standard', 'OT ทั่วไป (เช้า/บ่าย/ดึก)'],
                ['otc', 'เวร OTc / ชOTc'],
                ['uot', 'เวรบ่ายพิเศษ (ช/บUOT)'],
                ['sot', 'เวรซับซ้อน (SOT)'],
              ] as [keyof CoreRulesConfig['otRates'], string][]
            ).map(([key, label]) => (
              <label
                key={key}
                className="block p-2.5 rounded-lg border border-slate-200 bg-emerald-50/40"
              >
                <span className="block text-[11px] text-slate-600 mb-1">{label}</span>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={rulesConfig.otRates?.[key] ?? 750}
                  onChange={(e) =>
                    onUpdateCoreRules({
                      ...rulesConfig,
                      otRates: {
                        ...(rulesConfig.otRates ?? DEFAULT_CORE_RULES.otRates),
                        [key]: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full px-2 py-1 text-sm font-semibold text-emerald-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Section B — Custom Rules (Add / Edit / Toggle / Delete) */}
      <div className="xl:col-span-6 space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-800">
                {editingRuleId ? 'แก้ไขกฎเพิ่มเติม' : 'เพิ่มกฎใหม่ด้วยตนเอง (Custom Rules)'}
              </h2>
            </div>
            {editingRuleId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                ยกเลิกการแก้ไข
              </button>
            )}
          </div>

          <form onSubmit={handleSubmitCustomRule} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-slate-500 mb-1">ประเภทกฎ</label>
                <select
                  value={ruleType}
                  onChange={(e) => setRuleType(e.target.value as CustomRuleType)}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                >
                  {(Object.keys(RULE_TYPE_LABELS) as CustomRuleType[]).map((t) => (
                    <option key={t} value={t}>
                      {RULE_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-500 mb-1">ระดับความสำคัญ</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as 'error' | 'warning')}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="warning">แจ้งเตือน (Warning)</option>
                  <option value="error">ข้อผิดพลาดรุนแรง (Error)</option>
                </select>
              </div>
            </div>

            {/* Target Selector */}
            {ruleType === 'AVOID_PAIR_SAME_SHIFT' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-500 mb-1">พยาบาลคนที่ 1</label>
                  <select
                    value={nurseId}
                    onChange={(e) => setNurseId(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                  >
                    {activeNurses.map((n) => (
                      <option key={n.id} value={n.id}>
                        #{n.id} {n.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">พยาบาลคนที่ 2</label>
                  <select
                    value={nurseIdB}
                    onChange={(e) => setNurseIdB(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                  >
                    {activeNurses.map((n) => (
                      <option key={n.id} value={n.id}>
                        #{n.id} {n.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-500 mb-1">ใช้กฎกับกลุ่ม</label>
                  <select
                    value={targetScope}
                    onChange={(e) => setTargetScope(e.target.value as RuleTargetScope)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                  >
                    {(Object.keys(TARGET_SCOPE_LABELS) as RuleTargetScope[]).map((s) => (
                      <option key={s} value={s}>
                        {TARGET_SCOPE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>

                {targetScope === 'NURSE' && (
                  <div>
                    <label className="block text-slate-500 mb-1">เลือกพยาบาล</label>
                    <select
                      value={nurseId}
                      onChange={(e) => setNurseId(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                    >
                      {activeNurses.map((n) => (
                        <option key={n.id} value={n.id}>
                          #{n.id} {n.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Dynamic Parameter */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(ruleType === 'MAX_OT_PER_MONTH' ||
                ruleType === 'MAX_CONSECUTIVE_OT') && (
                <div>
                  <label className="block text-slate-500 mb-1">
                    {ruleType === 'MAX_OT_PER_MONTH'
                      ? 'จำนวนเวร OT สูงสุด (เวร/เดือน)'
                      : 'จำนวนวัน OT ติดกันสูงสุด (วัน)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={maxValue}
                    onChange={(e) => setMaxValue(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                  />
                </div>
              )}

              {ruleType === 'FORBID_SHIFT' && (
                <div>
                  <label className="block text-slate-500 mb-1">ประเภทเวรที่ห้าม</label>
                  <select
                    value={shiftCategory}
                    onChange={(e) => setShiftCategory(e.target.value as ShiftCategory)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                  >
                    {(Object.keys(SHIFT_CATEGORY_LABELS) as ShiftCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {SHIFT_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {ruleType === 'FORBID_WEEKDAY' && (
                <div>
                  <label className="block text-slate-500 mb-1">วันในสัปดาห์ที่งด OT</label>
                  <select
                    value={weekday}
                    onChange={(e) => setWeekday(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                  >
                    {THAI_WEEKDAYS.map((wd, idx) => (
                      <option key={wd} value={idx}>
                        วัน{wd}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={ruleType === 'AVOID_PAIR_SAME_SHIFT' ? 'sm:col-span-2' : ''}>
                <label className="block text-slate-500 mb-1">ชื่อกฎ (แก้ไขได้)</label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={suggestedName}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 cursor-pointer"
            >
              {editingRuleId ? (
                <>
                  <Check className="w-4 h-4" />
                  บันทึกการแก้ไขกฎ
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  เพิ่มกฎใหม่ (มีผลทั้งตอนจัดเวรอัตโนมัติและตรวจกฎ)
                </>
              )}
            </button>
          </form>
        </div>

        {/* Custom Rules List */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-2.5">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-800">
              รายการกฎที่สร้างเอง ({customRules.length})
            </h3>
            <span className="text-[11px] text-slate-500">
              เปิดใช้งานอยู่ {customRules.filter((r) => r.enabled).length} กฎ
            </span>
          </div>

          {customRules.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              ยังไม่มีกฎเพิ่มเติม — เพิ่มกฎด้านบน เช่น ห้ามขึ้นเวรดึก, จำกัดเวร OT สูงสุด, หรืองดเวรวันศุกร์
            </div>
          ) : (
            <div className="space-y-2 max-h-[36vh] overflow-auto custom-scrollbar">
              {customRules.map((rule) => (
                <div
                  key={rule.id}
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border text-xs transition-colors ${
                    rule.enabled
                      ? 'bg-slate-50 border-slate-200'
                      : 'bg-slate-50/40 border-slate-100 opacity-60'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) =>
                        onUpdateCustomRule(rule.id, { enabled: e.target.checked })
                      }
                      className="mt-0.5 w-4 h-4 rounded text-teal-600 focus:ring-teal-500 cursor-pointer shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 truncate">
                        {rule.name}
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>{RULE_TYPE_LABELS[rule.type]}</span>
                        <span>·</span>
                        <span
                          className={`px-1.5 py-0.2 rounded font-medium ${
                            rule.severity === 'error'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {rule.severity === 'error' ? 'Error' : 'Warning'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(rule)}
                      title="แก้ไขกฎ"
                      className="p-1.5 rounded-md text-slate-500 hover:text-teal-700 hover:bg-teal-50 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (editingRuleId === rule.id) resetForm();
                        onDeleteCustomRule(rule.id);
                      }}
                      title="ลบกฎ"
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
