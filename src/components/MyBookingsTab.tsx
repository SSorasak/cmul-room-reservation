import React, { useState } from 'react';
import { CheckCircle2, KeyRound, QrCode, Share2, UserPlus, Users, X, XCircle } from 'lucide-react';
import type { Reservation, Room, UserProfile } from '../types/booking';
import { canCancelReservation } from '../lib/rules';
import { shareGroupInviteViaLine } from '../lib/liff';

interface MyBookingsTabProps {
  user: UserProfile | null;
  rooms: Room[];
  reservations: Reservation[];
  isMockMode: boolean;
  initialInviteCode?: string;
  onJoinByCode: (code: string) => void;
  onSimulateMemberJoin: (reservationId: string) => void;
  onCancel: (reservationId: string) => void;
  onCheckIn: (reservationId: string) => void;
  onRequestLogin: () => void;
}

const STATUS_BADGE: Record<Reservation['status'], { label: string; cls: string }> = {
  pending_members: { label: 'รอยืนยันสมาชิกกลุ่ม', cls: 'bg-amber-100 text-amber-800' },
  confirmed: { label: 'จองสำเร็จ (รอเช็กอิน)', cls: 'bg-emerald-100 text-emerald-800' },
  checked_in: { label: 'เช็กอินเข้าใช้ห้องแล้ว', cls: 'bg-sky-100 text-sky-800' },
  cancelled: { label: 'ยกเลิกแล้ว', cls: 'bg-slate-200 text-slate-600' },
  no_show: { label: 'No-Show (ถูกระงับสิทธิ์ 30 วัน)', cls: 'bg-red-100 text-red-700' },
};

