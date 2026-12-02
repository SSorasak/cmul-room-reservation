import React, { useMemo, useState } from 'react';
import {
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  History,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  LibraryMode,
  LibraryScheduleConfig,
  Reservation,
  ReservationStatus,
  Room,
  UserProfile,
  UserRole,
} from '../types/booking';
import { MODE_LABELS, formatDateISO, isUserSuspended } from '../lib/rules';

type AdminTab = 'history' | 'members' | 'schedule' | 'rooms' | 'checkins';

const HISTORY_STATUS_LABEL: Record<ReservationStatus, { label: string; cls: string }> = {
  pending_members: { label: 'รอยืนยันสมาชิก', cls: 'bg-amber-100 text-amber-800' },
  confirmed: { label: 'จองสำเร็จ', cls: 'bg-emerald-100 text-emerald-800' },
  checked_in: { label: 'เข้าใช้งานแล้ว', cls: 'bg-sky-100 text-sky-800' },
  cancelled: { label: 'ยกเลิกแล้ว', cls: 'bg-slate-200 text-slate-600' },
  no_show: { label: 'No-Show (แบน 30 วัน)', cls: 'bg-red-100 text-red-700' },
};

interface AdminPanelModalProps {
  currentUserId: string | null;
  schedule: LibraryScheduleConfig;
  rooms: Room[];
  users: UserProfile[];
  reservations: Reservation[];
  onClose: () => void;
  onChangeMode: (mode: LibraryMode) => void;
  onToggleRoomActive: (roomId: string) => void;
  onChangeUserRole: (userId: string, role: UserRole) => void;
  onToggleTrueProject: (userId: string) => void;
  onToggleBan30Days: (userId: string) => void;
  onDeleteUser: (userId: string) => void;
  onAdminCreateUser: (params: {
    fullName: string;
    email: string;
    password: string;
    role: UserRole;
    isTrueProject: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRunNoShowCheck: () => void;
  onAdminCheckIn: (reservationId: string) => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  currentUserId,
  schedule,
  rooms,
  users,
  reservations,
  onClose,
  onChangeMode,
  onToggleRoomActive,
  onChangeUserRole,
  onToggleTrueProject,
  onToggleBan30Days,
  onDeleteUser,
  onAdminCreateUser,
  onRunNoShowCheck,
  onAdminCheckIn,
}) => {
  const [tab, setTab] = useState<AdminTab>('history');

  // ตัวกรองหน้าประวัติการใช้งานห้องแต่ละวัน / ย้อนหลัง
  const [historyRange, setHistoryRange] = useState<'single_day' | '7d' | '30d' | '90d' | 'all'>('30d');
  const [historyDate, setHistoryDate] = useState<string>(() => formatDateISO(new Date()));
  const [historyRoomFilter, setHistoryRoomFilter] = useState<string>('ALL');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'ALL' | ReservationStatus>('ALL');

  // ตัวกรองหน้าจัดการสมาชิก
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'user' | 'admin' | 'true_project' | 'banned'>('all');

  // ฟอร์มเพิ่มสมาชิกใหม่โดยแอดมิน (ใช้งานได้ทั้งโหมด Supabase จริงและ Mock)
  const [showAddForm, setShowAddForm] = useState(false);
  const [addingUser, setAddingUser] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('user');
  const [newIsTrueProject, setNewIsTrueProject] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const activeReservations = reservations.filter((r) => r.status === 'confirmed');
  const roomMap = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);

