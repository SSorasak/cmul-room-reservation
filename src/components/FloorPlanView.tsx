import React from 'react';
import type { Room, UserProfile } from '../types/booking';
import { useLanguage } from '../lib/i18n';

export type RoomVisualStatus = 'available' | 'occupied' | 'restricted' | 'disabled';

interface FloorPlanViewProps {
  activeMap: 'floor1' | 'floor2_overview' | 'floor2_zone15';
  onChangeMap: (map: 'floor1' | 'floor2_overview' | 'floor2_zone15') => void;
  rooms: Room[];
  user: UserProfile | null;
  getRoomStatus: (room: Room) => RoomVisualStatus;
  onSelectRoom: (room: Room) => void;
}

const STATUS_STYLE: Record<
  RoomVisualStatus,
  { fill: string; stroke: string; text: string; badgeTh: string; badgeEn: string }
> = {
  available: {
    fill: '#dcfce7',
    stroke: '#16a34a',
    text: '#14532d',
    badgeTh: 'ว่าง',
    badgeEn: 'Available',
  },
  occupied: {
    fill: '#fee2e2',
    stroke: '#dc2626',
    text: '#7f1d1d',
    badgeTh: 'จองแล้ว',
    badgeEn: 'Booked',
  },
  restricted: {
    fill: '#fef3c7',
    stroke: '#d97706',
    text: '#92400e',
    badgeTh: 'เฉพาะ True-CMU',
    badgeEn: 'True-CMU Only',
  },
  disabled: {
    fill: '#e2e8f0',
    stroke: '#94a3b8',
    text: '#475569',
    badgeTh: 'ปิด/หมดเวลา',
    badgeEn: 'Closed/Ended',
  },
};

