import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Clock,
  Database,
  Info,
  LayoutGrid,
  LogIn,
  LogOut,
  Map as MapIcon,
  Search,
  Shield,
  Users,
  XCircle,
} from 'lucide-react';
import { INITIAL_ROOMS } from './data/rooms';
import {
  MODE_LABELS,
  canCancelReservation,
  formatDateISO,
  generateTimeSlots,
  getBookableDates,
  getOperatingHours,
  isNoShowExpired,
  isUserSuspended,
  validateBookingEligibility,
} from './lib/rules';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  adminCreateUserRpc,
  adminDeleteUserRpc,
  cancelReservationRpc,
  checkinReservationRpc,
  createReservationRpc,
  fetchAllProfilesFromDb,
  fetchCurrentUserProfile,
  fetchReservationsFromDb,
  fetchRoomsFromDb,
  fetchScheduleFromDb,
  joinGroupReservationRpc,
  linkLineUserId,
  runNoShowCheckRpc,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  subscribeRealtimeUpdates,
  updateLibraryModeDb,
  updateRoomActiveDb,
  updateUserProfileAdminDb,
} from './lib/supabaseService';
import { initLiffSafe, sendBookingReceiptToLineChat } from './lib/liff';
import type {
  LibraryMode,
  LibraryScheduleConfig,
  Reservation,
  Room,
  TimeSlot,
  UserProfile,
  UserRole,
  ZoneCode,
} from './types/booking';
import { FloorPlanView, type RoomVisualStatus } from './components/FloorPlanView';
import { BookingModal } from './components/BookingModal';
import { ScheduleTab } from './components/ScheduleTab';
import { MyBookingsTab } from './components/MyBookingsTab';
import { RulesTab } from './components/RulesTab';
import { AdminPanelModal } from './components/AdminPanelModal';
import { LoginModal } from './components/LoginModal';

type ActiveTab = 'rooms' | 'schedule' | 'my_bookings' | 'rules';
type ViewMode = 'floorplan' | 'cards';

const DEMO_USERS: UserProfile[] = [
  {
    id: 'user-demo-1',
    email: 'somchai.dev@gmail.com',
    fullName: 'สมชาย ใจดี (นักศึกษาทั่วไป)',
    password: '123456',
    role: 'user',
    isTrueProject: false,
    suspendedUntil: null,
  },
  {
    id: 'user-demo-true',
    email: 'nipa.research@gmail.com',
    fullName: 'นิภา วิจัยดี (โครงการ True-CMU)',
    password: '123456',
    role: 'user',
    isTrueProject: true,
    suspendedUntil: null,
  },
  {
    id: 'user-demo-admin',
    email: 'admin.cmul@gmail.com',
    fullName: 'เจ้าหน้าที่หอสมุด (Admin)',
    password: '123456',
    role: 'admin',
    isTrueProject: true,
    suspendedUntil: null,
  },
];

function createInitialMockReservations(today: string): Reservation[] {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = formatDateISO(yesterday);

  return [
    {
      id: 'res-seed-1',
      roomId: 'room-tl-1',
      hostUserId: 'seed-other-1',
      hostName: 'กลุ่มนักศึกษา A',
      reserveDate: today,
      startTime: '10:00',
      endTime: '12:00',
      status: 'confirmed',
      virtualKeyToken: 'CMUL-SEED101',
      members: [
        { userId: 'seed-other-1', fullName: 'กิตติ', email: 'a@gmail.com', joinedAt: new Date().toISOString() },
        { userId: 'seed-other-2', fullName: 'มานี', email: 'b@gmail.com', joinedAt: new Date().toISOString() },
        { userId: 'seed-other-3', fullName: 'ปิติ', email: 'c@gmail.com', joinedAt: new Date().toISOString() },
      ],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'res-seed-2',
      roomId: 'room-ind-206',
      hostUserId: 'seed-other-4',
      hostName: 'วิภา อ่านสอบ',
      reserveDate: today,
      startTime: '08:00',
      endTime: '20:45',
      status: 'confirmed',
      virtualKeyToken: 'CMUL-SEED206',
      members: [
        { userId: 'seed-other-4', fullName: 'วิภา อ่านสอบ', email: 'wipa@gmail.com', joinedAt: new Date().toISOString() },
      ],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'res-seed-3',
      roomId: 'room-ind-215',
      hostUserId: 'seed-other-5',
      hostName: 'ธนา ค้นคว้า',
      reserveDate: today,
      startTime: '08:00',
      endTime: '20:45',
      status: 'checked_in',
      checkedInAt: new Date().toISOString(),
      virtualKeyToken: 'CMUL-SEED215',
      members: [
        { userId: 'seed-other-5', fullName: 'ธนา ค้นคว้า', email: 'tana@gmail.com', joinedAt: new Date().toISOString() },
      ],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'res-seed-yesterday-1',
      roomId: 'room-f2-gs1',
      hostUserId: 'seed-other-6',
      hostName: 'กลุ่มโปรเจกต์ปี 4',
      reserveDate: yesterdayStr,
      startTime: '14:00',
      endTime: '16:00',
      status: 'checked_in',
      checkedInAt: yesterday.toISOString(),
      virtualKeyToken: 'CMUL-PAST01',
      members: [
        { userId: 'seed-other-6', fullName: 'นัท', email: 'nut@gmail.com', joinedAt: yesterday.toISOString() },
        { userId: 'seed-other-7', fullName: 'พลอย', email: 'ploy@gmail.com', joinedAt: yesterday.toISOString() },
        { userId: 'seed-other-8', fullName: 'เจมส์', email: 'james@gmail.com', joinedAt: yesterday.toISOString() },
        { userId: 'seed-other-9', fullName: 'มายด์', email: 'mind@gmail.com', joinedAt: yesterday.toISOString() },
        { userId: 'seed-other-10', fullName: 'เบส', email: 'best@gmail.com', joinedAt: yesterday.toISOString() },
      ],
      createdAt: yesterday.toISOString(),
    },
    {
      id: 'res-seed-yesterday-2',
      roomId: 'room-ind-208',
      hostUserId: 'seed-other-11',
      hostName: 'ปภาดา ใจเย็น',
      reserveDate: yesterdayStr,
      startTime: '08:00',
      endTime: '20:45',
      status: 'no_show',
      members: [
        { userId: 'seed-other-11', fullName: 'ปภาดา ใจเย็น', email: 'papada@gmail.com', joinedAt: yesterday.toISOString() },
      ],
      createdAt: yesterday.toISOString(),
    },
  ];
}

