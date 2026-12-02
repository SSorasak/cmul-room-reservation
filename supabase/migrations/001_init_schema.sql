-- ============================================================================
-- ระบบจองห้องค้นคว้า สำนักหอสมุด มหาวิทยาลัยเชียงใหม่ (CMUL)
-- Migration 001: โครงสร้างตาราง, กฎกันจองซ้อน, RLS, RPC Functions และ pg_cron
-- ============================================================================

-- เปิดใช้งาน Extension ที่จำเป็น
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. ตารางโปรไฟล์ผู้ใช้ (รองรับอีเมลทุกโดเมน + ผูก LINE User ID + สิทธิ์โครงการ True-CMU + แบน 30 วัน)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  line_user_id TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_true_project BOOLEAN NOT NULL DEFAULT FALSE,
  suspended_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ตารางปฏิทินเวลาทำการหอสมุด (เปิดเทอม / ปิดเทอม / 24 ชม. / วันหยุดพิเศษ)
CREATE TABLE IF NOT EXISTS public.library_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  special_date DATE UNIQUE, -- NULL = ค่าโหมดหลักปัจจุบันของระบบ
  mode TEXT NOT NULL CHECK (mode IN ('term_open', 'term_break', 'exam_24h', 'holiday')),
  weekday_open TIME NOT NULL DEFAULT '08:00',
  weekday_close TIME NOT NULL DEFAULT '20:45',
  weekend_open TIME DEFAULT '10:00',
  weekend_close TIME DEFAULT '17:45',
  excluded_slots JSONB NOT NULL DEFAULT '["06:00-08:00"]'::jsonb,
  note TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ตารางโซนและชั้น
CREATE TABLE IF NOT EXISTS public.zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  floor INT NOT NULL CHECK (floor IN (1, 2)),
  building TEXT NOT NULL,
  svg_map_name TEXT NOT NULL
);

-- 4. ตารางห้องทั้งหมด (28 ห้องตามแผนผังจริง)
CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID NOT NULL REFERENCES public.zones(id) ON DELETE CASCADE,
  map_number TEXT NOT NULL,
  room_code TEXT UNIQUE NOT NULL,
  room_name TEXT NOT NULL,
  room_type TEXT NOT NULL CHECK (room_type IN ('group', 'individual')),
  booking_mode TEXT NOT NULL CHECK (booking_mode IN ('slot_2hr', 'full_day')),
  min_members INT NOT NULL DEFAULT 1,
  max_members INT NOT NULL DEFAULT 1,
  requires_true_project BOOLEAN NOT NULL DEFAULT FALSE,
  svg_element_id TEXT UNIQUE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  note TEXT DEFAULT ''
);

-- 5. ตารางรายการจอง
CREATE TABLE IF NOT EXISTS public.reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  host_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reserve_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending_members', 'confirmed', 'checked_in', 'cancelled', 'no_show')),
  invite_code TEXT UNIQUE,
  virtual_key_token TEXT UNIQUE,
  checked_in_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. ตารางสมาชิกร่วมจองห้องกลุ่ม
CREATE TABLE IF NOT EXISTS public.reservation_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id UUID NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_status TEXT NOT NULL DEFAULT 'accepted' CHECK (member_status IN ('accepted')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (reservation_id, user_id)
);

-- ============================================================================
-- ป้องกันการจองซ้อนในระดับฐานข้อมูล (Partial Unique Index)
-- ห้องและรอบเวลาเดียวกันจะมีรายการ confirmed/checked_in ได้เพียง 1 รายการเท่านั้น
-- ============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_room_slot
  ON public.reservations (room_id, reserve_date, start_time)
  WHERE status IN ('confirmed', 'checked_in');

CREATE INDEX IF NOT EXISTS idx_reservations_date_status
  ON public.reservations (reserve_date, status);

CREATE INDEX IF NOT EXISTS idx_reservations_host
  ON public.reservations (host_user_id, reserve_date);

