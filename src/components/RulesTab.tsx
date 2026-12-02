import React from 'react';
import { AlertCircle, BookOpen, Clock, ShieldAlert, Users } from 'lucide-react';

export const RulesTab: React.FC = () => {
  return (
    <div className="space-y-5">
      {/* ตารางเวลาทำการ */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
          <Clock className="h-5 w-5 text-purple-700" />
          ช่วงเวลาเปิดให้บริการสำนักหอสมุด มช.
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="p-3 font-semibold">วัน</th>
                <th className="p-3 font-semibold">เปิดภาคการศึกษา</th>
                <th className="p-3 font-semibold">ปิดภาคการศึกษา</th>
                <th className="p-3 font-semibold">วันนักขัตฤกษ์</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="p-3 font-semibold">วันจันทร์ – ศุกร์</td>
                <td className="p-3">08:00 – 20:45 น.</td>
                <td className="p-3">08:30 – 16:15 น.</td>
                <td className="p-3 text-red-600">ปิดบริการ</td>
              </tr>
              <tr>
                <td className="p-3 font-semibold">วันเสาร์ – อาทิตย์</td>
                <td className="p-3">10:00 – 17:45 น.</td>
                <td className="p-3 text-red-600">ปิดบริการ</td>
                <td className="p-3 text-red-600">ปิดบริการ</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2.5 text-xs text-slate-500">
          * กรณีเปิดให้บริการ 24 ชั่วโมง (ช่วงสอบ) กลุ่มที่ใช้ห้องเป็นกลุ่มสุดท้ายสามารถใช้บริการได้จนถึงเช้าวันถัดไป (เว้นช่วง 06:00–08:00 น.)
        </p>
      </div>

      {/* ห้องค้นคว้ากลุ่ม */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
          <Users className="h-5 w-5 text-purple-700" />
          เงื่อนไขการใช้บริการห้องค้นคว้ากลุ่ม (Group Study)
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
          <li>
            <strong>ชั้น 1 True Lab@CMU (Group Study 1–3):</strong> ขนาด 4 ที่นั่ง ต้องมีผู้ยืนยันร่วมห้องอย่างน้อย <strong>3 คน</strong> (รอบละ 2 ชม./วัน)
          </li>
          <li>
            <strong>ชั้น 1 True Lab@CMU Group Study 4:</strong> ขนาด 8 ที่นั่ง ห้องพิเศษสำหรับนักศึกษาหรือนักวิจัยในโครงการความร่วมมือระหว่าง มช. และบริษัททรูคอร์ปอเรชั่นเท่านั้น
          </li>
          <li>
            <strong>ชั้น 2 อาคาร 2 (Group Study 1–4):</strong> ขนาด 10 ที่นั่ง ต้องมีผู้ยืนยันร่วมห้องอย่างน้อย <strong>5 คน</strong> (รอบละ 2 ชม./วัน)
          </li>
          <li>
            1 คนหรือกลุ่ม จองห้องได้ครั้งละ 1 ห้อง ใช้งานได้ 2 ชั่วโมง และต้องรอ <strong>หลังเที่ยงคืน (00:00 น.)</strong> ของวันที่ใช้ห้องแล้วจึงจะจองห้องอื่นได้
          </li>
          <li>
            จองล่วงหน้าได้สูงสุด <strong>7 วัน</strong> ระหว่างรอสมาชิกยืนยันครบ ห้องจะยังแสดงเป็นสถานะ <strong>ว่าง</strong> (ใครยืนยันครบก่อนได้สิทธิ์ทันที)
          </li>
        </ul>
      </div>

      {/* ห้องค้นคว้าส่วนบุคคล */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
          <BookOpen className="h-5 w-5 text-purple-700" />
          เงื่อนไขการใช้บริการห้องค้นคว้าส่วนบุคคล (Individual Study ชั้น 2 โซน 15)
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
          <li>มีทั้งหมด <strong>20 ห้อง (ห้อง 205–224)</strong> ภายในมีโต๊ะกลม 1 ตัว เก้าอี้ 1 ตัว</li>
          <li>ใช้ได้ <strong>1 คนต่อ 1 ห้องเท่านั้น</strong> ใช้งานได้ <strong>1 วันเต็ม</strong> ตามเวลาเปิด-ปิดทำการของห้องสมุด (เริ่ม 08:00 น. เป็นต้นไป)</li>
          <li>จองล่วงหน้าได้สูงสุด 7 วัน และได้รับกุญแจเสมือนจริง (Virtual Key) ทันทีเมื่อยืนยันการจอง</li>
        </ul>
      </div>

      {/* บทลงโทษและข้อห้าม */}
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-base font-bold text-red-800">
          <ShieldAlert className="h-5 w-5 text-red-600" />
          กฎการยกเลิก, No-Show และบทลงโทษระงับสิทธิ์ 30 วัน
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-red-900">
          <li>หากต้องการยกเลิกหรือแก้ไขวันเวลา ต้องดำเนินการให้เสร็จสิ้นก่อนถึงเวลาใช้ห้องอย่างน้อย <strong>15 นาที</strong></li>
          <li>หากผู้จองหรือสมาชิกร่วมห้องไม่มาเช็กอินภายใน <strong>15 นาที</strong> หลังเริ่มรอบ ระบบจะตัดสิทธิ์และระงับสิทธิ์การจองของทั้งผู้จองและสมาชิกร่วมห้องเป็นเวลา <strong>30 วัน</strong></li>
          <li>ห้ามนำอาหารเข้ามารับประทาน ห้ามเคลื่อนย้ายเก้าอี้ ห้ามใช้ประกอบกิจการอันนำมาซึ่งรายได้ เช่น สอนพิเศษเชิงพาณิชย์ และต้องปิดไฟ/เครื่องปรับอากาศทุกครั้งหลังใช้งาน</li>
          <li className="flex items-start gap-1.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>หากเจ้าหน้าที่ตรวจพบการฝ่าฝืนข้อปฏิบัติ สำนักหอสมุดจะระงับสิทธิ์การใช้บริการเป็นเวลา 30 วัน</span>
          </li>
        </ul>
      </div>
    </div>
  );
};
