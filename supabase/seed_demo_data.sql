-- ============================================================================
-- สคริปต์เสริมสำหรับระบบจริง (CMUL Room Reservation)
-- 1) เพิ่ม RPC ให้ Admin สร้าง/ลบสมาชิกได้จริงจากหน้าเว็บ (admin_create_user / admin_delete_user)
-- 2) สร้างผู้ใช้ทดสอบเริ่มต้น 6 คน (รหัสผ่านทุกคน: 123456)
-- 3) จำลองประวัติการใช้งานห้องย้อนหลัง 3 เดือน (~90 วัน) ครบทุกโซนและทุกสถานะ
-- วิธีใช้: Copy ทั้งหมดไปวางใน Supabase SQL Editor แล้วกด Run ครั้งเดียว
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. RPC สำหรับ Admin: เพิ่มสมาชิกใหม่จากหน้า Admin Panel (ล็อกอินได้ทันที)
-- ----------------------------------------------------------------------------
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
    v_new_id,
    'authenticated',
    'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', p_full_name),
    NOW(), NOW(), '', '', '', ''
  );

  INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) VALUES (
    gen_random_uuid(),
    v_new_id,
    v_new_id::TEXT,
    jsonb_build_object('sub', v_new_id::TEXT, 'email', v_email, 'email_verified', TRUE),
    'email',
    NOW(), NOW(), NOW()
  );

  -- Trigger จะสร้างแถวใน profiles ให้ หรือ upsert เพื่อกำหนด role และ is_true_project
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

-- ----------------------------------------------------------------------------
-- 2. RPC สำหรับ Admin: ลบสมาชิกออกจากระบบ (ป้องกันลบตัวเอง)
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 3. สร้างผู้ใช้ทดสอบเริ่มต้น 6 คน (รหัสผ่านทุกคน: 123456)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_rec RECORD;
  v_uid UUID;