-- ============================================================================
-- Trigger สร้าง Profile อัตโนมัติเมื่อผู้ใช้สมัครสมาชิกใหม่ (รองรับอีเมลทุกโดเมน)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- RPC 1: สร้างคำขอจองห้อง (ตรวจแบน 30 วัน, จองล่วงหน้า 7 วัน, โควต้าหลังเที่ยงคืน, สิทธิ์ True-CMU)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_reservation(
  p_room_id UUID,
  p_reserve_date DATE,
  p_start_time TIME,
  p_end_time TIME
)
RETURNS public.reservations
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_room public.rooms%ROWTYPE;
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Bangkok')::DATE;
  v_now_ts TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Bangkok');
  v_existing_count INT;
  v_new_reservation public.reservations%ROWTYPE;
  v_invite TEXT;
  v_vkey TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบก่อนทำการจองห้อง';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบข้อมูลบัญชีผู้ใช้';
  END IF;

  -- 1) ตรวจสอบสถานะถูกระงับสิทธิ์ 30 วัน
  IF v_profile.suspended_until IS NOT NULL AND v_profile.suspended_until > NOW() THEN
    RAISE EXCEPTION 'บัญชีของคุณถูกระงับสิทธิ์การจองจนถึง %',
      to_char(v_profile.suspended_until AT TIME ZONE 'Asia/Bangkok', 'DD/MM/YYYY HH24:MI');
  END IF;

  -- 2) ตรวจสอบช่วงวันล่วงหน้าไม่เกิน 7 วัน
  IF p_reserve_date < v_today OR p_reserve_date > (v_today + INTERVAL '7 days')::DATE THEN
    RAISE EXCEPTION 'สามารถจองล่วงหน้าได้ไม่เกิน 7 วันเท่านั้น';
  END IF;

  -- 3) ป้องกันการจองเวลาที่ผ่านไปแล้ว
  IF (p_reserve_date + p_start_time) < v_now_ts THEN
    RAISE EXCEPTION 'ไม่สามารถจองช่วงเวลาที่ผ่านไปแล้วได้';
  END IF;

  -- 4) ตรวจสอบข้อมูลห้องและสิทธิ์พิเศษห้อง True Lab 4 (ผัง 12)
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR SHARE;
  IF NOT FOUND OR NOT v_room.is_active THEN
    RAISE EXCEPTION 'ห้องนี้ไม่พร้อมให้บริการในขณะนี้';
  END IF;

  IF v_room.requires_true_project AND NOT v_profile.is_true_project AND v_profile.role <> 'admin' THEN
    RAISE EXCEPTION 'ห้องนี้ให้บริการเฉพาะนักศึกษาหรือนักวิจัยในโครงการความร่วมมือ มช.–ทรู เท่านั้น';
  END IF;

  -- 5) ตรวจสอบโควต้า (1 ห้อง/วัน และต้องรอหลังเที่ยงคืนของวันที่เข้าใช้ห้อง)
  SELECT COUNT(*) INTO v_existing_count
  FROM public.reservations r
  LEFT JOIN public.reservation_members rm ON rm.reservation_id = r.id
  WHERE (r.host_user_id = v_user_id OR rm.user_id = v_user_id)
    AND r.reserve_date = p_reserve_date
    AND r.status IN ('pending_members', 'confirmed', 'checked_in');

  IF v_existing_count > 0 THEN
    RAISE EXCEPTION 'คุณมีรายการจองในวันที่ % อยู่แล้ว (จำกัด 1 ห้อง/วัน)', p_reserve_date;
  END IF;

  -- 6) ตรวจสอบว่าห้องและรอบเวลานี้ยังไม่ถูกยืนยันไปแล้ว
  IF EXISTS (
    SELECT 1 FROM public.reservations
    WHERE room_id = p_room_id
      AND reserve_date = p_reserve_date
      AND start_time = p_start_time
      AND status IN ('confirmed', 'checked_in')
  ) THEN
    RAISE EXCEPTION 'ห้องและรอบเวลานี้ถูกจองไปแล้ว กรุณาเลือกห้องหรือเวลาอื่น';
  END IF;

  -- 7) สร้างรายการจองตามประเภทห้อง
  IF v_room.room_type = 'individual' OR v_room.min_members <= 1 THEN
    v_vkey := 'CMUL-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 10));
    INSERT INTO public.reservations (
      room_id, host_user_id, reserve_date, start_time, end_time, status, virtual_key_token
    ) VALUES (
      p_room_id, v_user_id, p_reserve_date, p_start_time, p_end_time, 'confirmed', v_vkey
    )
    RETURNING * INTO v_new_reservation;
  ELSE
    v_invite := upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 8));
    INSERT INTO public.reservations (
      room_id, host_user_id, reserve_date, start_time, end_time, status, invite_code
    ) VALUES (
      p_room_id, v_user_id, p_reserve_date, p_start_time, p_end_time, 'pending_members', v_invite
    )
    RETURNING * INTO v_new_reservation;
  END IF;

  -- บันทึกผู้จองเป็นสมาชิกคนแรก
  INSERT INTO public.reservation_members (reservation_id, user_id)
  VALUES (v_new_reservation.id, v_user_id)
  ON CONFLICT DO NOTHING;

  RETURN v_new_reservation;
END;
$$;

