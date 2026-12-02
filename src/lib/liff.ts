import liff from '@line/liff';

const liffId = import.meta.env.VITE_LIFF_ID as string | undefined;

export interface LiffState {
  isConfigured: boolean;
  isInClient: boolean;
  isLoggedIn: boolean;
  lineUserId?: string;
  displayName?: string;
}

export async function initLiffSafe(): Promise<LiffState> {
  if (!liffId) {
    return { isConfigured: false, isInClient: false, isLoggedIn: false };
  }

  try {
    await liff.init({ liffId });
    const isInClient = liff.isInClient();
    const isLoggedIn = liff.isLoggedIn();

    if (isLoggedIn) {
      const profile = await liff.getProfile();
      return {
        isConfigured: true,
        isInClient,
        isLoggedIn: true,
        lineUserId: profile.userId,
        displayName: profile.displayName,
      };
    }

    return { isConfigured: true, isInClient, isLoggedIn: false };
  } catch {
    // ทำงานต่อบนเว็บเบราว์เซอร์ปกติหากไม่ได้เปิดผ่าน LINE
    return { isConfigured: Boolean(liffId), isInClient: false, isLoggedIn: false };
  }
}

/**
 * สร้างลิงก์สำหรับเชิญเพื่อนเข้าร่วมกลุ่ม (ใช้ลิงก์ LIFF เมื่อตั้งค่า VITE_LIFF_ID แล้ว)
 */
export function getInviteShareUrl(inviteCode: string): string {
  return liffId
    ? `https://liff.line.me/${liffId}?join=${inviteCode}`
    : `${window.location.origin}${window.location.pathname}?join=${inviteCode}`;
}

export async function shareGroupInviteViaLine(params: {
  roomName: string;
  reserveDate: string;
  timeLabel: string;
  inviteCode: string;
  currentMembers: number;
  minMembers: number;
}): Promise<'shared' | 'copied'> {
  // หากตั้งค่า LIFF ID แล้ว ให้ใช้ลิงก์ liff.line.me เพื่อให้เพื่อนกดเปิดเต็มจอในแอป LINE ได้ทันที
  const joinUrl = getInviteShareUrl(params.inviteCode);
  const text = [
    `[CMUL จองห้องค้นคว้ากลุ่ม]`,
    `ห้อง: ${params.roomName}`,
    `วันที่: ${params.reserveDate} เวลา ${params.timeLabel}`,
    `สถานะ: ยืนยันแล้ว ${params.currentMembers}/${params.minMembers} คน`,
    `กดลิงก์เพื่อยืนยันร่วมห้อง: ${joinUrl}`,
    `(รหัสเชิญ: ${params.inviteCode})`,
  ].join('\n');

  try {
    if (liffId && liff.isApiAvailable('shareTargetPicker')) {
      await liff.shareTargetPicker([{ type: 'text', text }]);
      return 'shared';
    }
  } catch {
    // fallback ไปคัดลอกลิงก์แทน
  }

  if (navigator.clipboard) {
    await navigator.clipboard.writeText(joinUrl);
  }
  return 'copied';
}

export async function sendBookingReceiptToLineChat(params: {
  roomName: string;
  reserveDate: string;
  timeLabel: string;
  virtualKeyToken: string;
}): Promise<boolean> {
  try {
    if (liffId && liff.isInClient()) {
      await liff.sendMessages([
        {
          type: 'text',
          text: `จองห้องสำเร็จ!\nห้อง: ${params.roomName}\nวันที่: ${params.reserveDate}\nเวลา: ${params.timeLabel}\nVirtual Key: ${params.virtualKeyToken}`,
        },
      ]);
      return true;
    }
  } catch {
    // ไม่บล็อกการทำงานหากไม่ได้อยู่ใน LINE WebView
  }
  return false;
}
