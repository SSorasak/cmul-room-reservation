# คู่มือการติดตั้ง นำไปใช้งานจริง และ Deploy ขึ้น Vercel (งบ 0 บาท)

**ระบบจองห้องค้นคว้า สำนักหอสมุด มหาวิทยาลัยเชียงใหม่ (CMUL Room Reservation)**  
สถาปัตยกรรมงบ 0 บาท: **React (Vite + TypeScript + Tailwind CSS) + Supabase (PostgreSQL / Auth / Realtime / pg_cron) + LINE LIFF + Vercel + GitHub Actions**

---

## 1. โครงสร้างไฟล์ SQL และสคริปต์สำคัญ

| ไฟล์ | หน้าที่ | ใช้เมื่อไหร่ |
| :--- | :--- | :--- |
| `supabase/run_in_sql_editor.sql` | **สคริปต์ Production ครบในไฟล์เดียว** (ตารางทั้งหมด, Partial Unique Index กันจองซ้อน, RPC กฎการจอง/ยืนยันกลุ่ม/ยกเลิกก่อน 15 นาที/No-Show แบน 30 วัน, `admin_create_user`, `admin_delete_user`, RLS, Realtime, `pg_cron` และ Seed ห้องครบ 28 ห้อง) | รัน **1 ครั้ง** ตอนตั้งค่าฐานข้อมูล Supabase ใหม่ |
| `supabase/seed_demo_data.sql` | สคริปต์เพิ่มบัญชีทดสอบ (รหัส `123456`) และจำลองประวัติการใช้ห้องย้อนหลัง 3 เดือน (150 รายการ) | รันเฉพาะตอนต้องการข้อมูลทดสอบ (Production จริงไม่ต้องรัน) |
| `vercel.json` | ตั้งค่า SPA Rewrite สำหรับ Vercel (กัน 404 เมื่อ Redirect จาก Google OAuth หรือ LINE LIFF) | ใช้งานอัตโนมัติเมื่อ Deploy ขึ้น Vercel |
| `.github/workflows/keep-alive.yml` | Cron Job ยิง Ping Supabase วันละ 1 ครั้งเวลา 03:00 น. ป้องกัน Free Tier Pause หลัง 7 วัน | ทำงานอัตโนมัติบน GitHub Actions |

---

## 2. ชุดคำสั่ง SQL ที่ใช้บ่อยใน Supabase SQL Editor

เปิดหน้า SQL Editor ของโปรเจกต์: `https://supabase.com/dashboard/project/<PROJECT_ID>/sql/new`

### 2.1 ติดตั้งฐานข้อมูล Production ใหม่ทั้งหมด
คัดลอกเนื้อหาทั้งหมดในไฟล์ **`supabase/run_in_sql_editor.sql`** ไปวางแล้วกด **Run** ครั้งเดียว

### 2.2 ตั้งสิทธิ์ผู้ดูแลระบบ (Admin) ให้บัญชีของคุณ
หลังจากสมัครสมาชิก (ด้วยอีเมลหรือ Google) บนหน้าเว็บแล้ว รันคำสั่งนี้:
```sql
UPDATE public.profiles
SET role = 'admin', is_true_project = TRUE
WHERE email = 'ใส่อีเมลของคุณ@gmail.com';
```

### 2.3 เปิดใช้งานระบบตัดสิทธิ์ No-Show อัตโนมัติทุก 5 นาที (`pg_cron`)
1. ไปที่เมนู **Database → Extensions** → ค้นหา **`pg_cron`** → กดเปิดใช้งาน (Enable)
2. กลับไปที่ **SQL Editor** แล้วรันคำสั่งนี้:
```sql
SELECT cron.schedule(
  'cmul-no-show-penalty-job',
  '*/5 * * * *',
  'SELECT public.process_no_show_penalties();'
);
```

### 2.4 ล้างข้อมูลทดสอบก่อนเปิดใช้งานจริง (Clean Up Before Go-Live)
หากคุณเคยรัน `seed_demo_data.sql` ไว้ทดสอบ ให้รันคำสั่งนี้เพื่อลบบัญชีทดสอบและประวัติจำลองทั้งหมดก่อนเปิดให้ผู้ใช้จริงใช้งาน (ห้องทั้ง 28 ห้องและบัญชี Admin ของคุณจะยังคงอยู่ครบ):
```sql
DELETE FROM auth.users
WHERE email IN (
  'student1@gmail.com',
  'student2@gmail.com',
  'student3@gmail.com',
  'student4@gmail.com',
  'researcher.true@gmail.com',
  'banned.user@gmail.com',
  'admin.test@gmail.com'
);
```

