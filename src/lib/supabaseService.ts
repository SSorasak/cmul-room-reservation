import { supabase } from './supabase';
import {
  DEFAULT_BUILDING_SETTINGS,
  DEFAULT_MODE_HOURS,
} from './rules';
import type {
  LibraryMode,
  LibraryScheduleConfig,
  Reservation,
  Room,
  UserProfile,
  UserRole,
  ZoneCode,
} from '../types/booking';

function requireSupabase() {
  if (!supabase) {
    throw new Error('ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase (.env)');
  }
  return supabase;
}

// ============================================================================
// Authentication (Email/Password + Google OAuth + ผูก LINE User ID)
// ============================================================================

export async function signInWithEmail(email: string, password: string) {
  const sb = requireSupabase();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  return data.user;
}

export async function signUpWithEmail(email: string, password: string, fullName: string) {
  const sb = requireSupabase();
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: window.location.origin,
    },
  });
  if (error) throw new Error(error.message);
  return {
    user: data.user,
    needsEmailConfirm: Boolean(data.user && !data.session),
  };
}

export async function signInWithGoogle() {
  const sb = requireSupabase();
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });
  if (error) throw new Error(error.message);
}

export async function signOutUser() {
  const sb = requireSupabase();
  const { error } = await sb.auth.signOut();
  if (error) throw new Error(error.message);
}

export async function fetchCurrentUserProfile(): Promise<UserProfile | null> {
  const sb = requireSupabase();
  const {
    data: { session },
  } = await sb.auth.getSession();
  if (!session?.user) return null;

  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .maybeSingle();

  if (error) throw new Error(error.message);

  if (!data) {
    // กรณีผู้ใช้ใหม่จาก Google OAuth ที่ trigger อาจยังไม่ทันรัน
    const fallbackName =
      (session.user.user_metadata?.full_name as string | undefined) ||
      (session.user.user_metadata?.name as string | undefined) ||
      session.user.email?.split('@')[0] ||
      'ผู้ใช้งาน';
    const { data: inserted, error: insErr } = await sb
      .from('profiles')
      .upsert({
        id: session.user.id,
        email: session.user.email ?? '',
        full_name: fallbackName,
      })
      .select('*')
      .single();
    if (insErr) throw new Error(insErr.message);
    return mapProfileRow(inserted);
  }

  return mapProfileRow(data);
}

export async function linkLineUserId(userId: string, lineUserId: string) {
  const sb = requireSupabase();
  await sb.from('profiles').update({ line_user_id: lineUserId }).eq('id', userId);
}

function mapProfileRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    email: String(row.email ?? ''),
    fullName: String(row.full_name ?? ''),
    lineUserId: (row.line_user_id as string | null) ?? undefined,
    role: (row.role as UserRole) ?? 'user',
    isTrueProject: Boolean(row.is_true_project),
    suspendedUntil: (row.suspended_until as string | null) ?? null,
  };
}

// ============================================================================
// Read Data (Rooms, Schedules, Reservations, Profiles)
// ============================================================================

export async function fetchRoomsFromDb(): Promise<Room[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('rooms')
    .select('*, zones!inner(code, name, floor, building)')
    .order('room_code', { ascending: true });

  if (error) throw new Error(error.message);

  return (data ?? []).map((r: Record<string, unknown>) => {
    const zone = r.zones as Record<string, unknown>;
    return {
      id: String(r.id),
      zoneCode: zone.code as ZoneCode,
      zoneName: String(zone.name),
      floor: (Number(zone.floor) === 1 ? 1 : 2) as 1 | 2,
      building: String(zone.building),
      mapNumber: String(r.map_number),
      roomCode: String(r.room_code),
      roomName: String(r.room_name),
      roomType: r.room_type as Room['roomType'],
      bookingMode: r.booking_mode as Room['bookingMode'],
      minMembers: Number(r.min_members),
      maxMembers: Number(r.max_members),
      requiresTrueProject: Boolean(r.requires_true_project),
      svgElementId: String(r.svg_element_id),
      isActive: Boolean(r.is_active),
      note: String(r.note ?? ''),
    };
  });
}

