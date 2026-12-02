import { describe, expect, it } from 'vitest';
import { INITIAL_ROOMS } from '../data/rooms';
import {
  canCancelReservation,
  generateTimeSlots,
  getAllEffectiveHolidays,
  getEffectiveHoliday,
  getEffectiveModeForDate,
  getOperatingHours,
  isNoShowExpired,
  isWithinBookingTimeWindow,
  validateBookingEligibility,
} from './rules';
import { formatDateFull, formatDateShort } from './i18n';
import type { LibraryScheduleConfig, Reservation, UserProfile } from '../types/booking';

const defaultSchedule: LibraryScheduleConfig = { mode: 'term_open', holidays: [] };

const normalUser: UserProfile = {
  id: 'u1',
  email: 'student@gmail.com',
  fullName: 'นักศึกษา 1',
  role: 'user',
  isTrueProject: false,
  suspendedUntil: null,
};

const trueProjectUser: UserProfile = {
  ...normalUser,
  id: 'u2',
  email: 'researcher@gmail.com',
  isTrueProject: true,
};

describe('ข้อมูลห้อง 28 ห้องตามแผนผังจริง CMUL', () => {
  it('ต้องมีครบ 28 ห้อง และแมปหมายเลขผังถูกต้อง', () => {
    expect(INITIAL_ROOMS).toHaveLength(28);
    expect(INITIAL_ROOMS.find((r) => r.svgElementId === 'f1-map-9')?.roomName).toBe('True Lab@CMU Group Study 3');
    expect(INITIAL_ROOMS.find((r) => r.svgElementId === 'f1-map-10')?.roomName).toBe('True Lab@CMU Group Study 2');
    expect(INITIAL_ROOMS.find((r) => r.svgElementId === 'f1-map-11')?.roomName).toBe('True Lab@CMU Group Study 1');
    expect(INITIAL_ROOMS.find((r) => r.svgElementId === 'f1-map-12')?.requiresTrueProject).toBe(true);
    expect(INITIAL_ROOMS.find((r) => r.svgElementId === 'f2-map-11')?.roomName).toBe('Group Study 1');
    expect(INITIAL_ROOMS.find((r) => r.svgElementId === 'f2-map-12')?.roomName).toBe('Group Study 4');
    expect(INITIAL_ROOMS.find((r) => r.svgElementId === 'f2-map-13')?.roomName).toBe('Group Study 3');
    expect(INITIAL_ROOMS.find((r) => r.svgElementId === 'f2-map-14')?.roomName).toBe('Group Study 2');
    expect(INITIAL_ROOMS.filter((r) => r.zoneCode === 'F2_INDIVIDUAL')).toHaveLength(20);
  });
});