---

## 3. ขั้นตอนนำขึ้น Vercel (ฟรี 0 บาท พร้อม HTTPS)

### ขั้นที่ 1: นำโค้ดขึ้น GitHub
เปิด PowerShell ในโฟลเดอร์ `d:\จองห้อง` แล้วรัน:
```powershell
git init
git add .
git commit -m "feat: initial CMUL room reservation system"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```
> **ข้อควรระวัง:** ไฟล์ `.env` ถูกใส่ไว้ใน `.gitignore` แล้ว จะไม่ถูกอัปโหลดขึ้น GitHub (เพื่อความปลอดภัย)

### ขั้นที่ 2: Deploy บน Vercel

#### วิธีที่ 1: Deploy ผ่าน Vercel CLI (แนะนำ — รวดเร็ว ไม่ติดสิทธิ์ GitHub App)
```powershell
npm install -g vercel
vercel login
vercel link --yes --project cmul-room-reservation

# ตั้งค่า Environment Variables (ใช้ Publishable Key เท่านั้น ห้ามใช้ sb_secret_...)
"https://rrxwsjdglxdjrqoeznqn.supabase.co" | vercel env add VITE_SUPABASE_URL production --force
"sb_publishable_..." | vercel env add VITE_SUPABASE_ANON_KEY production --force

# Deploy ขึ้น Production จริง
vercel --prod --yes
```

#### วิธีที่ 2: Deploy ผ่านหน้าเว็บ Vercel (เชื่อม GitHub Auto-Deploy)
1. เข้าเว็บ https://vercel.com → ล็อกอินด้วยบัญชี GitHub
2. กด **Add New... → Project** → เลือก Repository ที่เพิ่ง Push ขึ้นไป → กด **Import**
3. ตรวจสอบค่า Build (Vercel จะตรวจจับให้อัตโนมัติ):
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. เปิดหัวข้อ **Environment Variables** แล้วเพิ่มตัวแปร 3 ตัวนี้:
   | Name | Value |
   | :--- | :--- |
   | `VITE_SUPABASE_URL` | `https://rrxwsjdglxdjrqoeznqn.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | `sb_publishable_...` *(ใช้ **Publishable Key** เท่านั้น ห้ามใช้ `sb_secret_...`)* |
   | `VITE_LIFF_ID` | *(ใส่ LIFF ID จาก LINE Developers หรือเว้นว่างไว้ก่อนได้)* |
5. กด **Deploy** → รอประมาณ 1 นาที คุณจะได้ URL จริงแบบ HTTPS เช่น `https://cmul-room-reservation.vercel.app`

---

## 4. ตั้งค่าหลัง Deploy ขึ้น Vercel (Google Login + LINE LIFF + Keep-Alive)

### 4.1 อัปเดต URL สำหรับ Supabase Auth
ไปที่ **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `https://cmul-room-reservation.vercel.app` *(เปลี่ยนเป็น URL Vercel ของคุณ)*
- **Redirect URLs:** กด **Add URL** เพิ่มทั้ง 2 บรรทัด:
  ```text
  https://cmul-room-reservation.vercel.app/**
  http://localhost:5173/**
  ```
- กด **Save**

### 4.2 ตั้งค่า Google Cloud Console ให้ทุกคนที่ใช้ Gmail ล็อกอินได้ (`In production`)
1. **หน้า Clients (`Google Auth Platform → Clients → OAuth 2.0 Client ID`):**
   - **Authorized JavaScript origins:** เพิ่ม `https://cmul-room-reservation.vercel.app` (คง `http://localhost:5173` ไว้ด้วยได้)
   - **Authorized redirect URIs:** ใส่ `https://<PROJECT_ID>.supabase.co/auth/v1/callback`
   - กด **Save**
