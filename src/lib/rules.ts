import type {
  LibraryMode,
  LibraryScheduleConfig,
  Reservation,
  Room,
  TimeSlot,
  UserProfile,
} from '../types/booking';

export const MODE_LABELS: Record<LibraryMode, string> = {
  term_open: 'เปิดภาคการศึกษา',
  term_break: 'ปิดภาคการศึกษา',
  exam_24h: 'เปิดบริการ 24 ชม. (ช่วงสอบ)',
  holiday: 'วันหยุดนักขัตฤกษ์ (ปิดบริการ)',
};

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getBookableDates(now: Date = new Date()): string[] {
  // จองล่วงหน้าได้สูงสุด 7 วัน (วันนี้ + 7 วัน)
  return Array.from({ length: 8 }, (_, offset) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    return formatDateISO(d);
  });
}

export interface OperatingHours {
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  label: string;
}

export function getOperatingHours(
  dateStr: string,
  schedule: LibraryScheduleConfig
): OperatingHours {
  if (schedule.mode === 'holiday' || schedule.holidays.includes(dateStr)) {
    return { isOpen: false, openTime: '', closeTime: '', label: 'ปิดบริการ (วันหยุดนักขัตฤกษ์)' };
  }

  const [y, m, d] = dateStr.split('-').map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay(); // 0 = อาทิตย์, 6 = เสาร์
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  if (schedule.mode === 'exam_24h') {
    return {
      isOpen: true,
      openTime: '00:00',
      closeTime: '24:00',
      label: 'เปิดบริการ 24 ชม. (เว้นทำความสะอาด 06:00–08:00 น.)',
    };
  }

  if (schedule.mode === 'term_break') {
    if (isWeekend) {
      return { isOpen: false, openTime: '', closeTime: '', label: 'ปิดบริการ (เสาร์–อาทิตย์ ปิดภาคการศึกษา)' };
    }
    return {
      isOpen: true,
      openTime: '08:30',
      closeTime: '16:15',
      label: 'จ.–ศ. 08:30–16:15 น.',
    };
  }

  // โหมดเปิดภาคการศึกษา (term_open)
  if (isWeekend) {
    return {
      isOpen: true,
      openTime: '10:00',
      closeTime: '17:45',
      label: 'ส.–อา. 10:00–17:45 น.',
    };
  }
  return {
    isOpen: true,
    openTime: '08:00',
    closeTime: '20:45',
    label: 'จ.–ศ. 08:00–20:45 น.',
  };
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function fromMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function generateTimeSlots(
  dateStr: string,
  bookingMode: 'slot_2hr' | 'full_day',
  schedule: LibraryScheduleConfig,
  now: Date = new Date()
): TimeSlot[] {
  const hours = getOperatingHours(dateStr, schedule);
  if (!hours.isOpen) return [];

  const todayStr = formatDateISO(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  // ห้องเดี่ยว (Individual Study) จอง 1 วันเต็ม อิงเวลาทำการหอสมุด
  if (bookingMode === 'full_day') {
    const start = hours.openTime === '00:00' ? '08:00' : hours.openTime;
    const end = hours.closeTime === '24:00' ? '23:59' : hours.closeTime;
    const isPast = dateStr < todayStr || (dateStr === todayStr && nowMinutes >= toMinutes(end));
    return [
      {
        startTime: start,
        endTime: end,
        label: `เต็มวัน (${start}–${end} น.)`,
        isPast,
      },
    ];
  }

  // ห้องกลุ่ม (รอบละ 2 ชั่วโมง)
  const slots: TimeSlot[] = [];
  if (schedule.mode === 'exam_24h') {
    // 00:00–06:00 และ 08:00–24:00 (เว้นช่วง 06:00–08:00)
    const ranges: [number, number][] = [
      [0, 6 * 60],
      [8 * 60, 24 * 60],
    ];
    for (const [startMin, endMin] of ranges) {
      for (let t = startMin; t + 120 <= endMin; t += 120) {
        const s = fromMinutes(t);
        const e = fromMinutes(t + 120);
        const isPast = dateStr < todayStr || (dateStr === todayStr && nowMinutes >= t + 120);
        slots.push({ startTime: s, endTime: e, label: `${s}–${e}`, isPast });
      }
    }
    return slots;
  }

  const openMin = toMinutes(hours.openTime);
  const closeMin = toMinutes(hours.closeTime);
  // เริ่มรอบละ 2 ชม. จากเวลาเปิดทำการ (รอบสุดท้ายไม่เกินเวลาปิดจริง)
  for (let t = openMin; t < closeMin; t += 120) {
    const slotEnd = Math.min(t + 120, closeMin);
    if (slotEnd - t < 45) break; // ข้ามเศษเวลาสั้นเกินไป
    const s = fromMinutes(t);
    const e = fromMinutes(slotEnd);
    const isPast = dateStr < todayStr || (dateStr === todayStr && nowMinutes >= slotEnd);
    slots.push({ startTime: s, endTime: e, label: `${s}–${e}`, isPast });
  }
  return slots;
}

export function isUserSuspended(user: UserProfile, now: Date = new Date()): boolean {
  if (!user.suspendedUntil) return false;
  return new Date(user.suspendedUntil).getTime() > now.getTime();
}

export function validateBookingEligibility(params: {
  user: UserProfile;
  room: Room;
  reserveDate: string;
  startTime: string;
  reservations: Reservation[];
  schedule: LibraryScheduleConfig;
  now?: Date;
}): { ok: boolean; reason?: string } {
  const { user, room, reserveDate, startTime, reservations, schedule } = params;
  const now = params.now ?? new Date();

  if (isUserSuspended(user, now)) {
    const until = new Date(user.suspendedUntil!).toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return { ok: false, reason: `บัญชีของคุณถูกระงับสิทธิ์การจอง 30 วัน (ปลดแบนวันที่ ${until})` };
  }

  if (!room.isActive) {
    return { ok: false, reason: 'ห้องนี้ปิดปรับปรุงชั่วคราว ไม่พร้อมให้บริการ' };
  }

  if (room.requiresTrueProject && !user.isTrueProject && user.role !== 'admin') {
    return {
      ok: false,
      reason: 'ห้อง True Lab@CMU Group Study 4 ให้บริการเฉพาะนักศึกษาหรือนักวิจัยในโครงการความร่วมมือ มช.–ทรู เท่านั้น',
    };
  }

  const bookableDates = getBookableDates(now);
  if (!bookableDates.includes(reserveDate)) {
    return { ok: false, reason: 'สามารถจองล่วงหน้าได้สูงสุด 7 วันเท่านั้น' };
  }

  const hours = getOperatingHours(reserveDate, schedule);
  if (!hours.isOpen) {
    return { ok: false, reason: `ไม่สามารถจองได้: ${hours.label}` };
  }

  // ตรวจว่าช่วงเวลาผ่านไปแล้วหรือไม่
  const todayStr = formatDateISO(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  if (reserveDate === todayStr && toMinutes(startTime) + 120 <= nowMinutes && room.bookingMode === 'slot_2hr') {
    return { ok: false, reason: 'ช่วงเวลานี้ผ่านไปแล้ว ไม่สามารถจองได้' };
  }

  // ตรวจโควต้า: จำกัด 1 ห้อง/วัน (รอหลังเที่ยงคืนของวันที่เข้าใช้ห้องจึงจะจองใหม่ได้)
  const hasSameDayBooking = reservations.some(
    (r) =>
      r.reserveDate === reserveDate &&
      (r.status === 'pending_members' || r.status === 'confirmed' || r.status === 'checked_in') &&
      (r.hostUserId === user.id || r.members.some((m) => m.userId === user.id))
  );
  if (hasSameDayBooking) {
    return {
      ok: false,
      reason: 'คุณมีรายการจองในวันนี้อยู่แล้ว (จำกัด 1 ห้อง/วัน และรอหลังเที่ยงคืนของวันที่ใช้ห้องจึงจะจองใหม่ได้)',
    };
  }

  // ตรวจว่าห้องและรอบเวลานี้ถูกยืนยันไปแล้วหรือยัง
  const isOccupied = reservations.some(
    (r) =>
      r.roomId === room.id &&
      r.reserveDate === reserveDate &&
      (room.bookingMode === 'full_day' || r.startTime === startTime) &&
      (r.status === 'confirmed' || r.status === 'checked_in')
  );
  if (isOccupied) {
    return { ok: false, reason: 'ห้องและรอบเวลานี้มีผู้จองยืนยันแล้ว กรุณาเลือกห้องหรือเวลาอื่น' };
  }

  return { ok: true };
}

export function canCancelReservation(
  reservation: Reservation,
  user: UserProfile,
  now: Date = new Date()
): { allowed: boolean; reason?: string } {
  if (reservation.status !== 'pending_members' && reservation.status !== 'confirmed') {
    return { allowed: false, reason: 'ไม่สามารถยกเลิกรายการในสถานะนี้ได้' };
  }
  if (user.role === 'admin') {
    return { allowed: true };
  }
  if (reservation.hostUserId !== user.id) {
    return { allowed: false, reason: 'เฉพาะผู้สร้างรายการจองหรือเจ้าหน้าที่เท่านั้นที่ยกเลิกได้' };
  }
  if (reservation.status === 'pending_members') {
    return { allowed: true };
  }

  const [y, m, d] = reservation.reserveDate.split('-').map(Number);
  const [hh, mm] = reservation.startTime.split(':').map(Number);
  const startDt = new Date(y, m - 1, d, hh, mm, 0);
  const diffMinutes = (startDt.getTime() - now.getTime()) / 60000;

  if (diffMinutes < 15) {
    return {
      allowed: false,
      reason: 'ไม่สามารถยกเลิกได้ เนื่องจากเหลือน้อยกว่า 15 นาทีก่อนถึงเวลาเข้าใช้ห้อง',
    };
  }
  return { allowed: true };
}

export function isNoShowExpired(reservation: Reservation, now: Date = new Date()): boolean {
  if (reservation.status !== 'confirmed') return false;
  const [y, m, d] = reservation.reserveDate.split('-').map(Number);
  const [hh, mm] = reservation.startTime.split(':').map(Number);
  const deadline = new Date(y, m - 1, d, hh, mm + 15, 0);
  return now.getTime() > deadline.getTime();
}