-- ============================================================================
-- RPC 2: เพื่อนกดยืนยันเข้าร่วมห้องกลุ่ม (ใครครบก่อนได้ก่อน + Transaction Lock)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.join_group_reservation(p_invite_code TEXT)
RETURNS public.reservations
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_res public.reservations%ROWTYPE;
  v_room public.rooms%ROWTYPE;
  v_member_count INT;
  v_vkey TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบก่อนยืนยันร่วมห้อง';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id;
  IF v_profile.suspended_until IS NOT NULL AND v_profile.suspended_until > NOW() THEN
    RAISE EXCEPTION 'บัญชีของคุณถูกระงับสิทธิ์การจอง 30 วัน ไม่สามารถเข้าร่วมได้';
  END IF;

  SELECT * INTO v_res
  FROM public.reservations
  WHERE invite_code = upper(trim(p_invite_code))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบรหัสเชิญร่วมห้องนี้';
  END IF;

  IF v_res.status <> 'pending_members' THEN
    RAISE EXCEPTION 'รายการจองนี้ไม่อยู่ในสถานะรอยืนยันสมาชิกแล้ว (สถานะปัจจุบัน: %)', v_res.status;
  END IF;

  -- ล็อกแถวห้องเพื่อป้องกัน 2 กลุ่มยืนยันพร้อมกันในเสี้ยววินาทีเดียว
  SELECT * INTO v_room FROM public.rooms WHERE id = v_res.room_id FOR UPDATE;

  IF EXISTS (
    SELECT 1 FROM public.reservations
    WHERE room_id = v_res.room_id
      AND reserve_date = v_res.reserve_date
      AND start_time = v_res.start_time
      AND status IN ('confirmed', 'checked_in')
  ) THEN
    UPDATE public.reservations SET status = 'cancelled', updated_at = NOW() WHERE id = v_res.id;
    RAISE EXCEPTION 'ห้องนี้ถูกกลุ่มอื่นยืนยันครบก่อนแล้ว กรุณาเลือกห้องอื่น';
  END IF;

  INSERT INTO public.reservation_members (reservation_id, user_id)
  VALUES (v_res.id, v_user_id)
  ON CONFLICT (reservation_id, user_id) DO NOTHING;

  SELECT COUNT(*) INTO v_member_count
  FROM public.reservation_members
  WHERE reservation_id = v_res.id;

  -- เมื่อสมาชิกครบจำนวนขั้นต่ำ → ยืนยันห้องทันที และยกเลิกกลุ่มอื่นที่รออยู่
  IF v_member_count >= v_room.min_members THEN
    v_vkey := 'CMUL-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 10));

    UPDATE public.reservations
    SET status = 'confirmed',
        virtual_key_token = v_vkey,
        updated_at = NOW()
    WHERE id = v_res.id
    RETURNING * INTO v_res;

    -- ยกเลิกคำขอ pending_members ของกลุ่มอื่นในห้องและรอบเวลาเดียวกัน
    UPDATE public.reservations
    SET status = 'cancelled',
        updated_at = NOW()
    WHERE room_id = v_res.room_id
      AND reserve_date = v_res.reserve_date
      AND start_time = v_res.start_time
      AND id <> v_res.id
      AND status = 'pending_members';
  END IF;

  RETURN v_res;
END;
$$;

-- ============================================================================
-- RPC 3: ยกเลิกการจอง (บังคับกฎยกเลิกก่อนถึงเวลาเริ่มอย่างน้อย 15 นาที)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.cancel_reservation(p_reservation_id UUID)
RETURNS public.reservations
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_res public.reservations%ROWTYPE;
  v_now_ts TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Bangkok');
  v_start_ts TIMESTAMP;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบ';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id;
  SELECT * INTO v_res FROM public.reservations WHERE id = p_reservation_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบรายการจอง';
  END IF;

  IF v_res.host_user_id <> v_user_id AND v_profile.role <> 'admin' THEN
    RAISE EXCEPTION 'คุณไม่มีสิทธิ์ยกเลิกรายการจองนี้';
  END IF;

  v_start_ts := v_res.reserve_date + v_res.start_time;
  IF v_profile.role <> 'admin' AND v_res.status = 'confirmed' AND v_now_ts > (v_start_ts - INTERVAL '15 minutes') THEN
    RAISE EXCEPTION 'ไม่สามารถยกเลิกได้ เนื่องจากเหลือน้อยกว่า 15 นาทีก่อนเวลาเข้าใช้ห้อง';
  END IF;

  UPDATE public.reservations
  SET status = 'cancelled', updated_at = NOW()
  WHERE id = p_reservation_id
  RETURNING * INTO v_res;

  RETURN v_res;