  // กรองประวัติการใช้งานห้องตามวัน / ช่วงย้อนหลัง / ห้อง / สถานะ
  const filteredHistory = useMemo(() => {
    const today = new Date();
    const minDateStr = (daysBack: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() - daysBack);
      return formatDateISO(d);
    };

    return reservations
      .filter((r) => {
        if (historyRange === 'single_day' && r.reserveDate !== historyDate) return false;
        if (historyRange === '7d' && r.reserveDate < minDateStr(7)) return false;
        if (historyRange === '30d' && r.reserveDate < minDateStr(30)) return false;
        if (historyRange === '90d' && r.reserveDate < minDateStr(90)) return false;
        if (historyRoomFilter !== 'ALL' && r.roomId !== historyRoomFilter) return false;
        if (historyStatusFilter !== 'ALL' && r.status !== historyStatusFilter) return false;
        return true;
      })
      .sort((a, b) =>
        `${b.reserveDate} ${b.startTime}`.localeCompare(`${a.reserveDate} ${a.startTime}`)
      );
  }, [reservations, historyRange, historyDate, historyRoomFilter, historyStatusFilter]);

  const historyStats = useMemo(() => {
    return {
      total: filteredHistory.length,
      checkedIn: filteredHistory.filter((r) => r.status === 'checked_in').length,
      confirmed: filteredHistory.filter((r) => r.status === 'confirmed').length,
      cancelled: filteredHistory.filter((r) => r.status === 'cancelled').length,
      noShow: filteredHistory.filter((r) => r.status === 'no_show').length,
    };
  }, [filteredHistory]);

  const handleExportCsv = () => {
    const header = ['วันที่', 'เวลาเริ่ม', 'เวลาสิ้นสุด', 'ห้อง', 'ชั้น', 'ผู้จอง', 'จำนวนสมาชิก', 'สถานะ', 'เวลาเช็กอิน'];
    const rows = filteredHistory.map((r) => {
      const room = roomMap.get(r.roomId);
      return [
        r.reserveDate,
        r.startTime,
        r.endTime,
        room?.roomName ?? r.roomId,
        room ? `ชั้น ${room.floor}` : '-',
        r.hostName,
        String(r.members.length || 1),
        HISTORY_STATUS_LABEL[r.status].label,
        r.checkedInAt ? new Date(r.checkedInAt).toLocaleString('th-TH') : '-',
      ];
    });

    const csvContent =
      '\uFEFF' +
      [header, ...rows]
        .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cmul-room-history-${historyRange === 'single_day' ? historyDate : historyRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const matchQuery =
        !q || u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      if (!matchQuery) return false;
      if (roleFilter === 'admin') return u.role === 'admin';
      if (roleFilter === 'user') return u.role === 'user';
      if (roleFilter === 'true_project') return u.isTrueProject;
      if (roleFilter === 'banned') return isUserSuspended(u);
      return true;
    });
  }, [users, searchQuery, roleFilter]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    if (newPassword.length < 6) {
      setAddError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
      return;
    }
    setAddingUser(true);
    try {
      const res = await onAdminCreateUser({
        fullName: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role: newRole,
        isTrueProject: newIsTrueProject,
      });
      if (!res.ok) {
        setAddError(res.error ?? 'ไม่สามารถเพิ่มสมาชิกได้');
        return;
      }
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('user');
      setNewIsTrueProject(false);
      setShowAddForm(false);
    } finally {
      setAddingUser(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-6">
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-800">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">ระบบจัดการหลังบ้าน (Admin Panel)</h3>
              <p className="text-xs text-slate-500">
                ดูประวัติการใช้งานห้องรายวัน/ย้อนหลัง, จัดการสมาชิกและสิทธิ์ต่างๆ, เวลาทำการ และเปิด/ปิดห้อง
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* แท็บเมนูหลักของ Admin */}
        <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            { id: 'history', label: `ประวัติการใช้งานห้อง (${reservations.length})`, icon: History },
            { id: 'members', label: `จัดการสมาชิกและสิทธิ์ (${users.length})`, icon: Users },
            { id: 'schedule', label: 'เวลาทำการ & No-Show', icon: Calendar },
            { id: 'rooms', label: `จัดการห้อง (${rooms.length})`, icon: Building2 },
            { id: 'checkins', label: `รอเช็กอิน (${activeReservations.length})`, icon: CheckCircle2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AdminTab)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-purple-800 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* แท็บ 0: ประวัติการใช้งานห้องแต่ละวัน & ดูย้อนหลัง */}
        {tab === 'history' && (
          <div className="space-y-4">
            {/* ตัวเลือกช่วงวัน / วันที่ย้อนหลัง / ห้อง / สถานะ + Export CSV */}
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-wrap items-end gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">ช่วงเวลา</label>
                  <div className="inline-flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
                    {[
                      { id: 'single_day', label: 'รายวัน' },
                      { id: '7d', label: '7 วัน' },
                      { id: '30d', label: '30 วัน' },
                      { id: '90d', label: '3 เดือน' },
                      { id: 'all', label: 'ทั้งหมด' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setHistoryRange(opt.id as typeof historyRange)}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                          historyRange === opt.id
                            ? 'bg-purple-800 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {historyRange === 'single_day' && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      เลือกวันที่ (ดูย้อนหลังได้)
                    </label>
                    <input
                      type="date"
                      value={historyDate}
                      onChange={(e) => setHistoryDate(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">ห้อง</label>
                  <select
                    value={historyRoomFilter}
                    onChange={(e) => setHistoryRoomFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="ALL">ทุกห้อง ({rooms.length})</option>
                    {rooms.map((rm) => (
                      <option key={rm.id} value={rm.id}>
                        ชั้น {rm.floor} • {rm.roomName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">สถานะ</label>
                  <select
                    value={historyStatusFilter}
                    onChange={(e) => setHistoryStatusFilter(e.target.value as 'ALL' | ReservationStatus)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="ALL">ทุกสถานะ</option>
                    <option value="checked_in">เข้าใช้งานแล้ว</option>
                    <option value="confirmed">จองสำเร็จ (รอเช็กอิน)</option>
                    <option value="pending_members">รอยืนยันสมาชิก</option>
                    <option value="cancelled">ยกเลิกแล้ว</option>
                    <option value="no_show">No-Show</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                disabled={filteredHistory.length === 0}
                onClick={handleExportCsv}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-300"
              >
                <Download className="h-3.5 w-3.5" /> ส่งออก CSV
              </button>
            </div>

            {/* การ์ดสถิติสรุปของวัน/ช่วงที่เลือก */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">รายการทั้งหมด</div>
                <div className="mt-0.5 text-xl font-bold text-slate-900">{historyStats.total}</div>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3">
                <div className="text-[11px] text-sky-700">เข้าใช้งานแล้ว</div>
                <div className="mt-0.5 text-xl font-bold text-sky-900">{historyStats.checkedIn}</div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <div className="text-[11px] text-emerald-700">จองสำเร็จ (รอเช็กอิน)</div>
                <div className="mt-0.5 text-xl font-bold text-emerald-900">{historyStats.confirmed}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] text-slate-600">ยกเลิกแล้ว</div>
                <div className="mt-0.5 text-xl font-bold text-slate-700">{historyStats.cancelled}</div>
              </div>
              <div className="rounded-xl border border-red-200 bg-red-50/70 p-3">
                <div className="text-[11px] text-red-700">No-Show (แบน 30 วัน)</div>
                <div className="mt-0.5 text-xl font-bold text-red-800">{historyStats.noShow}</div>
              </div>
            </div>

            {/* ตารางประวัติการใช้งานห้อง */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-3">วันที่ / รอบเวลา</th>
                    <th className="p-3">ห้อง</th>
                    <th className="p-3">ผู้จอง & สมาชิก</th>
                    <th className="p-3">สถานะ</th>
                    <th className="p-3">เวลาเช็กอิน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredHistory.map((r) => {
                    const room = roomMap.get(r.roomId);
                    const st = HISTORY_STATUS_LABEL[r.status];
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="p-3">
                          <div className="font-semibold text-slate-900">{r.reserveDate}</div>
                          <div className="text-[11px] text-slate-500">
                            {r.startTime}–{r.endTime} น.
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-900">{room?.roomName ?? r.roomId}</div>
                          <div className="text-[11px] text-slate-500">
                            ชั้น {room?.floor ?? '-'} • {room?.building ?? ''}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-medium text-slate-900">{r.hostName}</div>
                          <div className="text-[11px] text-slate-500">
                            สมาชิกทั้งหมด {r.members.length || 1} คน
                          </div>
                        </td>
                        <td className="p-3">
                          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.cls}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="p-3 text-slate-600">
                          {r.checkedInAt
                            ? new Date(r.checkedInAt).toLocaleString('th-TH', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredHistory.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        ไม่พบประวัติการใช้งานห้องในช่วงเวลาที่เลือก
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* แท็บ 1: จัดการสมาชิกและสิทธิ์ต่างๆ */}
        {tab === 'members' && (
          <div className="space-y-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาสมาชิกด้วยชื่อหรืออีเมล..."
                  className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none"
                >
                  <option value="all">สมาชิกทั้งหมด ({users.length})</option>
                  <option value="admin">เฉพาะ Admin</option>
                  <option value="user">เฉพาะผู้ใช้ทั่วไป</option>
                  <option value="true_project">มีสิทธิ์ True-CMU</option>
                  <option value="banned">กำลังถูกแบน 30 วัน</option>
                </select>
                <button
                  type="button"
                  onClick={() => setShowAddForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-purple-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-900"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {showAddForm ? 'ปิดฟอร์มเพิ่มสมาชิก' : 'เพิ่มสมาชิกใหม่'}
                </button>
              </div>
            </div>

            {/* ฟอร์มเพิ่มสมาชิกใหม่ (ใช้งานได้ทั้ง Supabase จริงและ Mock) */}
            {showAddForm && (
              <form
                onSubmit={(e) => void handleAddUser(e)}
                className="rounded-xl border border-purple-200 bg-purple-50/50 p-4"
              >
                <h5 className="mb-3 text-xs font-bold text-purple-900">เพิ่มบัญชีสมาชิกใหม่</h5>
                {addError && (
                  <div className="mb-2.5 rounded-lg bg-red-100 px-3 py-1.5 text-xs font-medium text-red-700">
                    {addError}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="ชื่อ-นามสกุล"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="อีเมล (ทุกโดเมน)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="ตั้งรหัสผ่าน (อย่างน้อย 6 ตัว)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <label className="flex items-center gap-1.5 font-medium text-slate-700">
                      บทบาท:
                      <select
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value as UserRole)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value="user">ผู้ใช้ทั่วไป (User)</option>
                        <option value="admin">ผู้ดูแลระบบ (Admin)</option>
                      </select>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={newIsTrueProject}
                        onChange={(e) => setNewIsTrueProject(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-purple-700"
                      />
                      ให้สิทธิ์โครงการ True-CMU (ห้อง 4)
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={addingUser}
                    className="rounded-lg bg-purple-800 px-4 py-1.5 text-xs font-semibold text-white hover:bg-purple-900 disabled:opacity-60"
                  >
                    {addingUser ? 'กำลังบันทึก...' : 'บันทึกสมาชิก'}
                  </button>
                </div>
              </form>
            )}

            {/* ตารางจัดการสมาชิกและสิทธิ์ */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-3">สมาชิก / อีเมล</th>
                    <th className="p-3">บทบาท (Role)</th>
                    <th className="p-3">สิทธิ์ห้อง True Lab 4</th>
                    <th className="p-3">สถานะการจอง</th>
                    <th className="p-3 text-right">การจัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const banned = isUserSuspended(u);
                    const isSelf = u.id === currentUserId;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="p-3">
                          <div className="font-semibold text-slate-900">
                            {u.fullName}{' '}
                            {isSelf && (
                              <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-800">
                                บัญชีของคุณ
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">{u.email}</div>
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            disabled={isSelf}
                            title={isSelf ? 'ไม่สามารถลดสิทธิ์บัญชีของตัวเองได้' : 'คลิกเพื่อสลับบทบาท User / Admin'}
                            onClick={() => onChangeUserRole(u.id, u.role === 'admin' ? 'user' : 'admin')}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                              u.role === 'admin'
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            <ShieldCheck className="h-3 w-3" />
                            {u.role === 'admin' ? 'Admin' : 'User'}
                          </button>
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => onToggleTrueProject(u.id)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                              u.isTrueProject
                                ? 'bg-purple-100 text-purple-800 hover:bg-purple-200'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            <Sparkles className="h-3 w-3" />
                            {u.isTrueProject ? 'มีสิทธิ์ True-CMU' : 'ไม่มีสิทธิ์'}
                          </button>
                        </td>
                        <td className="p-3">
                          {banned ? (
                            <div>
                              <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">
                                ถูกแบน 30 วัน
                              </span>
                              <div className="mt-0.5 text-[10px] text-red-600">
                                ถึง {new Date(u.suspendedUntil!).toLocaleDateString('th-TH')}
                              </div>
                            </div>
                          ) : (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                              ปกติ
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onToggleBan30Days(u.id)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                                banned
                                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                                  : 'bg-red-50 text-red-700 hover:bg-red-100'
                              }`}
                            >
                              <Ban className="h-3 w-3" />
                              {banned ? 'ปลดแบน' : 'แบน 30 วัน'}
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => onDeleteUser(u.id)}
                                title="ลบสมาชิก"
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        ไม่พบสมาชิกที่ตรงกับเงื่อนไขการค้นหา
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* แท็บ 2: โหมดเวลาทำการ & ตรวจ No-Show */}
        {tab === 'schedule' && (
          <div className="space-y-5">
            <section>
              <h4 className="mb-2.5 text-sm font-bold text-slate-800">โหมดเวลาทำการของห้องสมุด</h4>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {(['term_open', 'term_break', 'exam_24h', 'holiday'] as LibraryMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeMode(m)}
                    className={`rounded-xl border p-3 text-left text-xs font-semibold transition ${
                      schedule.mode === m
                        ? 'border-purple-700 bg-purple-50 text-purple-900 ring-1 ring-purple-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {MODE_LABELS[m]}
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-amber-900">ระบบตรวจ No-Show อัตโนมัติ (เลยเวลาเริ่ม 15 นาที)</h4>
                  <p className="mt-0.5 text-xs text-amber-800">
                    ในโหมดจริงทำงานอัตโนมัติด้วย pg_cron ทุก 5 นาที — สามารถกดรันตรวจสอบทันทีได้จากปุ่มนี้
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRunNoShowCheck}
                  className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  รันตรวจ No-Show ทันที
                </button>
              </div>
            </section>
          </div>
        )}

        {/* แท็บ 3: เปิด/ปิดห้องรายห้อง */}
        {tab === 'rooms' && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => onToggleRoomActive(room.id)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                  room.isActive
                    ? 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                <div>
                  <div className="font-semibold">{room.roomName}</div>
                  <div className="text-[11px] opacity-70">
                    ชั้น {room.floor} • {room.building}
                  </div>
                </div>
                {room.isActive ? (
                  <ToggleRight className="h-5 w-5 text-emerald-600" />
                ) : (
                  <ToggleLeft className="h-5 w-5 text-slate-400" />
                )}
              </button>
            ))}
          </div>
        )}

        {/* แท็บ 4: รายการรอเช็กอิน */}
        {tab === 'checkins' && (
          <div className="space-y-2">
            {activeReservations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                ไม่มีรายการที่รอเช็กอินในขณะนี้
              </div>
            ) : (
              activeReservations.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900">{roomMap.get(r.roomId)?.roomName}</span>{' '}
                    • {r.reserveDate} ({r.startTime}–{r.endTime}) • ผู้จอง: {r.hostName}
                  </div>
                  <button
                    type="button"
                    onClick={() => onAdminCheckIn(r.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-700 px-3 py-1.5 font-semibold text-white hover:bg-sky-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> กด Check-in แทน
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
