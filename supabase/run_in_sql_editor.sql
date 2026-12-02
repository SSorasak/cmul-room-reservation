-- ============================================================================
-- ระบบจองห้องค้นคว้า สำนักหอสมุด มหาวิทยาลัยเชียงใหม่ (CMUL)
-- สคริปต์รวม (Schema + RPC + RLS + Realtime + Seed 28 ห้อง)
-- วิธีใช้: Copy ทั้งหมดไปวางใน Supabase Dashboard > SQL Editor > กด Run ครั้งเดียวจบ
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. สร้างตารางทั้งหมด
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

CREATE TABLE IF NOT EXISTS public.library_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  special_date DATE UNIQUE,
  mode TEXT NOT NULL CHECK (mode IN ('term_open', 'term_break', 'exam_24h', 'holiday')),
  weekday_open TIME NOT NULL DEFAULT '08:00',
  weekday_close TIME NOT NULL DEFAULT '20:45',
  weekend_open TIME DEFAULT '10:00',
  weekend_close TIME DEFAULT '17:45',
  excluded_slots JSONB NOT NULL DEFAULT '["06:00-08:00"]'::jsonb,
  note TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  floor INT NOT NULL CHECK (floor IN (1, 2)),
  building TEXT NOT NULL,
  svg_map_name TEXT NOT NULL
);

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

CREATE TABLE IF NOT EXISTS public.reservation_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id UUID NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_status TEXT NOT NULL DEFAULT 'accepted' CHECK (member_status IN ('accepted')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (reservation_id, user_id)
);

-- 2. Index กันจองซ้อนระดับฐานข้อมูล
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_room_slot
  ON public.reservations (room_id, reserve_date, start_time)
  WHERE status IN ('confirmed', 'checked_in');

CREATE INDEX IF NOT EXISTS idx_reservations_date_status
  ON public.reservations (reserve_date, status);

CREATE INDEX IF NOT EXISTS idx_reservations_host
  ON public.reservations (host_user_id, reserve_date);

-- 3. Trigger สร้าง Profile อัตโนมัติเมื่อสมัครด้วย Email หรือ Google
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
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. RPC Functions (กฎการจอง, ยืนยันสมาชิกกลุ่ม, ยกเลิกก่อน 15 นาที, เช็กอิน, No-Show แบน 30 วัน)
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

  IF v_profile.suspended_until IS NOT NULL AND v_profile.suspended_until > NOW() THEN
    RAISE EXCEPTION 'บัญชีของคุณถูกระงับสิทธิ์การจองจนถึง %',
      to_char(v_profile.suspended_until AT TIME ZONE 'Asia/Bangkok', 'DD/MM/YYYY HH24:MI');
  END IF;

  IF p_reserve_date < v_today OR p_reserve_date > (v_today + INTERVAL '7 days')::DATE THEN
    RAISE EXCEPTION 'สามารถจองล่วงหน้าได้ไม่เกิน 7 วันเท่านั้น';
  END IF;

  IF (p_reserve_date + p_end_time) < v_now_ts THEN
    RAISE EXCEPTION 'ไม่สามารถจองช่วงเวลาที่ผ่านไปแล้วได้';
  END IF;

  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR SHARE;
  IF NOT FOUND OR NOT v_room.is_active THEN
    RAISE EXCEPTION 'ห้องนี้ไม่พร้อมให้บริการในขณะนี้';
  END IF;

  IF v_room.requires_true_project AND NOT v_profile.is_true_project AND v_profile.role <> 'admin' THEN
    RAISE EXCEPTION 'ห้องนี้ให้บริการเฉพาะนักศึกษาหรือนักวิจัยในโครงการความร่วมมือ มช.–ทรู เท่านั้น';
  END IF;

  SELECT COUNT(*) INTO v_existing_count
  FROM public.reservations r
  LEFT JOIN public.reservation_members rm ON rm.reservation_id = r.id
  WHERE (r.host_user_id = v_user_id OR rm.user_id = v_user_id)
    AND r.reserve_date = p_reserve_date
    AND r.status IN ('pending_members', 'confirmed', 'checked_in');

  IF v_existing_count > 0 THEN
    RAISE EXCEPTION 'คุณมีรายการจองในวันที่ % อยู่แล้ว (จำกัด 1 ห้อง/วัน)', p_reserve_date;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.reservations
    WHERE room_id = p_room_id
      AND reserve_date = p_reserve_date
      AND start_time = p_start_time
      AND status IN ('confirmed', 'checked_in')
  ) THEN
    RAISE EXCEPTION 'ห้องและรอบเวลานี้ถูกจองไปแล้ว กรุณาเลือกห้องหรือเวลาอื่น';
  END IF;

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

  INSERT INTO public.reservation_members (reservation_id, user_id)
  VALUES (v_new_reservation.id, v_user_id)
  ON CONFLICT DO NOTHING;

  RETURN v_new_reservation;
