import React from 'react';
import { Calendar } from 'lucide-react';
import type { LibraryScheduleConfig, Reservation, Room, TimeSlot } from '../types/booking';
import { formatDateShort, useLanguage } from '../lib/i18n';
import {
  formatRoomCapacityText,
  generateTimeSlots,
  getEffectiveHoliday,
  getOperatingHours,
  getRoomBuildingKey,
} from '../lib/rules';

interface ScheduleTabProps {
  reserveDate: string;
  bookableDates: string[];
  onChangeDate: (date: string) => void;
  schedule: LibraryScheduleConfig;
  rooms: Room[];
  groupSlots: TimeSlot[];
  fullDaySlots: TimeSlot[];
  reservations: Reservation[];
  onPickSlot: (room: Room, slot: TimeSlot) => void;
}

export const ScheduleTab: React.FC<ScheduleTabProps> = ({
  reserveDate,
  bookableDates,
  onChangeDate,
  schedule,
  rooms,
  groupSlots,
  fullDaySlots,
  reservations,
  onPickSlot,
}) => {
  const { lang, t } = useLanguage();
  const groupRooms = rooms.filter((r) => r.bookingMode === 'slot_2hr');
  const individualRooms = rooms.filter((r) => r.bookingMode === 'full_day');
  const dayHours = getOperatingHours(reserveDate, schedule);

  const isSlotBooked = (room: Room, slot: TimeSlot) =>
    reservations.some(
      (r) =>
        r.roomId === room.id &&
        r.reserveDate === reserveDate &&
        (room.bookingMode === 'full_day' || r.startTime === slot.startTime) &&
        (r.status === 'confirmed' || r.status === 'checked_in')
    );

  // เช็กว่าห้องในอาคารนั้นเปิดให้จองในรอบ slot นี้หรือไม่ (รองรับกรณีเปิดเฉพาะบางอาคารหรือเวลาต่างกัน)
  const isSlotAllowedForRoomBuilding = (room: Room, slot: TimeSlot) => {
    const bSlots = generateTimeSlots(
      reserveDate,
      room.bookingMode,
      schedule,
      new Date(),
      getRoomBuildingKey(room)
    );
    return bSlots.some((s) => s.startTime === slot.startTime && !s.isPast);
  };

  return (
    <div className="space-y-6">
      {/* ตัวเลือกวันที่ล่วงหน้าสูงสุด 7 วัน (เทียบวันหยุดราชการไทย) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Calendar className="h-4 w-4 text-purple-700" />
          {t(
            'เลือกวันที่ตรวจสอบตารางห้อง (ล่วงหน้าสูงสุด 7 วัน)',
            'Select Date to Check Schedule (Up to 7 Days Ahead)'
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {bookableDates.map((d) => {
            const holiday = getEffectiveHoliday(d, schedule);
            const isSelected = reserveDate === d;
            return (
              <button
                key={d}
                type="button"
                title={holiday ? (lang === 'th' ? holiday.th : holiday.en) : undefined}
                onClick={() => onChangeDate(d)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  isSelected
                    ? holiday
                      ? 'bg-red-700 text-white'
                      : 'bg-purple-800 text-white'
                    : holiday
                      ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {formatDateShort(d, lang)}
                {holiday && (
                  <span className="ml-1 text-[10px] opacity-90">
                    ({t('หยุด', 'Holiday')})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ตารางห้องกลุ่ม (รอบละ 2 ชั่วโมง) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="mb-3 text-base font-bold text-slate-900">
          {t(
            'ตารางห้องค้นคว้ากลุ่ม (ชั้น 1 True Lab & ชั้น 2 Group Study — รอบละ 2 ชม.)',
            'Group Study Room Schedule (Floor 1 True Lab & Floor 2 Group Study — 2-Hr Slots)'
          )}
        </h3>
        {!dayHours.isOpen || groupSlots.length === 0 ? (
          <p className="rounded-xl border border-red-100 bg-red-50/70 p-4 text-center text-sm font-medium text-red-700">
            {lang === 'th' ? dayHours.label : dayHours.labelEn}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5 font-semibold">{t('ห้อง (จำนวนคน)', 'Room (Capacity)')}</th>
                  {groupSlots.map((slot) => (
                    <th key={slot.startTime} className="p-2 text-center font-semibold">
                      {slot.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {groupRooms.map((room) => (
                  <tr key={room.id} className="hover:bg-slate-50/70">
                    <td className="p-2.5 font-semibold text-slate-800">
                      <div>
                        {room.roomName}{' '}
                        <span className="font-normal text-purple-800">
                          ({formatRoomCapacityText(room, lang)})
                        </span>
                      </div>
                      <div className="text-[11px] font-normal text-slate-500">
                        {t(`ชั้น ${room.floor}`, `Floor ${room.floor}`)} • {room.building}
                        {room.requiresTrueProject &&
                          t(' • เฉพาะ True-CMU', ' • True-CMU Only')}
                      </div>
                    </td>
                    {groupSlots.map((slot) => {
                      const booked = isSlotBooked(room, slot);
                      const buildingAllows = isSlotAllowedForRoomBuilding(room, slot);
                      const disabled = !room.isActive || slot.isPast || !buildingAllows;
                      return (
                        <td key={slot.startTime} className="p-1.5 text-center">
                          <button
                            type="button"
                            disabled={booked || disabled}
                            onClick={() => onPickSlot(room, slot)}
                            className={`w-full rounded-lg px-2 py-2 text-[11px] font-semibold transition ${
                              booked
                                ? 'cursor-not-allowed bg-red-100 text-red-700'
                                : disabled
                                  ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                                  : room.requiresTrueProject
                                    ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                                    : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            }`}
                          >
                            {booked
                              ? t('จองแล้ว', 'Booked')
                              : disabled
                                ? t('ปิด/หมดเวลา', 'Closed/Past')
                                : t('ว่าง', 'Available')}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ตารางห้องเดี่ยว โซน 15 (205–224 เต็มวัน) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="mb-3 text-base font-bold text-slate-900">
          {t(
            'ตารางห้องค้นคว้าส่วนบุคคล ชั้น 2 โซน 15 (ห้อง 205–224 • จองเต็มวัน)',
            'Individual Study Rooms Schedule — Floor 2, Zone 15 (Rooms 205–224 • Full Day)'
          )}
        </h3>
        {!dayHours.isOpen || fullDaySlots.length === 0 ? (
          <p className="rounded-xl border border-red-100 bg-red-50/70 p-4 text-center text-sm font-medium text-red-700">
            {lang === 'th' ? dayHours.label : dayHours.labelEn}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {individualRooms.map((room) => {
              const bSlots = generateTimeSlots(
                reserveDate,
                'full_day',
                schedule,
                new Date(),
                getRoomBuildingKey(room)
              );
              const slot = bSlots[0] ?? fullDaySlots[0];
              const booked = isSlotBooked(room, slot);
              const disabled = !room.isActive || bSlots.length === 0 || slot.isPast;
              const roomNum = room.roomCode.replace('IND-', '');
              return (
                <button
                  key={room.id}
                  type="button"
                  disabled={booked || disabled}
                  onClick={() => onPickSlot(room, slot)}
                  className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center transition ${
                    booked
                      ? 'cursor-not-allowed border-red-200 bg-red-50 text-red-700'
                      : disabled
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-400 hover:bg-emerald-100'
                  }`}
                >
                  <span className="text-sm font-bold">
                    {t(`ห้อง ${roomNum}`, `Room ${roomNum}`)}{' '}
                    <span className="text-[11px] font-normal opacity-80">
                      ({formatRoomCapacityText(room, lang)})
                    </span>
                  </span>
                  <span className="mt-0.5 text-[11px] font-medium">
                    {booked
                      ? t('จองแล้วทั้งวัน', 'Booked (Full Day)')
                      : disabled
                        ? t('ปิด/หมดเวลา', 'Closed/Past')
                        : t('ว่าง (เต็มวัน)', 'Available (Full Day)')}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