export default function App() {
  const bookableDates = useMemo(() => getBookableDates(), []);
  const todayStr = bookableDates[0] ?? formatDateISO(new Date());

  const [activeTab, setActiveTab] = useState<ActiveTab>('rooms');
  const [viewMode, setViewMode] = useState<ViewMode>('floorplan');
  const [activeMap, setActiveMap] = useState<'floor1' | 'floor2_overview' | 'floor2_zone15'>('floor2_overview');
  const [zoneFilter, setZoneFilter] = useState<'ALL' | ZoneCode>('ALL');

  const [schedule, setSchedule] = useState<LibraryScheduleConfig>({
    mode: 'term_open',
    holidays: [],
  });
  const [rooms, setRooms] = useState<Room[]>(INITIAL_ROOMS);
  const [users, setUsers] = useState<UserProfile[]>(isSupabaseConfigured ? [] : DEMO_USERS);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(
    isSupabaseConfigured ? null : DEMO_USERS[0]
  );
  const [reservations, setReservations] = useState<Reservation[]>(() =>
    isSupabaseConfigured ? [] : createInitialMockReservations(todayStr)
  );
  const [dbLoading, setDbLoading] = useState<boolean>(isSupabaseConfigured);

  const [reserveDate, setReserveDate] = useState<string>(todayStr);
  const groupSlots = useMemo(
    () => generateTimeSlots(reserveDate, 'slot_2hr', schedule),
    [reserveDate, schedule]
  );
  const fullDaySlots = useMemo(
    () => generateTimeSlots(reserveDate, 'full_day', schedule),
    [reserveDate, schedule]
  );

  const [selectedSlotStart, setSelectedSlotStart] = useState<string>('');
  const [modalRoom, setModalRoom] = useState<{ room: Room; slot: TimeSlot | null } | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [liffInfo, setLiffInfo] = useState<{
    isInClient: boolean;
    lineUserId?: string;
    displayName?: string;
  }>({ isInClient: false });

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }, []);

  // โหลดข้อมูลทั้งหมดจาก Supabase จริง (เมื่อตั้งค่า .env แล้ว)
  const refreshFromSupabase = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const [dbRooms, dbSchedule, dbReservations, profile] = await Promise.all([
        fetchRoomsFromDb(),
        fetchScheduleFromDb(),
        fetchReservationsFromDb(),
        fetchCurrentUserProfile(),
      ]);
      if (dbRooms.length > 0) setRooms(dbRooms);
      setSchedule(dbSchedule);
      setReservations(dbReservations);
      setCurrentUser(profile);

      if (profile?.role === 'admin') {
        const allProfiles = await fetchAllProfilesFromDb();
        setUsers(allProfiles);
      } else if (profile) {
        setUsers([profile]);
      } else {
        setUsers([]);
      }
    } catch (err) {
      showToast('error', `โหลดข้อมูลฐานข้อมูลไม่สำเร็จ: ${(err as Error).message}`);
    } finally {
      setDbLoading(false);
    }
  }, [showToast]);

  // เชื่อม Supabase Auth State Change + Realtime Subscriptions
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    void refreshFromSupabase();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void refreshFromSupabase();
    });
    const unsubscribeRealtime = subscribeRealtimeUpdates(() => {
      void refreshFromSupabase();
    });

    return () => {
      subscription.unsubscribe();
      unsubscribeRealtime();
    };
  }, [refreshFromSupabase]);

  // เลือกรอบเวลาแรกที่ยังไม่ผ่านไปโดยอัตโนมัติเมื่อเปลี่ยนวันหรือโหมด
  useEffect(() => {
    const firstValid = groupSlots.find((s) => !s.isPast) ?? groupSlots[0];
    setSelectedSlotStart(firstValid?.startTime ?? '');
  }, [groupSlots]);

  // เริ่มต้น LINE LIFF และผูก line_user_id เมื่อล็อกอินแล้ว
  useEffect(() => {
    void initLiffSafe().then((state) => {
      setLiffInfo({
        isInClient: state.isInClient,
        lineUserId: state.lineUserId,
        displayName: state.displayName,
      });
    });

    const params = new URLSearchParams(window.location.search);
    if (params.get('join')) {
      setActiveTab('my_bookings');
    }
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured && currentUser && liffInfo.lineUserId && !currentUser.lineUserId) {
      void linkLineUserId(currentUser.id, liffInfo.lineUserId);
    }
  }, [currentUser, liffInfo.lineUserId]);

  const activeGroupSlot = useMemo(
    () => groupSlots.find((s) => s.startTime === selectedSlotStart) ?? groupSlots[0] ?? null,
    [groupSlots, selectedSlotStart]
  );

  const getSlotForRoom = (room: Room): TimeSlot | null =>
    room.bookingMode === 'full_day' ? (fullDaySlots[0] ?? null) : activeGroupSlot;

  const getRoomVisualStatus = (room: Room): RoomVisualStatus => {
    const slot = getSlotForRoom(room);
    if (!room.isActive || !slot || slot.isPast) return 'disabled';

    const occupied = reservations.some(
      (r) =>
        r.roomId === room.id &&
        r.reserveDate === reserveDate &&
        (room.bookingMode === 'full_day' || r.startTime === slot.startTime) &&
        (r.status === 'confirmed' || r.status === 'checked_in')
    );
    if (occupied) return 'occupied';

    if (
      room.requiresTrueProject &&
      (!currentUser || (!currentUser.isTrueProject && currentUser.role !== 'admin'))
    ) {
      return 'restricted';
    }
    return 'available';
  };

  const operatingToday = getOperatingHours(reserveDate, schedule);
  const availableCount = rooms.filter((r) => getRoomVisualStatus(r) === 'available').length;
  const filteredRooms =
    zoneFilter === 'ALL' ? rooms : rooms.filter((r) => r.zoneCode === zoneFilter);

  const handleOpenRoomModal = (room: Room, customSlot?: TimeSlot) => {
    const slot = customSlot ?? getSlotForRoom(room);
    setModalRoom({ room, slot });
  };

  const handleConfirmBooking = async () => {
    if (!modalRoom || !modalRoom.slot || !currentUser) return;
    const { room, slot } = modalRoom;

    if (isSupabaseConfigured) {
      try {
        const created = await createReservationRpc({
          roomId: room.id,
          reserveDate,
          startTime: slot.startTime,
          endTime: slot.endTime,
        });
        setModalRoom(null);
        setActiveTab('my_bookings');
        await refreshFromSupabase();
        const vkey = created.virtual_key_token as string | null;
        if (vkey) {
          await sendBookingReceiptToLineChat({
            roomName: room.roomName,
            reserveDate,
            timeLabel: slot.label,
            virtualKeyToken: vkey,
          });
          showToast('success', `จอง ${room.roomName} สำเร็จ! Virtual Key: ${vkey}`);
        } else {
          showToast(
            'success',
            `สร้างคำขอจอง ${room.roomName} แล้ว — ส่งลิงก์เชิญเพื่อนให้ครบ ${room.minMembers} คน`
          );
        }
      } catch (err) {
        showToast('error', (err as Error).message);
      }
      return;
    }

    // โหมด Mock Demo
    const check = validateBookingEligibility({
      user: currentUser,
      room,
      reserveDate,
      startTime: slot.startTime,
      reservations,
      schedule,
    });
    if (!check.ok) {
      showToast('error', check.reason ?? 'ไม่สามารถจองห้องได้');
      return;
    }

    const nowIso = new Date().toISOString();
    const isInstantConfirm = room.roomType === 'individual' || room.minMembers <= 1;
    const vkey = isInstantConfirm
      ? `CMUL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
      : undefined;
    const inviteCode = !isInstantConfirm
      ? Math.random().toString(36).slice(2, 10).toUpperCase()
      : undefined;

    const newRes: Reservation = {
      id: `res-${Date.now()}`,
      roomId: room.id,
      hostUserId: currentUser.id,
      hostName: currentUser.fullName,
      reserveDate,
      startTime: slot.startTime,
      endTime: slot.endTime,
      status: isInstantConfirm ? 'confirmed' : 'pending_members',
      inviteCode,
      virtualKeyToken: vkey,
      members: [
        {
          userId: currentUser.id,
          fullName: currentUser.fullName,
          email: currentUser.email,
          joinedAt: nowIso,
        },
      ],
      createdAt: nowIso,
    };

    setReservations((prev) => [newRes, ...prev]);
    setModalRoom(null);
    setActiveTab('my_bookings');

    if (isInstantConfirm && vkey) {
      await sendBookingReceiptToLineChat({
        roomName: room.roomName,
        reserveDate,
        timeLabel: slot.label,
        virtualKeyToken: vkey,
      });
      showToast('success', `จอง ${room.roomName} สำเร็จ! ได้รับ Virtual Key: ${vkey}`);
    } else {
      showToast(
        'success',
        `สร้างคำขอจอง ${room.roomName} แล้ว — ส่งลิงก์เชิญเพื่อนให้ครบ ${room.minMembers} คนเพื่อล็อกห้อง`
      );
    }
  };

  const confirmReservationAndCancelRivals = (targetId: string, updatedList: Reservation[]) => {
    const target = updatedList.find((r) => r.id === targetId);
    if (!target) return updatedList;
    const room = rooms.find((rm) => rm.id === target.roomId);
    if (!room) return updatedList;

    const alreadyTaken = updatedList.some(
      (r) =>
        r.id !== target.id &&
        r.roomId === target.roomId &&
        r.reserveDate === target.reserveDate &&
        r.startTime === target.startTime &&
        (r.status === 'confirmed' || r.status === 'checked_in')
    );
    if (alreadyTaken) {
      showToast('error', 'ห้องนี้ถูกกลุ่มอื่นยืนยันครบก่อนแล้ว กรุณาเลือกห้องอื่น');
      return updatedList.map((r) => (r.id === target.id ? { ...r, status: 'cancelled' as const } : r));
    }

    if (target.members.length >= room.minMembers) {
      const vkey = `CMUL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      showToast('success', `สมาชิกครบ ${room.minMembers} คนแล้ว! ยืนยันห้อง ${room.roomName} สำเร็จ`);
      return updatedList.map((r) => {
        if (r.id === target.id) {
          return { ...r, status: 'confirmed' as const, virtualKeyToken: vkey };
        }
        if (
          r.roomId === target.roomId &&
          r.reserveDate === target.reserveDate &&
          r.startTime === target.startTime &&
          r.status === 'pending_members'
        ) {
          return { ...r, status: 'cancelled' as const };
        }
        return r;
      });
    }
    return updatedList;
  };

  const handleSimulateMemberJoin = (reservationId: string) => {
    setReservations((prev) => {
      const target = prev.find((r) => r.id === reservationId);
      if (!target || target.status !== 'pending_members') return prev;
      const idx = target.members.length + 1;
      const next = prev.map((r) =>
        r.id === reservationId
          ? {
              ...r,
              members: [
                ...r.members,
                {
                  userId: `mock-friend-${Date.now()}-${idx}`,
                  fullName: `เพื่อนร่วมกลุ่มคนที่ ${idx}`,
                  email: `friend${idx}@gmail.com`,
                  joinedAt: new Date().toISOString(),
                },
              ],
            }
          : r
      );
      return confirmReservationAndCancelRivals(reservationId, next);
    });
  };

  const handleJoinByCode = async (code: string) => {
    if (!currentUser) {
      setShowLoginModal(true);
      return;
    }
    if (isSupabaseConfigured) {
      try {
        await joinGroupReservationRpc(code);
        await refreshFromSupabase();
        showToast('success', 'ยืนยันเข้าร่วมห้องค้นคว้ากลุ่มเรียบร้อยแล้ว!');
      } catch (err) {
        showToast('error', (err as Error).message);
      }
      return;
    }

    if (isUserSuspended(currentUser)) {
      showToast('error', 'บัญชีของคุณถูกระงับสิทธิ์ 30 วัน ไม่สามารถเข้าร่วมกลุ่มได้');
      return;
    }
    const target = reservations.find(
      (r) => r.inviteCode?.toUpperCase() === code.toUpperCase() && r.status === 'pending_members'
    );
    if (!target) {
      showToast('error', 'ไม่พบรหัสเชิญนี้ หรือคำขอจองไม่ได้อยู่ในสถานะรอยืนยันแล้ว');
      return;
    }
    if (target.members.some((m) => m.userId === currentUser.id)) {
      showToast('error', 'คุณยืนยันเข้าร่วมรายการจองนี้อยู่แล้ว');
      return;
    }

    setReservations((prev) => {
      const next = prev.map((r) =>
        r.id === target.id
          ? {
              ...r,
              members: [
                ...r.members,
                {
                  userId: currentUser.id,
                  fullName: currentUser.fullName,
                  email: currentUser.email,
                  joinedAt: new Date().toISOString(),
                },
              ],
            }
          : r
      );
      return confirmReservationAndCancelRivals(target.id, next);
    });
  };

  const handleCancelReservation = async (reservationId: string) => {
    if (!currentUser) return;
    if (isSupabaseConfigured) {
      try {
        await cancelReservationRpc(reservationId);
        await refreshFromSupabase();
        showToast('success', 'ยกเลิกการจองเรียบร้อยแล้ว');
      } catch (err) {
        showToast('error', (err as Error).message);
      }
      return;
    }

    const target = reservations.find((r) => r.id === reservationId);
    if (!target) return;
    const check = canCancelReservation(target, currentUser);
    if (!check.allowed) {
      showToast('error', check.reason ?? 'ไม่สามารถยกเลิกได้');
      return;
    }
    setReservations((prev) =>
      prev.map((r) => (r.id === reservationId ? { ...r, status: 'cancelled' } : r))
    );
    showToast('success', 'ยกเลิกการจองเรียบร้อยแล้ว');
  };

  const handleCheckIn = async (reservationId: string) => {
    if (isSupabaseConfigured) {
      try {
        await checkinReservationRpc(reservationId);
        await refreshFromSupabase();
        showToast('success', 'เช็กอินเข้าใช้ห้องเรียบร้อยแล้ว');
      } catch (err) {
        showToast('error', (err as Error).message);
      }
      return;
    }

    setReservations((prev) =>
      prev.map((r) =>
        r.id === reservationId
          ? { ...r, status: 'checked_in', checkedInAt: new Date().toISOString() }
          : r
      )
    );
    showToast('success', 'เช็กอินเข้าใช้ห้องเรียบร้อยแล้ว');
  };

  const handleRunNoShowCheck = async () => {
    if (isSupabaseConfigured) {
      try {
        const count = await runNoShowCheckRpc();
        await refreshFromSupabase();
        showToast(
          count > 0 ? 'error' : 'success',
          count > 0
            ? `ตัดสิทธิ์ No-Show ${count} รายการ และระงับสิทธิ์ 30 วันเรียบร้อย`
            : 'ไม่พบรายการ No-Show ที่เลยเวลาเริ่ม 15 นาทีในขณะนี้'
        );
      } catch (err) {
        showToast('error', (err as Error).message);
      }
      return;
    }

    const expired = reservations.filter((r) => isNoShowExpired(r));
    if (expired.length === 0) {
      showToast('success', 'ไม่พบรายการ No-Show ที่เลยเวลาเริ่ม 15 นาทีในขณะนี้');
      return;
    }
    const banUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const penalizedUserIds = new Set<string>();
    expired.forEach((r) => {
      penalizedUserIds.add(r.hostUserId);
      r.members.forEach((m) => penalizedUserIds.add(m.userId));
    });

    setReservations((prev) =>
      prev.map((r) => (expired.some((e) => e.id === r.id) ? { ...r, status: 'no_show' } : r))
    );
    setUsers((prev) =>
      prev.map((u) => (penalizedUserIds.has(u.id) ? { ...u, suspendedUntil: banUntil } : u))
    );
    if (currentUser && penalizedUserIds.has(currentUser.id)) {
      setCurrentUser({ ...currentUser, suspendedUntil: banUntil });
    }
    showToast('error', `ตัดสิทธิ์ No-Show ${expired.length} รายการ และระงับสิทธิ์ 30 วันเรียบร้อย`);
  };

  const handleLogin = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (isSupabaseConfigured) {
      try {
        await signInWithEmail(email, password);
        await refreshFromSupabase();
        setShowLoginModal(false);
        showToast('success', `เข้าสู่ระบบด้วยอีเมล ${email} เรียบร้อย`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: (err as Error).message };
      }
    }

    const existing = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!existing) {
      return { ok: false, error: 'ไม่พบบัญชีอีเมลนี้ กรุณาสมัครสมาชิกใหม่ก่อนใช้งาน' };
    }
    if (existing.password && existing.password !== password) {
      return { ok: false, error: 'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง' };
    }
    setCurrentUser(existing);
    setShowLoginModal(false);
    showToast('success', `เข้าสู่ระบบด้วยอีเมล ${existing.email} เรียบร้อย`);
    return { ok: true };
  };

  const handleRegister = async (params: {
    email: string;
    fullName: string;
    password: string;
  }): Promise<{ ok: boolean; error?: string; info?: string }> => {
    if (isSupabaseConfigured) {
      try {
        const res = await signUpWithEmail(params.email, params.password, params.fullName);
        if (res.needsEmailConfirm) {
          return {
            ok: true,
            info: 'สมัครสมาชิกสำเร็จ! กรุณาตรวจสอบอีเมลของคุณเพื่อกดลิงก์ยืนยันก่อนเข้าสู่ระบบ',
          };
        }
        await refreshFromSupabase();
        setShowLoginModal(false);
        showToast('success', `สมัครสมาชิกสำเร็จ! ยินดีต้อนรับคุณ ${params.fullName}`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: (err as Error).message };
      }
    }

    const exists = users.some((u) => u.email.toLowerCase() === params.email.toLowerCase());
    if (exists) {
      return { ok: false, error: 'อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบหรือใช้อีเมลอื่น' };
    }
    const newUser: UserProfile = {
      id: `user-${Date.now()}`,
      email: params.email,
      fullName: params.fullName,
      password: params.password,
      role: 'user',
      isTrueProject: false,
      suspendedUntil: null,
    };
    setUsers((prev) => [...prev, newUser]);
    setCurrentUser(newUser);
    setShowLoginModal(false);
    showToast('success', `สมัครสมาชิกสำเร็จ! ยินดีต้อนรับคุณ ${newUser.fullName}`);
    return { ok: true };
  };

  const handleGoogleLogin = async (): Promise<{ ok: boolean; error?: string }> => {
    if (isSupabaseConfigured) {
      try {
        await signInWithGoogle();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: (err as Error).message };
      }
    }

    // โหมด Mock Demo จำลองการเชื่อมต่อบัญชี Google
    const googleEmail = 'google.user@gmail.com';
    const existing = users.find((u) => u.email === googleEmail);
    if (existing) {
      setCurrentUser(existing);
    } else {
      const googleUser: UserProfile = {
        id: `user-google-${Date.now()}`,
        email: googleEmail,
        fullName: 'ผู้ใช้บัญชี Google (Demo)',
        role: 'user',
        isTrueProject: false,
        suspendedUntil: null,
      };
      setUsers((prev) => [...prev, googleUser]);
      setCurrentUser(googleUser);
    }
    setShowLoginModal(false);
    showToast('success', 'เข้าสู่ระบบด้วยบัญชี Google (Demo) เรียบร้อย — เชื่อม .env Supabase เพื่อใช้ Google OAuth จริง');
    return { ok: true };
  };

  const handleLogout = async () => {
    if (isSupabaseConfigured) {
      await signOutUser();
    }
    setCurrentUser(null);
    showToast('success', 'ออกจากระบบเรียบร้อยแล้ว');
  };

  const handleAdminCreateUser = async (params: {
    fullName: string;
    email: string;
    password: string;
    role: UserRole;
    isTrueProject: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (isSupabaseConfigured) {
      try {
        await adminCreateUserRpc(params);
        await refreshFromSupabase();
        showToast('success', `เพิ่มสมาชิก ${params.fullName} ลงฐานข้อมูลจริงเรียบร้อยแล้ว`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: (err as Error).message };
      }
    }

    const exists = users.some((u) => u.email.toLowerCase() === params.email.toLowerCase());
    if (exists) {
      return { ok: false, error: 'อีเมลนี้มีอยู่ในระบบแล้ว' };
    }
    const newUser: UserProfile = {
      id: `user-${Date.now()}`,
      email: params.email,
      fullName: params.fullName,
      password: params.password,
      role: params.role,
      isTrueProject: params.isTrueProject,
      suspendedUntil: null,
    };
    setUsers((prev) => [...prev, newUser]);
    showToast('success', `เพิ่มสมาชิก ${newUser.fullName} เรียบร้อยแล้ว`);
    return { ok: true };
  };

  const activeUserBookings = useMemo(() => {
    if (!currentUser) return [];
    return reservations.filter(
      (r) =>
        (r.status === 'pending_members' || r.status === 'confirmed') &&
        (r.hostUserId === currentUser.id || r.members.some((m) => m.userId === currentUser.id))
    );
  }, [currentUser, reservations]);

  const modalOwnReservation = useMemo(() => {
    if (!modalRoom || !currentUser || !modalRoom.slot) return null;
    return (
      reservations.find(
        (r) =>
          r.roomId === modalRoom.room.id &&
          r.reserveDate === reserveDate &&
          (modalRoom.room.bookingMode === 'full_day' || r.startTime === modalRoom.slot!.startTime) &&
          (r.status === 'pending_members' || r.status === 'confirmed') &&
          r.hostUserId === currentUser.id
      ) ?? null
    );
  }, [modalRoom, currentUser, reservations, reserveDate]);

  const modalEligibility =
    modalRoom && currentUser && modalRoom.slot
      ? validateBookingEligibility({
          user: currentUser,
          room: modalRoom.room,
          reserveDate,
          startTime: modalRoom.slot.startTime,
          reservations,
          schedule,
        })
      : { ok: false, reason: 'ไม่มีรอบเวลาที่เปิดให้บริการในขณะนี้' };

  return (
    <div className="min-h-screen bg-slate-50 pb-12 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-800 text-white shadow-xs">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold leading-tight text-slate-900 sm:text-base">
                สำนักหอสมุด มหาวิทยาลัยเชียงใหม่
              </div>
              <div className="text-[11px] text-slate-500">
                CMU Library • Room Reservation {liffInfo.isInClient ? '(LINE LIFF)' : '(Web)'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSupabaseConfigured ? (
              <span className="hidden items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 md:inline-flex">
                <Database className="h-3 w-3" /> เชื่อมฐานข้อมูลจริง (Supabase)
              </span>
            ) : (
              <span className="hidden rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800 md:inline-block">
                โหมด Mock Demo (ใส่ .env เพื่อต่อฐานข้อมูลจริง)
              </span>
            )}
            {currentUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => setShowAdminModal(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-800 hover:bg-purple-100"
              >
                <Shield className="h-3.5 w-3.5" /> Admin
              </button>
            )}
            {currentUser ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowLoginModal(true)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {currentUser.fullName.split(' ')[0]}
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  title="ออกจากระบบ"
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowLoginModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-purple-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-900"
              >
                <LogIn className="h-3.5 w-3.5" /> เข้าสู่ระบบ / สมัครสมาชิก
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section (ธีมสีม่วง มช.) */}
      <section className="bg-gradient-to-br from-purple-950 via-purple-900 to-violet-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-7 sm:py-9">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-purple-100">
            CMU LIBRARY SERVICE • ROOM RESERVATION
          </div>
          <h1 className="text-2xl font-bold sm:text-3xl">
            จองห้องอ่านเดี่ยวและห้องศึกษาค้นคว้ากลุ่ม
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-purple-100/90 sm:text-sm">
            ระบบจองห้องค้นคว้ากลุ่ม (True Lab ชั้น 1, Group Study ชั้น 2) และห้องค้นคว้าส่วนบุคคล 20 ห้อง (โซน 15) อิงแผนผังจริง พร้อมตรวจสอบสถานะว่างแบบเรียลไทม์ผ่านแผนผังและ LINE
          </p>

          {currentUser && isUserSuspended(currentUser) && (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-red-300/60 bg-red-600/90 px-4 py-3 text-xs font-semibold text-white sm:text-sm">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>
                บัญชีของคุณอยู่ในช่วงถูกระงับสิทธิ์การจอง 30 วัน (ปลดแบนวันที่{' '}
                {new Date(currentUser.suspendedUntil!).toLocaleDateString('th-TH', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
                )
              </span>
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
              <div className="flex items-center gap-1.5 text-[11px] text-purple-200">
                <Clock className="h-3.5 w-3.5" /> เวลาเปิดบริการ ({reserveDate})
              </div>
              <div className="mt-1 text-xs font-bold sm:text-sm">{operatingToday.label}</div>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
              <div className="flex items-center gap-1.5 text-[11px] text-purple-200">
                <Calendar className="h-3.5 w-3.5" /> โหมดปฏิทินปัจจุบัน
              </div>
              <div className="mt-1 text-xs font-bold sm:text-sm">{MODE_LABELS[schedule.mode]}</div>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
              <div className="flex items-center gap-1.5 text-[11px] text-purple-200">
                <Users className="h-3.5 w-3.5" /> ระยะเวลาจอง
              </div>
              <div className="mt-1 text-xs font-bold sm:text-sm">กลุ่ม 2 ชม. • เดี่ยวเต็มวัน</div>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
              <div className="flex items-center gap-1.5 text-[11px] text-purple-200">
                <Building2 className="h-3.5 w-3.5" /> ห้องพร้อมใช้งานรอบนี้
              </div>
              <div className="mt-1 text-xs font-bold sm:text-sm">
                ว่าง {availableCount} / {rooms.length} ห้อง
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* แถบเมนู 4 แท็บหลัก */}
      <div className="border-b border-slate-200 bg-white shadow-2xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 overflow-x-auto px-4">
          <div className="flex">
            {[
              { id: 'rooms', label: 'ห้องทั้งหมดและจองห้อง', icon: Building2 },
              { id: 'schedule', label: 'ปฏิทินตรวจสอบตารางห้อง', icon: Calendar },
              { id: 'my_bookings', label: 'ตรวจสอบการจองของฉัน', icon: Search },
              { id: 'rules', label: 'ระเบียบและเงื่อนไข', icon: Info },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as ActiveTab)}
                  className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-3.5 text-xs font-semibold transition sm:px-4 sm:text-sm ${
                    active
                      ? 'border-purple-800 text-purple-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="mx-auto mt-4 max-w-6xl px-4">
          <div
            className={`rounded-xl border px-4 py-3 text-sm font-medium shadow-xs ${
              toast.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* เนื้อหาหลัก */}
      <main className="mx-auto mt-5 max-w-6xl px-4">
        {dbLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            กำลังโหลดข้อมูลห้องและตารางจองจากฐานข้อมูล...
          </div>
        ) : (
          <>
            {activeTab === 'rooms' && (
              <div className="space-y-5">
                {/* แถบแสดงรายการจองปัจจุบันของฉัน พร้อมปุ่มยกเลิกก่อน 15 นาทีในหน้าการจอง */}
                {currentUser && activeUserBookings.length > 0 && (
                  <div className="rounded-2xl border border-purple-200 bg-purple-50/80 p-4 shadow-xs">
                    <div className="mb-2 text-xs font-bold text-purple-900">
                      รายการจองปัจจุบันของคุณ ({activeUserBookings.length} รายการ) — ยกเลิกได้ก่อนถึงเวลาจอง 15 นาที
                    </div>
                    <div className="space-y-2">
                      {activeUserBookings.map((res) => {
                        const room = rooms.find((rm) => rm.id === res.roomId);
                        if (!room) return null;
                        const cancelCheck = canCancelReservation(res, currentUser);
                        return (
                          <div
                            key={res.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-200/80 bg-white px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <span className="font-bold text-slate-900">{room.roomName}</span>
                              <span className="ml-2 text-slate-600">
                                วันที่ {res.reserveDate} • {res.startTime}–{res.endTime} น.
                              </span>
                              <span
                                className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  res.status === 'pending_members'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {res.status === 'pending_members'
                                  ? `รอยืนยันสมาชิก ${res.members.length}/${room.minMembers} คน`
                                  : 'จองสำเร็จ'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setActiveTab('my_bookings')}
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                ดูรายละเอียด
                              </button>
                              <button
                                type="button"
                                disabled={!cancelCheck.allowed}
                                title={cancelCheck.reason}
                                onClick={() => void handleCancelReservation(res.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                {cancelCheck.allowed ? 'ยกเลิกการจอง' : 'หมดเวลายกเลิก (< 15 นาที)'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* แถบเลือกวันที่ + รอบเวลา + สลับมุมมอง Floor Plan / Card View */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          วันที่เข้าใช้งาน (ล่วงหน้า 7 วัน)
                        </label>
                        <select
                          value={reserveDate}
                          onChange={(e) => setReserveDate(e.target.value)}
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-purple-700 focus:outline-none"
                        >
                          {bookableDates.map((d, idx) => (
                            <option key={d} value={d}>
                              {d} {idx === 0 ? '(วันนี้)' : idx === 1 ? '(พรุ่งนี้)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          รอบเวลาห้องกลุ่ม (รอบละ 2 ชม.)
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {groupSlots.length === 0 ? (
                            <span className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                              ปิดบริการ
                            </span>
                          ) : (
                            groupSlots.map((slot) => (
                              <button
                                key={slot.startTime}
                                type="button"
                                disabled={slot.isPast}
                                onClick={() => setSelectedSlotStart(slot.startTime)}
                                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                                  slot.isPast
                                    ? 'cursor-not-allowed bg-slate-100 text-slate-400 line-through'
                                    : activeGroupSlot?.startTime === slot.startTime
                                      ? 'bg-purple-800 text-white shadow-xs'
                                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                              >
                                {slot.label}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="inline-flex shrink-0 self-start rounded-xl bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setViewMode('floorplan')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          viewMode === 'floorplan'
                            ? 'bg-white text-purple-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <MapIcon className="h-3.5 w-3.5" /> แผนผังห้อง SVG
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('cards')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          viewMode === 'cards'
                            ? 'bg-white text-purple-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <LayoutGrid className="h-3.5 w-3.5" /> การ์ดห้อง ({rooms.length})
                      </button>
                    </div>
                  </div>
                </div>

                {viewMode === 'floorplan' ? (
                  <FloorPlanView
                    activeMap={activeMap}
                    onChangeMap={setActiveMap}
                    rooms={rooms}
                    user={currentUser}
                    getRoomStatus={getRoomVisualStatus}
                    onSelectRoom={(room) => handleOpenRoomModal(room)}
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {[
                        { code: 'ALL', label: `ทั้งหมด (${rooms.length})` },
                        { code: 'F1_TRUELAB', label: 'ชั้น 1: True Lab@CMU (4)' },
                        { code: 'F2_GROUP', label: 'ชั้น 2: Group Study (4)' },
                        { code: 'F2_INDIVIDUAL', label: 'ชั้น 2: Individual Study โซน 15 (20)' },
                      ].map((f) => (
                        <button
                          key={f.code}
                          type="button"
                          onClick={() => setZoneFilter(f.code as 'ALL' | ZoneCode)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                            zoneFilter === f.code
                              ? 'bg-purple-900 text-white'
                              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredRooms.map((room) => {
                        const status = getRoomVisualStatus(room);
                        return (
                          <div
                            key={room.id}
                            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md"
                          >
                            <div>
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                  ชั้น {room.floor} • {room.building}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    status === 'available'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : status === 'occupied'
                                        ? 'bg-red-100 text-red-700'
                                        : status === 'restricted'
                                          ? 'bg-purple-100 text-purple-800'
                                          : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {status === 'available'
                                    ? '• พร้อมใช้งาน'
                                    : status === 'occupied'
                                      ? '• จองแล้ว'
                                      : status === 'restricted'
                                        ? '• เฉพาะ True-CMU'
                                        : '• ปิด/หมดเวลา'}
                                </span>
                              </div>

                              <h3 className="text-base font-bold text-slate-900">{room.roomName}</h3>
                              <p className="mt-0.5 text-xs text-slate-500">{room.zoneName}</p>

                              <div className="mt-3 flex flex-wrap gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                                <span>
                                  ความจุ:{' '}
                                  <strong>
                                    {room.minMembers > 1
                                      ? `${room.minMembers}–${room.maxMembers}`
                                      : room.maxMembers}{' '}
                                    ท่าน
                                  </strong>
                                </span>
                                <span>
                                  จองได้:{' '}
                                  <strong>
                                    {room.bookingMode === 'full_day' ? '1 วันเต็ม' : '2 ชั่วโมง'}
                                  </strong>
                                </span>
                              </div>
                            </div>

                            <div className="mt-4 flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenRoomModal(room)}
                                className="flex-1 rounded-xl bg-purple-900 px-3 py-2 text-xs font-semibold text-white hover:bg-purple-950"
                              >
                                จองห้องนี้
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab('schedule')}
                                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                ดูตารางว่าง
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'schedule' && (
              <ScheduleTab
                reserveDate={reserveDate}
                bookableDates={bookableDates}
                onChangeDate={setReserveDate}
                rooms={rooms}
                groupSlots={groupSlots}
                fullDaySlots={fullDaySlots}
                reservations={reservations}
                onPickSlot={(room, slot) => handleOpenRoomModal(room, slot)}
              />
            )}

            {activeTab === 'my_bookings' && (
              <MyBookingsTab
                user={currentUser}
                rooms={rooms}
                reservations={reservations}
                isMockMode={!isSupabaseConfigured}
                onJoinByCode={(code) => void handleJoinByCode(code)}
                onSimulateMemberJoin={handleSimulateMemberJoin}
                onCancel={(id) => void handleCancelReservation(id)}
                onCheckIn={(id) => void handleCheckIn(id)}
                onRequestLogin={() => setShowLoginModal(true)}
              />
            )}

            {activeTab === 'rules' && <RulesTab />}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="mx-auto mt-12 max-w-6xl border-t border-slate-200 px-4 pt-6 text-center text-xs text-slate-500">
        <p>
          ระบบจองห้องค้นคว้า สำนักหอสมุด มหาวิทยาลัยเชียงใหม่ (Zero-Budget Stack: React + Supabase + LINE LIFF + Vercel)
        </p>
        {(!isSupabaseConfigured || currentUser?.role === 'admin') && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setShowAdminModal(true)}
              className="font-semibold text-purple-800 underline hover:text-purple-950"
            >
              เปิดระบบจัดการหลังบ้าน (Admin Panel)
            </button>
          </div>
        )}
      </footer>

      {/* Modals */}
      {modalRoom && (
        <BookingModal
          room={modalRoom.room}
          reserveDate={reserveDate}
          slot={modalRoom.slot}
          user={currentUser}
          ownReservation={modalOwnReservation}
          eligibility={modalEligibility}
          onClose={() => setModalRoom(null)}
          onConfirm={() => void handleConfirmBooking()}
          onCancelOwnReservation={(id) => void handleCancelReservation(id)}
          onRequestLogin={() => {
            setModalRoom(null);
            setShowLoginModal(true);
          }}
        />
      )}

      {showLoginModal && (
        <LoginModal
          demoUsers={users}
          isSupabaseConfigured={isSupabaseConfigured}
          onSelectDemoUser={(u) => {
            setCurrentUser(u);
            setShowLoginModal(false);
            showToast('success', `สลับเป็นบัญชี: ${u.fullName}`);
          }}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onGoogleLogin={handleGoogleLogin}
          onClose={() => setShowLoginModal(false)}
        />
      )}

      {showAdminModal && (
        <AdminPanelModal
          currentUserId={currentUser?.id ?? null}
          schedule={schedule}
          rooms={rooms}
          users={users}
          reservations={reservations}
          onClose={() => setShowAdminModal(false)}
          onChangeMode={async (mode: LibraryMode) => {
            if (isSupabaseConfigured) {
              try {
                await updateLibraryModeDb(mode);
                await refreshFromSupabase();
              } catch (err) {
                showToast('error', (err as Error).message);
                return;
              }
            } else {
              setSchedule((prev) => ({ ...prev, mode }));
            }
            showToast('success', `เปลี่ยนโหมดเวลาทำการเป็น: ${MODE_LABELS[mode]}`);
          }}
          onToggleRoomActive={async (roomId) => {
            const target = rooms.find((r) => r.id === roomId);
            if (!target) return;
            if (isSupabaseConfigured) {
              try {
                await updateRoomActiveDb(roomId, !target.isActive);
                await refreshFromSupabase();
              } catch (err) {
                showToast('error', (err as Error).message);
              }
              return;
            }
            setRooms((prev) =>
              prev.map((r) => (r.id === roomId ? { ...r, isActive: !r.isActive } : r))
            );
          }}
          onChangeUserRole={async (userId, role) => {
            if (isSupabaseConfigured) {
              try {
                await updateUserProfileAdminDb(userId, { role });
                await refreshFromSupabase();
              } catch (err) {
                showToast('error', (err as Error).message);
                return;
              }
            } else {
              setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
            }
            showToast('success', `อัปเดตบทบาทสมาชิกเป็น ${role === 'admin' ? 'Admin' : 'User'} แล้ว`);
          }}
          onToggleTrueProject={async (userId) => {
            const target = users.find((u) => u.id === userId);
            if (!target) return;
            if (isSupabaseConfigured) {
              try {
                await updateUserProfileAdminDb(userId, { is_true_project: !target.isTrueProject });
                await refreshFromSupabase();
              } catch (err) {
                showToast('error', (err as Error).message);
              }
              return;
            }
            setUsers((prev) =>
              prev.map((u) => (u.id === userId ? { ...u, isTrueProject: !u.isTrueProject } : u))
            );
          }}
          onToggleBan30Days={async (userId) => {
            const target = users.find((u) => u.id === userId);
            if (!target) return;
            const nextSuspended = isUserSuspended(target)
              ? null
              : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
            if (isSupabaseConfigured) {
              try {
                await updateUserProfileAdminDb(userId, { suspended_until: nextSuspended });
                await refreshFromSupabase();
              } catch (err) {
                showToast('error', (err as Error).message);
              }
              return;
            }
            setUsers((prev) =>
              prev.map((u) => (u.id === userId ? { ...u, suspendedUntil: nextSuspended } : u))
            );
            if (currentUser?.id === userId) {
              setCurrentUser({ ...currentUser, suspendedUntil: nextSuspended });
            }
          }}
          onDeleteUser={async (userId) => {
            if (userId === currentUser?.id) return;
            if (isSupabaseConfigured) {
              try {
                await adminDeleteUserRpc(userId);
                await refreshFromSupabase();
                showToast('success', 'ลบบัญชีสมาชิกออกจากฐานข้อมูลจริงแล้ว');
              } catch (err) {
                showToast('error', (err as Error).message);
              }
              return;
            }
            setUsers((prev) => prev.filter((u) => u.id !== userId));
            showToast('success', 'ลบบัญชีสมาชิกออกจากระบบแล้ว');
          }}
          onAdminCreateUser={handleAdminCreateUser}
          onRunNoShowCheck={() => void handleRunNoShowCheck()}
          onAdminCheckIn={(id) => void handleCheckIn(id)}
        />
      )}
    </div>
  );
}
