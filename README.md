# ระบบจองห้องค้นคว้า สำนักหอสมุด มหาวิทยาลัยเชียงใหม่ 

เว็บแอปพลิเคชันจองห้องอ่านหนังสือ (Responsive + LINE LIFF) อ้างอิงข้อมูลห้องและเงื่อนไขจากสำนักหอสมุดกลาง มช. ผสานดีไซน์จากห้องสมุดคณะเภสัชศาสตร์ และแผนผังห้องแบบ Interactive SVG ทั้งหมด **28 ห้อง** พัฒนาและใช้งานจริงได้ด้วย **งบประมาณ 0 บาท**

## ทดลองใช้งานจริง (Live Demo)
- **เว็บไซต์:** https://cmul-room-reservation.vercel.app/
- **LINE Official Account:** แอดไลน์ ID **`@572yhqqh`** (หรือเปิด https://line.me/R/ti/p/@572yhqqh) แล้วกดเมนูในแชทเพื่อเปิดหน้าจองผ่าน LINE LIFF ได้ทันที
- **บัญชีทดสอบ** (รหัสผ่านทุกบัญชี `123456`):

  | บัญชี | สิทธิ์ |
  |---|---|
  | `admin.test@gmail.com` | ผู้ดูแลระบบ (เปิด Admin Panel ได้) |
  | `student1@gmail.com` – `student4@gmail.com` | ผู้ใช้งานทั่วไป (ใช้ทดลองจองห้องกลุ่มและเชิญเพื่อน) |
  | `researcher.true@gmail.com` | ผู้มีสิทธิ์โครงการ True-CMU (จอง True Lab Group Study 4 ได้) |
  | `banned.user@gmail.com` | บัญชีที่ถูกระงับสิทธิ์ 30 วัน |

  หรือสมัครสมาชิกใหม่ด้วยอีเมลใดก็ได้ / ล็อกอินด้วย Google

> คู่มือติดตั้ง Deploy และการใช้งานฉบับเต็มอยู่ที่ [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)

## ฟีเจอร์หลัก
- **Interactive SVG Floor Plan 3 ผังตามแปลนจริง:**
  - ชั้น 1 `True Lab@CMU` (ผัง `9`=GS3, `10`=GS2, `11`=GS1 ขั้นต่ำ 3 คน / ผัง `12`=GS4 ห้องพิเศษเฉพาะโครงการความร่วมมือ มช.–ทรู)
  - ชั้น 2 `Group Study` (ผัง `11`=GS1, `14`=GS2, `13`=GS3, `12`=GS4 ขั้นต่ำ 5 คน)
  - ชั้น 2 `Individual Study โซน 15` ครบ **20 ห้อง (`205`–`224`)** เรียงตำแหน่ง Top View ตามผังจริง
- **กฎการจองครบถ้วน:** เวลาเปิด-ปิดแบบไดนามิก (เปิดเทอม/ปิดเทอม/24 ชม./วันหยุด), จองล่วงหน้าสูงสุด 7 วัน, โควต้า 1 ห้อง/วัน, ระบบรอยืนยันสมาชิกกลุ่มใครครบก่อนได้ก่อน, ยกเลิกก่อน 15 นาที, No-Show 15 นาที แบน 30 วันอัตโนมัติ (`pg_cron`), และ Virtual Key (เปิดได้เฉพาะช่วงเวลาที่จอง)
- **สองภาษา ไทย / English**, แจ้งจองสำเร็จพร้อมปุ่มคัดลอกโค้ด/ลิงก์แชร์, ปิดจองวันหยุดราชการไทยอัตโนมัติ
- **จัดการบัญชี:** กดที่ชื่อผู้ใช้มุมขวาบนเพื่อเปลี่ยนชื่อที่แสดงหรือออกจากระบบ
- **Admin Panel:** ประวัติการใช้งาน + Export CSV, จัดการสมาชิก/สิทธิ์, ตั้งช่วงวันที่เปิด/ปิดภาค/24 ชม., ปฏิทินวันหยุดเพิ่ม/ลบได้, เปิด–ปิดแยกอาคาร/ชั้น/ห้อง
- **พร้อมใช้งานได้ 2 โหมด:**
  - **Mock Demo Mode** (ไม่ต้องตั้งค่าคีย์ใดๆ): ลองกดจอง จำลองเพื่อนยืนยันสมาชิก และเปิด Admin Panel ได้ทันที
  - **Production Mode (งบ 0 บาท):** เชื่อมต่อ Supabase + LINE LIFF + Vercel

## การรันในเครื่อง (Local Development)
```bash
npm install
npm run dev
```
รันการทดสอบ Business Logic:
```bash
npm test
```

## การตั้งค่าใช้งานจริงแบบงบ 0 บาท
1. **Supabase (ฐานข้อมูล + Auth + Google Login + Realtime + pg_cron):**
   - สร้างโปรเจกต์ฟรีที่ [supabase.com](https://supabase.com/dashboard/new) (เลือก Region: `Singapore / ap-southeast-1`)
   - นำไฟล์ [001_init_schema.sql](supabase/migrations/001_init_schema.sql) และ [002_seed_rooms.sql](supabase/migrations/002_seed_rooms.sql) ไปวางรันใน **SQL Editor**
   - เปิด Extension `pg_cron` (Database → Extensions) เพื่อให้ระบบตัดสิทธิ์ No-Show อัตโนมัติทุก 5 นาที
   - **เปิด Google Login:** ไปที่ Authentication → Providers → Google → เปิดใช้งาน แล้วนำ Client ID / Client Secret จาก [Google Cloud Console](https://console.cloud.google.com/apis/credentials) มาใส่ (ตั้ง Authorized Redirect URI เป็น `https://<PROJECT_REF>.supabase.co/auth/v1/callback`)
   - คัดลอก `Project URL` และ `anon public key` มาใส่ในไฟล์ `.env` (ดูตัวอย่างใน `.env.example`) แล้วรีสตาร์ท `npm run dev` ระบบจะสลับเป็นฐานข้อมูลจริงอัตโนมัติ
   - **ตั้งสิทธิ์ Admin คนแรก:** หลังสมัครสมาชิกแล้ว รันคำสั่งใน SQL Editor:
     ```sql
     UPDATE public.profiles SET role = 'admin', is_true_project = TRUE WHERE email = 'อีเมลของคุณ@gmail.com';
     ```
2. **Vercel (Web Hosting ฟรีพร้อม HTTPS):**
   - Push โปรเจกต์ขึ้น GitHub แล้วเชื่อมกับ [vercel.com](https://vercel.com)
   - ตั้งค่า Environment Variables ตามไฟล์ `.env.example` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_LIFF_ID`)
3. **LINE OA + LINE LIFF (ฟรีไม่จำกัดข้อความ):**
   - สร้าง LINE Login Channel → เพิ่ม LIFF App (Size: `Full`) ชี้ Endpoint URL ไปยัง URL ของ Vercel
   - ผูก URL `https://liff.line.me/<LIFF_ID>` เข้ากับปุ่มบน Rich Menu ใน LINE OA
4. **ป้องกัน Supabase หยุดทำงานหลัง 7 วัน:**
   - เพิ่ม Secrets `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY` ใน GitHub Repository → ไฟล์ `.github/workflows/keep-alive.yml` จะยิง Ping อัตโนมัติวันละ 1 ครั้ง
