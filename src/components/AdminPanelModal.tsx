import React, { useMemo, useState } from 'react';
import {
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  Plus,
  RotateCcw,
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
  BuildingKey,
  HolidayEntry,
  LibraryMode,
  LibraryScheduleConfig,
  Reservation,
  ReservationStatus,
  Room,
  UserProfile,
  UserRole,
} from '../types/booking';
import {
  DEFAULT_BUILDING_SETTINGS,
  DEFAULT_MODE_HOURS,
  THAI_PUBLIC_HOLIDAYS,
  formatDateISO,
  formatRoomCapacityText,
  getAllEffectiveHolidays,
  isUserSuspended,
} from '../lib/rules';
import { formatDateFull, getModeLabel, useLanguage } from '../lib/i18n';

type AdminTab = 'history' | 'members' | 'schedule' | 'rooms' | 'checkins';

const HISTORY_STATUS_STYLE: Record<
  ReservationStatus,
  { labelTh: string; labelEn: string; cls: string }
> = {
  pending_members: {
    labelTh: 'รอยืนยันสมาชิก',
    labelEn: 'Pending Members',
    cls: 'bg-amber-100 text-amber-800',
  },
  confirmed: {
    labelTh: 'จองสำเร็จ',
    labelEn: 'Confirmed',
    cls: 'bg-emerald-100 text-emerald-800',
  },
  checked_in: {
    labelTh: 'เข้าใช้งานแล้ว',
    labelEn: 'Checked In',
    cls: 'bg-sky-100 text-sky-800',
  },
  cancelled: {
    labelTh: 'ยกเลิกแล้ว',
    labelEn: 'Cancelled',
    cls: 'bg-slate-200 text-slate-600',
  },
  no_show: {
    labelTh: 'No-Show (แบน 30 วัน)',
    labelEn: 'No-Show (30d Ban)',
    cls: 'bg-red-100 text-red-700',
  },
};