END;
$$;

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
    RAISE EXCEPTION 'รายการจองนี้ไม่อยู่ในสถานะรอยืนยันสมาชิกแล้ว';
  END IF;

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

  IF v_member_count >= v_room.min_members THEN
    v_vkey := 'CMUL-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 10));

    UPDATE public.reservations
    SET status = 'confirmed',
        virtual_key_token = v_vkey,
        updated_at = NOW()
    WHERE id = v_res.id
    RETURNING * INTO v_res;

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
    UPDATE public.reservations
    SET status = 'no_show', updated_at = NOW()
    WHERE id = v_rec.id;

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

-- 5. RLS Policies (ปลอดภัยไม่เกิด Recursion)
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

-- RPC สำหรับ Admin: เพิ่มสมาชิกใหม่จากหน้า Admin Panel (ล็อกอินได้ทันที)
CREATE OR REPLACE FUNCTION public.admin_create_user(
  p_email TEXT,
  p_password TEXT,
  p_full_name TEXT,
  p_role TEXT DEFAULT 'user',
  p_is_true_project BOOLEAN DEFAULT FALSE
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_new_id UUID := gen_random_uuid();
  v_email TEXT := lower(trim(p_email));
  v_profile public.profiles%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่เพิ่มสมาชิกได้';
  END IF;

  IF length(p_password) < 6 THEN
    RAISE EXCEPTION 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
  END IF;

  IF EXISTS (SELECT 1 FROM auth.users WHERE email = v_email) THEN
    RAISE EXCEPTION 'อีเมล % มีอยู่ในระบบแล้ว', v_email;
  END IF;

  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_new_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', p_full_name),
    NOW(), NOW(), '', '', '', ''
  );

  INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) VALUES (
    gen_random_uuid(), v_new_id, v_new_id::TEXT,
    jsonb_build_object('sub', v_new_id::TEXT, 'email', v_email, 'email_verified', TRUE),
    'email', NOW(), NOW(), NOW()
  );

  INSERT INTO public.profiles (id, email, full_name, role, is_true_project)
  VALUES (v_new_id, v_email, p_full_name, CASE WHEN p_role = 'admin' THEN 'admin' ELSE 'user' END, p_is_true_project)
  ON CONFLICT (id) DO UPDATE
  SET full_name = EXCLUDED.full_name,
      role = EXCLUDED.role,
      is_true_project = EXCLUDED.is_true_project,
      updated_at = NOW()
  RETURNING * INTO v_profile;

  RETURN v_profile;
END;
$$;

