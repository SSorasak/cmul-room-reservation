import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { LibraryMode } from '../types/booking';

export type Lang = 'th' | 'en';

const STORAGE_KEY = 'cmul_lang';

const TH_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
] as const;

const EN_SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MODE_LABELS_BILINGUAL: Record<LibraryMode, { th: string; en: string }> = {
  term_open: {
    th: 'เปิดภาคการศึกษา',
    en: 'Regular Term',
  },
  term_break: {
    th: 'ปิดภาคการศึกษา',
    en: 'Term Break',
  },
  exam_24h: {
    th: 'เปิดบริการ 24 ชม. (ช่วงสอบ)',
    en: '24-Hour Exam Period',
  },
  holiday: {
    th: 'วันหยุดนักขัตฤกษ์ (ปิดบริการ)',
    en: 'Public Holiday (Closed)',
  },
};

export interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  t: (thText: string, enText: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLang(): Lang {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'th' || saved === 'en') {
        return saved;
      }
    }
  } catch {
    // กรณีเบราว์เซอร์บล็อก localStorage ให้ใช้ภาษาไทยเป็นค่าเริ่มต้น
  }
  return 'th';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readInitialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        window.localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // ข้ามการบันทึกหากไม่สามารถเข้าถึง localStorage ได้
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'th' ? 'en' : 'th');
  }, [lang, setLang]);

  const t = useCallback(
    (thText: string, enText: string) => (lang === 'th' ? thText : enText),
    [lang]
  );

  // อัปเดตแอตทริบิวต์ lang ของเอกสารให้ตรงกับภาษาที่เลือก
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({ lang, setLang, toggleLang, t }),
    [lang, setLang, toggleLang, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}

/**
 * แปลงวันที่ 'YYYY-MM-DD' เป็นรูปแบบสั้นพร้อมชื่อเดือนย่อ เช่น '2 ธ.ค.' (TH) หรือ '2 Dec' (EN)
 */
export function formatDateShort(dateStr: string, lang: Lang): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return dateStr;
  }
  const [, month, day] = parts;
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return dateStr;
  }
  const monthText = lang === 'th' ? TH_SHORT_MONTHS[month - 1] : EN_SHORT_MONTHS[month - 1];
  return `${day} ${monthText}`;
}

/**
 * แปลงวันที่ 'YYYY-MM-DD' เป็นรูปแบบเต็มพร้อมชื่อเดือนย่อและปี พ.ศ./ค.ศ. เช่น '2 ธ.ค. 2569' (TH) หรือ '2 Dec 2026' (EN)
 */
export function formatDateFull(dateStr: string, lang: Lang): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return dateStr;
  }
  const [year, month, day] = parts;
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return dateStr;
  }
  const monthText = lang === 'th' ? TH_SHORT_MONTHS[month - 1] : EN_SHORT_MONTHS[month - 1];
  const displayYear = lang === 'th' ? year + 543 : year;
  return `${day} ${monthText} ${displayYear}`;
}

/**
 * คืนค่าชื่อโหมดเวลาทำการหอสมุดตามภาษาที่เลือก
 */
export function getModeLabel(mode: LibraryMode, lang: Lang): string {
  return MODE_LABELS_BILINGUAL[mode][lang];
}
