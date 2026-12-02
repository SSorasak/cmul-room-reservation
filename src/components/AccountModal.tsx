import React, { useState } from 'react';
import { Loader2, LogOut, UserCog, X } from 'lucide-react';
import type { UserProfile } from '../types/booking';
import { useLanguage } from '../lib/i18n';

interface AccountModalProps {
  user: UserProfile;
  onSaveName: (fullName: string) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => void;
  onClose: () => void;
}

// หน้าจัดการบัญชีของผู้ใช้ที่ล็อกอินแล้ว (เปลี่ยนชื่อที่แสดง)
export const AccountModal: React.FC<AccountModalProps> = ({ user, onSaveName, onLogout, onClose }) => {
  const { t } = useLanguage();
  const [fullName, setFullName] = useState(user.fullName);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const trimmed = fullName.trim();
  const unchanged = trimmed === user.fullName.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trimmed.length < 2) {
      setErrorMsg(t('กรุณากรอกชื่ออย่างน้อย 2 ตัวอักษร', 'Name must be at least 2 characters'));
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await onSaveName(trimmed);
      if (!res.ok) {
        setErrorMsg(res.error ?? t('ไม่สามารถบันทึกชื่อได้', 'Unable to save name'));
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-800">
              <UserCog className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">{t('จัดการบัญชี', 'Account Settings')}</h3>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('ปิด', 'Close')}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5 text-[11px] font-semibold">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
            {user.role === 'admin' ? t('ผู้ดูแลระบบ', 'Admin') : t('ผู้ใช้งานทั่วไป', 'User')}
          </span>
          {user.isTrueProject && (
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-800">
              {t('สิทธิ์โครงการ True-CMU', 'True-CMU Access')}
            </span>
          )}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div>
            <label htmlFor="account-fullname" className="mb-1 block text-xs font-semibold text-slate-700">
              {t('ชื่อ–นามสกุลที่แสดง', 'Display Name')}
            </label>
            <input
              id="account-fullname"
              type="text"
              value={fullName}
              maxLength={80}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-purple-700 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={saving || unchanged}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-purple-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-900 disabled:bg-slate-300"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('บันทึกชื่อ', 'Save Name')}
          </button>
        </form>

        <button
          type="button"
          onClick={onLogout}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
        >
          <LogOut className="h-4 w-4" /> {t('ออกจากระบบ', 'Sign Out')}
        </button>
      </div>
    </div>
  );
};
