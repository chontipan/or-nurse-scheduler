import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, CalendarX2, Plus, Search, Trash2, UserPlus, Users, X } from 'lucide-react';
import { getDaysInMonth } from '../data/initialData';
import {
  type LeaveRequest,
  type LockTransfer,
  type Nurse,
  type RoleGroup,
  THAI_MONTHS,
} from '../types';

interface NurseManagerProps {
  nurses: Nurse[];
  leaves: LeaveRequest[];
  transfers: LockTransfer[];
  yearBE: number;
  month: number;
  onUpdateNurse: (id: number, patch: Partial<Nurse>) => void;
  onAddNurse: (nurse: Omit<Nurse, 'id'>) => void;
  onDeleteNurse: (id: number) => void;
  onAddLeave: (leave: Omit<LeaveRequest, 'id'>) => void;
  onRemoveLeave: (id: string) => void;
  onAddTransfer: (transfer: Omit<LockTransfer, 'id'>) => void;
  onRemoveTransfer: (id: string) => void;
  isFreeMode?: boolean;
}

export const NurseManager: React.FC<NurseManagerProps> = ({
  nurses,
  leaves,
  transfers,
  yearBE,
  month,
  onUpdateNurse,
  onAddNurse,
  onDeleteNurse,
  onAddLeave,
  onRemoveLeave,
  onAddTransfer,
  onRemoveTransfer,
  isFreeMode = false,
}) => {
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<RoleGroup | 'ALL'>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newShortName, setNewShortName] = useState('');
  const [newPosition, setNewPosition] = useState('พยาบาลวิชาชีพปฏิบัติการ');
  const [newRoleGroup, setNewRoleGroup] = useState<RoleGroup>('LOCK');
  const [newLockId, setNewLockId] = useState<number>(1);

  const daysInMonth = getDaysInMonth(yearBE, month);
  const [leaveNurseId, setLeaveNurseId] = useState<number>(nurses[0]?.id ?? 1);
  const [leaveDay, setLeaveDay] = useState<number>(1);
  const [leaveReason, setLeaveReason] = useState<string>('ลาพักผ่อน');

  const [trNurseId, setTrNurseId] = useState<number>(
    nurses.find((n) => n.roleGroup === 'LOCK')?.id ?? 5
  );
  const [trFromDay, setTrFromDay] = useState<number>(18);
  const [trToLockId, setTrToLockId] = useState<number>(21);

  const filteredNurses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return nurses.filter((n) => {
      if (groupFilter !== 'ALL' && n.roleGroup !== groupFilter) return false;
      if (q) {
        return (
          n.name.toLowerCase().includes(q) ||
          n.shortName.toLowerCase().includes(q) ||
          String(n.id).includes(q)
        );
      }
      return true;
    });
  }, [nurses, groupFilter, search]);

  const monthLeaves = useMemo(
    () =>
      leaves
        .filter((l) => l.yearBE === yearBE && l.month === month)
        .sort((a, b) => a.day - b.day || a.nurseId - b.nurseId),
    [leaves, yearBE, month]
  );

  const monthTransfers = useMemo(
    () =>
      transfers
        .filter((t) => t.yearBE === yearBE && t.month === month)
        .sort((a, b) => a.fromDay - b.fromDay || a.nurseId - b.nurseId),
    [transfers, yearBE, month]
  );

  const nurseById = useMemo(() => new Map(nurses.map((n) => [n.id, n])), [nurses]);

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddLeave({
      nurseId: leaveNurseId,
      yearBE,
      month,
      day: leaveDay,
      reason: leaveReason.trim() || 'ลา',
    });
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddTransfer({
      nurseId: trNurseId,
      yearBE,
      month,
      fromDay: trFromDay,
      toLockId: trToLockId,
    });
  };

  const handleAddNurseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;
    const derivedShort =
      newShortName.trim() ||
      cleanName
        .replace(/^(นางสาว|น\.ส\.|นาง|นาย|ว่าที่ร้อยตรีหญิง)\s*/i, '')
        .split(/\s+/)[0] ||
      cleanName;

    onAddNurse({
      name: cleanName,
      shortName: derivedShort,
      position: newPosition.trim() || 'พยาบาลวิชาชีพ',
      roleGroup: newRoleGroup,
      lockId: newRoleGroup === 'LOCK' ? newLockId : null,
      uotPairId: null,
      canDoSot: newRoleGroup === 'SOT',
      canDoOtc: newRoleGroup === 'OTC',
      active: true,
    });
    setNewName('');
    setNewShortName('');
    setShowAddForm(false);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* Left: Nurses Table */}
      <div className="xl:col-span-8 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-600" />
            <h2 className="text-sm font-bold text-slate-800">
              {isFreeMode
                ? `รายชื่อพยาบาล (${nurses.length} คน) · กำหนดกลุ่มเวรและสิทธิ์ขึ้น OT`
                : `รายชื่อพยาบาล (${nurses.length} คน) · กำหนดกลุ่มและล็อคทีม`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>+ เพิ่มพยาบาลใหม่</span>
            </button>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อ..."
                className="pl-8 pr-3 py-1 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value as RoleGroup | 'ALL')}
              className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ALL">ทุกกลุ่ม</option>
              <option value="LOCK">{isFreeMode ? 'เวร OR หลัก' : '21 ล็อค'}</option>
              <option value="OTC">กลุ่ม OTc</option>
              <option value="SOT">กลุ่ม SOT</option>
              <option value="NO_OT">ไม่ขึ้น OT</option>
            </select>
          </div>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddNurseSubmit}
            className="p-3 bg-teal-50/70 border-b border-teal-200 grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-slate-600 mb-1">ชื่อ - นามสกุล *</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="เช่น น.ส.สมหญิง ใจดี"
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">ชื่อย่อ</label>
              <input
                type="text"
                value={newShortName}
                onChange={(e) => setNewShortName(e.target.value)}
                placeholder="อัตโนมัติ"
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">กลุ่มงาน OT</label>
              <select
                value={newRoleGroup}
                onChange={(e) => setNewRoleGroup(e.target.value as RoleGroup)}
                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white"
              >
                <option value="LOCK">{isFreeMode ? 'เวร OR หลัก' : '21 ล็อค'}</option>
                <option value="OTC">OTc</option>
                <option value="SOT">SOT</option>
                <option value="NO_OT">ไม่ขึ้น OT</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">
                {!isFreeMode && newRoleGroup === 'LOCK' ? 'ล็อคทีม' : 'ตำแหน่ง'}
              </label>
              {!isFreeMode && newRoleGroup === 'LOCK' ? (
                <select
                  value={newLockId}
                  onChange={(e) => setNewLockId(Number(e.target.value))}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white"
                >
                  {Array.from({ length: 21 }, (_, i) => i + 1).map((lid) => (
                    <option key={lid} value={lid}>
                      ล็อค {lid}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={newPosition}
                  onChange={(e) => setNewPosition(e.target.value)}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white"
                />
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="submit"
                className="flex-1 px-3 py-1.5 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700 cursor-pointer"
              >
                เพิ่ม
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        <div className="overflow-auto max-h-[68vh] custom-scrollbar">
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700">
              <tr>
                <th className="border-b border-r border-slate-200 px-2 py-2 text-center w-10">
                  #
                </th>
                <th className="border-b border-r border-slate-200 px-3 py-2 text-left min-w-[190px]">
                  ชื่อ - นามสกุล
                </th>
                <th className="border-b border-r border-slate-200 px-2 py-2 text-center">
                  กลุ่มงาน OT
                </th>
                {!isFreeMode && (
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-center">
                    ล็อค (1–21)
                  </th>
                )}
                <th className="border-b border-r border-slate-200 px-2 py-2 text-center">
                  คู่ UOT
                </th>
                <th className="border-b border-r border-slate-200 px-2 py-2 text-center">
                  ช่วย SOT
                </th>
                <th className="border-b border-r border-slate-200 px-2 py-2 text-center">
                  ขึ้นเวร
                </th>
                <th className="border-b border-slate-200 px-2 py-2 text-center w-10">
                  ลบ
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredNurses.map((n) => (
                <tr key={n.id} className="hover:bg-slate-50">
                  <td className="border-b border-r border-slate-200 px-2 py-1.5 text-center text-slate-500">
                    {n.id}
                  </td>
                  <td className="border-b border-r border-slate-200 px-3 py-1.5">
                    <div className="font-medium text-slate-800">{n.name}</div>
                    <div className="text-[10px] text-slate-400">{n.position}</div>
                  </td>
                  <td className="border-b border-r border-slate-200 px-2 py-1.5 text-center">
                    <select
                      value={n.roleGroup}
                      onChange={(e) => {
                        const nextGroup = e.target.value as RoleGroup;
                        onUpdateNurse(n.id, {
                          roleGroup: nextGroup,
                          lockId: nextGroup === 'LOCK' ? n.lockId ?? 1 : null,
                          canDoOtc: nextGroup === 'OTC',
                          canDoSot: nextGroup === 'SOT' ? true : n.canDoSot,
                        });
                      }}
                      className="px-2 py-1 rounded border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-teal-500"
                    >
                      <option value="LOCK">{isFreeMode ? 'เวร OR หลัก' : '21 ล็อค'}</option>
                      <option value="OTC">OTc</option>
                      <option value="SOT">SOT</option>
                      <option value="NO_OT">ไม่ขึ้น OT</option>
                    </select>
                  </td>
                  {!isFreeMode && (
                    <td className="border-b border-r border-slate-200 px-2 py-1.5 text-center">
                      {n.roleGroup === 'LOCK' ? (
                        <select
                          value={n.lockId ?? 1}
                          onChange={(e) =>
                            onUpdateNurse(n.id, { lockId: Number(e.target.value) })
                          }
                          className="px-2 py-1 rounded border border-slate-200 bg-white text-xs"
                        >
                          {Array.from({ length: 21 }, (_, i) => i + 1).map((lid) => (
                            <option key={lid} value={lid}>
                              ล็อค {lid}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                  )}
                  <td className="border-b border-r border-slate-200 px-2 py-1.5 text-center">
                    <select
                      value={n.uotPairId ?? ''}
                      onChange={(e) =>
                        onUpdateNurse(n.id, {
                          uotPairId: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="px-2 py-1 rounded border border-slate-200 bg-white text-xs"
                    >
                      <option value="">-</option>
                      {[1, 2, 3, 4].map((p) => (
                        <option key={p} value={p}>
                          คู่ {p}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="border-b border-r border-slate-200 px-2 py-1.5 text-center">
                    <input
                      type="checkbox"
                      checked={n.canDoSot}
                      onChange={(e) => onUpdateNurse(n.id, { canDoSot: e.target.checked })}
                      className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                  </td>
                  <td className="border-b border-r border-slate-200 px-2 py-1.5 text-center">
                    <input
                      type="checkbox"
                      checked={n.active}
                      onChange={(e) => onUpdateNurse(n.id, { active: e.target.checked })}
                      className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                  </td>
                  <td className="border-b border-slate-200 px-2 py-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`ต้องการลบ "${n.name}" ออกจากรายชื่อใช่หรือไม่?`)) {
                          onDeleteNurse(n.id);
                        }
                      }}
                      title="ลบรายชื่อ"
                      className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right: Leave Requests & Lock Transfers */}
      <div className="xl:col-span-4 space-y-4">
        {/* Leave Requests Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <CalendarX2 className="w-4 h-4 text-rose-500" />
            <h3 className="text-sm font-bold text-slate-800">
              บันทึกวันลา / ขอหยุดล่วงหน้า ({THAI_MONTHS[month - 1]} {yearBE})
            </h3>
          </div>

          <form onSubmit={handleLeaveSubmit} className="space-y-2.5">
            <div>
              <label className="block text-xs text-slate-500 mb-1">พยาบาล</label>
              <select
                value={leaveNurseId}
                onChange={(e) => setLeaveNurseId(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {nurses.map((n) => (
                  <option key={n.id} value={n.id}>
                    #{n.id} {n.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-500 mb-1">วันที่</label>
                <select
                  value={leaveDay}
                  onChange={(e) => setLeaveDay(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      วันที่ {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">เหตุผล</label>
                <input
                  type="text"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              เพิ่มวันลา (จะมีผลเมื่อกดจัดเวรอัตโนมัติ)
            </button>
          </form>

          <div className="space-y-1.5 max-h-48 overflow-auto custom-scrollbar pt-1">
            {monthLeaves.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-3">
                ยังไม่มีวันลาในเดือนนี้
              </p>
            ) : (
              monthLeaves.map((lv) => {
                const n = nurseById.get(lv.nurseId);
                return (
                  <div
                    key={lv.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-rose-50/70 border border-rose-100 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-rose-800">
                        วันที่ {lv.day}
                      </span>{' '}
                      · {n?.shortName ?? `#${lv.nurseId}`}{' '}
                      <span className="text-slate-500">({lv.reason})</span>
                    </div>
                    <button
                      onClick={() => onRemoveLeave(lv.id)}
                      className="text-rose-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Mid-Month Lock Transfers Card */}
        {!isFreeMode && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
              <ArrowRightLeft className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-bold text-slate-800">
                ย้ายล็อคทีมกลางเดือน ({THAI_MONTHS[month - 1]} {yearBE})
              </h3>
            </div>

            <form onSubmit={handleTransferSubmit} className="space-y-2.5">
              <div>
                <label className="block text-xs text-slate-500 mb-1">พยาบาล (กลุ่มล็อค)</label>
                <select
                  value={trNurseId}
                  onChange={(e) => setTrNurseId(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  {nurses
                    .filter((n) => n.roleGroup === 'LOCK')
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        #{n.id} {n.shortName} (ล็อค {n.lockId})
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">มีผลตั้งแต่วันที่</label>
                  <select
                    value={trFromDay}
                    onChange={(e) => setTrFromDay(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        วันที่ {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">ย้ายไปล็อค</label>
                  <select
                    value={trToLockId}
                    onChange={(e) => setTrToLockId(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {Array.from({ length: 21 }, (_, i) => i + 1).map((lid) => (
                      <option key={lid} value={lid}>
                        ล็อค {lid}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                เพิ่มคำสั่งย้ายล็อค
              </button>
            </form>

            <div className="space-y-1.5 max-h-40 overflow-auto custom-scrollbar pt-1">
              {monthTransfers.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-3">
                  ไม่มีการย้ายล็อคกลางเดือน
                </p>
              ) : (
                monthTransfers.map((tr) => {
                  const n = nurseById.get(tr.nurseId);
                  return (
                    <div
                      key={tr.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-teal-50/70 border border-teal-100 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-teal-800">
                          วันที่ {tr.fromDay}+
                        </span>{' '}
                        · {n?.shortName ?? `#${tr.nurseId}`} → ล็อค {tr.toLockId}
                      </div>
                      <button
                        onClick={() => onRemoveTransfer(tr.id)}
                        className="text-teal-500 hover:text-teal-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