export const MyBookingsTab: React.FC<MyBookingsTabProps> = ({
  user,
  rooms,
  reservations,
  isMockMode,
  initialInviteCode = '',
  onJoinByCode,
  onSimulateMemberJoin,
  onCancel,
  onCheckIn,
  onRequestLogin,
}) => {
  const [inviteInput, setInviteInput] = useState(initialInviteCode);
  const [activeKeyRes, setActiveKeyRes] = useState<Reservation | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <KeyRound className="mx-auto mb-3 h-10 w-10 text-purple-700" />
        <h3 className="text-base font-bold text-slate-900">เข้าสู่ระบบเพื่อดูรายการจองและ Virtual Key</h3>
        <p className="mt-1 text-sm text-slate-500">
          รองรับบัญชี Google และอีเมลทั่วไปทุกโดเมน (Gmail, Outlook ฯลฯ) และผูกบัญชีกับ LINE ได้อัตโนมัติ
        </p>
        <button
          type="button"
          onClick={onRequestLogin}
          className="mt-4 rounded-xl bg-purple-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-purple-900"
        >
          เข้าสู่ระบบ / สมัครสมาชิก
        </button>
      </div>
    );
  }

  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const myReservations = reservations.filter(
    (r) => r.hostUserId === user.id || r.members.some((m) => m.userId === user.id)
  );

  const handleShare = async (res: Reservation, room: Room) => {
    if (!res.inviteCode) return;
    const mode = await shareGroupInviteViaLine({
      roomName: room.roomName,
      reserveDate: res.reserveDate,
      timeLabel: `${res.startTime}–${res.endTime}`,
      inviteCode: res.inviteCode,
      currentMembers: res.members.length,
      minMembers: room.minMembers,
    });
    setShareFeedback(
      mode === 'shared'
        ? 'ส่งการ์ดเชิญเข้าแชท LINE เรียบร้อยแล้ว!'
        : `คัดลอกลิงก์เชิญร่วมห้องแล้ว (รหัส ${res.inviteCode})`
    );
    setTimeout(() => setShareFeedback(null), 3500);
  };

  return (
    <div className="space-y-5">
      {/* กล่องกรอกรหัสเชิญร่วมห้องกลุ่มจากเพื่อน */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
          <UserPlus className="h-4 w-4 text-purple-700" />
          ยืนยันเข้าร่วมห้องค้นคว้ากลุ่มจากเพื่อน
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
            placeholder="กรอกรหัสเชิญ 8 หลัก เช่น A1B2C3D4"
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-purple-700 focus:outline-none"
          />
          <button
            type="button"
            disabled={!inviteInput.trim()}
            onClick={() => {
              onJoinByCode(inviteInput.trim());
              setInviteInput('');
            }}
            className="rounded-xl bg-purple-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-purple-900 disabled:bg-slate-300"
          >
            ยืนยันร่วมห้อง
          </button>
        </div>
      </div>

      {shareFeedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {shareFeedback}
        </div>
      )}

      {/* รายการจองของฉัน */}
      {myReservations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          ยังไม่มีรายการจองห้องในบัญชีนี้ — ไปที่แท็บ "ห้องทั้งหมดและจองห้อง" เพื่อเลือกห้องบนแผนผัง
        </div>
      ) : (
        <div className="space-y-3">
          {myReservations.map((res) => {
            const room = roomMap.get(res.roomId);
            if (!room) return null;
            const badge = STATUS_BADGE[res.status];
            const cancelCheck = canCancelReservation(res, user);

            return (
              <div
                key={res.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                    <h4 className="mt-1.5 text-base font-bold text-slate-900">{room.roomName}</h4>
                    <p className="text-xs text-slate-500">
                      วันที่ {res.reserveDate} • เวลา {res.startTime}–{res.endTime} น. • ชั้น {room.floor} ({room.building})
                    </p>
                  </div>

                  {res.status === 'pending_members' && (
                    <div className="rounded-xl bg-amber-50 px-3 py-1.5 text-right text-xs text-amber-900">
                      <div className="font-bold">
                        ยืนยันแล้ว {res.members.length} / {room.minMembers} คน
                      </div>
                      <div className="text-[11px]">รหัสเชิญ: {res.inviteCode}</div>
                    </div>
                  )}
                </div>

                {/* รายชื่อสมาชิกสำหรับห้องกลุ่ม */}
                {room.minMembers > 1 && (
                  <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    <div className="mb-1 flex items-center gap-1 font-semibold text-slate-700">
                      <Users className="h-3.5 w-3.5" /> สมาชิกที่ยืนยันแล้ว ({res.members.length} คน):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {res.members.map((m) => (
                        <span
                          key={m.userId}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px]"
                        >
                          {m.fullName}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* ปุ่มดำเนินการ */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {res.status === 'pending_members' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleShare(res, room)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#06C755] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
                      >
                        <Share2 className="h-3.5 w-3.5" /> ส่งลิงก์เชิญเพื่อนใน LINE
                      </button>
                      {isMockMode && (
                        <button
                          type="button"
                          onClick={() => onSimulateMemberJoin(res.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <UserPlus className="h-3.5 w-3.5" /> จำลองเพื่อนกดยืนยัน (+1 คน)
                        </button>
                      )}
                    </>
                  )}

                  {(res.status === 'confirmed' || res.status === 'checked_in') && (
                    <button
                      type="button"
                      onClick={() => setActiveKeyRes(res)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-purple-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-900"
                    >
                      <QrCode className="h-3.5 w-3.5" /> เปิด Virtual Key
                    </button>
                  )}

                  {res.status === 'confirmed' && (
                    <button
                      type="button"
                      onClick={() => onCheckIn(res.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> เช็กอินเข้าใช้ห้อง
                    </button>
                  )}

                  {(res.status === 'pending_members' || res.status === 'confirmed') && (
                    <button
                      type="button"
                      disabled={!cancelCheck.allowed}
                      title={cancelCheck.reason}
                      onClick={() => onCancel(res.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      {cancelCheck.allowed ? 'ยกเลิกการจอง' : 'หมดเวลายกเลิก (< 15 นาที)'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Virtual Key Modal */}
      {activeKeyRes && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                VIRTUAL KEY • CMUL
              </span>
              <button
                type="button"
                onClick={() => setActiveKeyRes(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <h4 className="text-lg font-bold text-slate-900">
              {roomMap.get(activeKeyRes.roomId)?.roomName}
            </h4>
            <p className="text-xs text-slate-500">
              {activeKeyRes.reserveDate} • {activeKeyRes.startTime}–{activeKeyRes.endTime} น.
            </p>

            {/* จำลอง Digital Pass / QR Code */}
            <div className="my-5 flex flex-col items-center rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 p-5">
              <QrCode className="h-28 w-28 text-emerald-900" />
              <div className="mt-3 font-mono text-base font-bold tracking-widest text-emerald-900">
                {activeKeyRes.virtualKeyToken}
              </div>
              {roomMap.get(activeKeyRes.roomId)?.roomType === 'individual' && (
                <div className="mt-2 flex gap-2 text-[11px] font-semibold text-emerald-800">
                  <span className="rounded-md bg-white px-2 py-1 shadow-xs">ประตูหลักโซน 15</span>
                  <span className="rounded-md bg-white px-2 py-1 shadow-xs">
                    ประตูห้อง {roomMap.get(activeKeyRes.roomId)?.roomCode.replace('IND-', '')}
                  </span>
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-500">
              กรุณาเช็กอินเข้าใช้ห้องภายใน 15 นาทีหลังเริ่มรอบ เพื่อป้องกันการถูกระงับสิทธิ์ 30 วัน
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
