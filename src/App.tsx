import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Download,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  INITIAL_LEAVES,
  INITIAL_NURSES,
  INITIAL_TRANSFERS,
  getDaysInMonth,
  getDefaultHolidays,
} from './data/initialData';
import { computeCarryOverStats, generateSchedule } from './engine/scheduler';
import { validateSchedule } from './engine/validator';
import {
  type CoreRulesConfig,
  type CustomRule,
  DEFAULT_CORE_RULES,
  type LeaveRequest,
  type LockTransfer,
  type MonthSchedule,
  type Nurse,
  type ShiftCode,
  THAI_MONTHS,
} from './types';
import { exportScheduleToExcel } from './utils/exportExcel';
import { ScheduleGrid } from './components/ScheduleGrid';
import { LockBookView } from './components/LockBookView';
import { NurseManager } from './components/NurseManager';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import { RuleManager } from './components/RuleManager';

type ActiveTab = 'grid' | 'lockbook' | 'nurses' | 'rules' | 'analytics';

const STORAGE_KEY = 'or-nurse-scheduler-v1';

interface PersistedState {
  nurses: Nurse[];
  leaves: LeaveRequest[];
  transfers: LockTransfer[];
  rulesConfig: CoreRulesConfig;
  customRules: CustomRule[];
  schedules: Record<string, MonthSchedule>;
  yearBE: number;
  month: number;
}

function makeKey(yearBE: number, month: number): string {
  return `${yearBE}-${String(month).padStart(2, '0')}`;
}

function buildInitialState(): PersistedState {
  const defaultYear = 2569;
  const defaultMonth = 12;
  const decHolidays = getDefaultHolidays(defaultYear, defaultMonth);
  const { schedule } = generateSchedule({
    yearBE: defaultYear,
    month: defaultMonth,
    holidays: decHolidays,
    startLockId: 10,
    nurses: INITIAL_NURSES,
    leaves: INITIAL_LEAVES,
    transfers: INITIAL_TRANSFERS,
    rulesConfig: DEFAULT_CORE_RULES,
    customRules: [],
  });

  return {
    nurses: INITIAL_NURSES,
    leaves: INITIAL_LEAVES,
    transfers: INITIAL_TRANSFERS,
    rulesConfig: DEFAULT_CORE_RULES,
    customRules: [],
    schedules: {
      [makeKey(defaultYear, defaultMonth)]: schedule,
    },
    yearBE: defaultYear,
    month: defaultMonth,
  };
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed.nurses || !parsed.schedules) return buildInitialState();
    return {
      nurses: parsed.nurses,
      leaves: parsed.leaves ?? INITIAL_LEAVES,
      transfers: parsed.transfers ?? INITIAL_TRANSFERS,
      rulesConfig: { ...DEFAULT_CORE_RULES, ...(parsed.rulesConfig ?? {}) },
      customRules: parsed.customRules ?? [],
      schedules: parsed.schedules,
      yearBE: parsed.yearBE ?? 2569,
      month: parsed.month ?? 12,
    };
  } catch {
    return buildInitialState();
  }
}

