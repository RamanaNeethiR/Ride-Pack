import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  Moon,
  Navigation,
  Phone,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import {
  fetchAuthProviderStatus,
  isCloudSyncConfigured,
  normalizePhoneE164,
  resolveMagicLinkSession,
  sendAuthOtp,
  startGoogleOAuth,
  verifyAuthOtp,
} from '../services/supabase';
import { useTrip } from '../store/TripContext';
import type { VehicleType } from '../types';
import { MemberAvatar, RIDER_EMOJIS, resizeImageToAvatar } from './AvatarPickerModal';
import { VEHICLE_META, VehicleIcon } from './VehicleBadge';

function generateDemoOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export const LoginScreen: React.FC = () => {
  const { signIn, isDark, toggleDarkMode, pushToast } = useTrip();
  const isLiveAuth = isCloudSyncConfigured();

  // Step 1: Verify identity FIRST; Step 2: Rider profile & optional photo/emoji
  const [step, setStep] = useState<1 | 2>(1);
  const [method, setMethod] = useState<'phone' | 'gmail'>('gmail');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [providers, setProviders] = useState<{ email: boolean; phone: boolean; google: boolean } | null>(null);
  const [linkEmailForPhone, setLinkEmailForPhone] = useState('');

  useEffect(() => {
    if (!isLiveAuth) return;
    fetchAuthProviderStatus()
      .then((status) => {
        if (status) setProviders(status);
      })
      .catch(() => {});
  }, [isLiveAuth]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

  // Handle free Supabase Magic Link & Google OAuth redirects
  useEffect(() => {
    if (!isLiveAuth) return;
    let cancelled = false;
    resolveMagicLinkSession()
      .then((verified) => {
        if (cancelled || !verified) return;
        if (verified.email) {
          setMethod('gmail');
          setEmail(verified.email);
        } else if (verified.phone) {
          setMethod('phone');
          setPhone(verified.phone);
        }
        if (verified.fullName) setName(verified.fullName);
        if (verified.avatarUrl) {
          setAvatarPhoto(verified.avatarUrl);
          setAvatarEmoji(undefined);
        }
        setIsVerified(true);
        setStep(2);
        pushToast(
          verified.fullName
            ? `Signed in with Google as ${verified.fullName}!`
            : 'Account verified via sign-in link!',
          'success'
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isLiveAuth, pushToast]);

  // Step 2 profile details
  const [name, setName] = useState('');
  const [avatarPhoto, setAvatarPhoto] = useState<string | undefined>(undefined);
  const [avatarEmoji, setAvatarEmoji] = useState<string | undefined>('🏍️');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('bike');
  const [vehicleName, setVehicleName] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const switchMethod = (next: 'phone' | 'gmail') => {
    setMethod(next);
    setError('');
    setOtpSent(false);
    setOtpInput('');
    setGeneratedOtp('');
    setIsVerified(false);
    setResendCooldown(0);
  };

  const handleSendCode = async () => {
    setError('');
    if (method === 'phone') {
      if (phone.replace(/\D/g, '').length < 10) {
        setError('Please enter a valid 10-digit mobile number.');
        return;
      }
    } else {
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError('Please enter a valid email address (e.g., yourname@gmail.com).');
        return;
      }
    }

    if (isLiveAuth) {
      // Free mode fallback: when cellular SMS gateway isn't enabled in Supabase,
      // send the real verification email to the rider's linked email while keeping their phone number!
      const useFreeEmailForPhone = method === 'phone' && providers && !providers.phone;
      if (useFreeEmailForPhone) {
        const cleanLinkEmail = linkEmailForPhone.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanLinkEmail)) {
          setError('Please enter your email address above to receive your free sign-in link.');
          return;
        }
      }
      const targetEmail = useFreeEmailForPhone
        ? linkEmailForPhone.trim().toLowerCase()
        : email.trim().toLowerCase();

      setBusy(true);
      const res = await sendAuthOtp(
        method === 'phone' && !useFreeEmailForPhone
          ? { phone: normalizePhoneE164(phone) }
          : { email: targetEmail }
      );
      setBusy(false);
      if (!res.ok) {
        setError(res.error || 'Could not send verification code. Check your Supabase Auth provider setup.');
        return;
      }
      if (useFreeEmailForPhone) {
        setEmail(targetEmail);
      }
      setGeneratedOtp('');
      setOtpSent(true);
      setOtpInput('');
      setResendCooldown(30);
      pushToast(
        method === 'phone' && !useFreeEmailForPhone
          ? `OTP sent via SMS to ${normalizePhoneE164(phone)}`
          : `Free sign-in link sent to ${targetEmail}`,
        'success'
      );
      return;
    }

    // Local/dev fallback when no SMS/Email provider keys are configured
    const code = generateDemoOtp();
    setGeneratedOtp(code);
    setOtpSent(true);
    setOtpInput('');
    setResendCooldown(15);
    pushToast(`Local preview code: ${code} (connect Supabase Auth for real SMS/Email)`, 'info');
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    if (!otpSent) {
      await handleSendCode();
      return;
    }
    const cleanToken = otpInput.trim();
    if (cleanToken.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    if (isLiveAuth) {
      const verifyViaEmail = method === 'gmail' || (providers && !providers.phone);
      setBusy(true);
      const res = await verifyAuthOtp({
        ...(verifyViaEmail
          ? { email: (linkEmailForPhone || email).trim().toLowerCase() }
          : { phone: normalizePhoneE164(phone) }),
        token: cleanToken,
      });
      setBusy(false);
      if (!res.ok) {
        setError(res.error || 'Invalid or expired verification code.');
        return;
      }
    } else if (cleanToken !== generatedOtp) {
      setError('Incorrect 6-digit code. Please enter the preview code shown above.');
      return;
    }

    setIsVerified(true);
    setStep(2);
    pushToast(
      method === 'phone' ? 'Phone number verified!' : 'Gmail account verified!',
      'success'
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resized = await resizeImageToAvatar(file);
      setAvatarPhoto(resized);
      setAvatarEmoji(undefined);
      pushToast('Photo added!', 'success');
    } catch {
      pushToast('Could not read that image file', 'warning');
    }
    e.target.value = '';
  };

  const handleFinishProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isVerified) {
      setStep(1);
      setError('Please verify your phone number or Gmail first.');
      return;
    }
    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }

    signIn({
      name: name.trim(),
      authMethod: method,
      verified: true,
      phone: method === 'phone' ? phone.trim() : phone.trim() || undefined,
      email: method === 'gmail' ? email.trim().toLowerCase() : email.trim() || undefined,
      avatarPhoto,
      avatarEmoji,
      emergencyContactName: emergencyName.trim() || undefined,
      emergencyContactPhone: emergencyPhone.trim() || undefined,
      defaultVehicleType: vehicleType,
      defaultVehicleName: vehicleName.trim() || undefined,
      signedInAt: new Date().toISOString(),
    });
  };

  return (
    <div className="h-full flex flex-col rp-surface">
      {/* Top Hero Header */}
      <header className="relative shrink-0 px-5 pt-safe pb-4 bg-gradient-to-br from-orange-500 via-orange-500 to-amber-600 text-white overflow-hidden">
        <svg
          viewBox="0 0 400 160"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-18 pointer-events-none"
          aria-hidden="true"
        >
          <circle cx="345" cy="24" r="70" fill="white" fillOpacity="0.45" />
          <path d="M0 130 Q110 70 220 112 T400 84 L400 160 L0 160 Z" fill="black" fillOpacity="0.22" />
          <line x1="0" y1="138" x2="400" y2="138" stroke="white" strokeWidth="2.5" strokeDasharray="12 9" strokeOpacity="0.6" />
        </svg>

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white text-orange-600 flex items-center justify-center shadow-lg">
              <Navigation className="w-5.5 h-5.5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight leading-none">RidePack</h1>
              <p className="text-[11px] text-orange-50 font-semibold mt-1">
                Step {step} of 2 • {step === 1 ? 'Verify Account First' : 'Your Rider Profile'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="w-10 h-10 rounded-full bg-white/18 hover:bg-white/28 backdrop-blur-sm flex items-center justify-center transition cursor-pointer shrink-0 border border-white/25"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to night ride dark mode'}
          >
            {isDark ? <Sun className="w-4.5 h-4.5 text-amber-200" /> : <Moon className="w-4.5 h-4.5 text-white" />}
          </button>
        </div>

        {/* 2-Step Progress Indicator */}
        <div className="relative z-10 grid grid-cols-2 gap-2 mt-3.5">
          <div className="h-1.5 rounded-full bg-white" />
          <div className={`h-1.5 rounded-full transition-all ${step === 2 ? 'bg-white' : 'bg-white/35'}`} />
        </div>

        {step === 1 && (
          <div className="relative z-10 grid grid-cols-2 gap-1.5 bg-black/20 p-1 rounded-2xl mt-3.5">
            <button
              type="button"
              onClick={() => switchMethod('phone')}
              className={`min-h-[42px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                method === 'phone' ? 'bg-white text-slate-900 shadow-sm' : 'text-white/90 hover:bg-white/10'
              }`}
            >
              <Phone className="w-4 h-4" /> Phone Number
            </button>
            <button
              type="button"
              onClick={() => switchMethod('gmail')}
              className={`min-h-[42px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                method === 'gmail' ? 'bg-white text-slate-900 shadow-sm' : 'text-white/90 hover:bg-white/10'
              }`}
            >
              <Mail className="w-4 h-4" /> Gmail Account
            </button>
          </div>
        )}
      </header>

      {step === 1 ? (
        /* STEP 1: Verify Identity FIRST before showing profile setup */
        <form onSubmit={handleVerify} noValidate className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto thin-scroll px-4 py-5 space-y-4">
            <section className="rp-card rounded-3xl p-4 space-y-3.5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  {method === 'phone' ? 'Verify Mobile Number' : 'Verify Gmail Account'}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/12 text-orange-700 dark:text-orange-300">
                  Required
                </span>
              </div>

              <p className="text-xs rp-muted leading-relaxed">
                {method === 'phone' && isLiveAuth && providers && !providers.phone
                  ? 'Enter your mobile number (saved for Call & SOS) and verify free via your Gmail account or Google Sign-In.'
                  : `First verify your ${method === 'phone' ? 'phone number' : 'Gmail address'}. After verification, you'll set up your name, optional photo or emoji, and vehicle details.`}
              </p>

              {/* One-tap Free Google Account Sign-In */}
              {isLiveAuth && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setError('');
                      if (providers && !providers.google) {
                        setError('To enable one-tap Google login: open Supabase → Authentication → Sign In / Providers → Google and paste your free Google Cloud OAuth Client ID & Secret.');
                        return;
                      }
                      const res = startGoogleOAuth();
                      if (!res.ok && res.error) setError(res.error);
                    }}
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 text-sm font-extrabold flex items-center justify-center gap-2.5 shadow-sm cursor-pointer active:scale-[0.98] transition"
                  >
                    <svg className="w-4.5 h-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Continue with Google (Free)
                  </button>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider rp-muted">
                    <span className="h-px flex-1 rp-border border-t" />
                    <span>or verify with {method === 'phone' ? 'phone' : 'email'}</span>
                    <span className="h-px flex-1 rp-border border-t" />
                  </div>
                </div>
              )}

              {method === 'phone' ? (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="rp-verify-phone" className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                      Mobile Number *
                    </label>
                    <div className="relative">
                      <Phone className="w-4.5 h-4.5 rp-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="rp-verify-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (otpSent) setOtpSent(false);
                        }}
                        placeholder="+91 98450 00000"
                        autoComplete="tel"
                        className="w-full min-h-[52px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold font-mono-num focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>
                  </div>
                  {isLiveAuth && providers && !providers.phone && (
                    <div>
                      <label htmlFor="rp-link-gmail" className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                        Gmail for Free Verification *
                      </label>
                      <div className="relative">
                        <Mail className="w-4.5 h-4.5 rp-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="rp-link-gmail"
                          type="email"
                          value={linkEmailForPhone}
                          onChange={(e) => {
                            setLinkEmailForPhone(e.target.value);
                            if (otpSent) setOtpSent(false);
                          }}
                          placeholder="yourname@gmail.com"
                          autoComplete="email"
                          className="w-full min-h-[52px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                      </div>
                      <p className="text-[10px] rp-muted mt-1 leading-snug">
                        Cellular SMS costs per text. Verify free via Gmail while keeping your mobile number for Call &amp; SOS.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label htmlFor="rp-verify-gmail" className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                    Gmail Address *
                  </label>
                  <div className="relative">
                    <Mail className="w-4.5 h-4.5 rp-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="rp-verify-gmail"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (otpSent) setOtpSent(false);
                      }}
                      placeholder="yourname@gmail.com"
                      autoComplete="email"
                      className="w-full min-h-[52px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>
              )}

              {otpSent && (
                <div className="space-y-3 animate-fade-up pt-1">
                  {isLiveAuth ? (
                    <div className="rounded-2xl bg-emerald-500/12 border border-emerald-500/30 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          {method === 'phone' && (!providers || providers.phone) ? 'SMS OTP Sent' : 'Check Your Gmail'}
                        </div>
                        <div className="text-[11px] rp-muted mt-0.5 leading-snug">
                          {method === 'phone' && (!providers || providers.phone)
                            ? `Check messages on ${normalizePhoneE164(phone)}`
                            : `Tap the free sign-in link sent to ${(method === 'phone' ? linkEmailForPhone : email).trim().toLowerCase()} (or enter the 6-digit code below if SMTP OTP is enabled).`}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy || resendCooldown > 0}
                        onClick={handleSendCode}
                        className="shrink-0 text-[11px] font-bold text-orange-500 disabled:rp-muted cursor-pointer disabled:cursor-not-allowed"
                      >
                        {resendCooldown > 0 ? `Resend ${resendCooldown}s` : 'Resend'}
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-emerald-500/12 border border-emerald-500/30 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Local Preview Code
                        </div>
                        <div className="text-[10px] rp-muted mt-0.5">
                          No SMS/Email backend connected — add Supabase Auth keys for real network delivery
                        </div>
                      </div>
                      <span className="font-mono-num text-base font-extrabold tracking-widest bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                        {generatedOtp}
                      </span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="rp-otp" className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                      {isLiveAuth && method === 'gmail'
                        ? 'Or Enter 6-Digit Code (if SMTP OTP enabled)'
                        : 'Enter 6-Digit Verification Code *'}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4.5 h-4.5 rp-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="rp-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full min-h-[52px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border font-mono-num text-xl font-extrabold tracking-[0.28em] focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>
                  </div>
                </div>
              )}
            </section>

            {error && (
              <div className="rounded-2xl bg-red-500/12 border border-red-500/35 px-3.5 py-2.5 text-xs font-bold text-red-600 dark:text-red-400">
                {error}
              </div>
            )}
          </div>

          <div className="shrink-0 px-4 pt-3 pb-safe rp-card border-x-0 border-b-0 shadow-[0_-6px_24px_rgba(15,23,42,0.08)]">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[54px] w-full rounded-2xl bg-orange-500 hover:bg-orange-600 disabled:opacity-65 text-white text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 cursor-pointer active:scale-[0.98] transition"
            >
              {busy ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {!otpSent ? 'Sending OTP…' : 'Verifying…'}
                </>
              ) : !otpSent ? (
                <>
                  {isLiveAuth && (method === 'gmail' || (providers && !providers.phone))
                    ? 'Send Free Sign-In Link'
                    : 'Send Verification Code'}{' '}
                  <ArrowRight className="w-5 h-5" />
                </>
              ) : (
                <>
                  Verify &amp; Continue <CheckCircle2 className="w-5 h-5" />
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        /* STEP 2: Profile details + Optional Photo Upload or Emoji picker */
        <form onSubmit={handleFinishProfile} noValidate className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto thin-scroll px-4 py-4 space-y-4">
            {/* Verified Identity Pill */}
            <div className="rounded-2xl bg-emerald-500/12 border border-emerald-500/30 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="text-xs min-w-0">
                  <div className="font-bold text-emerald-700 dark:text-emerald-300">
                    Verified via {method === 'phone' ? 'Phone' : 'Gmail'}
                  </div>
                  <div className="text-[11px] rp-muted truncate font-mono-num">
                    {method === 'phone' ? phone : email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-[11px] font-bold rp-secondary flex items-center gap-0.5 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Change
              </button>
            </div>

            {/* Optional Photo or Emoji Avatar Card */}
            <section className="rp-card rounded-3xl p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider rp-muted">
                  Photo or Emoji (Optional)
                </span>
                <span className="text-[10px] font-semibold rp-muted">Shown on map &amp; crew</span>
              </div>

              <div className="flex items-center gap-3.5">
                <MemberAvatar
                  member={{
                    name: name || 'You',
                    avatarInitials: (name || 'RP').slice(0, 2).toUpperCase(),
                    avatarColor: '#f97316',
                    avatarPhoto,
                    avatarEmoji,
                  }}
                  sizeClass="w-16 h-16"
                  textClass="text-lg"
                />
                <div className="flex-1 space-y-1.5">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="min-h-[44px] w-full px-3 rounded-xl rp-subtle border rp-border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:border-orange-400 transition"
                  >
                    <Camera className="w-4 h-4 text-orange-500" />
                    {avatarPhoto ? 'Change Photo' : 'Upload Photo'}
                  </button>
                </div>
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {RIDER_EMOJIS.slice(0, 10).map((em) => {
                  const selected = avatarEmoji === em && !avatarPhoto;
                  return (
                    <button
                      type="button"
                      key={em}
                      onClick={() => {
                        setAvatarEmoji(em);
                        setAvatarPhoto(undefined);
                      }}
                      className={`shrink-0 w-11 h-11 rounded-xl text-xl flex items-center justify-center border transition cursor-pointer ${
                        selected
                          ? 'border-orange-500 bg-orange-500/15 scale-105'
                          : 'rp-border rp-subtle'
                      }`}
                    >
                      {em}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Name */}
            <section className="rp-card rounded-3xl p-4 space-y-3 shadow-sm">
              <div>
                <label htmlFor="rp-name" className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4.5 h-4.5 rp-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="rp-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Ramana"
                    autoComplete="name"
                    className="w-full min-h-[50px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>
            </section>

            {/* Default Vehicle */}
            <section className="rp-card rounded-3xl p-4 space-y-3 shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider rp-muted">
                Your Default Vehicle
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {(['bike', 'car', 'suv'] as VehicleType[]).map((type) => {
                  const active = vehicleType === type;
                  const meta = VEHICLE_META[type];
                  return (
                    <button
                      type="button"
                      key={type}
                      onClick={() => setVehicleType(type)}
                      className={`min-h-[62px] rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition cursor-pointer active:scale-95 ${
                        active
                          ? 'border-orange-500 bg-orange-500/10 dark:bg-orange-500/18'
                          : 'rp-border rp-subtle opacity-75'
                      }`}
                    >
                      <div className={active ? meta.textColor : 'rp-muted'}>
                        <VehicleIcon type={type} className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold">{meta.label}</span>
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={vehicleName}
                onChange={(e) => setVehicleName(e.target.value)}
                placeholder={
                  vehicleType === 'bike'
                    ? 'Model (optional), e.g., Himalayan'
                    : vehicleType === 'suv'
                      ? 'Model (optional), e.g., Thar'
                      : 'Model (optional), e.g., Swift'
                }
                className="w-full min-h-[48px] px-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </section>

            {/* Emergency Contact */}
            <section className="rp-card rounded-3xl p-4 space-y-2.5 shadow-sm">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span className="text-[11px] font-bold uppercase tracking-wider rp-muted">
                  Emergency Contact (Optional)
                </span>
              </div>
              <input
                type="text"
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                placeholder="Contact name (e.g., Dad / Friend)"
                className="w-full min-h-[48px] px-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <input
                type="tel"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                placeholder="Emergency phone number"
                className="w-full min-h-[48px] px-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold font-mono-num focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </section>

            {error && (
              <div className="rounded-2xl bg-red-500/12 border border-red-500/35 px-3.5 py-2.5 text-xs font-bold text-red-600 dark:text-red-400">
                {error}
              </div>
            )}
          </div>

          <div className="shrink-0 px-4 pt-3 pb-safe rp-card border-x-0 border-b-0 shadow-[0_-6px_24px_rgba(15,23,42,0.08)]">
            <button
              type="submit"
              className="min-h-[54px] w-full rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 cursor-pointer active:scale-[0.98] transition"
            >
              Start Fresh Trip Setup <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
