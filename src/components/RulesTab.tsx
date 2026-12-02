import React from 'react';
import { AlertCircle, BookOpen, Clock, ShieldAlert, Users } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

export const RulesTab: React.FC = () => {
  const { t } = useLanguage();

  return (
    <div className="space-y-5">
      {/* ตารางเวลาทำการ */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
          <Clock className="h-5 w-5 text-purple-700" />
          {t('ช่วงเวลาเปิดให้บริการสำนักหอสมุด มช.', 'CMU Library Operating Hours')}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="p-3 font-semibold">{t('วัน', 'Day')}</th>
                <th className="p-3 font-semibold">{t('เปิดภาคการศึกษา', 'Term Open')}</th>
                <th className="p-3 font-semibold">{t('ปิดภาคการศึกษา', 'Term Break')}</th>
                <th className="p-3 font-semibold">{t('วันนักขัตฤกษ์', 'Public Holidays')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="p-3 font-semibold">{t('วันจันทร์ – ศุกร์', 'Monday – Friday')}</td>
                <td className="p-3">{t('08:00 – 21:00 น.', '08:00 – 21:00')}</td>
                <td className="p-3">{t('08:30 – 16:30 น.', '08:30 – 16:30')}</td>
                <td className="p-3 text-red-600">{t('ปิดบริการ', 'Closed')}</td>
              </tr>
              <tr>
                <td className="p-3 font-semibold">{t('วันเสาร์ – อาทิตย์', 'Saturday – Sunday')}</td>
                <td className="p-3">{t('10:00 – 18:00 น.', '10:00 – 18:00')}</td>
                <td className="p-3 text-red-600">{t('ปิดบริการ', 'Closed')}</td>
                <td className="p-3 text-red-600">{t('ปิดบริการ', 'Closed')}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2.5 text-xs text-slate-500">
          {t(
            '* กรณีเปิดให้บริการ 24 ชั่วโมง (ช่วงสอบ) กลุ่มที่ใช้ห้องเป็นกลุ่มสุดท้ายสามารถใช้บริการได้จนถึงเช้าวันถัดไป (เว้นช่วง 06:00–08:00 น.)',
            '* During 24-hour exam periods, the last group using a room may stay until the next morning (excluding 06:00–08:00 maintenance).'
          )}
        </p>
      </div>

      {/* ห้องค้นคว้ากลุ่ม */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
          <Users className="h-5 w-5 text-purple-700" />
          {t('เงื่อนไขการใช้บริการห้องค้นคว้ากลุ่ม (Group Study)', 'Group Study Room Guidelines')}
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
          <li>
            <strong>{t('ชั้น 1 True Lab@CMU (Group Study 1–3):', 'Floor 1 True Lab@CMU (Group Study 1–3):')}</strong>{' '}
            {t('ขนาด 4 ที่นั่ง ต้องมีผู้ยืนยันร่วมห้องอย่างน้อย', '4 seats; requires at least')}{' '}
            <strong>{t('3 คน', '3 confirmed members')}</strong>{' '}
            {t('(รอบละ 2 ชม./วัน)', '(2 hrs/session/day)')}
          </li>
          <li>
            <strong>{t('ชั้น 1 True Lab@CMU Group Study 4:', 'Floor 1 True Lab@CMU Group Study 4:')}</strong>{' '}
            {t(
              'ขนาด 8 ที่นั่ง ห้องพิเศษสำหรับนักศึกษาหรือนักวิจัยในโครงการความร่วมมือระหว่าง มช. และบริษัททรูคอร์ปอเรชั่นเท่านั้น',
              '8 seats; reserved exclusively for students and researchers in the CMU–True Corporation partnership program.'
            )}
          </li>
          <li>
            <strong>{t('ชั้น 2 อาคาร 2 (Group Study 1–4):', 'Floor 2 Building 2 (Group Study 1–4):')}</strong>{' '}
            {t('ขนาด 10 ที่นั่ง ต้องมีผู้ยืนยันร่วมห้องอย่างน้อย', '10 seats; requires at least')}{' '}
            <strong>{t('5 คน', '5 confirmed members')}</strong>{' '}
            {t('(รอบละ 2 ชม./วัน)', '(2 hrs/session/day)')}
          </li>
          <li>
            {t(
              '1 คนหรือกลุ่ม จองห้องได้ครั้งละ 1 ห้อง ใช้งานได้ 2 ชั่วโมง และต้องรอ',
              'Each user or group may book 1 room at a time (2 hours) and must wait until'
            )}{' '}
            <strong>{t('หลังเที่ยงคืน (00:00 น.)', 'after midnight (00:00)')}</strong>{' '}
            {t('ของวันที่ใช้ห้องแล้วจึงจะจองห้องอื่นได้', 'of the usage date before making another booking.')}
          </li>
          <li>
            {t('จองล่วงหน้าได้สูงสุด', 'Book up to')}{' '}
            <strong>{t('7 วัน', '7 days in advance')}</strong>
            {t(
              ' ระหว่างรอสมาชิกยืนยันครบ ห้องจะยังแสดงเป็นสถานะ',
              '. While waiting for members to confirm, the room remains'
            )}{' '}
            <strong>{t('ว่าง', 'Available')}</strong>{' '}
            {t('(ใครยืนยันครบก่อนได้สิทธิ์ทันที)', '(first group to complete member confirmation locks the room).')}
          </li>
        </ul>
      </div>

      {/* ห้องค้นคว้าส่วนบุคคล */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
          <BookOpen className="h-5 w-5 text-purple-700" />
          {t(
            'เงื่อนไขการใช้บริการห้องค้นคว้าส่วนบุคคล (Individual Study ชั้น 2 โซน 15)',
            'Individual Study Room Guidelines (Floor 2, Zone 15)'
          )}
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
          <li>
            {t('มีทั้งหมด', 'Total of')}{' '}
            <strong>{t('20 ห้อง (ห้อง 205–224)', '20 rooms (Rooms 205–224)')}</strong>{' '}
            {t('ภายในมีโต๊ะกลม 1 ตัว เก้าอี้ 1 ตัว', 'equipped with 1 round table and 1 chair.')}
          </li>
          <li>
            {t('ใช้ได้', 'Limited to')}{' '}
            <strong>{t('1 คนต่อ 1 ห้องเท่านั้น', '1 person per room')}</strong>{' '}
            {t('ใช้งานได้', 'for')}{' '}
            <strong>{t('1 วันเต็ม', 'a full day')}</strong>{' '}
            {t('ตามเวลาเปิด-ปิดทำการของห้องสมุด (เริ่ม 08:00 น. เป็นต้นไป)', 'according to library operating hours (starting from 08:00).')}
          </li>
          <li>
            {t(
              'จองล่วงหน้าได้สูงสุด 7 วัน และได้รับกุญแจเสมือนจริง (Virtual Key) ทันทีเมื่อยืนยันการจอง',
              'Book up to 7 days in advance and receive a Virtual Key immediately upon confirmation.'
            )}
          </li>
        </ul>
      </div>

      {/* บทลงโทษและข้อห้าม */}
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-base font-bold text-red-800">
          <ShieldAlert className="h-5 w-5 text-red-600" />
          {t(
            'กฎการยกเลิก, No-Show และบทลงโทษระงับสิทธิ์ 30 วัน',
            'Cancellation, No-Show & 30-Day Suspension Policy'
          )}
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-red-900">
          <li>
            {t(
              'หากต้องการยกเลิกหรือแก้ไขวันเวลา ต้องดำเนินการให้เสร็จสิ้นก่อนถึงเวลาใช้ห้องอย่างน้อย',
              'Cancellations or schedule changes must be completed at least'
            )}{' '}
            <strong>{t('15 นาที', '15 minutes')}</strong>{' '}
            {t('', 'before the start time.')}
          </li>
          <li>
            {t('หากผู้จองหรือสมาชิกร่วมห้องไม่มาเช็กอินภายใน', 'If the host or group members fail to check in within')}{' '}
            <strong>{t('15 นาที', '15 minutes')}</strong>{' '}
            {t(
              'หลังเริ่มรอบ ระบบจะตัดสิทธิ์และระงับสิทธิ์การจองของทั้งผู้จองและสมาชิกร่วมห้องเป็นเวลา',
              'after the start time, the booking will be forfeited and all group members will be suspended from booking for'
            )}{' '}
            <strong>{t('30 วัน', '30 days')}</strong>.
          </li>
          <li>
            {t(
              'ห้ามนำอาหารเข้ามารับประทาน ห้ามเคลื่อนย้ายเก้าอี้ ห้ามใช้ประกอบกิจการอันนำมาซึ่งรายได้ เช่น สอนพิเศษเชิงพาณิชย์ และต้องปิดไฟ/เครื่องปรับอากาศทุกครั้งหลังใช้งาน',
              'No food allowed. Do not move furniture. Commercial activities (such as paid tutoring) are prohibited. Please turn off lights and air conditioning after use.'
            )}
          </li>
          <li className="flex items-start gap-1.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>
              {t(
                'หากเจ้าหน้าที่ตรวจพบการฝ่าฝืนข้อปฏิบัติ สำนักหอสมุดจะระงับสิทธิ์การใช้บริการเป็นเวลา 30 วัน',
                'Violations detected by library staff will result in a 30-day suspension of room booking privileges.'
              )}
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
};