export async function fetchScheduleFromDb(): Promise<LibraryScheduleConfig> {
  const sb = requireSupabase();
  const { data, error } = await sb.from('library_schedules').select('*');
  if (error) throw new Error(error.message);

  const defaultRow = (data ?? []).find((r) => r.special_date === null);
  const holidays = (data ?? [])
    .filter((r) => r.special_date !== null && r.mode === 'holiday')
    .map((r) => String(r.special_date));

  let parsedMeta: Partial<
    Pick<
      LibraryScheduleConfig,
      'modeHours' | 'modeRanges' | 'buildings' | 'customHolidays' | 'removedDefaultHolidays'
    >
  > = {};
  if (typeof defaultRow?.note === 'string' && defaultRow.note.trim().startsWith('{')) {
    try {
      parsedMeta = JSON.parse(defaultRow.note) as typeof parsedMeta;
    } catch {
      parsedMeta = {};
    }
  }

  return {
    mode: (defaultRow?.mode as LibraryMode) ?? 'term_open',
    holidays,
    modeHours: {
      term_open: { ...DEFAULT_MODE_HOURS.term_open, ...(parsedMeta.modeHours?.term_open ?? {}) },
      term_break: { ...DEFAULT_MODE_HOURS.term_break, ...(parsedMeta.modeHours?.term_break ?? {}) },
    },
    modeRanges: {
      term_open: { startDate: '', endDate: '', ...(parsedMeta.modeRanges?.term_open ?? {}) },
      term_break: { startDate: '', endDate: '', ...(parsedMeta.modeRanges?.term_break ?? {}) },
      exam_24h: { startDate: '', endDate: '', ...(parsedMeta.modeRanges?.exam_24h ?? {}) },
    },
    buildings: {
      building1: { ...DEFAULT_BUILDING_SETTINGS.building1, ...(parsedMeta.buildings?.building1 ?? {}) },
      building2: { ...DEFAULT_BUILDING_SETTINGS.building2, ...(parsedMeta.buildings?.building2 ?? {}) },
    },
    customHolidays: Array.isArray(parsedMeta.customHolidays) ? parsedMeta.customHolidays : [],
    removedDefaultHolidays: Array.isArray(parsedMeta.removedDefaultHolidays)
      ? parsedMeta.removedDefaultHolidays
      : [],
  };
}

export async function fetchReservationsFromDb(): Promise<Reservation[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('reservations')
    .select(
      `
      *,
      host:profiles!reservations_host_user_id_fkey(full_name, email),
      reservation_members(
        user_id,
        joined_at,
        profile:profiles(full_name, email)
      )
    `
    )
    .order('reserve_date', { ascending: false })
    .order('start_time', { ascending: false });

  if (error) throw new Error(error.message);

  return (data ?? []).map((row: Record<string, unknown>) => {
    const host = row.host as { full_name?: string; email?: string } | null;
    const rawMembers = (row.reservation_members as Array<Record<string, unknown>>) ?? [];
    return {
      id: String(row.id),
      roomId: String(row.room_id),
      hostUserId: String(row.host_user_id),
      hostName: host?.full_name || host?.email || 'ผู้ใช้งาน',
      reserveDate: String(row.reserve_date),
      startTime: String(row.start_time).slice(0, 5),
      endTime: String(row.end_time).slice(0, 5),
      status: row.status as Reservation['status'],
      inviteCode: (row.invite_code as string | null) ?? undefined,
      virtualKeyToken: (row.virtual_key_token as string | null) ?? undefined,
      checkedInAt: (row.checked_in_at as string | null) ?? undefined,
      members: rawMembers.map((m) => {
        const p = m.profile as { full_name?: string; email?: string } | null;
        return {
          userId: String(m.user_id),
          fullName: p?.full_name || p?.email || 'สมาชิก',
          email: p?.email || '',
          joinedAt: String(m.joined_at ?? ''),
        };
      }),
      createdAt: String(row.created_at ?? ''),
    };
  });
}

export async function fetchAllProfilesFromDb(): Promise<UserProfile[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapProfileRow(row as Record<string, unknown>));
}

// ============================================================================
// Mutations via PostgreSQL RPC Functions
// ============================================================================

export async function createReservationRpc(params: {
  roomId: string;
  reserveDate: string;
  startTime: string;
  endTime: string;
}) {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('create_reservation', {
    p_room_id: params.roomId,
    p_reserve_date: params.reserveDate,
    p_start_time: params.startTime,
    p_end_time: params.endTime,
  });
  if (error) throw new Error(error.message);
  return data as Record<string, unknown>;
}