2. **หน้า Branding (`Google Auth Platform → Branding`)** *(ต้องกรอกครบทุกช่องนี้ก่อนจึงจะ Publish เป็น Production ได้)*:
   - **App name:** `CMUL Room Reservation`
   - **User support email:** เลือกอีเมล Gmail ของคุณ
   - **Application home page:** `https://cmul-room-reservation.vercel.app`
   - **Application privacy policy link:** `https://cmul-room-reservation.vercel.app` *(บังคับต้องกรอก มิฉะนั้นปุ่ม In production จะกดไม่ได้)*
   - **Authorized domains:** เพิ่ม `<PROJECT_ID>.supabase.co` และ `cmul-room-reservation.vercel.app` (หรือ `supabase.co`, `vercel.app`)
   - **Developer contact information:** ใส่อีเมล Gmail ของคุณ
   - กด **Save**
3. **หน้า Audience (`Google Auth Platform → Audience`):**
   - กด **Make external** (หรือ **Publish app**) → เลือก **`In production`** → กด **Confirm**
   - *(หากยังไม่ต้องการ Publish สามารถเลือก `Testing` แล้วกด `+ Add users` เพิ่มอีเมลผู้ทดสอบได้สูงสุด 100 คน)*

### 4.3 เชื่อมต่อ LINE OA + LINE LIFF + Rich Menu (ฟรีไม่จำกัดข้อความ)

#### ขั้นที่ 1: สร้าง LINE Official Account (LINE OA)
1. เข้า https://manager.line.biz/ → ล็อกอินด้วยบัญชี LINE
2. กด **สร้างบัญชี (Create)** → ตั้งชื่อ เช่น `CMUL Room Reservation` → เลือกหมวดหมู่การศึกษา → กดสร้างให้เรียบร้อย
3. ไปที่ **ตั้งค่า (Settings) → Messaging API → เปิดใช้งาน Messaging API** (สร้าง Provider ใหม่ชื่อเดียวกับระบบ เช่น `CMUL Library`)

#### ขั้นที่ 2: สร้าง LINE Login Channel และ LIFF App
1. เข้า https://developers.line.biz/console/ → เลือก **Provider** เดียวกับที่สร้างในขั้นที่ 1
2. กด **Create a new channel** → เลือก **LINE Login**
   - ตั้งชื่อ Channel (เช่น `CMUL Room LIFF`), กรอกคำอธิบาย, เลือก **Web app** → กด **Create**
3. ไปที่แท็บ **LIFF** → กดปุ่ม **Add** ตั้งค่าตามนี้:
   - **LIFF app name:** `จองห้องค้นคว้า CMUL`
   - **Size:** เลือก **`Full`** *(เพื่อให้แผนผังห้อง SVG แสดงเต็มจอบนมือถือ)*
   - **Endpoint URL:** `https://cmul-room-reservation.vercel.app`
   - **Scopes:** ติ๊กเลือก `profile`, `openid`, `chat_message.write`
   - **Bot link feature:** เลือก `On (Aggressive)` หรือ `On (Normal)` เพื่อผูกกับ LINE OA
   - กด **Add**
4. เปิดใช้งาน **Share Target Picker** (จำเป็นสำหรับปุ่ม "ส่งลิงก์เชิญเพื่อนใน LINE"):
   - ในหน้า LIFF เดิม เลื่อนหาหัวข้อ **Share target picker** → กดเปิดสวิตช์เป็น **On**
5. เปลี่ยนสถานะ LINE Login Channel จาก **Developing** เป็น **Published** (กดปุ่มสีเขียวด้านบนของหน้า Channel เพื่อให้ผู้ใช้คนอื่นเปิดได้)
6. คัดลอก **LIFF ID** (รูปแบบ `200xxxxxxx-xxxxxxxx`) และ **LIFF URL** (`https://liff.line.me/200xxxxxxx-xxxxxxxx`)

#### ขั้นที่ 3: ใส่ `VITE_LIFF_ID` ลงใน Vercel และ Redeploy
1. ใส่ `VITE_LIFF_ID` ในไฟล์ `.env` ในเครื่อง (สำหรับทดสอบ) และเพิ่มขึ้น Vercel Production:
   ```powershell
   "ใส่_LIFF_ID_ของคุณ" | vercel env add VITE_LIFF_ID production --force
   ```
2. รัน `npm run build` แล้ว Deploy อัปเดตขึ้น Vercel (ระบบจะเปลี่ยนลิงก์เชิญเพื่อนให้เปิดผ่าน `https://liff.line.me/<LIFF_ID>?join=<CODE>` อัตโนมัติ และส่งข้อความยืนยันการจองเข้าแชท LINE ฟรีด้วย `liff.sendMessages()`)