BEGIN
  FOR v_rec IN
    SELECT * FROM (VALUES
      ('student1@gmail.com',        'สมชาย รักเรียน',          'user', FALSE, NULL::TIMESTAMPTZ),
      ('student2@gmail.com',        'สมหญิง ขยันอ่าน',          'user', FALSE, NULL::TIMESTAMPTZ),
      ('student3@gmail.com',        'กิตติ เก่งมาก',            'user', FALSE, NULL::TIMESTAMPTZ),
      ('student4@gmail.com',        'มานี มีวินัย',             'user', FALSE, NULL::TIMESTAMPTZ),
      ('researcher.true@gmail.com', 'นิภา วิจัยทรู (True-CMU)', 'user', TRUE,  NULL::TIMESTAMPTZ),
      ('banned.user@gmail.com',     'ธนา มาสาย (ทดสอบแบน)',     'user', FALSE, NOW() + INTERVAL '25 days'),
      ('admin.test@gmail.com',      'เจ้าหน้าที่ทดสอบ (Admin)', 'admin', TRUE, NULL::TIMESTAMPTZ)
    ) AS t(email, full_name, role, is_true, banned_until)
  LOOP
    SELECT id INTO v_uid FROM auth.users WHERE email = v_rec.email;
    IF v_uid IS NULL THEN
      v_uid := gen_random_uuid();
      INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
      ) VALUES (
        '00000000-0000-0000-0000-000000000000',
        v_uid,
        'authenticated',
        'authenticated',
        v_rec.email,
        extensions.crypt('123456', extensions.gen_salt('bf')),
        NOW(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', v_rec.full_name),
        NOW() - INTERVAL '95 days', NOW(), '', '', '', ''
      );

      INSERT INTO auth.identities (
        id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
      ) VALUES (
        gen_random_uuid(),
        v_uid,
        v_uid::TEXT,
        jsonb_build_object('sub', v_uid::TEXT, 'email', v_rec.email, 'email_verified', TRUE),
        'email',
        NOW(), NOW() - INTERVAL '95 days', NOW()
      );
    END IF;

    INSERT INTO public.profiles (id, email, full_name, role, is_true_project, suspended_until)
    VALUES (v_uid, v_rec.email, v_rec.full_name, v_rec.role, v_rec.is_true, v_rec.banned_until)
    ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        is_true_project = EXCLUDED.is_true_project,
        suspended_until = EXCLUDED.suspended_until;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 4. จำลองข้อมูลประวัติการใช้ห้องย้อนหลัง 3 เดือน (90 วัน ~150 รายการ)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_users UUID[];
  v_rooms RECORD;
  v_room_ids UUID[];
  v_room_types TEXT[];
  v_room_mins INT[];
  v_day INT;
  v_date DATE;
  v_slot_idx INT;
  v_slots_start TIME[] := ARRAY['08:00'::TIME, '10:00'::TIME, '12:00'::TIME, '14:00'::TIME, '16:00'::TIME, '18:00'::TIME];
  v_slots_end   TIME[] := ARRAY['10:00'::TIME, '12:00'::TIME, '14:00'::TIME, '16:00'::TIME, '18:00'::TIME, '20:00'::TIME];
  v_room_pick INT;
  v_host_idx INT;
  v_status TEXT;
  v_res_id UUID;
  v_vkey TEXT;
  v_m INT;
  v_member_uid UUID;
  v_start TIME;
  v_end TIME;
BEGIN
  -- กันการรันซ้ำ: ถ้ามีข้อมูลย้อนหลังเกิน 30 รายการแล้วจะไม่สร้างซ้ำ
  IF (SELECT COUNT(*) FROM public.reservations WHERE reserve_date < CURRENT_DATE - INTERVAL '7 days') >= 30 THEN
    RETURN;
  END IF;

  SELECT ARRAY_AGG(id ORDER BY email) INTO v_users
  FROM public.profiles
  WHERE email IN (
    'student1@gmail.com', 'student2@gmail.com', 'student3@gmail.com',
    'student4@gmail.com', 'researcher.true@gmail.com', 'banned.user@gmail.com'
  );

  IF v_users IS NULL OR array_length(v_users, 1) < 5 THEN
    RETURN;
  END IF;

  SELECT ARRAY_AGG(id ORDER BY room_code), ARRAY_AGG(room_type ORDER BY room_code), ARRAY_AGG(min_members ORDER BY room_code)
  INTO v_room_ids, v_room_types, v_room_mins
  FROM public.rooms;

  -- สร้างประวัติย้อนหลังตั้งแต่ 90 วันก่อน จนถึงเมื่อวาน (วันละ 1–2 รายการ)
  FOR v_day IN 1..90 LOOP
    v_date := (NOW() AT TIME ZONE 'Asia/Bangkok')::DATE - v_day;

    -- รายการที่ 1 ของวัน (สลับห้องทุกโซน)
    FOR v_slot_idx IN 1..2 LOOP
      -- ข้ามบางวันเพื่อให้ข้อมูลดูเป็นธรรมชาติ (~135–150 รายการ)
      IF v_slot_idx = 2 AND (v_day % 3 = 0) THEN
        CONTINUE;
      END IF;

      v_room_pick := ((v_day * 7 + v_slot_idx * 3) % array_length(v_room_ids, 1)) + 1;
      v_host_idx  := ((v_day + v_slot_idx) % array_length(v_users, 1)) + 1;

      IF v_room_types[v_room_pick] = 'individual' THEN
        v_start := '08:00'::TIME;
        v_end   := '20:45'::TIME;
      ELSE
        v_start := v_slots_start[((v_day + v_slot_idx) % 6) + 1];
        v_end   := v_slots_end[((v_day + v_slot_idx) % 6) + 1];
      END IF;

      -- สุ่มสถานะแบบสมจริง: 70% เข้าใช้งานแล้ว, 18% ยกเลิก, 12% No-Show
      IF (v_day + v_slot_idx) % 9 = 0 THEN
        v_status := 'no_show';
      ELSIF (v_day + v_slot_idx) % 5 = 0 THEN
        v_status := 'cancelled';
      ELSE
        v_status := 'checked_in';
      END IF;

      -- ข้ามหากห้อง+วัน+เวลาซ้ำกับรายการที่สร้างไปแล้ว
      IF EXISTS (
        SELECT 1 FROM public.reservations
        WHERE room_id = v_room_ids[v_room_pick] AND reserve_date = v_date AND start_time = v_start
      ) THEN
        CONTINUE;
      END IF;

      v_res_id := gen_random_uuid();
      v_vkey := CASE WHEN v_status IN ('checked_in', 'no_show')
                     THEN 'CMUL-H' || lpad(v_day::TEXT, 2, '0') || v_slot_idx::TEXT || upper(substr(encode(gen_random_bytes(3), 'hex'), 1, 5))
                     ELSE NULL END;

      INSERT INTO public.reservations (
        id, room_id, host_user_id, reserve_date, start_time, end_time,
        status, virtual_key_token, checked_in_at, created_at, updated_at
      ) VALUES (
        v_res_id,
        v_room_ids[v_room_pick],
        v_users[v_host_idx],
        v_date,
        v_start,
        v_end,
        v_status,
        v_vkey,
        CASE WHEN v_status = 'checked_in' THEN (v_date + v_start + INTERVAL '4 minutes') AT TIME ZONE 'Asia/Bangkok' ELSE NULL END,
        (v_date - INTERVAL '1 day') AT TIME ZONE 'Asia/Bangkok',
        (v_date + v_start) AT TIME ZONE 'Asia/Bangkok'
      );

      -- ใส่สมาชิกให้ครบตาม min_members ของห้องนั้นๆ
      FOR v_m IN 0..(GREATEST(v_room_mins[v_room_pick], 1) - 1) LOOP
        v_member_uid := v_users[((v_host_idx - 1 + v_m) % array_length(v_users, 1)) + 1];
        INSERT INTO public.reservation_members (reservation_id, user_id, joined_at)
        VALUES (v_res_id, v_member_uid, (v_date - INTERVAL '1 day') AT TIME ZONE 'Asia/Bangkok')
        ON CONFLICT DO NOTHING;
      END LOOP;
    END LOOP;
  END LOOP;
END $$;