export const FloorPlanView: React.FC<FloorPlanViewProps> = ({
  activeMap,
  onChangeMap,
  rooms,
  getRoomStatus,
  onSelectRoom,
}) => {
  const { t } = useLanguage();

  const bySvgId = React.useMemo(() => {
    const map = new Map<string, Room>();
    rooms.forEach((r) => map.set(r.svgElementId, r));
    return map;
  }, [rooms]);

  const zone15Rooms = rooms.filter((r) => r.zoneCode === 'F2_INDIVIDUAL');
  const zone15AvailableCount = zone15Rooms.filter((r) => getRoomStatus(r) === 'available').length;

  const renderSvgRoomRect = (
    svgId: string,
    x: number,
    y: number,
    w: number,
    h: number,
    labelTop: string,
    labelBottom?: string,
    showDeskIcon?: boolean
  ) => {
    const room = bySvgId.get(svgId);
    if (!room) return null;
    const status = getRoomStatus(room);
    const style = STATUS_STYLE[status];
    const badgeLabel = t(style.badgeTh, style.badgeEn);

    return (
      <g
        key={svgId}
        onClick={() => onSelectRoom(room)}
        className="cursor-pointer transition-opacity hover:opacity-85"
        role="button"
        tabIndex={0}
        aria-label={`${room.roomName} ${t('สถานะ', 'Status')} ${badgeLabel}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectRoom(room);
          }
        }}
      >
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={6}
          fill={style.fill}
          stroke={style.stroke}
          strokeWidth={2.2}
        />
        {showDeskIcon && (
          <g opacity={0.45}>
            <circle cx={x + w / 2} cy={y + h * 0.56} r={Math.min(w, h) * 0.16} fill="#a16207" />
            <rect
              x={x + w / 2 - 7}
              y={y + h * 0.74}
              width={14}
              height={8}
              rx={2}
              fill="#78716c"
            />
          </g>
        )}
        <text
          x={x + w / 2}
          y={showDeskIcon ? y + 22 : labelBottom ? y + h / 2 - 6 : y + h / 2 + 5}
          textAnchor="middle"
          fill={style.text}
          fontSize={showDeskIcon ? 15 : 13}
          fontWeight={700}
        >
          {labelTop}
        </text>
        {labelBottom && (
          <text
            x={x + w / 2}
            y={y + h / 2 + 12}
            textAnchor="middle"
            fill={style.text}
            fontSize={11}
            fontWeight={500}
          >
            {labelBottom}
          </text>
        )}
      </g>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      {/* แถบเลือกแผนผัง 3 มุมมอง */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onChangeMap('floor1')}
            className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
              activeMap === 'floor1'
                ? 'bg-purple-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t('ชั้น 1 • True Lab@CMU (4 ห้อง)', 'Floor 1 • True Lab@CMU (4 Rooms)')}
          </button>
          <button
            type="button"
            onClick={() => onChangeMap('floor2_overview')}
            className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
              activeMap === 'floor2_overview'
                ? 'bg-purple-800 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t('ชั้น 2 • ภาพรวม Group Study (4 ห้อง)', 'Floor 2 • Group Study Overview (4 Rooms)')}
          </button>
          <button
            type="button"
            onClick={() => onChangeMap('floor2_zone15')}
            className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
              activeMap === 'floor2_zone15'
                ? 'bg-violet-800 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t(
              `ชั้น 2 • โซน 15 ห้องเดี่ยว 205–224 (${zone15AvailableCount}/20 ว่าง)`,
              `Floor 2 • Zone 15 Individual 205–224 (${zone15AvailableCount}/20 Free)`
            )}
          </button>
        </div>

        {/* คำอธิบายสีสถานะ */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border border-green-600 bg-green-100" />
            {t('ว่าง', 'Available')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border border-red-600 bg-red-100" />
            {t('จองแล้ว', 'Booked')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border border-amber-600 bg-amber-100" />
            {t('เฉพาะ True-CMU', 'True-CMU Only')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border border-slate-400 bg-slate-200" />
            {t('ปิด/หมดเวลา', 'Closed/Ended')}
          </span>
        </div>
      </div>

      {/* ผังที่ 1: ชั้น 1 True Lab@CMU (อาคาร 1 โซน 8 — ผัง 9, 10, 11, 12) */}
      {activeMap === 'floor1' && (
        <div className="overflow-x-auto rounded-xl border border-pink-100 bg-pink-50/30 p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold text-pink-700">
              {t(
                'พื้นที่ชั้น 1 • อาคาร 1 (ศูนย์การเรียน True LAB@CMU)',
                'Floor 1 • Building 1 (True LAB@CMU Learning Center)'
              )}
            </span>
            <span>
              {t('แตะที่ห้องบนแผนผังเพื่อดูรายละเอียดและจอง', 'Tap a room on the map to view details and book')}
            </span>
          </div>
          <svg viewBox="0 0 760 360" className="mx-auto w-full max-w-3xl select-none">
            {/* โครงร่างพื้นที่อาคาร 1 */}
            <path
              d="M 30 30 L 520 30 L 520 140 L 720 140 L 720 320 L 420 320 L 420 260 L 30 260 Z"
              fill="#ffffff"
              stroke="#1e293b"
              strokeWidth={3}
            />
            {/* พื้นที่อ้างอิงอื่นในอาคาร 1 */}
            <rect x="45" y="45" width="210" height="105" rx="8" fill="#f8fafc" stroke="#cbd5e1" />
            <text x="150" y="95" textAnchor="middle" fill="#64748b" fontSize="13" fontWeight="600">
              {t('พื้นที่บริการ อาคาร 1', 'Service Area, Building 1')}
            </text>
            <text x="150" y="115" textAnchor="middle" fill="#94a3b8" fontSize="11">
              {t('(โถงกลาง / บันไดเลื่อน)', '(Main Hall / Escalator)')}
            </text>

            <rect x="275" y="45" width="230" height="105" rx="8" fill="#f8fafc" stroke="#cbd5e1" />
            <text x="390" y="95" textAnchor="middle" fill="#64748b" fontSize="13" fontWeight="600">
              {t('ทางเชื่อมสู่อาคาร 2', 'Walkway to Building 2')}
            </text>

            {/* ศูนย์การเรียน True LAB@CMU */}
            <rect
              x="45"
              y="165"
              width="660"
              height="145"
              rx="10"
              fill="#fdf2f8"
              stroke="#ec4899"
              strokeWidth={1.8}
              strokeDasharray="6 4"
            />
            <text x="65" y="190" fill="#be185d" fontSize="14" fontWeight="700">
              {t(
                'ศูนย์การเรียน True LAB@CMU (Group Study ชั้น 1)',
                'True LAB@CMU Learning Center (Floor 1 Group Study)'
              )}
            </text>

            {/* ห้อง True Lab 3, 2, 1 เรียงจากซ้ายไปขวาตามแผนผังจริง */}
            {renderSvgRoomRect('f1-map-9', 70, 205, 115, 52, 'Group Study 3', t('ทั่วไป (ขั้นต่ำ 3 คน)', 'General (Min 3)'))}
            {renderSvgRoomRect('f1-map-10', 195, 205, 115, 52, 'Group Study 2', t('ทั่วไป (ขั้นต่ำ 3 คน)', 'General (Min 3)'))}
            {renderSvgRoomRect('f1-map-11', 320, 205, 115, 52, 'Group Study 1', t('ทั่วไป (ขั้นต่ำ 3 คน)', 'General (Min 3)'))}

            {/* ห้อง True Lab 4 (ขนาดใหญ่ 8 ที่นั่ง ด้านล่างขวา) */}
            {renderSvgRoomRect(
              'f1-map-12',
              450,
              205,
              235,
              95,
              t('True Lab Group Study 4 (8 ที่นั่ง)', 'True Lab Group Study 4 (8 Seats)'),
              t('เฉพาะโครงการความร่วมมือ มช.–ทรู', 'CMU–True Partnership Only')
            )}
          </svg>
        </div>
      )}

      {/* ผังที่ 2: ชั้น 2 ภาพรวมอาคาร 2 (Group Study ผัง 11–14 + โซน 15) */}
      {activeMap === 'floor2_overview' && (
        <div className="overflow-x-auto rounded-xl border border-sky-100 bg-sky-50/30 p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold text-sky-700">
              {t(
                'พื้นที่ชั้น 2 • อาคาร 2 (Group Study 1–4 และทางเข้าโซน 15)',
                'Floor 2 • Building 2 (Group Study 1–4 & Zone 15 Entrance)'
              )}
            </span>
            <span>
              {t(
                'แตะที่ห้องเพื่อจอง หรือแตะโซน 15 เพื่อเปิดผังห้องเดี่ยว 20 ห้อง',
                'Tap a room to book, or tap Zone 15 to open the 20 individual rooms map'
              )}
            </span>
          </div>
          <svg viewBox="0 0 760 400" className="mx-auto w-full max-w-3xl select-none">
            {/* กรอบอาคาร 2 ชั้น 2 */}
            <path
              d="M 30 130 L 380 130 L 380 40 L 650 40 L 650 180 L 720 180 L 720 310 L 670 310 L 670 375 L 480 375 L 480 310 L 30 310 Z"
              fill="#ffffff"
              stroke="#1e293b"
              strokeWidth={3}
            />

            {/* พื้นที่บริการ 3 และ 4 */}
            <rect x="45" y="150" width="210" height="145" rx="8" fill="#f8fafc" stroke="#cbd5e1" />
            <text x="150" y="220" textAnchor="middle" fill="#64748b" fontSize="13" fontWeight="600">
              {t('พื้นที่บริการ 3', 'Service Area 3')}
            </text>
            <text x="150" y="240" textAnchor="middle" fill="#94a3b8" fontSize="11">
              {t('(ทางเชื่อมอาคาร 1)', '(Building 1 Walkway)')}
            </text>

            <rect x="400" y="55" width="235" height="90" rx="8" fill="#f8fafc" stroke="#cbd5e1" />
            <text x="517" y="105" textAnchor="middle" fill="#64748b" fontSize="13" fontWeight="600">
              {t('พื้นที่บริการ 4', 'Service Area 4')}
            </text>

            {/* Group Study 1 (ห้องแนวยาวซ้ายสุด) */}
            {renderSvgRoomRect('f2-map-11', 270, 165, 95, 130, 'Group Study 1', t('ขั้นต่ำ 5 คน', 'Min 5'))}

            {/* Group Study 4, 3, 2 เรียงแนวตั้งจากบนลงล่างตามแผนผังจริง */}
            {renderSvgRoomRect('f2-map-12', 385, 165, 125, 38, 'Group Study 4')}
            {renderSvgRoomRect('f2-map-13', 385, 211, 125, 38, 'Group Study 3')}
            {renderSvgRoomRect('f2-map-14', 385, 257, 125, 38, 'Group Study 2')}

            {/* โซน 15 — คลิกเพื่อซูมเข้าสู่ผัง Top View 20 ห้อง */}
            <g
              onClick={() => onChangeMap('floor2_zone15')}
              className="cursor-pointer transition-opacity hover:opacity-90"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onChangeMap('floor2_zone15');
                }
              }}
            >
              <path
                d="M 525 165 L 645 165 L 645 362 L 495 362 L 495 310 L 525 310 Z"
                fill="#ecfdf5"
                stroke="#059669"
                strokeWidth={2.5}
              />
              <text x="585" y="235" textAnchor="middle" fill="#065f46" fontSize="14" fontWeight="700">
                {t('โซน 15', 'Zone 15')}
              </text>
              <text x="585" y="255" textAnchor="middle" fill="#047857" fontSize="11" fontWeight="600">
                {t('ห้องค้นคว้าส่วนบุคคล', 'Individual Study Rooms')}
              </text>
              <text x="585" y="275" textAnchor="middle" fill="#047857" fontSize="11">
                {t('205–224 (20 ห้อง)', '205–224 (20 Rooms)')}
              </text>
              <rect x="533" y="288" width="104" height="24" rx="12" fill="#059669" />
              <text x="585" y="304" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="700">
                {t(`ว่าง ${zone15AvailableCount}/20 • เปิดผัง`, `${zone15AvailableCount}/20 Free • Open`)}
              </text>
            </g>

            {/* ห้องน้ำ 16–18 */}
            <rect x="660" y="195" width="48" height="100" rx="6" fill="#f1f5f9" stroke="#cbd5e1" />
            <text x="684" y="248" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="600">
              {t('ห้องน้ำ', 'WC')}
            </text>
          </svg>
        </div>
      )}

      {/* ผังที่ 3: ชั้น 2 โซน 15 — แปลน Top View ห้อง 205–224 ตรงตามรูปแปลนจริง */}
      {activeMap === 'floor2_zone15' && (
        <div className="overflow-x-auto rounded-xl border border-emerald-100 bg-amber-50/30 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="font-semibold text-emerald-800">
              {t(
                'แปลนผังห้องโซน 15 (Top View) • Individual Study 205–224 (20 ห้อง • โต๊ะกลม 1 ตัว เก้าอี้ 1 ตัว)',
                'Zone 15 Floor Plan (Top View) • Individual Study 205–224 (20 Rooms • 1 Round Table, 1 Chair)'
              )}
            </span>
            <button
              type="button"
              onClick={() => onChangeMap('floor2_overview')}
              className="font-semibold text-sky-700 underline hover:text-sky-900"
            >
              {t('← กลับไปภาพรวมชั้น 2', '← Back to Floor 2 Overview')}
            </button>
          </div>
          <svg viewBox="0 0 660 690" className="mx-auto w-full max-w-xl select-none">
            <defs>
              <pattern
                id="restroomHatch"
                width="12"
                height="12"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="12" stroke="#bae6fd" strokeWidth="2.5" />
              </pattern>
            </defs>

            {/* กรอบแปลนโซน 15 */}
            <rect x="20" y="20" width="620" height="650" rx="10" fill="#fffbeb" stroke="#334155" strokeWidth="3" />

            {/* แถว 1 (บนซ้าย → ขวา): 207, 206, 205 */}
            {renderSvgRoomRect('f2-ind-207', 30, 30, 110, 100, '207', undefined, true)}
            {renderSvgRoomRect('f2-ind-206', 148, 30, 110, 100, '206', undefined, true)}
            {renderSvgRoomRect('f2-ind-205', 266, 30, 110, 100, '205', undefined, true)}

            {/* พื้นที่ห้องน้ำ (ด้านขวาบน) */}
            <rect
              x="440"
              y="30"
              width="190"
              height="350"
              rx="6"
              fill="url(#restroomHatch)"
              stroke="#0284c7"
              strokeWidth="2"
            />
            <rect x="460" y="172" width="150" height="58" rx="10" fill="#ffffff" fillOpacity="0.95" stroke="#bae6fd" />
            <text x="535" y="198" textAnchor="middle" fill="#0369a1" fontSize="15" fontWeight="700">
              {t('พื้นที่ห้องน้ำ', 'Restroom Area')}
            </text>
            <text x="535" y="218" textAnchor="middle" fill="#0284c7" fontSize="12" fontWeight="500">
              Restroom
            </text>

            {/* ทางเดินแนวนอนด้านบน */}
            <text x="203" y="158" textAnchor="middle" fill="#64748b" fontSize="14" fontWeight="600">
              {t('ทางเดิน', 'Walkway')}
            </text>

            {/* แถว 2 (ซ้าย → ขวา): 210, 209, 208 */}
            {renderSvgRoomRect('f2-ind-210', 30, 174, 110, 92, '210', undefined, true)}
            {renderSvgRoomRect('f2-ind-209', 148, 174, 110, 92, '209', undefined, true)}
            {renderSvgRoomRect('f2-ind-208', 266, 174, 110, 92, '208', undefined, true)}

            {/* แถว 3 (ซ้าย → ขวา): 213, 212, 211 */}
            {renderSvgRoomRect('f2-ind-213', 30, 274, 110, 92, '213', undefined, true)}
            {renderSvgRoomRect('f2-ind-212', 148, 274, 110, 92, '212', undefined, true)}
            {renderSvgRoomRect('f2-ind-211', 266, 274, 110, 92, '211', undefined, true)}

            {/* ช่องทางเดินระหว่างแถว 213–211 กับแถว 214–216 */}
            <text x="203" y="399" textAnchor="middle" fill="#64748b" fontSize="14" fontWeight="600">
              {t('ทางเดิน', 'Walkway')}
            </text>

            {/* ทางเดินแนวตั้ง (Walkway) */}
            <text
              x="408"
              y="290"
              textAnchor="middle"
              fill="#64748b"
              fontSize="14"
              fontWeight="600"
              transform="rotate(-90 408 290)"
            >
              Walkway
            </text>

            {/* แถว 4: ซ้าย 214, 215, 216 | Walkway | ขวา 217, 218 */}
            {renderSvgRoomRect('f2-ind-214', 30, 420, 100, 92, '214', undefined, true)}
            {renderSvgRoomRect('f2-ind-215', 138, 420, 100, 92, '215', undefined, true)}
            {renderSvgRoomRect('f2-ind-216', 246, 420, 100, 92, '216', undefined, true)}

            {renderSvgRoomRect('f2-ind-217', 432, 420, 95, 92, '217', undefined, true)}
            {renderSvgRoomRect('f2-ind-218', 535, 420, 95, 92, '218', undefined, true)}

            {/* ทางเดินแนวนอนด้านล่าง */}
            <text x="330" y="541" textAnchor="middle" fill="#64748b" fontSize="14" fontWeight="600">
              {t('ทางเดิน', 'Walkway')}
            </text>

            {/* แถว 5 (ล่างสุด ซ้าย → ขวา): 224, 223, 222, 221, 220, 219 */}
            {renderSvgRoomRect('f2-ind-224', 30, 560, 95, 100, '224', undefined, true)}
            {renderSvgRoomRect('f2-ind-223', 131, 560, 95, 100, '223', undefined, true)}
            {renderSvgRoomRect('f2-ind-222', 232, 560, 95, 100, '222', undefined, true)}
            {renderSvgRoomRect('f2-ind-221', 333, 560, 95, 100, '221', undefined, true)}
            {renderSvgRoomRect('f2-ind-220', 434, 560, 95, 100, '220', undefined, true)}
            {renderSvgRoomRect('f2-ind-219', 535, 560, 95, 100, '219', undefined, true)}
          </svg>
        </div>
      )}
    </div>
  );
};