interface AdminPanelModalProps {
  currentUserId: string | null;
  schedule: LibraryScheduleConfig;
  rooms: Room[];
  users: UserProfile[];
  reservations: Reservation[];
  onClose: () => void;
  onUpdateSchedule: (nextSchedule: LibraryScheduleConfig) => Promise<void> | void;
  onToggleRoomActive: (roomId: string) => void;
  onBulkToggleRooms: (roomIds: string[], isActive: boolean) => void;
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
  onAdminCheckIn: (reservationId: string) => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  currentUserId,
  schedule,
  rooms,
  users,
  reservations,
  onClose,
  onUpdateSchedule,
  onToggleRoomActive,
  onBulkToggleRooms,
  onChangeUserRole,
  onToggleTrueProject,
  onToggleBan30Days,
  onDeleteUser,
  onAdminCreateUser,
  onAdminCheckIn,
}) => {
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<AdminTab>('history');
  const [draftModeHours, setDraftModeHours] = useState(() => ({
    term_open: { ...DEFAULT_MODE_HOURS.term_open, ...(schedule.modeHours?.term_open ?? {}) },
    term_break: { ...DEFAULT_MODE_HOURS.term_break, ...(schedule.modeHours?.term_break ?? {}) },
  }));
  const [draftModeRanges, setDraftModeRanges] = useState(() => ({
    term_open: { startDate: '', endDate: '', ...(schedule.modeRanges?.term_open ?? {}) },
    term_break: { startDate: '', endDate: '', ...(schedule.modeRanges?.term_break ?? {}) },
    exam_24h: { startDate: '', endDate: '', ...(schedule.modeRanges?.exam_24h ?? {}) },
  }));
  const [draftBuildings, setDraftBuildings] = useState(() => ({
    building1: { ...DEFAULT_BUILDING_SETTINGS.building1, ...(schedule.buildings?.building1 ?? {}) },
    building2: { ...DEFAULT_BUILDING_SETTINGS.building2, ...(schedule.buildings?.building2 ?? {}) },
  }));
  const [draftCustomHolidays, setDraftCustomHolidays] = useState<HolidayEntry[]>(
    () => schedule.customHolidays ?? []
  );
  const [draftRemovedDefaultHolidays, setDraftRemovedDefaultHolidays] = useState<string[]>(
    () => schedule.removedDefaultHolidays ?? []
  );
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [newHolidayDate, setNewHolidayDate] = useState(() => formatDateISO(new Date()));
  const [newHolidayName, setNewHolidayName] = useState('');
  const [holidayListFilter, setHolidayListFilter] = useState<'month' | 'all'>('month');
  const [savingSchedule, setSavingSchedule] = useState(false);

  const buildNextSchedule = (overrides?: Partial<LibraryScheduleConfig>): LibraryScheduleConfig => ({
    ...schedule,
    modeHours: draftModeHours,
    modeRanges: draftModeRanges,
    buildings: draftBuildings,
    customHolidays: draftCustomHolidays,
    removedDefaultHolidays: draftRemovedDefaultHolidays,
    ...overrides,
  });

  // รายการวันหยุดที่มีผลจริงทั้งหมดจาก draft ปัจจุบัน (สำหรับปฏิทินและลิสต์)
  const effectiveHolidays = useMemo(
    () =>
      getAllEffectiveHolidays({
        ...schedule,
        customHolidays: draftCustomHolidays,
        removedDefaultHolidays: draftRemovedDefaultHolidays,
      }),
    [schedule, draftCustomHolidays, draftRemovedDefaultHolidays]
  );

  const holidayByDate = useMemo(
    () => new Map(effectiveHolidays.map((h) => [h.date, h])),
    [effectiveHolidays]
  );

  const calendarCells = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string; day: number } | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const m = String(month + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      cells.push({ dateStr: `${year}-${m}-${d}`, day });
    }
    return cells;
  }, [calendarMonth]);

  const currentMonthPrefix = `${calendarMonth.year}-${String(calendarMonth.month + 1).padStart(2, '0')}`;
  const visibleHolidays = useMemo(
    () =>
      holidayListFilter === 'month'
        ? effectiveHolidays.filter((h) => h.date.startsWith(currentMonthPrefix))
        : effectiveHolidays,
    [effectiveHolidays, holidayListFilter, currentMonthPrefix]
  );

  const handleAddHoliday = async () => {
    if (!newHolidayDate) return;
    const name = newHolidayName.trim() || t('วันหยุดพิเศษ', 'Special Holiday');
    const nextCustom = [
      ...draftCustomHolidays.filter((h) => h.date !== newHolidayDate),
      { date: newHolidayDate, nameTh: name, nameEn: name },
    ].sort((a, b) => a.date.localeCompare(b.date));
    const nextRemoved = draftRemovedDefaultHolidays.filter((d) => d !== newHolidayDate);
    setDraftCustomHolidays(nextCustom);
    setDraftRemovedDefaultHolidays(nextRemoved);
    setNewHolidayName('');
    await onUpdateSchedule(
      buildNextSchedule({
        customHolidays: nextCustom,
        removedDefaultHolidays: nextRemoved,
      })
    );
  };

  const handleRemoveHoliday = async (dateStr: string) => {
    const nextCustom = draftCustomHolidays.filter((h) => h.date !== dateStr);
    const isDefault = Boolean(THAI_PUBLIC_HOLIDAYS[dateStr]);
    const nextRemoved =
      isDefault && !draftRemovedDefaultHolidays.includes(dateStr)
        ? [...draftRemovedDefaultHolidays, dateStr]
        : draftRemovedDefaultHolidays;
    const nextLegacyHolidays = (schedule.holidays ?? []).filter((d) => d !== dateStr);
    setDraftCustomHolidays(nextCustom);
    setDraftRemovedDefaultHolidays(nextRemoved);
    await onUpdateSchedule(
      buildNextSchedule({
        holidays: nextLegacyHolidays,
        customHolidays: nextCustom,
        removedDefaultHolidays: nextRemoved,
      })
    );
  };

  const handleRestoreDefaultHolidays = async () => {
    setDraftRemovedDefaultHolidays([]);
    await onUpdateSchedule(buildNextSchedule({ removedDefaultHolidays: [] }));
  };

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
  const locale = lang === 'th' ? 'th-TH' : 'en-GB';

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
    const header =
      lang === 'th'
        ? ['วันที่', 'เวลาเริ่ม', 'เวลาสิ้นสุด', 'ห้อง', 'ชั้น', 'ผู้จอง', 'จำนวนสมาชิก', 'สถานะ', 'เวลาเช็กอิน']
        : ['Date', 'Start Time', 'End Time', 'Room', 'Floor', 'Host', 'Members', 'Status', 'Checked In At'];
    const rows = filteredHistory.map((r) => {
      const room = roomMap.get(r.roomId);
      const st = HISTORY_STATUS_STYLE[r.status];
      return [
        formatDateFull(r.reserveDate, lang),
        r.startTime,
        r.endTime,
        room?.roomName ?? r.roomId,
        room ? t(`ชั้น ${room.floor}`, `Floor ${room.floor}`) : '-',
        r.hostName,
        String(r.members.length || 1),
        t(st.labelTh, st.labelEn),
        r.checkedInAt ? new Date(r.checkedInAt).toLocaleString(locale) : '-',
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
      setAddError(t('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร', 'Password must be at least 6 characters'));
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
        setAddError(res.error ?? t('ไม่สามารถเพิ่มสมาชิกได้', 'Unable to add member'));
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
              <h3 className="text-lg font-bold text-slate-900">
                {t('ระบบจัดการหลังบ้าน (Admin Panel)', 'Admin Panel')}
              </h3>
              <p className="text-xs text-slate-500">
                {t(
                  'ดูประวัติการใช้งานห้องรายวัน/ย้อนหลัง, จัดการสมาชิกและสิทธิ์ต่างๆ, เวลาทำการ และเปิด/ปิดห้อง',
                  'View room usage history, manage members and permissions, operating hours, and room availability'
                )}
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
            { id: 'history', label: t(`ประวัติการใช้งานห้อง (${reservations.length})`, `Usage History (${reservations.length})`), icon: History },
            { id: 'members', label: t(`จัดการสมาชิกและสิทธิ์ (${users.length})`, `Members & Roles (${users.length})`), icon: Users },
            { id: 'schedule', label: t('เวลาทำการและอาคาร', 'Hours & Buildings'), icon: Calendar },
            { id: 'rooms', label: t(`จัดการห้อง (${rooms.length})`, `Rooms (${rooms.length})`), icon: Building2 },
            { id: 'checkins', label: t(`รอเช็กอิน (${activeReservations.length})`, `Pending Check-in (${activeReservations.length})`), icon: CheckCircle2 },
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
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    {t('ช่วงเวลา', 'Time Range')}
                  </label>
                  <div className="inline-flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
                    {[
                      { id: 'single_day', label: t('รายวัน', 'Daily') },
                      { id: '7d', label: t('7 วัน', '7d') },
                      { id: '30d', label: t('30 วัน', '30d') },
                      { id: '90d', label: t('3 เดือน', '90d') },
                      { id: 'all', label: t('ทั้งหมด', 'All') },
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
                      {t('เลือกวันที่ (ดูย้อนหลังได้)', 'Select Date')}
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
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    {t('ห้อง', 'Room')}
                  </label>
                  <select
                    value={historyRoomFilter}
                    onChange={(e) => setHistoryRoomFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="ALL">{t(`ทุกห้อง (${rooms.length})`, `All Rooms (${rooms.length})`)}</option>
                    {rooms.map((rm) => (
                      <option key={rm.id} value={rm.id}>
                        {t(`ชั้น ${rm.floor}`, `Fl.${rm.floor}`)} • {rm.roomName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    {t('สถานะ', 'Status')}
                  </label>
                  <select
                    value={historyStatusFilter}
                    onChange={(e) => setHistoryStatusFilter(e.target.value as 'ALL' | ReservationStatus)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="ALL">{t('ทุกสถานะ', 'All Statuses')}</option>
                    <option value="checked_in">{t('เข้าใช้งานแล้ว', 'Checked In')}</option>
                    <option value="confirmed">{t('จองสำเร็จ (รอเช็กอิน)', 'Confirmed (Awaiting Check-in)')}</option>
                    <option value="pending_members">{t('รอยืนยันสมาชิก', 'Pending Members')}</option>
                    <option value="cancelled">{t('ยกเลิกแล้ว', 'Cancelled')}</option>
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
                <Download className="h-3.5 w-3.5" /> {t('ส่งออก CSV', 'Export CSV')}
              </button>
            </div>

            {/* การ์ดสถิติสรุปของวัน/ช่วงที่เลือก */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">{t('รายการทั้งหมด', 'Total')}</div>
                <div className="mt-0.5 text-xl font-bold text-slate-900">{historyStats.total}</div>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3">
                <div className="text-[11px] text-sky-700">{t('เข้าใช้งานแล้ว', 'Checked In')}</div>
                <div className="mt-0.5 text-xl font-bold text-sky-900">{historyStats.checkedIn}</div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <div className="text-[11px] text-emerald-700">{t('จองสำเร็จ (รอเช็กอิน)', 'Confirmed')}</div>
                <div className="mt-0.5 text-xl font-bold text-emerald-900">{historyStats.confirmed}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] text-slate-600">{t('ยกเลิกแล้ว', 'Cancelled')}</div>
                <div className="mt-0.5 text-xl font-bold text-slate-700">{historyStats.cancelled}</div>
              </div>
              <div className="rounded-xl border border-red-200 bg-red-50/70 p-3">
                <div className="text-[11px] text-red-700">{t('No-Show (แบน 30 วัน)', 'No-Show (30d Ban)')}</div>
                <div className="mt-0.5 text-xl font-bold text-red-800">{historyStats.noShow}</div>
              </div>
            </div>

            {/* ตารางประวัติการใช้งานห้อง */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-3">{t('วันที่ / รอบเวลา', 'Date / Time')}</th>
                    <th className="p-3">{t('ห้อง', 'Room')}</th>
                    <th className="p-3">{t('ผู้จอง & สมาชิก', 'Host & Members')}</th>
                    <th className="p-3">{t('สถานะ', 'Status')}</th>
                    <th className="p-3">{t('เวลาเช็กอิน', 'Checked In At')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredHistory.map((r) => {
                    const room = roomMap.get(r.roomId);
                    const st = HISTORY_STATUS_STYLE[r.status];
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="p-3">
                          <div className="font-semibold text-slate-900">
                            {formatDateFull(r.reserveDate, lang)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {r.startTime}–{r.endTime} {t('น.', '')}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-900">{room?.roomName ?? r.roomId}</div>
                          <div className="text-[11px] text-slate-500">
                            {t(`ชั้น ${room?.floor ?? '-'}`, `Floor ${room?.floor ?? '-'}`)} • {room?.building ?? ''}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-medium text-slate-900">{r.hostName}</div>
                          <div className="text-[11px] text-slate-500">
                            {t(`สมาชิกทั้งหมด ${r.members.length || 1} คน`, `${r.members.length || 1} member(s)`)}
                          </div>
                        </td>
                        <td className="p-3">
                          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.cls}`}>
                            {t(st.labelTh, st.labelEn)}
                          </span>
                        </td>
                        <td className="p-3 text-slate-600">
                          {r.checkedInAt
                            ? new Date(r.checkedInAt).toLocaleString(locale, {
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
                        {t('ไม่พบประวัติการใช้งานห้องในช่วงเวลาที่เลือก', 'No room usage history found for the selected period')}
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
                  placeholder={t('ค้นหาสมาชิกด้วยชื่อหรืออีเมล...', 'Search members by name or email...')}
                  className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none"
                >
                  <option value="all">{t(`สมาชิกทั้งหมด (${users.length})`, `All Members (${users.length})`)}</option>
                  <option value="admin">{t('เฉพาะ Admin', 'Admins Only')}</option>
                  <option value="user">{t('เฉพาะผู้ใช้ทั่วไป', 'Regular Users Only')}</option>
                  <option value="true_project">{t('มีสิทธิ์ True-CMU', 'True-CMU Access')}</option>
                  <option value="banned">{t('กำลังถูกแบน 30 วัน', 'Suspended (30d)')}</option>
                </select>
                <button
                  type="button"
                  onClick={() => setShowAddForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-purple-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-900"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {showAddForm ? t('ปิดฟอร์มเพิ่มสมาชิก', 'Close Form') : t('เพิ่มสมาชิกใหม่', 'Add Member')}
                </button>
              </div>
            </div>

            {/* ฟอร์มเพิ่มสมาชิกใหม่ (ใช้งานได้ทั้ง Supabase จริงและ Mock) */}
            {showAddForm && (
              <form
                onSubmit={(e) => void handleAddUser(e)}
                className="rounded-xl border border-purple-200 bg-purple-50/50 p-4"
              >
                <h5 className="mb-3 text-xs font-bold text-purple-900">
                  {t('เพิ่มบัญชีสมาชิกใหม่', 'Add New Member Account')}
                </h5>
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
                    placeholder={t('ชื่อ-นามสกุล', 'Full Name')}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder={t('อีเมล (ทุกโดเมน)', 'Email (any domain)')}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t('ตั้งรหัสผ่าน (อย่างน้อย 6 ตัว)', 'Password (min 6 chars)')}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <label className="flex items-center gap-1.5 font-medium text-slate-700">
                      {t('บทบาท:', 'Role:')}
                      <select
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value as UserRole)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value="user">{t('ผู้ใช้ทั่วไป (User)', 'General User')}</option>
                        <option value="admin">{t('ผู้ดูแลระบบ (Admin)', 'Administrator (Admin)')}</option>
                      </select>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={newIsTrueProject}
                        onChange={(e) => setNewIsTrueProject(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-purple-700"
                      />
                      {t('ให้สิทธิ์โครงการ True-CMU (ห้อง 4)', 'Grant True-CMU Access (Room 4)')}
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={addingUser}
                    className="rounded-lg bg-purple-800 px-4 py-1.5 text-xs font-semibold text-white hover:bg-purple-900 disabled:opacity-60"
                  >
                    {addingUser ? t('กำลังบันทึก...', 'Saving...') : t('บันทึกสมาชิก', 'Save Member')}
                  </button>
                </div>
              </form>
            )}

            {/* ตารางจัดการสมาชิกและสิทธิ์ */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-3">{t('สมาชิก / อีเมล', 'Member / Email')}</th>
                    <th className="p-3">{t('บทบาท (Role)', 'Role')}</th>
                    <th className="p-3">{t('สิทธิ์ห้อง True Lab 4', 'True Lab 4 Access')}</th>
                    <th className="p-3">{t('สถานะการจอง', 'Booking Status')}</th>
                    <th className="p-3 text-right">{t('การจัดการ', 'Actions')}</th>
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
                                {t('บัญชีของคุณ', 'You')}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">{u.email}</div>
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            disabled={isSelf}
                            title={
                              isSelf
                                ? t('ไม่สามารถลดสิทธิ์บัญชีของตัวเองได้', 'Cannot demote your own account')
                                : t('คลิกเพื่อสลับบทบาท User / Admin', 'Click to toggle User / Admin role')
                            }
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
                            {u.isTrueProject ? t('มีสิทธิ์ True-CMU', 'True-CMU') : t('ไม่มีสิทธิ์', 'No Access')}
                          </button>
                        </td>
                        <td className="p-3">
                          {banned ? (
                            <div>
                              <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">
                                {t('ถูกแบน 30 วัน', 'Suspended (30d)')}
                              </span>
                              <div className="mt-0.5 text-[10px] text-red-600">
                                {t('ถึง', 'Until')} {new Date(u.suspendedUntil!).toLocaleDateString(locale)}
                              </div>
                            </div>
                          ) : (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                              {t('ปกติ', 'Active')}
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
                              {banned ? t('ปลดแบน', 'Unban') : t('แบน 30 วัน', 'Ban 30d')}
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => onDeleteUser(u.id)}
                                title={t('ลบสมาชิก', 'Delete Member')}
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
                        {t('ไม่พบสมาชิกที่ตรงกับเงื่อนไขการค้นหา', 'No members matching your search criteria')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* แท็บ 2: กำหนดเวลาเปิด-ปิดแต่ละประเภทและแยกตามอาคาร */}
        {tab === 'schedule' && (
          <div className="space-y-5">
            <section className="space-y-3">
              <div>
                <h4 className="mb-2.5 text-sm font-bold text-slate-800">
                  {t('1. โหมดเวลาทำการและช่วงวันที่ของห้องสมุด', '1. Library Operating Mode & Date Ranges')}
                </h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {(['term_open', 'term_break', 'exam_24h', 'holiday'] as LibraryMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => void onUpdateSchedule(buildNextSchedule({ mode: m }))}
                      className={`rounded-xl border p-3 text-left text-xs font-semibold transition ${
                        schedule.mode === m
                          ? 'border-purple-700 bg-purple-50 text-purple-900 ring-1 ring-purple-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {getModeLabel(m, lang)}
                    </button>
                  ))}
                </div>
              </div>

              {/* กำหนดช่วงวันที่ของ เปิดภาคการศึกษา / ปิดภาคการศึกษา / เปิดบริการ 24 ชม. */}
              <div className="rounded-xl border border-purple-200/80 bg-purple-50/40 p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-purple-950">
                    {t(
                      'กำหนดช่วงวันที่สำหรับแต่ละโหมด (ระบบจะสลับโหมดให้อัตโนมัติตามวันที่ที่ผู้ใช้เลือก)',
                      'Set Date Ranges per Mode (auto-applies based on selected booking date)'
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {t('ลำดับความสำคัญ: 24 ชม. > ปิดภาค > เปิดภาค', 'Priority: 24-Hr > Term Break > Term Open')}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-3">
                  {(
                    [
                      {
                        key: 'term_open',
                        label: t('เปิดภาคการศึกษา', 'Term Open'),
                        badgeCls: 'bg-purple-100 text-purple-800',
                      },
                      {
                        key: 'term_break',
                        label: t('ปิดภาคการศึกษา', 'Term Break'),
                        badgeCls: 'bg-amber-100 text-amber-800',
                      },
                      {
                        key: 'exam_24h',
                        label: t('เปิดบริการ 24 ชม. (ช่วงสอบ)', '24-Hr Exam Period'),
                        badgeCls: 'bg-emerald-100 text-emerald-800',
                      },
                    ] as const
                  ).map((item) => {
                    const range = draftModeRanges[item.key];
                    const hasRange = Boolean(range.startDate || range.endDate);
                    return (
                      <div
                        key={item.key}
                        className="rounded-xl border border-slate-200 bg-white p-3 text-xs"
                      >
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${item.badgeCls}`}>
                            {item.label}
                          </span>
                          {hasRange && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraftModeRanges((prev) => ({
                                  ...prev,
                                  [item.key]: { startDate: '', endDate: '' },
                                }))
                              }
                              className="text-[11px] font-semibold text-slate-400 hover:text-red-600"
                            >
                              {t('ล้างช่วงวัน', 'Clear')}
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <div>
                            <label className="mb-0.5 block text-[10px] font-medium text-slate-500">
                              {t('ตั้งแต่วันที่', 'From')}
                            </label>
                            <input
                              type="date"
                              aria-label={`${item.label} ${t('ตั้งแต่วันที่', 'From')}`}
                              value={range.startDate}
                              onChange={(e) =>
                                setDraftModeRanges((prev) => ({
                                  ...prev,
                                  [item.key]: { ...prev[item.key], startDate: e.target.value },
                                }))
                              }
                              className="w-full rounded-lg border border-slate-300 px-2 py-1 text-[11px] text-slate-800"
                            />
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] font-medium text-slate-500">
                              {t('ถึงวันที่', 'To')}
                            </label>
                            <input
                              type="date"
                              aria-label={`${item.label} ${t('ถึงวันที่', 'To')}`}
                              value={range.endDate}
                              min={range.startDate || undefined}
                              onChange={(e) =>
                                setDraftModeRanges((prev) => ({
                                  ...prev,
                                  [item.key]: { ...prev[item.key], endDate: e.target.value },
                                }))
                              }
                              className="w-full rounded-lg border border-slate-300 px-2 py-1 text-[11px] text-slate-800"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* แก้ไขเวลาเปิด-ปิดแต่ละโหมด (ตั้งค่าเริ่มต้นเป็นเวลาที่กำหนดไว้) */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-800">
                  {t('2. กำหนดเวลาเปิด–ปิดแต่ละประเภท', '2. Configure Opening Hours by Mode')}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setDraftModeHours({
                      term_open: { ...DEFAULT_MODE_HOURS.term_open },
                      term_break: { ...DEFAULT_MODE_HOURS.term_break },
                    });
                    setDraftBuildings({
                      building1: { ...DEFAULT_BUILDING_SETTINGS.building1 },
                      building2: { ...DEFAULT_BUILDING_SETTINGS.building2 },
                    });
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {t('รีเซ็ตเป็นค่าเริ่มต้น', 'Reset Defaults')}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* เปิดภาคการศึกษา */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                  <div className="mb-2.5 font-bold text-purple-900">
                    {t('เปิดภาคการศึกษา (Term Open)', 'Term Open')}
                  </div>
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-slate-700">{t('จันทร์ – ศุกร์', 'Mon – Fri')}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          value={draftModeHours.term_open.weekdayOpen}
                          onChange={(e) =>
                            setDraftModeHours((prev) => ({
                              ...prev,
                              term_open: { ...prev.term_open, weekdayOpen: e.target.value },
                            }))
                          }
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        />
                        <span>–</span>
                        <input
                          type="time"
                          value={draftModeHours.term_open.weekdayClose}
                          onChange={(e) =>
                            setDraftModeHours((prev) => ({
                              ...prev,
                              term_open: { ...prev.term_open, weekdayClose: e.target.value },
                            }))
                          }
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={Boolean(draftModeHours.term_open.weekendOpen)}
                          onChange={(e) =>
                            setDraftModeHours((prev) => ({
                              ...prev,
                              term_open: {
                                ...prev.term_open,
                                weekendOpen: e.target.checked ? '10:00' : null,
                                weekendClose: e.target.checked ? '18:00' : null,
                              },
                            }))
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 text-purple-700"
                        />
                        {t('เสาร์ – อาทิตย์', 'Sat – Sun')}
                      </label>
                      {draftModeHours.term_open.weekendOpen ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="time"
                            value={draftModeHours.term_open.weekendOpen}
                            onChange={(e) =>
                              setDraftModeHours((prev) => ({
                                ...prev,
                                term_open: { ...prev.term_open, weekendOpen: e.target.value },
                              }))
                            }
                            className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                          />
                          <span>–</span>
                          <input
                            type="time"
                            value={draftModeHours.term_open.weekendClose ?? '18:00'}
                            onChange={(e) =>
                              setDraftModeHours((prev) => ({
                                ...prev,
                                term_open: { ...prev.term_open, weekendClose: e.target.value },
                              }))
                            }
                            className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                          />
                        </div>
                      ) : (
                        <span className="font-semibold text-red-600">{t('ปิดบริการ', 'Closed')}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* ปิดภาคการศึกษา */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                  <div className="mb-2.5 font-bold text-purple-900">
                    {t('ปิดภาคการศึกษา (Term Break)', 'Term Break')}
                  </div>
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-slate-700">{t('จันทร์ – ศุกร์', 'Mon – Fri')}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          value={draftModeHours.term_break.weekdayOpen}
                          onChange={(e) =>
                            setDraftModeHours((prev) => ({
                              ...prev,
                              term_break: { ...prev.term_break, weekdayOpen: e.target.value },
                            }))
                          }
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        />
                        <span>–</span>
                        <input
                          type="time"
                          value={draftModeHours.term_break.weekdayClose}
                          onChange={(e) =>
                            setDraftModeHours((prev) => ({
                              ...prev,
                              term_break: { ...prev.term_break, weekdayClose: e.target.value },
                            }))
                          }
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={Boolean(draftModeHours.term_break.weekendOpen)}
                          onChange={(e) =>
                            setDraftModeHours((prev) => ({
                              ...prev,
                              term_break: {
                                ...prev.term_break,
                                weekendOpen: e.target.checked ? '10:00' : null,
                                weekendClose: e.target.checked ? '16:30' : null,
                              },
                            }))
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 text-purple-700"
                        />
                        {t('เสาร์ – อาทิตย์', 'Sat – Sun')}
                      </label>
                      {draftModeHours.term_break.weekendOpen ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="time"
                            value={draftModeHours.term_break.weekendOpen}
                            onChange={(e) =>
                              setDraftModeHours((prev) => ({
                                ...prev,
                                term_break: { ...prev.term_break, weekendOpen: e.target.value },
                              }))
                            }
                            className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                          />
                          <span>–</span>
                          <input
                            type="time"
                            value={draftModeHours.term_break.weekendClose ?? '16:30'}
                            onChange={(e) =>
                              setDraftModeHours((prev) => ({
                                ...prev,
                                term_break: { ...prev.term_break, weekendClose: e.target.value },
                              }))
                            }
                            className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                          />
                        </div>
                      ) : (
                        <span className="font-semibold text-red-600">{t('ปิดบริการ', 'Closed')}</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* กำหนดการเปิด-ปิดและเวลาเฉพาะแต่ละอาคาร */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h4 className="mb-1 text-sm font-bold text-slate-800">
                {t('3. กำหนดเวลาเปิด–ปิดแยกตามอาคาร', '3. Building-Specific Opening Controls')}
              </h4>
              <p className="mb-3 text-xs text-slate-500">
                {t(
                  'ใช้กรณีเปิดเฉพาะบางอาคาร หรือแต่ละอาคารเปิด–ปิดไม่พร้อมกัน (วันหยุดราชการไทยจะปิดบริการอัตโนมัติ)',
                  'Use when only one building is open or buildings operate on different schedules (Thai public holidays close automatically).'
                )}
              </p>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {(['building1', 'building2'] as BuildingKey[]).map((bKey) => {
                  const bCfg = draftBuildings[bKey];
                  const title =
                    bKey === 'building1'
                      ? t('อาคาร 1 (ชั้น 1 • True Lab@CMU)', 'Building 1 (Floor 1 • True Lab@CMU)')
                      : t('อาคาร 2 (ชั้น 2 • Group Study & โซน 15)', 'Building 2 (Floor 2 • Group & Zone 15)');
                  return (
                    <div key={bKey} className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">{title}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftBuildings((prev) => ({
                              ...prev,
                              [bKey]: { ...prev[bKey], isOpen: !prev[bKey].isOpen },
                            }))
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            bCfg.isOpen
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {bCfg.isOpen ? t('เปิดอาคาร', 'Open') : t('ปิดอาคาร', 'Closed')}
                        </button>
                      </div>

                      {bCfg.isOpen && (
                        <div className="space-y-2 border-t border-slate-100 pt-2.5">
                          <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                            <input
                              type="checkbox"
                              checked={bCfg.useCustomHours}
                              onChange={(e) =>
                                setDraftBuildings((prev) => ({
                                  ...prev,
                                  [bKey]: { ...prev[bKey], useCustomHours: e.target.checked },
                                }))
                              }
                              className="h-3.5 w-3.5 rounded border-slate-300 text-purple-700"
                            />
                            {t('กำหนดเวลาเปิด–ปิดเฉพาะอาคารนี้', 'Use custom hours for this building')}
                          </label>
                          {bCfg.useCustomHours ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="time"
                                value={bCfg.openTime}
                                onChange={(e) =>
                                  setDraftBuildings((prev) => ({
                                    ...prev,
                                    [bKey]: { ...prev[bKey], openTime: e.target.value },
                                  }))
                                }
                                className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                              />
                              <span>–</span>
                              <input
                                type="time"
                                value={bCfg.closeTime}
                                onChange={(e) =>
                                  setDraftBuildings((prev) => ({
                                    ...prev,
                                    [bKey]: { ...prev[bKey], closeTime: e.target.value },
                                  }))
                                }
                                className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                              />
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-500">
                              {t('ใช้เวลาเปิด–ปิดตามโหมดหลักของห้องสมุด', 'Follows main library mode hours')}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  disabled={savingSchedule}
                  onClick={async () => {
                    setSavingSchedule(true);
                    try {
                      await onUpdateSchedule(buildNextSchedule());
                    } finally {
                      setSavingSchedule(false);
                    }
                  }}
                  className="rounded-xl bg-purple-800 px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-purple-900 disabled:opacity-60"
                >
                  {savingSchedule
                    ? t('กำลังบันทึก...', 'Saving...')
                    : t('บันทึกช่วงวัน เวลาทำการ และการตั้งค่าอาคาร', 'Save Ranges, Hours & Building Settings')}
                </button>
              </div>
            </section>

            {/* 4. ปฏิทินและรายการวันหยุด (แสดงลิสต์ + ปฏิทิน + เพิ่ม/ลบวันหยุดได้) */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-800">
                    {t('4. ปฏิทินและรายการวันหยุด (เพิ่ม / ลบวันหยุดได้)', '4. Holiday Calendar & List (Add / Remove)')}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {t(
                      'วันที่อยู่ในรายการวันหยุดจะปิดระบบจองห้องอัตโนมัติ — คลิกวันที่บนปฏิทินเพื่อเลือกเพิ่มวันหยุดได้ทันที',
                      'Dates in the holiday list automatically close bookings — click any date on the calendar to select it.'
                    )}
                  </p>
                </div>
                {draftRemovedDefaultHolidays.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleRestoreDefaultHolidays()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {t(
                      `คืนค่าวันหยุดราชการ (${draftRemovedDefaultHolidays.length})`,
                      `Restore Default Holidays (${draftRemovedDefaultHolidays.length})`
                    )}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* ฝั่งซ้าย: ปฏิทินรายเดือน */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="mb-3 flex items-center justify-between">
                    <button
                      type="button"
                      aria-label={t('เดือนก่อนหน้า', 'Previous Month')}
                      onClick={() =>
                        setCalendarMonth((prev) =>
                          prev.month === 0
                            ? { year: prev.year - 1, month: 11 }
                            : { year: prev.year, month: prev.month - 1 }
                        )
                      }
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <div className="text-xs font-bold text-slate-900">
                      {new Date(calendarMonth.year, calendarMonth.month, 1).toLocaleDateString(
                        lang === 'th' ? 'th-TH' : 'en-US',
                        { month: 'long', year: 'numeric' }
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label={t('เดือนถัดไป', 'Next Month')}
                      onClick={() =>
                        setCalendarMonth((prev) =>
                          prev.month === 11
                            ? { year: prev.year + 1, month: 0 }
                            : { year: prev.year, month: prev.month + 1 }
                        )
                      }
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500">
                    {(lang === 'th'
                      ? ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.']
                      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                    ).map((dayLabel) => (
                      <div key={dayLabel} className="py-1">
                        {dayLabel}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {calendarCells.map((cell, idx) => {
                      if (!cell) {
                        return <div key={`empty-${idx}`} className="h-9" />;
                      }
                      const hol = holidayByDate.get(cell.dateStr);
                      const isPicked = newHolidayDate === cell.dateStr;
                      return (
                        <button
                          key={cell.dateStr}
                          type="button"
                          title={hol ? (lang === 'th' ? hol.nameTh : hol.nameEn) : cell.dateStr}
                          onClick={() => setNewHolidayDate(cell.dateStr)}
                          className={`flex h-9 flex-col items-center justify-center rounded-lg border text-xs transition ${
                            hol
                              ? 'border-red-300 bg-red-50 font-bold text-red-700 hover:bg-red-100'
                              : 'border-slate-100 bg-white text-slate-700 hover:bg-slate-100'
                          } ${isPicked ? 'ring-2 ring-purple-700 ring-offset-1' : ''}`}
                        >
                          <span>{cell.day}</span>
                          {hol && <span className="h-1 w-1 rounded-full bg-red-600" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rounded border border-red-300 bg-red-100" />
                      {t('วันหยุด (ปิดจอง)', 'Holiday (Closed)')}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rounded border-2 border-purple-700" />
                      {t('วันที่เลือก', 'Selected')}
                    </span>
                  </div>
                </div>

                {/* ฝั่งขวา: ฟอร์มเพิ่มวันหยุด + ลิสต์รายการวันหยุด */}
                <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="space-y-2 rounded-xl border border-purple-100 bg-purple-50/50 p-3">
                    <div className="text-xs font-bold text-purple-950">
                      {t('เพิ่มวันหยุดใหม่', 'Add New Holiday')}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="date"
                        aria-label={t('วันที่หยุด', 'Holiday Date')}
                        value={newHolidayDate}
                        onChange={(e) => setNewHolidayDate(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                      />
                      <input
                        type="text"
                        placeholder={t('ชื่อวันหยุด เช่น วันหยุดพิเศษ มช.', 'Holiday name...')}
                        value={newHolidayName}
                        onChange={(e) => setNewHolidayName(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleAddHoliday()}
                      className="inline-flex items-center gap-1 rounded-lg bg-purple-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-900"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t('เพิ่มวันหยุด', 'Add Holiday')}
                    </button>
                  </div>

                  {/* ตัวกรองเดือนนี้ / ทั้งหมด */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      {t(
                        `รายการวันหยุด (${visibleHolidays.length})`,
                        `Holiday List (${visibleHolidays.length})`
                      )}
                    </span>
                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setHolidayListFilter('month')}
                        className={`rounded-md px-2.5 py-1 transition ${
                          holidayListFilter === 'month'
                            ? 'bg-purple-800 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t('เดือนนี้', 'This Month')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setHolidayListFilter('all')}
                        className={`rounded-md px-2.5 py-1 transition ${
                          holidayListFilter === 'all'
                            ? 'bg-purple-800 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t(`ทั้งหมด (${effectiveHolidays.length})`, `All (${effectiveHolidays.length})`)}
                      </button>
                    </div>
                  </div>

                  {/* ลิสต์รายการวันหยุด */}
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {visibleHolidays.map((h) => {
                      const isCustom = draftCustomHolidays.some((c) => c.date === h.date);
                      return (
                        <div
                          key={h.date}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-red-700">
                                {formatDateFull(h.date, lang)}
                              </span>
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                  isCustom
                                    ? 'bg-purple-100 text-purple-800'
                                    : 'bg-red-100 text-red-700'
                                }`}
                              >
                                {isCustom ? t('เพิ่มเอง', 'Custom') : t('ราชการ', 'Official')}
                              </span>
                            </div>
                            <div className="truncate text-[11px] text-slate-600">
                              {lang === 'th' ? h.nameTh : h.nameEn}
                            </div>
                          </div>
                          <button
                            type="button"
                            title={t('ลบวันหยุดนี้', 'Remove this holiday')}
                            onClick={() => void handleRemoveHoliday(h.date)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            {t('ลบ', 'Remove')}
                          </button>
                        </div>
                      );
                    })}
                    {visibleHolidays.length === 0 && (
                      <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                        {t('ไม่มีวันหยุดในเดือนนี้', 'No holidays in this month')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* แท็บ 3: เปิด/ปิดห้องแบบอาคาร/ชั้น และรายห้อง */}
        {tab === 'rooms' && (
          <div className="space-y-4">
            {/* แถบปุ่มลัดเปิด/ปิดแบบอาคารและชั้น */}
            <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-3.5">
              <div className="mb-2.5 text-xs font-bold text-purple-900">
                {t('เปิด / ปิดห้องแบบด่วนตามอาคารและชั้น', 'Quick Bulk Toggle by Building & Floor')}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    label: t('อาคาร 1 ทั้งหมด (ชั้น 1 • 4 ห้อง)', 'All Building 1 (Floor 1 • 4 rooms)'),
                    ids: rooms.filter((r) => r.floor === 1).map((r) => r.id),
                  },
                  {
                    label: t('อาคาร 2 ทั้งหมด (ชั้น 2 • 24 ห้อง)', 'All Building 2 (Floor 2 • 24 rooms)'),
                    ids: rooms.filter((r) => r.floor === 2).map((r) => r.id),
                  },
                  {
                    label: t('ชั้น 2 • Group Study (4 ห้อง)', 'Floor 2 • Group Study (4 rooms)'),
                    ids: rooms.filter((r) => r.zoneCode === 'F2_GROUP').map((r) => r.id),
                  },
                  {
                    label: t('ชั้น 2 • ห้องเดี่ยวโซน 15 (20 ห้อง)', 'Floor 2 • Zone 15 Individual (20 rooms)'),
                    ids: rooms.filter((r) => r.zoneCode === 'F2_INDIVIDUAL').map((r) => r.id),
                  },
                ].map((group) => {
                  const activeCount = rooms.filter((r) => group.ids.includes(r.id) && r.isActive).length;
                  return (
                    <div
                      key={group.label}
                      className="flex items-center justify-between gap-2 rounded-xl border border-purple-200/80 bg-white px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-800">{group.label}</div>
                        <div className="text-[11px] text-slate-500">
                          {t(`เปิดอยู่ ${activeCount}/${group.ids.length} ห้อง`, `Open ${activeCount}/${group.ids.length}`)}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => onBulkToggleRooms(group.ids, true)}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          {t('เปิด', 'Open')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onBulkToggleRooms(group.ids, false)}
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                        >
                          {t('ปิด', 'Close')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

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
                    <div className="font-semibold">
                      {room.roomName}{' '}
                      <span className="font-normal text-slate-500">
                        ({formatRoomCapacityText(room, lang)})
                      </span>
                    </div>
                    <div className="text-[11px] opacity-70">
                      {t(`ชั้น ${room.floor}`, `Floor ${room.floor}`)} • {room.building}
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
          </div>
        )}

        {/* แท็บ 4: รายการรอเช็กอิน */}
        {tab === 'checkins' && (
          <div className="space-y-2">
            {activeReservations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                {t('ไม่มีรายการที่รอเช็กอินในขณะนี้', 'No bookings awaiting check-in')}
              </div>
            ) : (
              activeReservations.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900">{roomMap.get(r.roomId)?.roomName}</span>{' '}
                    • {formatDateFull(r.reserveDate, lang)} ({r.startTime}–{r.endTime}) •{' '}
                    {t('ผู้จอง:', 'Host:')} {r.hostName}
                  </div>
                  <button
                    type="button"
                    onClick={() => onAdminCheckIn(r.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-700 px-3 py-1.5 font-semibold text-white hover:bg-sky-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> {t('กด Check-in แทน', 'Check In')}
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
