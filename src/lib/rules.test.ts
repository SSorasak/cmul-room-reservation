import { describe, expect, it } from 'vitest';
import { INITIAL_ROOMS } from '../data/rooms';
import {
  canCancelReservation,
  generateTimeSlots,
  getOperatingHours,
  isNoShowExpired,
  validateBookingEligibility,
} from './rules';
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
    expect(getOperatingHours('2026-12-01', { mode: 'term_break', holidays: [] }).openTime).toBe('08:30');
    // 2026-12-05 เป็นวันเสาร์ -> ปิดเทอมปิดบริการ
    expect(getOperatingHours('2026-12-05', { mode: 'term_break', holidays: [] }).isOpen).toBe(false);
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
});