export function App() {
  const [state, setState] = useState<PersistedState>(() => loadPersistedState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('grid');
  const [isExporting, setIsExporting] = useState(false);
  const [rolloutCount, setRolloutCount] = useState<number>(6);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const currentKey = makeKey(state.yearBE, state.month);

  // Ensure current month has a schedule (auto-creates on month switch if missing)
  const currentSchedule: MonthSchedule = useMemo(() => {
    const existing = state.schedules[currentKey];
    if (existing) return existing;

    const prevMonth = state.month === 1 ? 12 : state.month - 1;
    const prevYear = state.month === 1 ? state.yearBE - 1 : state.yearBE;
    const prevSchedule = state.schedules[makeKey(prevYear, prevMonth)];
    let inferredStartLock = 1;
    if (prevSchedule) {
      const prevCarry = computeCarryOverStats(
        state.schedules,
        state.nurses,
        prevSchedule.yearBE,
        prevSchedule.month
      );
      const prevRes = generateSchedule({
        yearBE: prevSchedule.yearBE,
        month: prevSchedule.month,
        holidays: prevSchedule.holidays,
        startLockId: prevSchedule.startLockId,
        nurses: state.nurses,
        leaves: state.leaves,
        transfers: state.transfers,
        rulesConfig: state.rulesConfig,
        customRules: state.customRules,
        carryOver: prevCarry,
      });
      inferredStartLock = prevRes.nextStartLockId;
    }

    const carryOver = computeCarryOverStats(
      state.schedules,
      state.nurses,
      state.yearBE,
      state.month
    );

    return generateSchedule({
      yearBE: state.yearBE,
      month: state.month,
      holidays: getDefaultHolidays(state.yearBE, state.month),
      startLockId: inferredStartLock,
      nurses: state.nurses,
      leaves: state.leaves,
      transfers: state.transfers,
      rulesConfig: state.rulesConfig,
      customRules: state.customRules,
      carryOver,
    }).schedule;
  }, [state, currentKey]);

  const warnings = useMemo(
    () =>
      validateSchedule(
        currentSchedule,
        state.nurses,
        state.leaves,
        state.rulesConfig,
        state.customRules
      ),
    [currentSchedule, state.nurses, state.leaves, state.rulesConfig, state.customRules]
  );

  const errorCount = useMemo(
    () => warnings.filter((w) => w.severity === 'error').length,
    [warnings]
  );

  const enabledCustomRuleCount = useMemo(
    () => state.customRules.filter((r) => r.enabled).length,
    [state.customRules]
  );

  const saveCurrentSchedule = (updated: MonthSchedule) => {
    setState((prev) => ({
      ...prev,
      schedules: {
        ...prev.schedules,
        [makeKey(updated.yearBE, updated.month)]: updated,
      },
    }));
  };

  const handleAutoGenerate = (overrideStartLock?: number) => {
    const carryOver = computeCarryOverStats(
      state.schedules,
      state.nurses,
      state.yearBE,
      state.month
    );
    const { schedule } = generateSchedule({
      yearBE: state.yearBE,
      month: state.month,
      holidays: currentSchedule.holidays,
      startLockId: overrideStartLock ?? currentSchedule.startLockId,
      nurses: state.nurses,
      leaves: state.leaves,
      transfers: state.transfers,
      rulesConfig: state.rulesConfig,
      customRules: state.customRules,
      carryOver,
    });
    saveCurrentSchedule(schedule);
  };

  const handleRolloutMonths = (count: number) => {
    const workingSchedules: Record<string, MonthSchedule> = { ...state.schedules };
    let y = state.yearBE;
    let m = state.month;
    let lockCursor = currentSchedule.startLockId;

    const startLabel = `${THAI_MONTHS[m - 1]} ${y}`;
    let endLabel = startLabel;

    for (let i = 0; i < count; i++) {
      const key = makeKey(y, m);
      const existing = workingSchedules[key];
      const holidays = existing?.holidays ?? getDefaultHolidays(y, m);
      const carryOver = computeCarryOverStats(workingSchedules, state.nurses, y, m);

      const { schedule, nextStartLockId } = generateSchedule({
        yearBE: y,
        month: m,
        holidays,
        startLockId: lockCursor,
        nurses: state.nurses,
        leaves: state.leaves,
        transfers: state.transfers,
        rulesConfig: state.rulesConfig,
        customRules: state.customRules,
        carryOver,
      });

      workingSchedules[key] = schedule;
      lockCursor = nextStartLockId;
      endLabel = `${THAI_MONTHS[m - 1]} ${y}`;

      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }

    setState((prev) => ({
      ...prev,
      schedules: workingSchedules,
    }));
    setStatusBanner(
      `จัดเวรต่อเนื่อง ${count} เดือนสำเร็จ (${startLabel} – ${endLabel}) พร้อมเกลี่ยเวรวันหยุดสะสมข้ามเดือนแล้ว`
    );
  };

  const handleMonthYearChange = (nextYearBE: number, nextMonth: number) => {
    setState((prev) => {
      const key = makeKey(nextYearBE, nextMonth);
      if (prev.schedules[key]) {
        return { ...prev, yearBE: nextYearBE, month: nextMonth };
      }

      const pMonth = nextMonth === 1 ? 12 : nextMonth - 1;
      const pYear = nextMonth === 1 ? nextYearBE - 1 : nextYearBE;
      const pSched = prev.schedules[makeKey(pYear, pMonth)];
      let startLock = 1;
      if (pSched) {
        const prevCarry = computeCarryOverStats(
          prev.schedules,
          prev.nurses,
          pSched.yearBE,
          pSched.month
        );
        startLock = generateSchedule({
          yearBE: pSched.yearBE,
          month: pSched.month,
          holidays: pSched.holidays,
          startLockId: pSched.startLockId,
          nurses: prev.nurses,
          leaves: prev.leaves,
          transfers: prev.transfers,
          rulesConfig: prev.rulesConfig,
          customRules: prev.customRules,
          carryOver: prevCarry,
        }).nextStartLockId;
      }

      const carryOver = computeCarryOverStats(
        prev.schedules,
        prev.nurses,
        nextYearBE,
        nextMonth
      );

      const generated = generateSchedule({
        yearBE: nextYearBE,
        month: nextMonth,
        holidays: getDefaultHolidays(nextYearBE, nextMonth),
        startLockId: startLock,
        nurses: prev.nurses,
        leaves: prev.leaves,
        transfers: prev.transfers,
        rulesConfig: prev.rulesConfig,
        customRules: prev.customRules,
        carryOver,
      }).schedule;

      return {
        ...prev,
        yearBE: nextYearBE,
        month: nextMonth,
        schedules: { ...prev.schedules, [key]: generated },
      };
    });
  };

  const handleCellChange = (nurseId: number, day: number, shift: ShiftCode) => {
    const nextGrid = {
      ...currentSchedule.grid,
      [nurseId]: {
        ...(currentSchedule.grid[nurseId] ?? {}),
        [day]: shift,
      },
    };
    saveCurrentSchedule({ ...currentSchedule, grid: nextGrid });
  };

  const handleToggleHoliday = (day: number) => {
    const isCurrentlyHoliday = currentSchedule.holidays.includes(day);
    const nextHolidays = isCurrentlyHoliday
      ? currentSchedule.holidays.filter((d) => d !== day)
      : [...currentSchedule.holidays, day].sort((a, b) => a - b);

    const nextGrid: Record<number, Record<number, ShiftCode>> = { ...currentSchedule.grid };
    for (const nurse of state.nurses) {
      const curRow = { ...(nextGrid[nurse.id] ?? {}) };
      const curCode = curRow[day];
      if (!isCurrentlyHoliday && curCode === 'ช') {
        curRow[day] = '0';
      } else if (isCurrentlyHoliday && curCode === '0') {
        curRow[day] = 'ช';
      }
      nextGrid[nurse.id] = curRow;
    }

    saveCurrentSchedule({
      ...currentSchedule,
      holidays: nextHolidays,
      grid: nextGrid,
    });
  };

  const handleUpdateNurse = (id: number, patch: Partial<Nurse>) => {
    setState((prev) => ({
      ...prev,
      nurses: prev.nurses.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    }));
  };

  const handleAddLeave = (leave: Omit<LeaveRequest, 'id'>) => {
    const id = `lv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setState((prev) => ({
      ...prev,
      leaves: [...prev.leaves, { ...leave, id }],
    }));
  };

  const handleRemoveLeave = (id: string) => {
    setState((prev) => ({
      ...prev,
      leaves: prev.leaves.filter((l) => l.id !== id),
    }));
  };

  const handleAddTransfer = (transfer: Omit<LockTransfer, 'id'>) => {
    const id = `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setState((prev) => ({
      ...prev,
      transfers: [...prev.transfers, { ...transfer, id }],
    }));
  };

  const handleRemoveTransfer = (id: string) => {
    setState((prev) => ({
      ...prev,
      transfers: prev.transfers.filter((t) => t.id !== id),
    }));
  };

  const handleUpdateCoreRules = (next: CoreRulesConfig) => {
    setState((prev) => ({ ...prev, rulesConfig: next }));
  };

  const handleResetCoreRules = () => {
    setState((prev) => ({ ...prev, rulesConfig: DEFAULT_CORE_RULES }));
  };

  const handleAddCustomRule = (rule: Omit<CustomRule, 'id'>) => {
    const id = `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setState((prev) => ({
      ...prev,
      customRules: [...prev.customRules, { ...rule, id }],
    }));
  };

  const handleUpdateCustomRule = (id: string, patch: Partial<CustomRule>) => {
    setState((prev) => ({
      ...prev,
      customRules: prev.customRules.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const handleDeleteCustomRule = (id: string) => {
    setState((prev) => ({
      ...prev,
      customRules: prev.customRules.filter((r) => r.id !== id),
    }));
  };

  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      await exportScheduleToExcel(currentSchedule, state.nurses);
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetAll = () => {
    if (
      window.confirm(
        'ต้องการรีเซ็ตข้อมูลพยาบาล ล็อคทีม กฎทั้งหมด และตารางเวรกลับเป็นค่าเริ่มต้นใช่หรือไม่?'
      )
    ) {
      const fresh = buildInitialState();
      setState(fresh);
      setStatusBanner(null);
    }
  };

  const daysInMonth = getDaysInMonth(state.yearBE, state.month);
  const totalLocks = Math.max(1, state.rulesConfig.totalLocks || 21);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col">
      {/* Top Header & Action Controls */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-2xs">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
              OR
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-slate-900">
                  ระบบจัดเวรพยาบาลห้องผ่าตัด
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-[11px] font-medium">
                  รพ.ลำปาง · แบบ คต.2
                </span>
              </div>
              <p className="text-xs text-slate-500">
                พยาบาล {state.nurses.length} คน · {totalLocks} ล็อคทีม · {daysInMonth} วัน
                (ราชการ {daysInMonth - currentSchedule.holidays.length} / หยุด{' '}
                {currentSchedule.holidays.length})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Month & Year Picker */}
            <div className="flex items-center bg-slate-100 rounded-lg p-1 gap-1">
              <select
                value={state.month}
                onChange={(e) =>
                  handleMonthYearChange(state.yearBE, Number(e.target.value))
                }
                className="px-2 py-1 text-xs font-medium bg-white rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {THAI_MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>
              <select
                value={state.yearBE}
                onChange={(e) =>
                  handleMonthYearChange(Number(e.target.value), state.month)
                }
                className="px-2 py-1 text-xs font-medium bg-white rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {[2568, 2569, 2570, 2571].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Starting Lock Picker */}
            <div className="flex items-center gap-1.5 bg-slate-100 rounded-lg px-2.5 py-1">
              <span className="text-xs text-slate-600">เริ่มล็อค:</span>
              <select
                value={currentSchedule.startLockId}
                onChange={(e) => handleAutoGenerate(Number(e.target.value))}
                className="px-1.5 py-0.5 text-xs font-semibold bg-white rounded border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {Array.from({ length: totalLocks }, (_, i) => i + 1).map((lid) => (
                  <option key={lid} value={lid}>
                    ล็อค {lid}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => handleAutoGenerate()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              จัดเวรอัตโนมัติ
            </button>

            {/* Multi-Month Auto Rollout */}
            <div className="inline-flex items-center bg-indigo-50 border border-indigo-200 rounded-lg p-0.5">
              <select
                value={rolloutCount}
                onChange={(e) => setRolloutCount(Number(e.target.value))}
                className="px-2 py-1 text-xs font-semibold text-indigo-900 bg-transparent focus:outline-none"
              >
                <option value={3}>3 เดือน</option>
                <option value={6}>6 เดือน</option>
                <option value={12}>12 เดือน</option>
              </select>
              <button
                type="button"
                onClick={() => handleRolloutMonths(rolloutCount)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                <CalendarRange className="w-3.5 h-3.5" />
                รันต่อเนื่อง
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {isExporting ? 'กำลังสร้างไฟล์...' : 'Export Excel (แบบ คต.2)'}
            </button>

            <button
              type="button"
              onClick={handleResetAll}
              title="รีเซ็ตข้อมูลเริ่มต้น"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 text-xs hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">รีเซ็ต</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-[1600px] mx-auto px-4 flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: 'grid', label: 'ตารางเวร (แบบ คต.2)', icon: CalendarDays },
              { id: 'lockbook', label: 'สมุดล็อคทีม (21 ล็อค)', icon: BookOpen },
              { id: 'nurses', label: 'พยาบาล & วันลา', icon: Users },
              { id: 'rules', label: 'ตั้งค่ากฎ', icon: SlidersHorizontal },
              { id: 'analytics', label: 'สรุปภาระงาน & ตรวจกฎ', icon: BarChart3 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border-teal-600 text-teal-700 bg-teal-50/40'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.id === 'rules' && enabledCustomRuleCount > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800">
                    {enabledCustomRuleCount}
                  </span>
                )}
                {tab.id === 'analytics' && warnings.length > 0 && (
                  <span
                    className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold inline-flex items-center gap-0.5 ${
                      errorCount > 0
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    <AlertTriangle className="w-2.5 h-2.5" />
                    {warnings.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 space-y-3">
        {statusBanner && (
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>{statusBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-indigo-500 hover:text-indigo-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === 'grid' && (
          <ScheduleGrid
            schedule={currentSchedule}
            nurses={state.nurses}
            rulesConfig={state.rulesConfig}
            onCellChange={handleCellChange}
            onToggleHoliday={handleToggleHoliday}
          />
        )}

        {activeTab === 'lockbook' && (
          <LockBookView schedule={currentSchedule} nurses={state.nurses} />
        )}

        {activeTab === 'nurses' && (
          <NurseManager
            nurses={state.nurses}
            leaves={state.leaves}
            transfers={state.transfers}
            yearBE={state.yearBE}
            month={state.month}
            onUpdateNurse={handleUpdateNurse}
            onAddLeave={handleAddLeave}
            onRemoveLeave={handleRemoveLeave}
            onAddTransfer={handleAddTransfer}
            onRemoveTransfer={handleRemoveTransfer}
          />
        )}

        {activeTab === 'rules' && (
          <RuleManager
            rulesConfig={state.rulesConfig}
            customRules={state.customRules}
            nurses={state.nurses}
            onUpdateCoreRules={handleUpdateCoreRules}
            onResetCoreRules={handleResetCoreRules}
            onAddCustomRule={handleAddCustomRule}
            onUpdateCustomRule={handleUpdateCustomRule}
            onDeleteCustomRule={handleDeleteCustomRule}
            onApplyAndRegenerate={() => {
              handleAutoGenerate();
              setActiveTab('grid');
            }}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsPanel
            schedule={currentSchedule}
            allSchedules={state.schedules}
            nurses={state.nurses}
            warnings={warnings}
          />
        )}
      </main>
    </div>
  );
}

export default App;
