import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Link2,
  QrCode,
  Share2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type { Reservation, Room, UserProfile } from '../types/booking';
import { canCancelReservation, isWithinBookingTimeWindow } from '../lib/rules';
import { getInviteShareUrl, shareGroupInviteViaLine } from '../lib/liff';
import { formatDateFull, useLanguage } from '../lib/i18n';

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

// ฟังก์ชันช่วยคัดลอกข้อความลงคลิปบอร์ดพร้อม fallback
async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // ดำเนินการด้วย fallback ด้านล่าง
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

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
  const { lang, t } = useLanguage();
  const [inviteInput, setInviteInput] = useState(initialInviteCode);
  const [activeKeyRes, setActiveKeyRes] = useState<Reservation | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const statusBadgeMap: Record<Reservation['status'], { label: string; cls: string }> = {
    pending_members: {
      label: t('รอยืนยันสมาชิกกลุ่ม', 'Pending Group Members'),
      cls: 'bg-amber-100 text-amber-800',
    },
    confirmed: {
      label: t('จองสำเร็จ (รอเช็กอิน)', 'Confirmed (Awaiting Check-in)'),
      cls: 'bg-emerald-100 text-emerald-800',
    },
    checked_in: {
      label: t('เช็กอินเข้าใช้ห้องแล้ว', 'Checked In'),
      cls: 'bg-sky-100 text-sky-800',
    },
    cancelled: {
      label: t('ยกเลิกแล้ว', 'Cancelled'),
      cls: 'bg-slate-200 text-slate-600',
    },
    no_show: {
      label: t('No-Show (ถูกระงับสิทธิ์ 30 วัน)', 'No-Show (30-Day Suspension)'),
      cls: 'bg-red-100 text-red-700',
    },
  };

  if (!user) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <KeyRound className="mx-auto mb-3 h-10 w-10 text-purple-700" />
        <h3 className="text-base font-bold text-slate-900">
          {t('เข้าสู่ระบบเพื่อดูรายการจองและ Virtual Key', 'Sign in to View Bookings & Virtual Key')}
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          {t(
            'รองรับบัญชี Google และอีเมลทั่วไปทุกโดเมน (Gmail, Outlook ฯลฯ) และผูกบัญชีกับ LINE ได้อัตโนมัติ',
            'Supports Google accounts and all email domains (Gmail, Outlook, etc.) with automatic LINE linking.'
          )}
        </p>
        <button
          type="button"
          onClick={onRequestLogin}
          className="mt-4 rounded-xl bg-purple-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-purple-900"
        >
          {t('เข้าสู่ระบบ / สมัครสมาชิก', 'Sign In / Sign Up')}
        </button>
      </div>
    );
  }

  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const myReservations = reservations.filter(
    (r) => r.hostUserId === user.id || r.members.some((m) => m.userId === user.id)
  );

  const handleCopyCode = async (res: Reservation) => {
    if (!res.inviteCode) return;
    await copyTextToClipboard(res.inviteCode);
    setCopiedKey(`code:${res.id}`);
    setShareFeedback(
      t(`คัดลอกรหัสเชิญแล้ว: ${res.inviteCode}`, `Invite code copied: ${res.inviteCode}`)
    );
    setTimeout(() => {
      setCopiedKey((prev) => (prev === `code:${res.id}` ? null : prev));
    }, 2500);
    setTimeout(() => setShareFeedback(null), 3500);
  };

  const handleCopyShareLink = async (res: Reservation) => {
    if (!res.inviteCode) return;
    const url = getInviteShareUrl(res.inviteCode);
    await copyTextToClipboard(url);
    setCopiedKey(`link:${res.id}`);
    setShareFeedback(
      t(
        `คัดลอกลิงก์แชร์เชิญเพื่อนแล้ว (รหัส ${res.inviteCode})`,
        `Share link copied (Code: ${res.inviteCode})`
      )
    );
    setTimeout(() => {
      setCopiedKey((prev) => (prev === `link:${res.id}` ? null : prev));
    }, 2500);
    setTimeout(() => setShareFeedback(null), 3500);
  };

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
        ? t('ส่งการ์ดเชิญเข้าแชท LINE เรียบร้อยแล้ว!', 'LINE invitation sent!')
        : t(
            `คัดลอกลิงก์เชิญร่วมห้องแล้ว (รหัส ${res.inviteCode})`,
            `Invite link copied (Code: ${res.inviteCode})`
          )
    );
    setTimeout(() => setShareFeedback(null), 3500);
  };

  return (
    <div className="space-y-5">
      {/* กล่องกรอกรหัสเชิญร่วมห้องกลุ่มจากเพื่อน */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
          <UserPlus className="h-4 w-4 text-purple-700" />
          {t('ยืนยันเข้าร่วมห้องค้นคว้ากลุ่มจากเพื่อน', 'Join a Friend’s Group Study Room')}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
            placeholder={t('กรอกรหัสเชิญ 8 หลัก เช่น A1B2C3D4', 'Enter 8-character invite code, e.g. A1B2C3D4')}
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
            {t('ยืนยันร่วมห้อง', 'Join Room')}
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
          {t(
            'ยังไม่มีรายการจองห้องในบัญชีนี้ — ไปที่แท็บ "ห้องทั้งหมดและจองห้อง" เพื่อเลือกห้องบนแผนผัง',
            'No bookings found for this account — go to "Rooms & Booking" to pick a room on the floor plan.'
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {myReservations.map((res) => {
            const room = roomMap.get(res.roomId);
            if (!room) return null;
            const badge = statusBadgeMap[res.status];
            const cancelCheck = canCancelReservation(res, user);
            const timeWindow = isWithinBookingTimeWindow(res);
            const formattedDate = formatDateFull(res.reserveDate, lang);
            const timeUnit = lang === 'th' ? ' น.' : '';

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
                      {t('วันที่', 'Date')} {formattedDate} • {t('เวลา', 'Time')} {res.startTime}–{res.endTime}
                      {timeUnit} • {t(`ชั้น ${room.floor}`, `Floor ${room.floor}`)} ({room.building})
                    </p>
                  </div>

                  {res.status === 'pending_members' && (
                    <div className="rounded-xl bg-amber-50 px-3 py-1.5 text-right text-xs text-amber-900">
                      <div className="font-bold">
                        {t(
                          `ยืนยันแล้ว ${res.members.length} / ${room.minMembers} คน`,
                          `Confirmed ${res.members.length} / ${room.minMembers}`
                        )}
                      </div>
                      <div className="text-[11px]">
                        {t('รหัสเชิญ:', 'Invite Code:')}{' '}
                        <span className="font-mono font-bold">{res.inviteCode}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* รายชื่อสมาชิกสำหรับห้องกลุ่ม */}
                {room.minMembers > 1 && (
                  <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    <div className="mb-1 flex items-center gap-1 font-semibold text-slate-700">
                      <Users className="h-3.5 w-3.5" />
                      {t(
                        `สมาชิกที่ยืนยันแล้ว (${res.members.length} คน):`,
                        `Confirmed Members (${res.members.length}):`
                      )}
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
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {res.status === 'pending_members' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(res)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2 text-xs font-semibold text-purple-800 hover:bg-purple-100"
                      >
                        {copiedKey === `code:${res.id}` ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            {t('คัดลอกโค้ดแล้ว!', 'Code Copied!')}
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            {t('คัดลอกโค้ด', 'Copy Code')}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyShareLink(res)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3.5 py-2 text-xs font-semibold text-purple-800 hover:bg-purple-50"
                      >
                        {copiedKey === `link:${res.id}` ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            {t('คัดลอกลิงก์แล้ว!', 'Link Copied!')}
                          </>
                        ) : (
                          <>
                            <Link2 className="h-3.5 w-3.5" />
                            {t('คัดลอกลิงก์แชร์', 'Copy Share Link')}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShare(res, room)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#06C755] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        {t('ส่งลิงก์เชิญเพื่อนใน LINE', 'Share via LINE')}
                      </button>

                      {isMockMode && (
                        <button
                          type="button"
                          onClick={() => onSimulateMemberJoin(res.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          {t('จำลองเพื่อนกดยืนยัน (+1 คน)', 'Simulate Friend Join (+1)')}
                        </button>
                      )}
                    </>
                  )}

                  {(res.status === 'confirmed' || res.status === 'checked_in') && (
                    <div className="inline-flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!timeWindow.allowed}
                        title={
                          timeWindow.allowed
                            ? t('เปิด Virtual Key', 'Open Virtual Key')
                            : timeWindow.status === 'after'
                              ? t('หมดเวลาใช้งานแล้ว', 'Booking period ended')
                              : t('เปิดได้เฉพาะช่วงเวลาที่จอง', 'Available only during booked time')
                        }
                        onClick={() => {
                          if (timeWindow.allowed) {
                            setActiveKeyRes(res);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-purple-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        {t('เปิด Virtual Key', 'Open Virtual Key')}
                      </button>
                      {!timeWindow.allowed && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                          <Clock className="h-3 w-3" />
                          {timeWindow.status === 'after'
                            ? t('หมดเวลาใช้งานแล้ว', 'Booking period ended')
                            : t('เปิดได้เฉพาะช่วงเวลาที่จอง', 'Available only during booked time')}
                        </span>
                      )}
                    </div>
                  )}

                  {res.status === 'confirmed' && (
                    <button
                      type="button"
                      onClick={() => onCheckIn(res.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t('เช็กอินเข้าใช้ห้อง', 'Check In')}
                    </button>
                  )}

                  {(res.status === 'pending_members' || res.status === 'confirmed') && (
                    <button
                      type="button"
                      disabled={!cancelCheck.allowed}
                      title={
                        cancelCheck.allowed
                          ? t('ยกเลิกการจอง', 'Cancel Booking')
                          : t('หมดเวลายกเลิก (ต้องยกเลิกก่อนเริ่มรอบอย่างน้อย 15 นาที)', 'Cannot cancel within 15 minutes of start time')
                      }
                      onClick={() => onCancel(res.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      {cancelCheck.allowed
                        ? t('ยกเลิกการจอง', 'Cancel Booking')
                        : t('หมดเวลายกเลิก (< 15 นาที)', 'Cannot Cancel (< 15 min)')}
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
                aria-label={t('ปิดหน้าต่าง', 'Close')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <h4 className="text-lg font-bold text-slate-900">
              {roomMap.get(activeKeyRes.roomId)?.roomName}
            </h4>
            <p className="text-xs text-slate-500">
              {formatDateFull(activeKeyRes.reserveDate, lang)} • {activeKeyRes.startTime}–
              {activeKeyRes.endTime}
              {lang === 'th' ? ' น.' : ''}
            </p>

            {/* จำลอง Digital Pass / QR Code */}
            <div className="my-5 flex flex-col items-center rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 p-5">
              <QrCode className="h-28 w-28 text-emerald-900" />
              <div className="mt-3 font-mono text-base font-bold tracking-widest text-emerald-900">
                {activeKeyRes.virtualKeyToken}
              </div>
              {roomMap.get(activeKeyRes.roomId)?.roomType === 'individual' && (
                <div className="mt-2 flex gap-2 text-[11px] font-semibold text-emerald-800">
                  <span className="rounded-md bg-white px-2 py-1 shadow-xs">
                    {t('ประตูหลักโซน 15', 'Zone 15 Main Door')}
                  </span>
                  <span className="rounded-md bg-white px-2 py-1 shadow-xs">
                    {t('ประตูห้อง', 'Room Door')}{' '}
                    {roomMap.get(activeKeyRes.roomId)?.roomCode.replace('IND-', '')}
                  </span>
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-500">
              {t(
                'กรุณาเช็กอินเข้าใช้ห้องภายใน 15 นาทีหลังเริ่มรอบ เพื่อป้องกันการถูกระงับสิทธิ์ 30 วัน',
                'Please check in within 15 minutes of the start time to avoid a 30-day booking suspension.'
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
