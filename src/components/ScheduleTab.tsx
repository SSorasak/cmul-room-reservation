import React from 'react';
import { Calendar } from 'lucide-react';
import type { Reservation, Room, TimeSlot } from '../types/booking';

interface ScheduleTabProps {
  reserveDate: string;
  bookableDates: string[];
  onChangeDate: (date: string) => void;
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
  rooms,
  groupSlots,
  fullDaySlots,
  reservations,
  onPickSlot,
}) => {
  const groupRooms = rooms.filter((r) => r.bookingMode === 'slot_2hr');
  const individualRooms = rooms.filter((r) => r.bookingMode === 'full_day');

  const isSlotBooked = (room: Room, slot: TimeSlot) =>
    reservations.some(
      (r) =>
        r.roomId === room.id &&
        r.reserveDate === reserveDate &&
        (room.bookingMode === 'full_day' || r.startTime === slot.startTime) &&
        (r.status === 'confirmed' || r.status === 'checked_in')
    );

  return (
    <div className="space-y-6">
      {/* ตัวเลือกวันที่ */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Calendar className="h-4 w-4 text-purple-700" />
          เลือกวันที่ตรวจสอบตารางห้อง (ล่วงหน้าสูงสุด 7 วัน)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {bookableDates.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onChangeDate(d)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                reserveDate === d
                  ? 'bg-purple-800 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {d.slice(5)}
            </button>
          ))}
        </div>
      </div>

      {/* ตารางห้องกลุ่ม (รอบละ 2 ชั่วโมง) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="mb-3 text-base font-bold text-slate-900">
          ตารางห้องค้นคว้ากลุ่ม (ชั้น 1 True Lab & ชั้น 2 Group Study — รอบละ 2 ชม.)
        </h3>
        {groupSlots.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
            ปิดให้บริการในวันที่เลือก
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5 font-semibold">ห้อง</th>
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
                      <div>{room.roomName}</div>
                      <div className="text-[11px] font-normal text-slate-500">
                        ชั้น {room.floor} • {room.building}
                        {room.requiresTrueProject && ' • เฉพาะ True-CMU'}
                      </div>
                    </td>
                    {groupSlots.map((slot) => {
                      const booked = isSlotBooked(room, slot);
                      const disabled = !room.isActive || slot.isPast;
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
                                    ? 'bg-purple-100 text-purple-800 hover:bg-purple-200'
                                    : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            }`}
                          >
                            {booked ? 'จองแล้ว' : disabled ? 'ปิด/หมดเวลา' : 'ว่าง'}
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
          ตารางห้องค้นคว้าส่วนบุคคล ชั้น 2 โซน 15 (ห้อง 205–224 • จองเต็มวัน)
        </h3>
        {fullDaySlots.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
            ปิดให้บริการในวันที่เลือก
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {individualRooms.map((room) => {
              const slot = fullDaySlots[0];
              const booked = isSlotBooked(room, slot);
              const disabled = !room.isActive || slot.isPast;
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
                  <span className="text-sm font-bold">ห้อง {room.roomCode.replace('IND-', '')}</span>
                  <span className="mt-0.5 text-[11px] font-medium">
                    {booked ? 'จองแล้วทั้งวัน' : disabled ? 'ปิด/หมดเวลา' : 'ว่าง (เต็มวัน)'}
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
