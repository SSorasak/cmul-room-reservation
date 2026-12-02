import type {
  BuildingKey,
  BuildingScheduleSetting,
  HolidayEntry,
  LibraryMode,
  LibraryScheduleConfig,
  ModeDateRange,
  ModeHoursSetting,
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

// วันหยุดราชการไทย ปี 2569 (2026) และ 2570 (2027) รวมวันหยุดชดเชย
export const THAI_PUBLIC_HOLIDAYS: Record<string, { th: string; en: string }> = {
  // ปี 2569 (2026)
  '2026-01-01': { th: 'วันขึ้นปีใหม่', en: "New Year's Day" },
  '2026-01-02': { th: 'วันหยุดพิเศษปีใหม่', en: 'Special New Year Holiday' },
  '2026-03-03': { th: 'วันมาฆบูชา', en: 'Makha Bucha Day' },
  '2026-04-06': { th: 'วันจักรี', en: 'Chakri Memorial Day' },
  '2026-04-13': { th: 'วันสงกรานต์', en: 'Songkran Festival' },
  '2026-04-14': { th: 'วันสงกรานต์', en: 'Songkran Festival' },
  '2026-04-15': { th: 'วันสงกรานต์', en: 'Songkran Festival' },
  '2026-05-01': { th: 'วันแรงงานแห่งชาติ', en: 'National Labour Day' },
  '2026-05-04': { th: 'วันฉัตรมงคล', en: 'Coronation Day' },
  '2026-05-31': { th: 'วันวิสาขบูชา', en: 'Visakha Bucha Day' },
  '2026-06-01': { th: 'ชดเชยวันวิสาขบูชา', en: 'Substitution for Visakha Bucha Day' },
  '2026-06-03': { th: 'วันเฉลิมพระชนมพรรษาสมเด็จพระนางเจ้าฯ', en: "H.M. Queen's Birthday" },
  '2026-07-28': { th: 'วันเฉลิมพระชนมพรรษา ร.10', en: "H.M. King's Birthday" },
  '2026-07-29': { th: 'วันอาสาฬหบูชา', en: 'Asalha Bucha Day' },
  '2026-07-30': { th: 'วันเข้าพรรษา', en: 'Buddhist Lent Day' },
  '2026-08-12': { th: 'วันแม่แห่งชาติ', en: "Mother's Day" },
  '2026-10-13': { th: 'วันนวมินทรมหาราช', en: 'Navamindra Maharaj Day' },
  '2026-10-23': { th: 'วันปิยมหาราช', en: 'Chulalongkorn Day' },
  '2026-12-05': { th: 'วันพ่อแห่งชาติ', en: "Father's Day" },
  '2026-12-07': { th: 'ชดเชยวันพ่อแห่งชาติ', en: "Substitution for Father's Day" },
  '2026-12-10': { th: 'วันรัฐธรรมนูญ', en: 'Constitution Day' },
  '2026-12-31': { th: 'วันสิ้นปี', en: "New Year's Eve" },
  // ปี 2570 (2027)
  '2027-01-01': { th: 'วันขึ้นปีใหม่', en: "New Year's Day" },
  '2027-02-21': { th: 'วันมาฆบูชา', en: 'Makha Bucha Day' },
  '2027-02-22': { th: 'ชดเชยวันมาฆบูชา', en: 'Substitution for Makha Bucha Day' },
  '2027-04-06': { th: 'วันจักรี', en: 'Chakri Memorial Day' },
  '2027-04-13': { th: 'วันสงกรานต์', en: 'Songkran Festival' },
  '2027-04-14': { th: 'วันสงกรานต์', en: 'Songkran Festival' },
  '2027-04-15': { th: 'วันสงกรานต์', en: 'Songkran Festival' },
  '2027-05-04': { th: 'วันฉัตรมงคล', en: 'Coronation Day' },
  '2027-05-20': { th: 'วันวิสาขบูชา', en: 'Visakha Bucha Day' },
  '2027-06-03': { th: 'วันเฉลิมพระชนมพรรษาสมเด็จพระนางเจ้าฯ', en: "H.M. Queen's Birthday" },
  '2027-07-18': { th: 'วันอาสาฬหบูชา', en: 'Asalha Bucha Day' },
  '2027-07-19': { th: 'วันเข้าพรรษา', en: 'Buddhist Lent Day' },
  '2027-07-28': { th: 'วันเฉลิมพระชนมพรรษา ร.10', en: "H.M. King's Birthday" },
  '2027-08-12': { th: 'วันแม่แห่งชาติ', en: "Mother's Day" },
  '2027-10-13': { th: 'วันนวมินทรมหาราช', en: 'Navamindra Maharaj Day' },
  '2027-10-23': { th: 'วันปิยมหาราช', en: 'Chulalongkorn Day' },
  '2027-10-25': { th: 'ชดเชยวันปิยมหาราช', en: 'Substitution for Chulalongkorn Day' },
  '2027-12-05': { th: 'วันพ่อแห่งชาติ', en: "Father's Day" },
  '2027-12-06': { th: 'ชดเชยวันพ่อแห่งชาติ', en: "Substitution for Father's Day" },
  '2027-12-10': { th: 'วันรัฐธรรมนูญ', en: 'Constitution Day' },
  '2027-12-31': { th: 'วันสิ้นปี', en: "New Year's Eve" },
};

export function getThaiPublicHoliday(dateStr: string): { th: string; en: string } | null {
  return THAI_PUBLIC_HOLIDAYS[dateStr] ?? null;
}

// รวมรายการวันหยุดทั้งหมดที่ใช้งานจริง (วันหยุดราชการไทย - วันที่ลบออก + วันหยุดที่แอดมินเพิ่มเอง)
export function getAllEffectiveHolidays(schedule: LibraryScheduleConfig): HolidayEntry[] {
  const removed = new Set(schedule.removedDefaultHolidays ?? []);
  const map = new Map<string, HolidayEntry>();

  for (const [date, names] of Object.entries(THAI_PUBLIC_HOLIDAYS)) {
    if (!removed.has(date)) {
      map.set(date, { date, nameTh: names.th, nameEn: names.en });
    }
  }

  for (const d of schedule.holidays ?? []) {
    if (!map.has(d)) {
      map.set(d, { date: d, nameTh: 'วันหยุดพิเศษ', nameEn: 'Special Holiday' });
    }
  }

  for (const h of schedule.customHolidays ?? []) {
    map.set(h.date, h);
  }

  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function getEffectiveHoliday(
  dateStr: string,
  schedule: LibraryScheduleConfig
): { th: string; en: string } | null {
  const custom = (schedule.customHolidays ?? []).find((h) => h.date === dateStr);
  if (custom) {
    return { th: custom.nameTh, en: custom.nameEn || custom.nameTh };
  }
  if ((schedule.holidays ?? []).includes(dateStr)) {
    return { th: 'วันหยุดพิเศษ', en: 'Special Holiday' };
  }
  if ((schedule.removedDefaultHolidays ?? []).includes(dateStr)) {
    return null;
  }
  return getThaiPublicHoliday(dateStr);
}

function isDateInRange(dateStr: string, range?: ModeDateRange): boolean {
  if (!range || !range.startDate || !range.endDate) return false;
  return dateStr >= range.startDate && dateStr <= range.endDate;
}

// หาโหมดเวลาทำการที่มีผลจริงของวันที่เลือก (ตรวจช่วงวันที่ที่แอดมินกำหนดก่อน แล้วค่อยตกกลับไปที่โหมดหลัก)
export function getEffectiveModeForDate(
  dateStr: string,
  schedule: LibraryScheduleConfig
): LibraryMode {
  if (schedule.mode === 'holiday') return 'holiday';
  const ranges = schedule.modeRanges;
  if (ranges) {
    if (isDateInRange(dateStr, ranges.exam_24h)) return 'exam_24h';
    if (isDateInRange(dateStr, ranges.term_break)) return 'term_break';
    if (isDateInRange(dateStr, ranges.term_open)) return 'term_open';
  }
  return schedule.mode;
}

export const DEFAULT_MODE_HOURS: {
  term_open: ModeHoursSetting;
  term_break: ModeHoursSetting;
} = {
  term_open: {
    weekdayOpen: '08:00',
    weekdayClose: '21:00',
    weekendOpen: '10:00',
    weekendClose: '18:00',
  },
  term_break: {
    weekdayOpen: '08:30',
    weekdayClose: '16:30',
    weekendOpen: null,
    weekendClose: null,
  },
};

export const DEFAULT_BUILDING_SETTINGS: Record<BuildingKey, BuildingScheduleSetting> = {
  building1: {
    isOpen: true,
    useCustomHours: false,
    openTime: '08:00',
    closeTime: '21:00',
  },
  building2: {
    isOpen: true,
    useCustomHours: false,
    openTime: '08:00',
    closeTime: '21:00',
  },
};

export function createDefaultScheduleConfig(): LibraryScheduleConfig {
  return {
    mode: 'term_open',
    holidays: [],
    modeHours: {
      term_open: { ...DEFAULT_MODE_HOURS.term_open },
      term_break: { ...DEFAULT_MODE_HOURS.term_break },
    },
    modeRanges: {
      term_open: { startDate: '', endDate: '' },
      term_break: { startDate: '', endDate: '' },
      exam_24h: { startDate: '', endDate: '' },
    },
    customHolidays: [],
    removedDefaultHolidays: [],
    buildings: {
      building1: { ...DEFAULT_BUILDING_SETTINGS.building1 },
      building2: { ...DEFAULT_BUILDING_SETTINGS.building2 },
    },
  };
}

export function getRoomBuildingKey(room: Room): BuildingKey {
  return room.floor === 1 ? 'building1' : 'building2';
}

export function formatRoomCapacityText(room: Room, lang: 'th' | 'en' = 'th'): string {
  if (room.roomType === 'individual' || room.maxMembers <= 1) {
    return lang === 'th' ? '1 คน' : '1 person';
  }
  return lang === 'th'
    ? `ขั้นต่ำ ${room.minMembers} / สูงสุด ${room.maxMembers} คน`
    : `Min ${room.minMembers} / Max ${room.maxMembers}`;
}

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
  labelEn: string;
  isPublicHoliday?: boolean;
  holidayNameTh?: string;
  holidayNameEn?: string;
}

export function getOperatingHours(
  dateStr: string,
  schedule: LibraryScheduleConfig,
  buildingKey?: BuildingKey
): OperatingHours {
  // 1) ตรวจวันหยุด (รวมวันหยุดราชการไทยและวันหยุดที่แอดมินเพิ่ม/ลบ)
  const holiday = getEffectiveHoliday(dateStr, schedule);
  if (holiday) {
    return {
      isOpen: false,
      openTime: '',
      closeTime: '',
      label: `ปิดบริการ (${holiday.th})`,
      labelEn: `Closed (${holiday.en})`,
      isPublicHoliday: true,
      holidayNameTh: holiday.th,
      holidayNameEn: holiday.en,
    };
  }

  const effectiveMode = getEffectiveModeForDate(dateStr, schedule);
  if (effectiveMode === 'holiday') {
    return {
      isOpen: false,
      openTime: '',
      closeTime: '',
      label: 'ปิดบริการ (วันหยุดนักขัตฤกษ์)',
      labelEn: 'Closed (Public Holiday)',
      isPublicHoliday: true,
    };
  }

  // 2) ตรวจการเปิด/ปิดและการตั้งเวลาเฉพาะอาคาร (หากระบุ buildingKey)
  const bSetting = buildingKey ? schedule.buildings?.[buildingKey] : undefined;
  if (bSetting && !bSetting.isOpen) {
    const bNameTh = buildingKey === 'building1' ? 'อาคาร 1' : 'อาคาร 2';
    const bNameEn = buildingKey === 'building1' ? 'Building 1' : 'Building 2';
    return {
      isOpen: false,
      openTime: '',
      closeTime: '',
      label: `ปิดบริการ (${bNameTh})`,
      labelEn: `Closed (${bNameEn})`,
    };
  }

  if (bSetting && bSetting.useCustomHours && bSetting.openTime && bSetting.closeTime) {
    const bNameTh = buildingKey === 'building1' ? 'อาคาร 1' : 'อาคาร 2';
    const bNameEn = buildingKey === 'building1' ? 'Building 1' : 'Building 2';
    return {
      isOpen: true,
      openTime: bSetting.openTime,
      closeTime: bSetting.closeTime,
      label: `${bNameTh} ${bSetting.openTime}–${bSetting.closeTime} น.`,
      labelEn: `${bNameEn} ${bSetting.openTime}–${bSetting.closeTime}`,
    };
  }

  const [y, m, d] = dateStr.split('-').map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay(); // 0 = อาทิตย์, 6 = เสาร์
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  if (effectiveMode === 'exam_24h') {
    return {
      isOpen: true,
      openTime: '00:00',
      closeTime: '24:00',
      label: 'เปิดบริการ 24 ชม. (เว้นทำความสะอาด 06:00–08:00 น.)',
      labelEn: 'Open 24 Hours (Maintenance 06:00–08:00)',
    };
  }

  const modeHours = schedule.modeHours ?? DEFAULT_MODE_HOURS;

  if (effectiveMode === 'term_break') {
    const cfg = modeHours.term_break ?? DEFAULT_MODE_HOURS.term_break;
    if (isWeekend) {
      if (!cfg.weekendOpen || !cfg.weekendClose) {
        return {
          isOpen: false,
          openTime: '',
          closeTime: '',
          label: 'ปิดบริการ (เสาร์–อาทิตย์ ปิดภาคการศึกษา)',
          labelEn: 'Closed (Weekend - Term Break)',
        };
      }
      return {
        isOpen: true,
        openTime: cfg.weekendOpen,
        closeTime: cfg.weekendClose,
        label: `ส.–อา. ${cfg.weekendOpen}–${cfg.weekendClose} น.`,
        labelEn: `Sat–Sun ${cfg.weekendOpen}–${cfg.weekendClose}`,
      };
    }
    return {
      isOpen: true,
      openTime: cfg.weekdayOpen,
      closeTime: cfg.weekdayClose,
      label: `จ.–ศ. ${cfg.weekdayOpen}–${cfg.weekdayClose} น.`,
      labelEn: `Mon–Fri ${cfg.weekdayOpen}–${cfg.weekdayClose}`,
    };
  }

  // โหมดเปิดภาคการศึกษา (term_open)
  const cfg = modeHours.term_open ?? DEFAULT_MODE_HOURS.term_open;
  if (isWeekend) {
    if (!cfg.weekendOpen || !cfg.weekendClose) {
      return {
        isOpen: false,
        openTime: '',
        closeTime: '',
        label: 'ปิดบริการ (เสาร์–อาทิตย์)',
        labelEn: 'Closed (Weekend)',
      };
    }
    return {
      isOpen: true,
      openTime: cfg.weekendOpen,
      closeTime: cfg.weekendClose,
      label: `ส.–อา. ${cfg.weekendOpen}–${cfg.weekendClose} น.`,
      labelEn: `Sat–Sun ${cfg.weekendOpen}–${cfg.weekendClose}`,
    };
  }
  return {
    isOpen: true,
    openTime: cfg.weekdayOpen,
    closeTime: cfg.weekdayClose,
    label: `จ.–ศ. ${cfg.weekdayOpen}–${cfg.weekdayClose} น.`,
    labelEn: `Mon–Fri ${cfg.weekdayOpen}–${cfg.weekdayClose}`,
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
  now: Date = new Date(),
  buildingKey?: BuildingKey
): TimeSlot[] {
  const hours = getOperatingHours(dateStr, schedule, buildingKey);
  if (!hours.isOpen) return [];

  const todayStr = formatDateISO(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  // ห้องเดี่ยว (Individual Study) จอง 1 วันเต็ม อิงเวลาทำการหอสมุด/อาคาร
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
  const effectiveMode = getEffectiveModeForDate(dateStr, schedule);
  const isCustomBuilding = Boolean(
    buildingKey && schedule.buildings?.[buildingKey]?.useCustomHours
  );
  if (effectiveMode === 'exam_24h' && !isCustomBuilding) {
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
  for (let t = openMin; t < closeMin; t += 120) {
    const slotEnd = Math.min(t + 120, closeMin);
    if (slotEnd - t < 45) break;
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

  const hours = getOperatingHours(reserveDate, schedule, getRoomBuildingKey(room));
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

/**
 * ตรวจสอบว่าเวลาปัจจุบันอยู่ในช่วงเวลาการจอง [startTime, endTime) หรือไม่
 * ใช้สำหรับควบคุมสิทธิ์การเปิด Virtual Key (อนุญาตเฉพาะสถานะ 'active')
 */
export function isWithinBookingTimeWindow(
  reservation: Reservation,
  now: Date = new Date()
): { allowed: boolean; status: 'before' | 'active' | 'after' } {
  const [y, m, d] = reservation.reserveDate.split('-').map(Number);
  const [sh, sm] = reservation.startTime.split(':').map(Number);
  const [eh, em] = reservation.endTime.split(':').map(Number);

  const startDt = new Date(y, m - 1, d, sh, sm, 0, 0);
  // รองรับกรณีเวลาสิ้นสุดเป็น 24:00 (เที่ยงคืนของวันถัดไป)
  const endDt =
    eh === 24
      ? new Date(y, m - 1, d + 1, 0, em, 0, 0)
      : new Date(y, m - 1, d, eh, em, 0, 0);

  const nowMs = now.getTime();
  if (nowMs < startDt.getTime()) {
    return { allowed: false, status: 'before' };
  }
  if (nowMs >= endDt.getTime()) {
    return { allowed: false, status: 'after' };
  }
  return { allowed: true, status: 'active' };
}
