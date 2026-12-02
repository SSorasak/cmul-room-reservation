-- ============================================================================
-- Migration 002: Seed ข้อมูลโซน, เวลาทำการตั้งต้น และห้องทั้งหมด 28 ห้องตามแผนผังจริง
-- ============================================================================

-- 1. โหมดเวลาทำการหลัก (เปิดภาคการศึกษาตามประกาศหอสมุดกลาง มช.)
INSERT INTO public.library_schedules (special_date, mode, weekday_open, weekday_close, weekend_open, weekend_close, excluded_slots, note)
VALUES (
  NULL,
  'term_open',
  '08:00',
  '20:45',
  '10:00',
  '17:45',
  '["06:00-08:00"]'::jsonb,
  'โหมดเปิดภาคการศึกษา (ค่าตั้งต้น)'
)
ON CONFLICT DO NOTHING;

-- 2. ข้อมูล 3 โซนหลัก
INSERT INTO public.zones (code, name, floor, building, svg_map_name) VALUES
  ('F1_TRUELAB', 'Group Study Floor 1 (True Lab@CMU)', 1, 'อาคาร 1', 'floor1_truelab'),
  ('F2_GROUP', 'Group Study Floor 2', 2, 'อาคาร 2', 'floor2_overview'),
  ('F2_INDIVIDUAL', 'Individual Study Floor 2 (โซน 15)', 2, 'อาคาร 2 (โซน 15)', 'floor2_zone15')
ON CONFLICT (code) DO NOTHING;

-- 3. ห้องชั้น 1 — True Lab@CMU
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

-- 4. ห้องชั้น 2 — Group Study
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

-- 5. ห้องชั้น 2 — Individual Study โซน 15 (205–224 ครบ 20 ห้องตามแปลน Top View)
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
