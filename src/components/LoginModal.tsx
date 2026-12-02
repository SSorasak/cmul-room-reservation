import React, { useState } from 'react';
import { KeyRound, Loader2, LogIn, Mail, UserCheck, UserPlus, X } from 'lucide-react';
import type { UserProfile } from '../types/booking';
import { useLanguage } from '../lib/i18n';

interface LoginModalProps {
  demoUsers: UserProfile[];
  isSupabaseConfigured: boolean;
  onSelectDemoUser: (user: UserProfile) => void;
  onLogin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onRegister: (params: {
    email: string;
    fullName: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; info?: string }>;
  onGoogleLogin: () => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  demoUsers,
  isSupabaseConfigured,
  onSelectDemoUser,
  onLogin,
  onRegister,
  onGoogleLogin,
  onClose,
}) => {
  const { t } = useLanguage();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await onGoogleLogin();
      if (!res.ok) {
        setErrorMsg(res.error ?? t('ไม่สามารถเข้าสู่ระบบด้วย Google ได้', 'Unable to sign in with Google'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (mode === 'register') {
      if (!fullName.trim()) {
        setErrorMsg(t('กรุณากรอกชื่อ-นามสกุล', 'Please enter your full name'));
        return;
      }
      if (password.length < 6) {
        setErrorMsg(t('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร', 'Password must be at least 6 characters'));
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg(t('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน', 'Passwords do not match'));
        return;
      }
      setLoading(true);
      try {
        const res = await onRegister({
          email: email.trim(),
          fullName: fullName.trim(),
          password,
        });
        if (!res.ok) {
          setErrorMsg(res.error ?? t('ไม่สามารถสมัครสมาชิกได้', 'Registration failed'));
        } else if (res.info) {
          setInfoMsg(res.info);
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const res = await onLogin(email.trim(), password);
      if (!res.ok) {
        setErrorMsg(res.error ?? t('อีเมลหรือรหัสผ่านไม่ถูกต้อง', 'Invalid email or password'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {mode === 'login' ? t('เข้าสู่ระบบ', 'Sign In') : t('สมัครสมาชิกใหม่', 'Create Account')}
            </h3>
            <p className="text-xs text-slate-500">
              {t(
                'รองรับบัญชี Google และอีเมลทั่วไปทุกโดเมน (ไม่จำกัดเฉพาะ @cmu.ac.th)',
                'Supports Google accounts and any email domain (not limited to @cmu.ac.th)'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ปุ่มเข้าสู่ระบบ / สมัครสมาชิกด้วย Google */}
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGoogleClick()}
          className="mb-4 flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          {mode === 'login'
            ? t('เข้าสู่ระบบด้วยบัญชี Google', 'Sign in with Google')
            : t('สมัครสมาชิกด้วยบัญชี Google', 'Sign up with Google')}
        </button>

        <div className="relative mb-4 flex items-center justify-center">
          <div className="w-full border-t border-slate-200" />
          <span className="shrink-0 bg-white px-3 text-[11px] font-medium whitespace-nowrap text-slate-400">
            {t('หรือใช้อีเมลและรหัสผ่าน', 'Or continue with email & password')}
          </span>
          <div className="w-full border-t border-slate-200" />
        </div>

        {/* แท็บสลับ เข้าสู่ระบบ / สมัครสมาชิก */}
        <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
              mode === 'login'
                ? 'bg-white text-purple-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" /> {t('เข้าสู่ระบบ', 'Sign In')}
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
              mode === 'register'
                ? 'bg-white text-purple-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" /> {t('สมัครสมาชิก', 'Register')}
          </button>
        </div>

        {errorMsg && (
          <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            {infoMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t('ชื่อ-นามสกุล', 'Full Name')}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('เช่น สมชาย ใจดี', 'e.g. Somchai Jaidee')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {t('อีเมล', 'Email')}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@gmail.com"
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {t('รหัสผ่าน', 'Password')}{' '}
              {mode === 'register' && t('(อย่างน้อย 6 ตัวอักษร)', '(at least 6 characters)')}
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t('ยืนยันรหัสผ่าน', 'Confirm Password')}
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t('กรอกรหัสผ่านอีกครั้ง', 'Re-enter your password')}
                  className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-purple-800 py-2.5 text-sm font-semibold text-white hover:bg-purple-900 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login'
              ? t('เข้าสู่ระบบ', 'Sign In')
              : t('สมัครสมาชิกและเข้าสู่ระบบ', 'Register & Sign In')}
          </button>
        </form>

        {!isSupabaseConfigured && (
          <div className="mt-5 border-t border-slate-200 pt-4">
            <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-600">
              <span className="flex items-center gap-1.5">
                <UserCheck className="h-4 w-4 text-emerald-700" />
                {t('สลับบัญชีทดสอบด่วน (รหัสผ่าน: 123456)', 'Quick Switch Demo Account (Password: 123456)')}
              </span>
            </div>
            <div className="space-y-1.5">
              {demoUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSelectDemoUser(u)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{u.fullName}</div>
                    <div className="text-[11px] text-slate-500">{u.email}</div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {u.role === 'admin'
                      ? 'Admin'
                      : u.isTrueProject
                        ? t('โครงการ True-CMU', 'True-CMU Project')
                        : t('ผู้ใช้ทั่วไป', 'General User')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
