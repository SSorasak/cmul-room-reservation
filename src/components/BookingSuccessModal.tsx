import React, { useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Link2,
  MapPin,
  Share2,
  Users,
  X,
} from 'lucide-react';
import type { Reservation, Room } from '../types/booking';
import { formatDateFull, useLanguage } from '../lib/i18n';
import { getInviteShareUrl, shareGroupInviteViaLine } from '../lib/liff';

export interface BookingSuccessModalProps {
  reservation: Reservation;
  room: Room;
  onClose: () => void;
  onGoToMyBookings: () => void;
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

export const BookingSuccessModal: React.FC<BookingSuccessModalProps> = ({
  reservation,
  room,
  onClose,
  onGoToMyBookings,
}) => {
  const { lang, t } = useLanguage();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [lineFeedback, setLineFeedback] = useState<string | null>(null);

  const isPendingMembers = reservation.status === 'pending_members';
  const formattedDate = formatDateFull(reservation.reserveDate, lang);
  const timeLabel = `${reservation.startTime}–${reservation.endTime}${lang === 'th' ? ' น.' : ''}`;

  const statusBadge = isPendingMembers
    ? {
        label: t('รอยืนยันสมาชิกกลุ่ม', 'Pending Group Members'),
        cls: 'bg-amber-100 text-amber-800',
      }
    : reservation.status === 'checked_in'
      ? {
          label: t('เช็กอินเข้าใช้ห้องแล้ว', 'Checked In'),
          cls: 'bg-sky-100 text-sky-800',
        }
      : {
          label: t('จองสำเร็จ (ยืนยันแล้ว)', 'Confirmed'),
          cls: 'bg-emerald-100 text-emerald-800',
        };

  const handleCopyCode = async () => {
    if (!reservation.inviteCode) return;
    await copyTextToClipboard(reservation.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleCopyLink = async () => {
    if (!reservation.inviteCode) return;
    const shareUrl = getInviteShareUrl(reservation.inviteCode);
    await copyTextToClipboard(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleShareLine = async () => {
    if (!reservation.inviteCode) return;
    const mode = await shareGroupInviteViaLine({
      roomName: room.roomName,
      reserveDate: reservation.reserveDate,
      timeLabel: `${reservation.startTime}–${reservation.endTime}`,
      inviteCode: reservation.inviteCode,
      currentMembers: reservation.members.length,
      minMembers: room.minMembers,
    });
    setLineFeedback(
      mode === 'shared'
        ? t('ส่งการ์ดเชิญเข้าแชท LINE เรียบร้อยแล้ว!', 'LINE invitation sent!')
        : t(
            `คัดลอกลิงก์เชิญร่วมห้องแล้ว (รหัส ${reservation.inviteCode})`,
            `Invite link copied (Code: ${reservation.inviteCode})`
          )
    );
    setTimeout(() => setLineFeedback(null), 3500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        {/* ส่วนหัวแสดงผลสำเร็จ */}
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {isPendingMembers
                  ? t('สร้างคำขอจองห้องกลุ่มสำเร็จ!', 'Group Booking Request Created!')
                  : t('จองห้องสำเร็จเรียบร้อย!', 'Booking Confirmed!')}
              </h3>
              <p className="text-xs text-slate-500">
                {isPendingMembers
                  ? t(
                      'เชิญเพื่อนเข้าร่วมให้ครบตามจำนวนขั้นต่ำเพื่อยืนยันสิทธิ์',
                      'Invite friends to reach the minimum member count to confirm.'
                    )
                  : t(
                      'ระบบบันทึกการจองของคุณเรียบร้อยแล้ว',
                      'Your reservation has been confirmed.'
                    )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label={t('ปิดหน้าต่าง', 'Close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* สรุปรายละเอียดการจอง */}
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-base font-bold text-slate-900">{room.roomName}</h4>
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge.cls}`}>
              {statusBadge.label}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs text-slate-700 sm:grid-cols-2">
            <div className="flex items-center gap-2 sm:col-span-2">
              <MapPin className="h-4 w-4 shrink-0 text-purple-700" />
              <span>
                {t(`ชั้น ${room.floor} • ${room.building}`, `Floor ${room.floor} • ${room.building}`)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0 text-purple-700" />
              <span>
                {t('วันที่:', 'Date:')} <strong>{formattedDate}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-purple-700" />
              <span>
                {t('เวลา:', 'Time:')} <strong>{timeLabel}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* กรณีห้องกลุ่มที่รอสมาชิกยืนยัน: แสดงรหัสเชิญและปุ่มแชร์ทั้ง 3 แบบ */}
        {isPendingMembers && reservation.inviteCode && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-bold text-amber-900">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-amber-700" />
                {t('รหัสเชิญเพื่อนเข้าร่วมห้อง', 'Group Invite Code')}
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                {t(
                  `ยืนยันแล้ว ${reservation.members.length}/${room.minMembers} คน`,
                  `${reservation.members.length}/${room.minMembers} Confirmed`
                )}
              </span>
            </div>

            <div className="my-2.5 rounded-xl border border-dashed border-amber-300 bg-white px-4 py-3 text-center">
              <div className="font-mono text-2xl font-extrabold tracking-widest text-purple-900">
                {reservation.inviteCode}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {t(
                  'ส่งโค้ดหรือลิงก์นี้ให้เพื่อน เพื่อกดยืนยันเข้าร่วมห้อง',
                  'Share this code or link with your friends to confirm.'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs font-semibold text-purple-800 transition hover:bg-purple-50"
              >
                {copiedCode ? (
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
                onClick={handleCopyLink}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs font-semibold text-purple-800 transition hover:bg-purple-50"
              >
                {copiedLink ? (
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
                onClick={handleShareLine}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#06C755] px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90"
              >
                <Share2 className="h-3.5 w-3.5" />
                {t('แชร์ผ่าน LINE', 'Share via LINE')}
              </button>
            </div>

            {lineFeedback && (
              <div className="mt-2.5 rounded-lg bg-emerald-50 px-3 py-2 text-center text-xs font-medium text-emerald-800">
                {lineFeedback}
              </div>
            )}
          </div>
        )}

        {/* กรณียืนยันสำเร็จทันที: แจ้งเรื่อง Virtual Key */}
        {!isPendingMembers && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div>
              <div className="font-bold">
                {t('Virtual Key พร้อมใช้งานแล้ว', 'Virtual Key is Ready')}
              </div>
              <p className="mt-0.5 leading-relaxed text-emerald-800">
                {t(
                  'คุณสามารถเปิด Virtual Key ได้ในหน้า "รายการจองของฉัน" เฉพาะในช่วงเวลาที่จองไว้ และกรุณาเช็กอินภายใน 15 นาทีหลังเริ่มรอบ',
                  'You can open your Virtual Key in "My Bookings" during your booked time window. Please check in within 15 minutes after the slot starts.'
                )}
              </p>
            </div>
          </div>
        )}

        {/* ปุ่มดำเนินการด้านล่าง */}
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t('ปิดหน้าต่าง', 'Close')}
          </button>
          <button
            type="button"
            onClick={onGoToMyBookings}
            className="flex-1 rounded-xl bg-purple-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-purple-900"
          >
            {t('ไปที่รายการจองของฉัน', 'Go to My Bookings')}
          </button>
        </div>
      </div>
    </div>
  );
};
