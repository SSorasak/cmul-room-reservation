import React, { useState } from 'react';
import { AlertTriangle, Calendar, Clock, Lock, Users, X, XCircle } from 'lucide-react';
import type { Reservation, Room, TimeSlot, UserProfile } from '../types/booking';
import { canCancelReservation } from '../lib/rules';

interface BookingModalProps {
  room: Room;
  reserveDate: string;
  slot: TimeSlot | null;
  user: UserProfile | null;
  ownReservation?: Reservation | null;
  eligibility: { ok: boolean; reason?: string };
  onClose: () => void;
  onConfirm: () => void;
  onCancelOwnReservation?: (reservationId: string) => void;
  onRequestLogin: () => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  room,
  reserveDate,
  slot,
  user,
  ownReservation,
  eligibility,
  onClose,
  onConfirm,
  onCancelOwnReservation,
  onRequestLogin,
}) => {
  const [acceptedRules, setAcceptedRules] = useState(false);

  const cancelCheck =
    ownReservation && user ? canCancelReservation(ownReservation, user) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-semibold text-purple-800">
                ชั้น {room.floor} • {room.building}
              </span>
              {room.requiresTrueProject && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <Lock className="h-3 w-3" /> เฉพาะโครงการ มช.–ทรู
                </span>
              )}
            </div>
            <h3 className="text-lg font-bold text-slate-900">{room.roomName}</h3>
            <p className="text-xs text-slate-500">{room.zoneName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ข้อมูลวันเวลาและความจุ */}
        <div className="mb-4 grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm sm:grid-cols-2">
          <div className="flex items-center gap-2 text-slate-700">
            <Calendar className="h-4 w-4 text-purple-700" />
            <span>วันที่: <strong>{reserveDate}</strong></span>
          </div>
          <div className="flex items-center gap-2 text-slate-700">
            <Clock className="h-4 w-4 text-purple-700" />
            <span>รอบเวลา: <strong>{slot ? slot.label : 'ไม่มีรอบว่าง'}</strong></span>
          </div>
          <div className="flex items-center gap-2 text-slate-700 sm:col-span-2">
            <Users className="h-4 w-4 text-purple-700" />
            <span>
              ความจุ: <strong>สูงสุด {room.maxMembers} ท่าน</strong>
              {room.minMembers > 1 && (
                <span className="ml-1 text-amber-700">
                  (ต้องมีสมาชิกยืนยันครบอย่างน้อย {room.minMembers} คน)
                </span>
              )}
            </span>
          </div>
        </div>

        <p className="mb-4 text-xs leading-relaxed text-slate-600">{room.note}</p>

        {/* กรณีผู้ใช้เป็นเจ้าของรายการจองห้องและรอบเวลานี้อยู่แล้ว → แสดงปุ่มยกเลิกการจอง (ก่อน 15 นาที) */}
        {ownReservation && user && cancelCheck ? (
          <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="text-sm font-bold text-emerald-900">
              คุณกำลังจองห้องนี้อยู่ (
              {ownReservation.status === 'pending_members'
                ? `รอยืนยันสมาชิก ${ownReservation.members.length}/${room.minMembers} คน`
                : 'ยืนยันการจองแล้ว'}
              )
            </div>
            <p className="text-xs text-emerald-800">
              {cancelCheck.allowed
                ? 'สามารถกดยกเลิกการจองได้ทันที เนื่องจากยังไม่ถึงก่อนเวลาที่จอง 15 นาที'
                : cancelCheck.reason}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                ปิดหน้าต่าง
              </button>
              <button
                type="button"
                disabled={!cancelCheck.allowed}
                onClick={() => {
                  onCancelOwnReservation?.(ownReservation.id);
                  onClose();
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <XCircle className="h-4 w-4" />
                {cancelCheck.allowed ? 'ยกเลิกการจองนี้' : 'หมดเวลายกเลิก (< 15 นาที)'}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* คำเตือนสำคัญตามกฎหอสมุดกลาง มช. */}
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                ข้อควรทราบก่อนยืนยันการจอง
              </div>
              <ul className="list-disc space-y-1 pl-4 leading-relaxed">
                <li>กรุณาตรวจสอบวัน-เวลาเปิดทำการของสำนักหอสมุดก่อนยืนยัน</li>
                {room.minMembers > 1 && (
                  <li>
                    ระหว่างรอสมาชิกยืนยันครบ {room.minMembers} คน ห้องจะยังคงแสดงเป็น <strong>ว่าง</strong> (ใครยืนยันครบก่อนได้สิทธิ์ทันที)
                  </li>
                )}
                <li>ต้องยกเลิกหรือแก้ไขก่อนถึงเวลาเข้าใช้ห้องอย่างน้อย <strong>15 นาที</strong></li>
                <li>
                  หากไม่มาเช็กอินภายใน <strong>15 นาที</strong> หลังเริ่มรอบ ระบบจะระงับสิทธิ์การจองของทั้งผู้จองและสมาชิกร่วมห้องเป็นเวลา <strong>30 วัน</strong>
                </li>
              </ul>
            </div>

            {!user ? (
              <button
                type="button"
                onClick={onRequestLogin}
                className="w-full rounded-xl bg-purple-800 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-purple-900"
              >
                เข้าสู่ระบบ / สมัครสมาชิกด้วยอีเมลเพื่อจองห้อง
              </button>
            ) : !eligibility.ok ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-700">
                {eligibility.reason}
              </div>
            ) : (
              <>
                <label className="mb-4 flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={acceptedRules}
                    onChange={(e) => setAcceptedRules(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-purple-700 focus:ring-purple-600"
                  />
                  <span>
                    ข้าพเจ้ายอมรับระเบียบการใช้ห้องค้นคว้าของสำนักหอสมุด มช. (ห้ามนำอาหารเข้า, ห้ามใช้สอนพิเศษเชิงพาณิชย์, และยอมรับบทลงโทษระงับสิทธิ์ 30 วันกรณี No-Show)
                  </span>
                </label>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={!acceptedRules || !slot}
                    onClick={onConfirm}
                    className="flex-1 rounded-xl bg-purple-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-purple-900 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {room.minMembers > 1 ? 'สร้างคำขอจอง & เชิญเพื่อน' : 'ยืนยันการจอง & รับ Virtual Key'}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