END;
$$;

-- ============================================================================
-- RPC 4: เช็กอินเข้าใช้ห้อง (Virtual Key / Admin Check-in)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.checkin_reservation(p_reservation_id UUID)
RETURNS public.reservations
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_res public.reservations%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบ';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id;
  SELECT * INTO v_res FROM public.reservations WHERE id = p_reservation_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบรายการจอง';
  END IF;

  IF v_res.host_user_id <> v_user_id AND v_profile.role <> 'admin' AND NOT EXISTS (
    SELECT 1 FROM public.reservation_members WHERE reservation_id = v_res.id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'คุณไม่มีสิทธิ์เช็กอินรายการจองนี้';
  END IF;

  IF v_res.status <> 'confirmed' THEN
    RAISE EXCEPTION 'รายการจองไม่อยู่ในสถานะที่สามารถเช็กอินได้';
  END IF;

  UPDATE public.reservations
  SET status = 'checked_in',
      checked_in_at = NOW(),
      updated_at = NOW()
  WHERE id = p_reservation_id
  RETURNING * INTO v_res;

  RETURN v_res;
END;
$$;

-- ============================================================================
-- RPC 5: ตัดสิทธิ์ No-Show หลังเลยเวลาเริ่ม 15 นาที และแบนทั้งกลุ่ม 30 วัน (รันด้วย pg_cron)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.process_no_show_penalties()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_now_ts TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Bangkok');
  v_count INT := 0;
  v_rec RECORD;
BEGIN
  FOR v_rec IN
    SELECT id, host_user_id
    FROM public.reservations
    WHERE status = 'confirmed'
      AND (reserve_date + start_time + INTERVAL '15 minutes') < v_now_ts
    FOR UPDATE
  LOOP
    -- ปรับสถานะเป็น no_show เพื่อคืนห้องว่าง
    UPDATE public.reservations
    SET status = 'no_show', updated_at = NOW()
    WHERE id = v_rec.id;

    -- ระงับสิทธิ์ 30 วัน ทั้งผู้จองและสมาชิกร่วมห้องทุกคน
    UPDATE public.profiles
    SET suspended_until = GREATEST(COALESCE(suspended_until, NOW()), NOW() + INTERVAL '30 days'),
        updated_at = NOW()
    WHERE id = v_rec.host_user_id
       OR id IN (SELECT user_id FROM public.reservation_members WHERE reservation_id = v_rec.id);

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- ============================================================================
-- Helper Function ตรวจสอบสิทธิ์ Admin (SECURITY DEFINER ป้องกัน RLS Recursion)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- ============================================================================
-- Row Level Security (RLS) Policies
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservation_members ENABLE ROW LEVEL SECURITY;

-- ทุกคนอ่านข้อมูลห้อง โซน ตารางเวลา และสถานะการจอง (เพื่อแสดงสีบนแผนผัง) ได้
CREATE POLICY "public_read_zones" ON public.zones FOR SELECT USING (TRUE);
CREATE POLICY "public_read_rooms" ON public.rooms FOR SELECT USING (TRUE);
CREATE POLICY "public_read_schedules" ON public.library_schedules FOR SELECT USING (TRUE);
CREATE POLICY "public_read_reservations" ON public.reservations FOR SELECT USING (TRUE);
CREATE POLICY "public_read_members" ON public.reservation_members FOR SELECT USING (TRUE);

-- โปรไฟล์: อ่านได้สำหรับผู้ใช้ที่ล็อกอิน (เพื่อแสดงชื่อผู้จอง/สมาชิกร่วมกลุ่ม) หรือ Admin / แก้ไขของตัวเอง / Admin แก้ไขได้ทั้งหมด
CREATE POLICY "authenticated_read_profiles" ON public.profiles
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "insert_own_profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "update_own_profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "admin_manage_all_profiles" ON public.profiles
  FOR ALL USING (public.is_admin());

CREATE POLICY "admin_manage_rooms" ON public.rooms
  FOR ALL USING (public.is_admin());

CREATE POLICY "admin_manage_schedules" ON public.library_schedules
  FOR ALL USING (public.is_admin());

-- เปิดใช้งาน Realtime สำหรับตาราง reservations และ rooms
ALTER PUBLICATION supabase_realtime ADD TABLE public.reservations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;

-- ============================================================================
-- ตั้งเวลา pg_cron ทุก 5 นาที (หากเปิดใช้ pg_cron ใน Supabase Dashboard แล้ว)
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'cmul-no-show-penalty-job',
      '*/5 * * * *',
      'SELECT public.process_no_show_penalties();'
    );
  END IF;
END $$;