-- RPC สำหรับ Admin: ลบสมาชิกออกจากระบบ (ป้องกันลบตัวเอง)
CREATE OR REPLACE FUNCTION public.admin_delete_user(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่ลบสมาชิกได้';
  END IF;

  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'ไม่สามารถลบบัญชีของตัวเองได้';
  END IF;

  DELETE FROM auth.users WHERE id = p_user_id;
END;
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservation_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_zones" ON public.zones;
DROP POLICY IF EXISTS "public_read_rooms" ON public.rooms;
DROP POLICY IF EXISTS "public_read_schedules" ON public.library_schedules;
DROP POLICY IF EXISTS "public_read_reservations" ON public.reservations;
DROP POLICY IF EXISTS "public_read_members" ON public.reservation_members;
DROP POLICY IF EXISTS "authenticated_read_profiles" ON public.profiles;
DROP POLICY IF EXISTS "insert_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "update_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "admin_manage_all_profiles" ON public.profiles;
DROP POLICY IF EXISTS "admin_manage_rooms" ON public.rooms;
DROP POLICY IF EXISTS "admin_manage_schedules" ON public.library_schedules;

CREATE POLICY "public_read_zones" ON public.zones FOR SELECT USING (TRUE);
CREATE POLICY "public_read_rooms" ON public.rooms FOR SELECT USING (TRUE);
CREATE POLICY "public_read_schedules" ON public.library_schedules FOR SELECT USING (TRUE);
CREATE POLICY "public_read_reservations" ON public.reservations FOR SELECT USING (TRUE);
CREATE POLICY "public_read_members" ON public.reservation_members FOR SELECT USING (TRUE);
CREATE POLICY "authenticated_read_profiles" ON public.profiles FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "insert_own_profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "update_own_profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "admin_manage_all_profiles" ON public.profiles FOR ALL USING (public.is_admin());
CREATE POLICY "admin_manage_rooms" ON public.rooms FOR ALL USING (public.is_admin());
CREATE POLICY "admin_manage_schedules" ON public.library_schedules FOR ALL USING (public.is_admin());

-- เปิด Realtime (ข้ามหากเพิ่มไว้แล้ว)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'reservations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.reservations;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'rooms'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'library_schedules'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.library_schedules;
  END IF;
END $$;

-- 6. Seed โหมดเวลาทำการ + โซน + ห้องครบทั้ง 28 ห้อง
INSERT INTO public.library_schedules (special_date, mode, weekday_open, weekday_close, weekend_open, weekend_close, excluded_slots, note)
SELECT NULL, 'term_open', '08:00', '20:45', '10:00', '17:45', '["06:00-08:00"]'::jsonb, 'โหมดเปิดภาคการศึกษา (ค่าตั้งต้น)'
WHERE NOT EXISTS (SELECT 1 FROM public.library_schedules WHERE special_date IS NULL);

INSERT INTO public.zones (code, name, floor, building, svg_map_name) VALUES
  ('F1_TRUELAB', 'Group Study Floor 1 (True Lab@CMU)', 1, 'อาคาร 1', 'floor1_truelab'),
  ('F2_GROUP', 'Group Study Floor 2', 2, 'อาคาร 2', 'floor2_overview'),
  ('F2_INDIVIDUAL', 'Individual Study Floor 2 (โซน 15)', 2, 'อาคาร 2 (โซน 15)', 'floor2_zone15')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.rooms (zone_id, map_number, room_code, room_name, room_type, booking_mode, min_members, max_members, requires_true_project, svg_element_id, note)
SELECT z.id, v.map_number, v.room_code, v.room_name, 'group', 'slot_2hr', v.min_m, v.max_m, v.req_true, v.svg_id, v.note
FROM public.zones z
CROSS JOIN (VALUES
  ('11', 'TL-GS-1', 'True Lab@CMU Group Study 1', 3, 4, FALSE, 'f1-map-11', 'ห้องค้นคว้ากลุ่มทั่วไป สูงสุด 4 ที่นั่ง (ยืนยันขั้นต่ำ 3 คน)'),
  ('10', 'TL-GS-2', 'True Lab@CMU Group Study 2', 3, 4, FALSE, 'f1-map-10', 'ห้องค้นคว้ากลุ่มทั่วไป สูงสุด 4 ที่นั่ง (ยืนยันขั้นต่ำ 3 คน)'),
  ('9',  'TL-GS-3', 'True Lab@CMU Group Study 3', 3, 4, FALSE, 'f1-map-9',  'ห้องค้นคว้ากลุ่มทั่วไป สูงสุด 4 ที่นั่ง (ยืนยันขั้นต่ำ 3 คน)'),
  ('12', 'TL-GS-4', 'True Lab@CMU Group Study 4', 1, 8, TRUE,  'f1-map-12', 'ห้องพิเศษ (8 ที่นั่ง) ให้บริการเฉพาะนักศึกษาหรือนักวิจัยในโครงการความร่วมมือระหว่าง มช. และบริษัททรูคอร์ปอเรชั่น')
) AS v(map_number, room_code, room_name, min_m, max_m, req_true, svg_id, note)
WHERE z.code = 'F1_TRUELAB'
ON CONFLICT (room_code) DO NOTHING;

INSERT INTO public.rooms (zone_id, map_number, room_code, room_name, room_type, booking_mode, min_members, max_members, requires_true_project, svg_element_id, note)
SELECT z.id, v.map_number, v.room_code, v.room_name, 'group', 'slot_2hr', 5, 10, FALSE, v.svg_id, v.note
FROM public.zones z
CROSS JOIN (VALUES
  ('11', 'F2-GS-1', 'Group Study 1', 'f2-map-11', 'ห้องค้นคว้ากลุ่มขนาด 10 ที่นั่ง (ยืนยันขั้นต่ำ 5 คน)'),
  ('14', 'F2-GS-2', 'Group Study 2', 'f2-map-14', 'ห้องค้นคว้ากลุ่มขนาด 10 ที่นั่ง (ยืนยันขั้นต่ำ 5 คน)'),
  ('13', 'F2-GS-3', 'Group Study 3', 'f2-map-13', 'ห้องค้นคว้ากลุ่มขนาด 10 ที่นั่ง (ยืนยันขั้นต่ำ 5 คน)'),
  ('12', 'F2-GS-4', 'Group Study 4', 'f2-map-12', 'ห้องค้นคว้ากลุ่มขนาด 10 ที่นั่ง (ยืนยันขั้นต่ำ 5 คน)')
) AS v(map_number, room_code, room_name, svg_id, note)
WHERE z.code = 'F2_GROUP'
ON CONFLICT (room_code) DO NOTHING;

INSERT INTO public.rooms (zone_id, map_number, room_code, room_name, room_type, booking_mode, min_members, max_members, requires_true_project, svg_element_id, note)
SELECT
  z.id,
  '15-' || gs::TEXT,
  'IND-' || gs::TEXT,
  'Individual Study ' || gs::TEXT,
  'individual',
  'full_day',
  1,
  1,
  FALSE,
  'f2-ind-' || gs::TEXT,
  'ห้องค้นคว้าส่วนบุคคล ' || gs::TEXT || ' (โต๊ะกลม 1 ตัว เก้าอี้ 1 ตัว — จองเต็มวันตามเวลาทำการ)'
FROM public.zones z
CROSS JOIN generate_series(205, 224) AS gs
WHERE z.code = 'F2_INDIVIDUAL'
ON CONFLICT (room_code) DO NOTHING;

-- 7. ตั้ง pg_cron ทุก 5 นาที (หากเปิด Extension pg_cron ไว้แล้ว)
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
