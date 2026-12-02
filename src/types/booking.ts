export type UserRole = 'user' | 'admin';

export type ZoneCode = 'F1_TRUELAB' | 'F2_GROUP' | 'F2_INDIVIDUAL';

export type RoomType = 'group' | 'individual';

export type BookingMode = 'slot_2hr' | 'full_day';

export type LibraryMode = 'term_open' | 'term_break' | 'exam_24h' | 'holiday';

export type ReservationStatus =
  | 'pending_members'
  | 'confirmed'
  | 'checked_in'
  | 'cancelled'
  | 'no_show';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  password?: string; // ใช้เฉพาะในโหมด Mock Demo (โหมดจริงจัดการผ่าน Supabase Auth)
  lineUserId?: string;
  role: UserRole;
  isTrueProject: boolean;
  suspendedUntil?: string | null; // ISO timestamp
}

export interface Room {
  id: string;
  zoneCode: ZoneCode;
  zoneName: string;
  floor: 1 | 2;
  building: string;
  mapNumber: string;
  roomCode: string;
  roomName: string;
  roomType: RoomType;
  bookingMode: BookingMode;
  minMembers: number;
  maxMembers: number;
  requiresTrueProject: boolean;
  svgElementId: string;
  isActive: boolean;
  note: string;
}

export interface ReservationMember {
  userId: string;
  fullName: string;
  email: string;
  joinedAt: string;
}

export interface Reservation {
  id: string;
  roomId: string;
  hostUserId: string;
  hostName: string;
  reserveDate: string; // YYYY-MM-DD
  startTime: string;   // HH:mm
  endTime: string;     // HH:mm
  status: ReservationStatus;
  inviteCode?: string;
  virtualKeyToken?: string;
  checkedInAt?: string;
  members: ReservationMember[];
  createdAt: string;
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  label: string;
  isPast: boolean;
}

export interface LibraryScheduleConfig {
  mode: LibraryMode;
  holidays: string[]; // รายการวันที่ YYYY-MM-DD ที่เป็นวันหยุดนักขัตฤกษ์
}