export async function joinGroupReservationRpc(inviteCode: string) {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('join_group_reservation', {
    p_invite_code: inviteCode,
  });
  if (error) throw new Error(error.message);
  return data as Record<string, unknown>;
}

export async function cancelReservationRpc(reservationId: string) {
  const sb = requireSupabase();
  const { error } = await sb.rpc('cancel_reservation', {
    p_reservation_id: reservationId,
  });
  if (error) throw new Error(error.message);
}

export async function checkinReservationRpc(reservationId: string) {
  const sb = requireSupabase();
  const { error } = await sb.rpc('checkin_reservation', {
    p_reservation_id: reservationId,
  });
  if (error) throw new Error(error.message);
}

export async function runNoShowCheckRpc(): Promise<number> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('process_no_show_penalties');
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

// ============================================================================
// Admin Mutations
// ============================================================================

export async function updateScheduleConfigDb(schedule: LibraryScheduleConfig) {
  const sb = requireSupabase();
  const { data: existing } = await sb
    .from('library_schedules')
    .select('id')
    .is('special_date', null)
    .maybeSingle();

  const termOpen = schedule.modeHours?.term_open ?? DEFAULT_MODE_HOURS.term_open;
  const serializedMeta = JSON.stringify({
    modeHours: schedule.modeHours ?? DEFAULT_MODE_HOURS,
    modeRanges: schedule.modeRanges ?? {
      term_open: { startDate: '', endDate: '' },
      term_break: { startDate: '', endDate: '' },
      exam_24h: { startDate: '', endDate: '' },
    },
    buildings: schedule.buildings ?? DEFAULT_BUILDING_SETTINGS,
    customHolidays: schedule.customHolidays ?? [],
    removedDefaultHolidays: schedule.removedDefaultHolidays ?? [],
  });

  const payload = {
    mode: schedule.mode,
    weekday_open: termOpen.weekdayOpen,
    weekday_close: termOpen.weekdayClose,
    weekend_open: termOpen.weekendOpen ?? '10:00',
    weekend_close: termOpen.weekendClose ?? '18:00',
    note: serializedMeta,
    updated_at: new Date().toISOString(),
  };

  if (existing?.id) {
    const { error } = await sb.from('library_schedules').update(payload).eq('id', existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await sb.from('library_schedules').insert({ special_date: null, ...payload });
    if (error) throw new Error(error.message);
  }
}

export async function updateRoomActiveDb(roomId: string, isActive: boolean) {
  const sb = requireSupabase();
  const { error } = await sb.from('rooms').update({ is_active: isActive }).eq('id', roomId);
  if (error) throw new Error(error.message);
}

export async function updateRoomsActiveBulkDb(roomIds: string[], isActive: boolean) {
  if (roomIds.length === 0) return;
  const sb = requireSupabase();
  const { error } = await sb.from('rooms').update({ is_active: isActive }).in('id', roomIds);
  if (error) throw new Error(error.message);
}

export async function updateUserProfileAdminDb(
  userId: string,
  patch: { role?: UserRole; is_true_project?: boolean; suspended_until?: string | null }
) {
  const sb = requireSupabase();
  const { error } = await sb
    .from('profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function updateOwnFullNameDb(userId: string, fullName: string) {
  const sb = requireSupabase();
  const { error } = await sb
    .from('profiles')
    .update({ full_name: fullName, updated_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function adminCreateUserRpc(params: {
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
  isTrueProject: boolean;
}) {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('admin_create_user', {
    p_email: params.email,
    p_password: params.password,
    p_full_name: params.fullName,
    p_role: params.role,
    p_is_true_project: params.isTrueProject,
  });
  if (error) throw new Error(error.message);
  return mapProfileRow(data as Record<string, unknown>);
}

export async function adminDeleteUserRpc(userId: string) {
  const sb = requireSupabase();
  const { error } = await sb.rpc('admin_delete_user', {
    p_user_id: userId,
  });
  if (error) throw new Error(error.message);
}

// ============================================================================
// Realtime Subscription
// ============================================================================

export function subscribeRealtimeUpdates(onChange: () => void) {
  if (!supabase) return () => {};
  const channel = supabase
    .channel('cmul-room-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'library_schedules' }, onChange)
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}