describe('กฎเวลาทำการและ Business Rules หอสมุดกลาง มช.', () => {
  it('เวลาเปิด-ปิดต้องเปลี่ยนตามโหมดเปิดเทอม/ปิดเทอม/24 ชม.', () => {
    // 2026-12-01 เป็นวันอังคาร
    expect(getOperatingHours('2026-12-01', { mode: 'term_open', holidays: [] }).openTime).toBe('08:00');
    expect(getOperatingHours('2026-12-01', { mode: 'term_open', holidays: [] }).closeTime).toBe('21:00');
    expect(getOperatingHours('2026-12-01', { mode: 'term_break', holidays: [] }).openTime).toBe('08:30');
    expect(getOperatingHours('2026-12-01', { mode: 'term_break', holidays: [] }).closeTime).toBe('16:30');
    // 2026-12-05 (วันพ่อแห่งชาติ) และ 2026-12-07 (ชดเชยวันพ่อ) ต้องปิดบริการอัตโนมัติ
    expect(getOperatingHours('2026-12-05', { mode: 'term_open', holidays: [] }).isOpen).toBe(false);
    expect(getOperatingHours('2026-12-07', { mode: 'term_open', holidays: [] }).isOpen).toBe(false);
    // 2026-12-06 เป็นวันอาทิตย์ปกติ (เปิดเทอม 10:00–18:00, ปิดเทอมปิดบริการ)
    expect(getOperatingHours('2026-12-06', { mode: 'term_open', holidays: [] }).closeTime).toBe('18:00');
    expect(getOperatingHours('2026-12-06', { mode: 'term_break', holidays: [] }).isOpen).toBe(false);
    // โหมด 24 ชม. ต้องเว้นช่วง 06:00-08:00
    const slots24 = generateTimeSlots('2026-12-02', 'slot_2hr', { mode: 'exam_24h', holidays: [] }, new Date('2026-12-01T10:00:00'));
    expect(slots24.some((s) => s.startTime === '06:00')).toBe(false);
    expect(slots24.some((s) => s.startTime === '00:00')).toBe(true);
    expect(slots24.some((s) => s.startTime === '08:00')).toBe(true);
  });

  it('ห้อง True Lab 4 (ผัง 12) ต้องจำกัดเฉพาะผู้ได้รับสิทธิ์โครงการ มช.–ทรู', () => {
    const room12 = INITIAL_ROOMS.find((r) => r.svgElementId === 'f1-map-12')!;
    const now = new Date('2026-12-01T08:00:00');
    const deny = validateBookingEligibility({
      user: normalUser,
      room: room12,
      reserveDate: '2026-12-02',
      startTime: '10:00',
      reservations: [],
      schedule: defaultSchedule,
      now,
    });
    expect(deny.ok).toBe(false);

    const allow = validateBookingEligibility({
      user: trueProjectUser,
      room: room12,
      reserveDate: '2026-12-02',
      startTime: '10:00',
      reservations: [],
      schedule: defaultSchedule,
      now,
    });
    expect(allow.ok).toBe(true);
  });

  it('ผู้ใช้ที่ถูกแบน 30 วันต้องไม่สามารถจองได้', () => {
    const room = INITIAL_ROOMS[0];
    const now = new Date('2026-12-01T08:00:00');
    const bannedUser: UserProfile = { ...normalUser, suspendedUntil: '2026-12-31T08:00:00.000Z' };
    const res = validateBookingEligibility({
      user: bannedUser,
      room,
      reserveDate: '2026-12-02',
      startTime: '10:00',
      reservations: [],
      schedule: defaultSchedule,
      now,
    });
    expect(res.ok).toBe(false);
  });

  it('กฎยกเลิกก่อน 15 นาที และกฎ No-Show หลัง 15 นาที', () => {
    const booking: Reservation = {
      id: 'r1',
      roomId: INITIAL_ROOMS[0].id,
      hostUserId: normalUser.id,
      hostName: normalUser.fullName,
      reserveDate: '2026-12-02',
      startTime: '10:00',
      endTime: '12:00',
      status: 'confirmed',
      members: [],
      createdAt: '2026-12-01T08:00:00Z',
    };

    // เหลือ 20 นาที -> ยกเลิกได้
    expect(canCancelReservation(booking, normalUser, new Date('2026-12-02T09:40:00')).allowed).toBe(true);
    // เหลือ 10 นาที -> ยกเลิกไม่ได้
    expect(canCancelReservation(booking, normalUser, new Date('2026-12-02T09:50:00')).allowed).toBe(false);
    // เลย 10:15 -> ถือเป็น No-Show
    expect(isNoShowExpired(booking, new Date('2026-12-02T10:16:00'))).toBe(true);
    expect(isNoShowExpired(booking, new Date('2026-12-02T10:10:00'))).toBe(false);
  });

  it('ตรวจช่วงเวลาเปิด Virtual Key (isWithinBookingTimeWindow) ก่อนเริ่ม ระหว่างใช้งาน หลังสิ้นสุด และ 24:00', () => {
    const booking: Reservation = {
      id: 'r2',
      roomId: INITIAL_ROOMS[0].id,
      hostUserId: normalUser.id,
      hostName: normalUser.fullName,
      reserveDate: '2026-12-02',
      startTime: '10:00',
      endTime: '12:00',
      status: 'confirmed',
      members: [],
      createdAt: '2026-12-01T08:00:00Z',
    };

    // ก่อนเริ่มเวลาจอง
    expect(isWithinBookingTimeWindow(booking, new Date('2026-12-02T09:59:59'))).toEqual({
      allowed: false,
      status: 'before',
    });
    // ตรงเวลาเริ่มพอดี -> ใช้งานได้
    expect(isWithinBookingTimeWindow(booking, new Date('2026-12-02T10:00:00'))).toEqual({
      allowed: true,
      status: 'active',
    });
    // ระหว่างช่วงเวลาจอง -> ใช้งานได้
    expect(isWithinBookingTimeWindow(booking, new Date('2026-12-02T11:30:00'))).toEqual({
      allowed: true,
      status: 'active',
    });
    // ตรงเวลาสิ้นสุดหรือหลังสิ้นสุด -> หมดเวลา
    expect(isWithinBookingTimeWindow(booking, new Date('2026-12-02T12:00:00'))).toEqual({
      allowed: false,
      status: 'after',
    });
    expect(isWithinBookingTimeWindow(booking, new Date('2026-12-02T12:05:00'))).toEqual({
      allowed: false,
      status: 'after',
    });

    // กรณีช่วงสอบ 24 ชม. ที่ endTime เป็น 24:00
    const midnightBooking: Reservation = {
      ...booking,
      id: 'r3',
      startTime: '22:00',
      endTime: '24:00',
    };
    expect(isWithinBookingTimeWindow(midnightBooking, new Date('2026-12-02T21:59:00'))).toEqual({
      allowed: false,
      status: 'before',
    });
    expect(isWithinBookingTimeWindow(midnightBooking, new Date('2026-12-02T23:59:59'))).toEqual({
      allowed: true,
      status: 'active',
    });
    expect(isWithinBookingTimeWindow(midnightBooking, new Date('2026-12-03T00:00:00'))).toEqual({
      allowed: false,
      status: 'after',
    });
  });
});

