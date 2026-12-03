import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HelpCircle,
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
  type SwapLog,
  THAI_MONTHS,
} from './types';
import { exportScheduleToExcel } from './utils/exportExcel';
import {
  type DatabasePayload,
  exportJsonDatabase,
  importDatabaseFromFile,
} from './utils/fileDatabase';
import { ScheduleGrid } from './components/ScheduleGrid';
import { LockBookView } from './components/LockBookView';
import { NurseManager } from './components/NurseManager';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import { RuleManager } from './components/RuleManager';
import { PersonalCalendarModal } from './components/PersonalCalendarModal';
import { GuidePanel } from './components/GuidePanel';

type ActiveTab = 'grid' | 'lockbook' | 'nurses' | 'rules' | 'analytics' | 'guide';

const STORAGE_KEY = 'or-nurse-scheduler-v1';
const GUIDE_HIDDEN_KEY = 'or-nurse-guide-hidden-v1';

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
      rulesConfig: {
        ...DEFAULT_CORE_RULES,
        ...(parsed.rulesConfig ?? {}),
        otRates: {
          ...DEFAULT_CORE_RULES.otRates,
          ...(parsed.rulesConfig?.otRates ?? {}),
        },
      },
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
  const [viewMode, setViewMode] = useState<'plan' | 'actual'>('plan');
  const [personalCalendarNurseId, setPersonalCalendarNurseId] = useState<number | null>(
    null
  );
  const [isExporting, setIsExporting] = useState(false);
  const [rolloutCount, setRolloutCount] = useState<number>(6);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [lastSavedSource, setLastSavedSource] = useState<string>(
    'บันทึกอัตโนมัติในเบราว์เซอร์'
  );
  const [showQuickGuide, setShowQuickGuide] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GUIDE_HIDDEN_KEY) !== '1';
    } catch {
      return true;
    }
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const toggleQuickGuide = (visible: boolean) => {
    setShowQuickGuide(visible);
    try {
      if (visible) localStorage.removeItem(GUIDE_HIDDEN_KEY);
      else localStorage.setItem(GUIDE_HIDDEN_KEY, '1');
    } catch {
      // Ignore
    }
  };

  const currentKey = makeKey(state.yearBE, state.month);

  // Count how many prior months exist before the current month
  const priorMonthCount = useMemo(() => {
    const targetOrder = state.yearBE * 12 + state.month;
    return Object.values(state.schedules).filter(
      (s) => s.yearBE * 12 + s.month < targetOrder
    ).length;
  }, [state.schedules, state.yearBE, state.month]);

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
        state.customRules,
        state.schedules
      ),
    [
      currentSchedule,
      state.nurses,
      state.leaves,
      state.rulesConfig,
      state.customRules,
      state.schedules,
    ]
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
    setStatusBanner({
      type: 'success',
      text:
        priorMonthCount > 0
          ? `จัดเวรเดือน ${THAI_MONTHS[state.month - 1]} ${state.yearBE} ใหม่เรียบร้อย (อ้างอิงสถิติเดิม ${priorMonthCount} เดือน)`
          : `จัดเวรเดือน ${THAI_MONTHS[state.month - 1]} ${state.yearBE} เรียบร้อย`,
    });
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

  const handlePrevMonth = () => {
    const prevMonth = state.month === 1 ? 12 : state.month - 1;
    const prevYear = state.month === 1 ? state.yearBE - 1 : state.yearBE;
    handleMonthYearChange(prevYear, prevMonth);
  };

  const handleNextMonthRollForward = () => {
    const nextMonth = state.month === 12 ? 1 : state.month + 1;
    const nextYear = state.month === 12 ? state.yearBE + 1 : state.yearBE;
    const nextKey = makeKey(nextYear, nextMonth);
    const alreadyExists = Boolean(state.schedules[nextKey]);

    if (alreadyExists) {
      setState((prev) => ({ ...prev, yearBE: nextYear, month: nextMonth }));
      setStatusBanner({
        type: 'success',
        text: `เปิดดูตารางเดือน ${THAI_MONTHS[nextMonth - 1]} ${nextYear} (กด "จัดเวรใหม่" หากต้องการคำนวณซ้ำ)`,
      });
      return;
    }

    // Ensure current schedule is saved, then generate next month using carryOver + nextStartLockId
    const workingSchedules: Record<string, MonthSchedule> = {
      ...state.schedules,
      [currentKey]: currentSchedule,
    };

    const currentCarry = computeCarryOverStats(
      workingSchedules,
      state.nurses,
      state.yearBE,
      state.month
    );
    const { nextStartLockId } = generateSchedule({
      yearBE: state.yearBE,
      month: state.month,
      holidays: currentSchedule.holidays,
      startLockId: currentSchedule.startLockId,
      nurses: state.nurses,
      leaves: state.leaves,
      transfers: state.transfers,
      rulesConfig: state.rulesConfig,
      customRules: state.customRules,
      carryOver: currentCarry,
    });

    const nextCarry = computeCarryOverStats(
      workingSchedules,
      state.nurses,
      nextYear,
      nextMonth
    );
    const priorCount = Object.values(workingSchedules).filter(
      (s) => s.yearBE * 12 + s.month < nextYear * 12 + nextMonth
    ).length;

    const { schedule: nextSchedule } = generateSchedule({
      yearBE: nextYear,
      month: nextMonth,
      holidays: getDefaultHolidays(nextYear, nextMonth),
      startLockId: nextStartLockId,
      nurses: state.nurses,
      leaves: state.leaves,
      transfers: state.transfers,
      rulesConfig: state.rulesConfig,
      customRules: state.customRules,
      carryOver: nextCarry,
    });

    setState((prev) => ({
      ...prev,
      yearBE: nextYear,
      month: nextMonth,
      schedules: {
        ...workingSchedules,
        [nextKey]: nextSchedule,
      },
    }));
    setStatusBanner({
      type: 'success',
      text:
        (state.rulesConfig.schedulingMode ?? 'FREE') === 'FREE'
          ? `สร้างเวรเดือน ${THAI_MONTHS[nextMonth - 1]} ${nextYear} จากสถิติเดิม ${priorCount} เดือนเรียบร้อย (โหมดจัดอิสระ)`
          : `สร้างเวรเดือน ${THAI_MONTHS[nextMonth - 1]} ${nextYear} จากสถิติเดิม ${priorCount} เดือนเรียบร้อย (ต่อจากล็อค ${nextStartLockId})`,
    });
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
    setStatusBanner({
      type: 'success',
      text: `จัดเวรต่อเนื่อง ${count} เดือนสำเร็จ (${startLabel} – ${endLabel}) พร้อมเกลี่ยเวรวันหยุดและเทศกาลข้ามเดือนแล้ว`,
    });
  };

  const cloneGrid = (
    src: Record<number, Record<number, ShiftCode>>
  ): Record<number, Record<number, ShiftCode>> => {
    const out: Record<number, Record<number, ShiftCode>> = {};
    for (const [k, row] of Object.entries(src)) {
      out[Number(k)] = { ...row };
    }
    return out;
  };

  const handleCellChange = (nurseId: number, day: number, shift: ShiftCode) => {
    if (viewMode === 'actual') {
      const baseActual = currentSchedule.actualGrid ?? cloneGrid(currentSchedule.grid);
      const nextActual = {
        ...baseActual,
        [nurseId]: {
          ...(baseActual[nurseId] ?? {}),
          [day]: shift,
        },
      };
      saveCurrentSchedule({ ...currentSchedule, actualGrid: nextActual });
      return;
    }

    const nextGrid = {
      ...currentSchedule.grid,
      [nurseId]: {
        ...(currentSchedule.grid[nurseId] ?? {}),
        [day]: shift,
      },
    };
    saveCurrentSchedule({ ...currentSchedule, grid: nextGrid });
  };

  const handleSwapShift = (nurseAId: number, nurseBId: number, day: number) => {
    const source =
      viewMode === 'actual'
        ? currentSchedule.actualGrid ?? cloneGrid(currentSchedule.grid)
        : currentSchedule.grid;

    const shiftA = source[nurseAId]?.[day] ?? 'ช';
    const shiftB = source[nurseBId]?.[day] ?? 'ช';
    const nextTarget = {
      ...source,
      [nurseAId]: { ...(source[nurseAId] ?? {}), [day]: shiftB },
      [nurseBId]: { ...(source[nurseBId] ?? {}), [day]: shiftA },
    };

    const newLog: SwapLog = {
      id: `swap-${Date.now()}`,
      day,
      nurseAId,
      nurseBId,
      shiftA,
      shiftB,
      mode: viewMode,
      timestamp: new Date().toISOString(),
    };
    const nextLogs = [...(currentSchedule.swapLogs ?? []), newLog];

    if (viewMode === 'actual') {
      saveCurrentSchedule({
        ...currentSchedule,
        actualGrid: nextTarget,
        swapLogs: nextLogs,
      });
    } else {
      saveCurrentSchedule({
        ...currentSchedule,
        grid: nextTarget,
        swapLogs: nextLogs,
      });
    }

    const nA = state.nurses.find((n) => n.id === nurseAId)?.shortName ?? `#${nurseAId}`;
    const nB = state.nurses.find((n) => n.id === nurseBId)?.shortName ?? `#${nurseBId}`;
    setStatusBanner({
      type: 'success',
      text: `แลกเวรวันที่ ${day} (${viewMode === 'actual' ? 'ปฏิบัติงานจริง' : 'แผนเวร'}): ${nA} (${shiftA}) ↔ ${nB} (${shiftB})`,
    });
  };

  const handleResetActualFromPlan = () => {
    saveCurrentSchedule({
      ...currentSchedule,
      actualGrid: cloneGrid(currentSchedule.grid),
    });
    setStatusBanner({
      type: 'success',
      text: 'คัดลอกตารางแผนเวรมาเป็นตารางปฏิบัติงานจริงเรียบร้อย',
    });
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

  const handleAddNurse = (nurse: Omit<Nurse, 'id'>) => {
    const nextId =
      state.nurses.length > 0
        ? Math.max(...state.nurses.map((n) => n.id)) + 1
        : 1;
    const newNurse: Nurse = { ...nurse, id: nextId };
    setState((prev) => ({
      ...prev,
      nurses: [...prev.nurses, newNurse],
    }));
    setStatusBanner({
      type: 'success',
      text: `เพิ่มพยาบาลใหม่ #${nextId} ${nurse.name} เรียบร้อย (กด "จัดเวรใหม่" เพื่อคำนวณตาราง)`,
    });
  };

  const handleDeleteNurse = (id: number) => {
    const target = state.nurses.find((n) => n.id === id);
    setState((prev) => ({
      ...prev,
      nurses: prev.nurses.filter((n) => n.id !== id),
      leaves: prev.leaves.filter((l) => l.nurseId !== id),
      transfers: prev.transfers.filter((t) => t.nurseId !== id),
    }));
    if (target) {
      setStatusBanner({
        type: 'success',
        text: `ลบ #${id} ${target.name} ออกจากรายชื่อแล้ว`,
      });
    }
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

  const buildDatabasePayload = (): DatabasePayload => ({
    version: 1,
    exportedAt: new Date().toISOString(),
    nurses: state.nurses,
    leaves: state.leaves,
    transfers: state.transfers,
    rulesConfig: state.rulesConfig,
    customRules: state.customRules,
    schedules: {
      ...state.schedules,
      [currentKey]: currentSchedule,
    },
    yearBE: state.yearBE,
    month: state.month,
  });

  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      const payload = buildDatabasePayload();
      await exportScheduleToExcel(currentSchedule, state.nurses, payload);
      setStatusBanner({
        type: 'success',
        text: `บันทึกไฟล์ Excel (แบบ คต.2) พร้อมฐานข้อมูลสะสม ${Object.keys(payload.schedules).length} เดือนเรียบร้อย`,
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportJson = () => {
    const payload = buildDatabasePayload();
    exportJsonDatabase(payload);
    setStatusBanner({
      type: 'success',
      text: `บันทึกไฟล์สำรองข้อมูล (.json) รวม ${Object.keys(payload.schedules).length} เดือนเรียบร้อย`,
    });
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const { payload, sourceType } = await importDatabaseFromFile(file);
      const loadedSchedules = payload.schedules ?? {};
      const monthTotal = Object.keys(loadedSchedules).length;

      setState({
        nurses: payload.nurses ?? INITIAL_NURSES,
        leaves: payload.leaves ?? [],
        transfers: payload.transfers ?? [],
        rulesConfig: { ...DEFAULT_CORE_RULES, ...(payload.rulesConfig ?? {}) },
        customRules: payload.customRules ?? [],
        schedules: loadedSchedules,
        yearBE: payload.yearBE ?? 2569,
        month: payload.month ?? 12,
      });

      const typeLabel = sourceType === 'excel-db' ? 'Excel (แบบ คต.2)' : 'ไฟล์สำรอง .json';
      setLastSavedSource(`โหลดจาก: ${file.name}`);
      setStatusBanner({
        type: 'success',
        text: `นำเข้าฐานข้อมูลจาก${typeLabel} สำเร็จ (${payload.nurses?.length ?? 0} คน · ประวัติเวร ${monthTotal} เดือน)`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถนำเข้าไฟล์ได้',
      });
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
      setLastSavedSource('บันทึกอัตโนมัติในเบราว์เซอร์');
      setStatusBanner(null);
    }
  };

  const daysInMonth = getDaysInMonth(state.yearBE, state.month);
  const totalLocks = Math.max(1, state.rulesConfig.totalLocks || 21);
  const isFreeMode = (state.rulesConfig.schedulingMode ?? 'FREE') === 'FREE';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col">
      {/* Hidden file input for Excel/JSON database import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.json,.txt"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* Top Header & Action Controls */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-2xs">
        <div className="max-w-[1600px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand + Live Status */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
              OR
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-slate-900">
                  ระบบจัดเวรพยาบาลห้องผ่าตัด
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-[11px] font-medium">
                  รพ.ลำปาง · แบบ คต.2
                </span>
                {priorMonthCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold">
                    อ้างอิงสถิติเดิม {priorMonthCount} เดือน
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                พยาบาล {state.nurses.length} คน ·{' '}
                {isFreeMode ? 'โหมดจัดอิสระรายบุคคล' : `${totalLocks} ล็อค`} ·{' '}
                {daysInMonth} วัน (ราชการ{' '}
                {daysInMonth - currentSchedule.holidays.length} / หยุด{' '}
                {currentSchedule.holidays.length}) · {lastSavedSource}
              </p>
            </div>
          </div>

          {/* Simplified Action Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Month Navigation Pill */}
            <div className="flex items-center bg-slate-100 rounded-lg p-1 gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                title="เดือนก่อนหน้า"
                className="p-1 rounded-md bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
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
              <button
                type="button"
                onClick={handleNextMonthRollForward}
                title="สร้างหรือเปิดเดือนถัดไปโดยดึงสถิติเดิมและคิวล็อคต่ออัตโนมัติ"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition-colors cursor-pointer"
              >
                <span>จัดเดือนถัดไป</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Starting Lock (Lock Mode) + Regenerate Current Month */}
            {isFreeMode ? (
              <button
                type="button"
                onClick={() => handleAutoGenerate()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 text-xs font-semibold hover:bg-teal-100 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                จัดเวรใหม่
              </button>
            ) : (
              <div className="flex items-center bg-slate-100 rounded-lg p-1 gap-1">
                <span className="text-[11px] text-slate-600 pl-1.5">เริ่ม:</span>
                <select
                  value={currentSchedule.startLockId}
                  onChange={(e) => handleAutoGenerate(Number(e.target.value))}
                  className="px-1.5 py-1 text-xs font-semibold bg-white rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {Array.from({ length: totalLocks }, (_, i) => i + 1).map((lid) => (
                    <option key={lid} value={lid}>
                      ล็อค {lid}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleAutoGenerate()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-teal-700 text-xs font-semibold hover:bg-teal-50 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  จัดเวรใหม่
                </button>
              </div>
            )}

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
                <option value={24}>24 เดือน (2 ปี)</option>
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

            {/* File Database Group (Open / Save Excel / Save JSON) */}
            <div className="flex items-center gap-1 bg-emerald-50/70 border border-emerald-200 rounded-lg p-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="เปิดไฟล์ Excel (แบบ คต.2 ที่ Export จากระบบ) หรือไฟล์ .json เพื่อกู้คืนข้อมูลและสถิติเดิมทั้งหมด"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-600" />
                <span>เปิดไฟล์ฐานข้อมูล</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={isExporting}
                title="บันทึกไฟล์ Excel แบบ คต.2 (มีฐานข้อมูลสะสมฝังอยู่ในไฟล์ ใช้เปิดกลับมาทำต่อได้)"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{isExporting ? 'กำลังบันทึก...' : 'บันทึก Excel (คต.2)'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportJson}
                title="บันทึกไฟล์สำรองข้อมูลขนาดเล็ก (.json)"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-emerald-200 text-emerald-800 text-xs font-medium hover:bg-emerald-100/60 transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>.json</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetAll}
              title="รีเซ็ตข้อมูลเริ่มต้น"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 text-xs hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-[1600px] mx-auto px-4 flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'grid', label: 'ตารางเวร (แบบ คต.2)', icon: CalendarDays },
                {
                  id: 'lockbook',
                  label: isFreeMode
                    ? 'สรุปรายวัน (เช้า/บ่าย/ดึก)'
                    : 'สมุดล็อคทีม (21 ล็อค)',
                  icon: BookOpen,
                },
                { id: 'nurses', label: 'พยาบาล & วันลา', icon: Users },
                { id: 'rules', label: 'ตั้งค่ากฎ', icon: SlidersHorizontal },
                { id: 'analytics', label: 'สรุปภาระงาน & ตรวจกฎ', icon: BarChart3 },
                { id: 'guide', label: 'คู่มือการใช้งาน', icon: HelpCircle },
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

          {!showQuickGuide && (
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-teal-700 whitespace-nowrap py-1 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>คู่มือการใช้งาน</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 space-y-3">
        {showQuickGuide && (
          <div className="bg-teal-50/80 border border-teal-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-900">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-bold text-teal-800">วิธีใช้งานง่ายๆ 3 ขั้นตอน:</span>
              <span>
                <strong>1.</strong> ใส่ข้อมูลวันลา/กฎ (ถ้ามี)
              </span>
              <span>
                <strong>2.</strong> กด <strong>จัดเดือนถัดไป ▶</strong> หรือ{' '}
                <strong>รันต่อเนื่อง</strong> (ระบบคิดสถิติวันหยุด-เทศกาล-เวรดึกเดิมให้อัตโนมัติ)
              </span>
              <span>
                <strong>3.</strong> กด <strong>บันทึก Excel (คต.2)</strong> — ไฟล์ Excel นี้เก็บฐานข้อมูลไว้ในตัว สามารถกด <strong>เปิดไฟล์ฐานข้อมูล</strong> กลับมาทำต่อเดือนหน้าได้ทันที
              </span>
            </div>
            <button
              type="button"
              onClick={() => toggleQuickGuide(false)}
              title="ซ่อนแถบคำแนะนำ"
              className="text-teal-600 hover:text-teal-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {statusBanner && (
          <div
            className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium ${
              statusBanner.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-indigo-50 border-indigo-200 text-indigo-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusBanner.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
              )}
              <span>{statusBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="opacity-60 hover:opacity-100 cursor-pointer"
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
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onCellChange={handleCellChange}
            onSwapShift={handleSwapShift}
            onResetActualFromPlan={handleResetActualFromPlan}
            onOpenPersonalCalendar={(id) => setPersonalCalendarNurseId(id)}
            onToggleHoliday={handleToggleHoliday}
            isFreeMode={isFreeMode}
          />
        )}

        {activeTab === 'lockbook' && (
          <LockBookView
            schedule={currentSchedule}
            nurses={state.nurses}
            isFreeMode={isFreeMode}
          />
        )}

        {activeTab === 'nurses' && (
          <NurseManager
            nurses={state.nurses}
            leaves={state.leaves}
            transfers={state.transfers}
            yearBE={state.yearBE}
            month={state.month}
            onUpdateNurse={handleUpdateNurse}
            onAddNurse={handleAddNurse}
            onDeleteNurse={handleDeleteNurse}
            onAddLeave={handleAddLeave}
            onRemoveLeave={handleRemoveLeave}
            onAddTransfer={handleAddTransfer}
            onRemoveTransfer={handleRemoveTransfer}
            isFreeMode={isFreeMode}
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
            rulesConfig={state.rulesConfig}
            viewMode={viewMode}
            isFreeMode={isFreeMode}
          />
        )}

        {activeTab === 'guide' && (
          <GuidePanel onNavigateTab={(tab) => setActiveTab(tab)} />
        )}
      </main>

      {personalCalendarNurseId !== null && (
        <PersonalCalendarModal
          nurseId={personalCalendarNurseId}
          nurses={state.nurses}
          schedule={currentSchedule}
          viewMode={viewMode}
          rulesConfig={state.rulesConfig}
          onSelectNurse={(id) => setPersonalCalendarNurseId(id)}
          onClose={() => setPersonalCalendarNurseId(null)}
        />
      )}
    </div>
  );
}

export default App;