#### ขั้นที่ 4: สร้างปุ่มบน Rich Menu ใน LINE OA
1. กลับไปที่ https://manager.line.biz/ → เลือกบัญชี LINE OA ของคุณ
2. เมนูซ้ายเลือก **ริชเมนู (Rich menus)** → กด **สร้างใหม่ (Create)**
3. ตั้งชื่อ, เลือกช่วงเวลาแสดงผล, เลือกเทมเพลต (เช่น แบบ 1 ปุ่มใหญ่ หรือ 2 ปุ่ม) และอัปโหลดภาพพื้นหลัง Rich Menu
4. ตรงหัวข้อ **แอคชัน (Actions)**:
   - **ประเภท (Type):** เลือก **ลิงก์ (Link)**
   - **URL:** วาง **LIFF URL** ที่ได้จากขั้นที่ 2:
     ```text
     https://liff.line.me/<LIFF_ID>
     ```
   - **ป้ายกำกับ (Action label):** `จองห้องค้นคว้า`
5. กด **บันทึก (Save)** → เปิดแอป LINE บนมือถือ แอดเพื่อน LINE OA ของคุณ แล้วแตะปุ่มบน Rich Menu เพื่อทดสอบเปิดหน้าเว็บเต็มจอใน LINE ได้ทันที!