describe('การจัดรูปแบบวันที่สองภาษา (i18n)', () => {
  it('formatDateShort และ formatDateFull แสดงวัน เดือนย่อ และปีถูกต้องทั้ง TH และ EN', () => {
    expect(formatDateShort('2026-12-02', 'th')).toBe('2 ธ.ค.');
    expect(formatDateShort('2026-12-02', 'en')).toBe('2 Dec');
    expect(formatDateShort('2026-01-15', 'th')).toBe('15 ม.ค.');
    expect(formatDateShort('2026-01-15', 'en')).toBe('15 Jan');

    expect(formatDateFull('2026-12-02', 'th')).toBe('2 ธ.ค. 2569');
    expect(formatDateFull('2026-12-02', 'en')).toBe('2 Dec 2026');
    expect(formatDateFull('2026-01-15', 'th')).toBe('15 ม.ค. 2569');
    expect(formatDateFull('2026-01-15', 'en')).toBe('15 Jan 2026');
  });

  it('14) สลับโหมดเวลาทำการอัตโนมัติตามช่วงวันที่กำหนด (exam_24h > term_break > term_open)', () => {
    const rangedSchedule: LibraryScheduleConfig = {
      mode: 'term_open',
      holidays: [],
      modeRanges: {
        term_open: { startDate: '2026-11-01', endDate: '2026-12-31' },
        term_break: { startDate: '2026-12-15', endDate: '2026-12-25' },
        exam_24h: { startDate: '2026-12-08', endDate: '2026-12-12' },
      },
    };
    expect(getEffectiveModeForDate('2026-12-09', rangedSchedule)).toBe('exam_24h');
    expect(getOperatingHours('2026-12-09', rangedSchedule).closeTime).toBe('24:00');
    expect(getEffectiveModeForDate('2026-12-16', rangedSchedule)).toBe('term_break');
    expect(getOperatingHours('2026-12-16', rangedSchedule).openTime).toBe('08:30');
    expect(getEffectiveModeForDate('2026-12-02', rangedSchedule)).toBe('term_open');
  });

  it('15) รองรับการเพิ่มวันหยุดเองและลบวันหยุดราชการเริ่มต้น', () => {
    const customSchedule: LibraryScheduleConfig = {
      mode: 'term_open',
      holidays: [],
      customHolidays: [{ date: '2026-12-18', nameTh: 'วันหยุดพิเศษ มช.', nameEn: 'CMU Special Holiday' }],
      removedDefaultHolidays: ['2026-12-07'],
    };

    // วันที่เพิ่มเองต้องปิดจอง
    expect(getEffectiveHoliday('2026-12-18', customSchedule)?.th).toBe('วันหยุดพิเศษ มช.');
    expect(getOperatingHours('2026-12-18', customSchedule).isOpen).toBe(false);

    // วันหยุดราชการที่ถูกลบต้องกลับมาเปิดจองได้
    expect(getEffectiveHoliday('2026-12-07', customSchedule)).toBeNull();
    expect(getOperatingHours('2026-12-07', customSchedule).isOpen).toBe(true);

    // วันหยุดราชการที่ไม่ได้ลบ (5 ธ.ค.) ยังปิดจองตามปกติ
    expect(getEffectiveHoliday('2026-12-05', customSchedule)?.th).toBe('วันพ่อแห่งชาติ');
    expect(getAllEffectiveHolidays(customSchedule).some((h) => h.date === '2026-12-18')).toBe(true);
    expect(getAllEffectiveHolidays(customSchedule).some((h) => h.date === '2026-12-07')).toBe(false);
  });
});