### 4.4 เปิด GitHub Actions Keep-Alive (ป้องกัน Supabase หยุดทำงานหลัง 7 วัน)
1. ไปที่ GitHub Repository ของคุณ → **Settings → Secrets and variables → Actions → New repository secret**
2. เพิ่ม 2 Secrets:
   - `VITE_SUPABASE_URL` = `https://rrxwsjdglxdjrqoeznqn.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `sb_publishable_...`
3. ไปที่แท็บ **Actions** → เลือก **`Supabase Keep-Alive Ping`** → กด **Run workflow** เพื่อทดสอบ 1 ครั้ง (หลังจากนั้นระบบจะยิง Ping อัตโนมัติทุกวันเวลา 03:00 น.)

### บัญชีทดสอบเริ่มต้น (จาก `supabase/seed_demo_data.sql` — รหัสผ่านทุกคน: `123456`)
| อีเมล | บทบาท / สิทธิ์ | ใช้ทดสอบฟีเจอร์ |
| :--- | :--- | :--- |
| `admin.test@gmail.com` | **Admin** + สิทธิ์ True-CMU | ประวัติการใช้งานห้องย้อนหลัง 3 เดือน, ส่งออก CSV, เพิ่ม/ลบ/แบนสมาชิก, เปลี่ยนโหมดเวลาทำการ |
| `student1@gmail.com` – `student4@gmail.com` | ผู้ใช้ทั่วไป (4 บัญชี) | จองห้องเดี่ยว/ห้องกลุ่ม, ชวนเพื่อนยืนยันครบ 3–5 คน, Virtual Key, ยกเลิกก่อน 15 นาที |
| `researcher.true@gmail.com` | โครงการ **True-CMU** | จองห้องพิเศษ `True Lab@CMU Group Study 4` (8 ที่นั่ง) |
| `banned.user@gmail.com` | **ถูกแบน 30 วัน** | ทดสอบแบนเนอร์แจ้งเตือน, การบล็อกไม่ให้จอง และปุ่มปลดแบนในหน้า Admin |

---

## 5. คู่มือการใช้งานระบบโดยย่อ

### สำหรับผู้ใช้งานทั่วไป
- **เข้าสู่ระบบ:** รองรับบัญชี Google และอีเมลทุกโดเมน (Gmail, Outlook ฯลฯ)
- **จองห้อง:** เลือกวันที่ (ล่วงหน้าสูงสุด 7 วัน) → เลือกรอบเวลา → แตะห้องสีเขียวบนแผนผัง SVG (ชั้น 1 True Lab / ชั้น 2 Group Study / โซน 15 ห้อง 205–224) → ยอมรับกฎและยืนยัน
- **ห้องกลุ่ม:** หลังสร้างคำขอ กดปุ่ม **"ส่งลิงก์เชิญเพื่อนใน LINE"** ให้เพื่อนยืนยันครบขั้นต่ำ (3 คนสำหรับชั้น 1 / 5 คนสำหรับชั้น 2) ระบบจะล็อกห้องและออก **Virtual Key** ทันที
- **ยกเลิกการจอง:** กดยกเลิกได้ทั้งจากแถบรายการในหน้าจองห้องและแท็บ "ตรวจสอบการจองของฉัน" (ต้องยกเลิกก่อนเวลาเริ่มอย่างน้อย **15 นาที**)
- **จองสำเร็จ:** ระบบแสดงหน้าต่างสรุปรายละเอียด (ห้อง วันที่ เวลา โค้ด) — ห้องกลุ่มกด **`คัดลอกโค้ด`** หรือ **`คัดลอกลิงก์แชร์`** เพื่อส่งให้เพื่อนทางช่องทางอื่นนอกจาก LINE ได้
- **Virtual Key:** ปุ่ม `เปิด Virtual Key` จะกดได้เฉพาะ **ในช่วงเวลาที่จองไว้** เท่านั้น
- **วันหยุด:** วันหยุดราชการ/วันหยุดที่ห้องสมุดประกาศ จะขึ้นป้าย "หยุด" สีแดงและไม่เปิดให้จอง
- **สลับภาษา:** กดปุ่ม `TH / EN` มุมขวาบน

### สำหรับเจ้าหน้าที่ผู้ดูแลระบบ (Admin Panel)
- **ประวัติการใช้งานห้อง:** ดูรายการจองรายวัน, ย้อนหลัง 7 วัน, 30 วัน, 3 เดือน หรือทั้งหมด พร้อมการ์ดสรุปสถิติและปุ่ม **ส่งออก CSV** (รองรับ UTF-8 BOM เปิดภาษาไทยใน Microsoft Excel ได้ทันที)
- **จัดการสมาชิกและสิทธิ์:** ค้นหาสมาชิก, กด **`+ เพิ่มสมาชิกใหม่`** (ล็อกอินได้ทันที), สลับสิทธิ์ `User ↔ Admin`, เปิด/ปิดสิทธิ์ `โครงการ True-CMU` (สำหรับห้อง True Lab 4), สั่งแบน 30 วัน / ปลดแบน และลบสมาชิก
- **เวลาทำการและอาคาร** (ดูรายละเอียดหัวข้อ 6)
- **จัดการห้อง & เช็กอิน:** เปิด/ปิดห้องรายห้องจากทั้งหมด 28 ห้อง, ปุ่มลัดเปิด/ปิด **ทั้งอาคาร** หรือ **ทั้งชั้น** ในคลิกเดียว และกด Check-in แทนผู้ใช้ได้
- **No-Show:** ตรวจอัตโนมัติด้วย `pg_cron` ทุก 5 นาที (เลยเวลาเริ่ม 15 นาทีโดยไม่เช็กอิน = แบน 30 วัน) ไม่มีปุ่มกดเองในหน้า Admin แล้ว

---

## 6. การตั้งค่าเวลาทำการ ช่วงวันที่ และวันหยุด (Admin → แท็บ `เวลาทำการและอาคาร`)

### 6.1 โหมดเวลาทำการและช่วงวันที่
1. กดเลือก **โหมดหลัก** (เปิดภาค / ปิดภาค / 24 ชม. / วันหยุดนักขัตฤกษ์) — ใช้กับวันที่ไม่อยู่ในช่วงใดๆ
2. ในกล่อง **"กำหนดช่วงวันที่สำหรับแต่ละโหมด"** ใส่ `ตั้งแต่วันที่` – `ถึงวันที่` ของ:
   - **เปิดภาคการศึกษา** (เช่น 2026-11-01 – 2027-03-15)
   - **ปิดภาคการศึกษา** (เช่น 2027-03-16 – 2027-06-10)
   - **เปิดบริการ 24 ชม. (ช่วงสอบ)** (เช่น 2026-12-14 – 2026-12-25)
3. ถ้าช่วงวันซ้อนกัน ระบบใช้ลำดับ **24 ชม. > ปิดภาค > เปิดภาค** (เช่น ช่วงสอบอยู่ในเทอม → วันสอบจะเปิด 24 ชม.)
4. กดปุ่ม **`ล้างช่วงวัน`** เพื่อยกเลิกช่วงของโหมดนั้น
5. กด **`บันทึกช่วงวัน เวลาทำการ และการตั้งค่าอาคาร`** ด้านล่าง — แถบ "โหมดปฏิทินปัจจุบัน" บนหน้าแรกจะแสดงโหมดตามวันที่ผู้ใช้เลือกจริง

### 6.2 เวลาเปิด–ปิดแต่ละโหมด (ค่าเริ่มต้น แก้ไขได้)
| โหมด | จันทร์ – ศุกร์ | เสาร์ – อาทิตย์ |
|---|---|---|
| เปิดภาคการศึกษา | 08:00 – 21:00 น. | 10:00 – 18:00 น. |
| ปิดภาคการศึกษา | 08:30 – 16:30 น. | ปิดบริการ (ติ๊กเปิดได้) |
| เปิดบริการ 24 ชม. | 00:00 – 24:00 น. | 00:00 – 24:00 น. |

กด **`รีเซ็ตเป็นค่าเริ่มต้น`** เพื่อกลับไปใช้ตารางด้านบน

### 6.3 เปิด–ปิดแยกตามอาคาร
- **อาคาร 1** (ชั้น 1 True Lab@CMU) และ **อาคาร 2** (ชั้น 2 Group Study + โซน 15) กดสลับ `เปิดอาคาร / ปิดอาคาร` ได้อิสระ
- ติ๊ก **"กำหนดเวลาเปิด–ปิดเฉพาะอาคารนี้"** หากอาคารเปิดไม่พร้อมกับโหมดหลัก

### 6.4 ปฏิทินและรายการวันหยุด (เพิ่ม / ลบได้)
- **ปฏิทินรายเดือน:** กด ◀ / ▶ เลื่อนเดือน วันหยุดแสดงเป็น **สีแดง** — คลิกวันใดก็ได้เพื่อเลือกวันนั้นลงช่องเพิ่มวันหยุด
- **เพิ่มวันหยุด:** เลือกวันที่ + พิมพ์ชื่อ (เช่น "วันหยุดพิเศษ มช.") → กด **`+ เพิ่มวันหยุด`** (บันทึกลงฐานข้อมูลทันที)
- **ลบวันหยุด:** กด **`ลบ`** ท้ายรายการ — ลบได้ทั้งวันหยุดที่เพิ่มเอง (ป้าย `เพิ่มเอง`) และวันหยุดราชการเริ่มต้น (ป้าย `ราชการ`) เช่น ต้องการเปิดบริการวันชดเชย
- **คืนค่าวันหยุดราชการ:** ปุ่ม **`คืนค่าวันหยุดราชการ (n)`** จะแสดงเมื่อมีวันหยุดราชการถูกลบ กดเพื่อนำกลับมาทั้งหมด
- สลับดูรายการ **`เดือนนี้`** หรือ **`ทั้งหมด`** ได้
- วันหยุดมีผลทันทีกับปุ่มเลือกวัน 7 วันล่วงหน้า (ขึ้นป้าย "หยุด") และ Dropdown วันที่ในหน้าจองห้อง — ไม่เปิดให้จอง

> [!NOTE]
> ค่าช่วงวัน วันหยุดที่เพิ่ม/ลบ เวลาแต่ละโหมด และการตั้งค่าอาคาร เก็บเป็น JSON ในคอลัมน์ `library_schedules.note` (แถว `special_date IS NULL`) จึง **ไม่ต้องรัน SQL migration เพิ่ม**

---

## 7. ประวัติการอัปเดตล่าสุด (2 ธ.ค. 2569)
- ระบบสองภาษา **ไทย / English** (ปุ่ม TH/EN มุมขวาบน)
- หน้าต่างแจ้ง **จองสำเร็จ** พร้อมรายละเอียด + ปุ่ม **คัดลอกโค้ด** / **คัดลอกลิงก์แชร์** (ห้องกลุ่ม)
- **Virtual Key** กดเปิดได้เฉพาะช่วงเวลาที่จองไว้เท่านั้น
- วันที่แสดงเป็นตัวอักษร (`2 ธ.ค.` / `2 Dec`) ป้องกันสับสน
- แสดง **(ขั้นต่ำ X / สูงสุด Y คน)** หลังชื่อห้อง
- ปิดจองวันหยุดราชการไทยอัตโนมัติ (เช่น 5 และ 7 ธ.ค. 2569)
- Admin: ช่วงวันที่แต่ละโหมด, ปฏิทินวันหยุดเพิ่ม/ลบได้, เวลาแต่ละโหมดแก้ไขได้, เปิด–ปิดแยกอาคาร, ปุ่มลัดเปิด/ปิดห้องตามอาคาร/ชั้น
- Commit `d87561b` บน `main` และ Deploy ขึ้น https://cmul-room-reservation.vercel.app แล้ว
