import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Mail,
  Moon,
  Navigation,
  Phone,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { VehicleType } from '../types';
import { VEHICLE_META, VehicleIcon } from './VehicleBadge';

function generateDemoOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export const LoginScreen: React.FC = () => {
  const { signIn, isDark, toggleDarkMode, pushToast } = useTrip();

  const [method, setMethod] = useState<'phone' | 'gmail'>('phone');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');

  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('bike');
  const [vehicleName, setVehicleName] = useState('');
  const [error, setError] = useState('');

  const switchMethod = (next: 'phone' | 'gmail') => {
    setMethod(next);
    setError('');
    setOtpSent(false);
    setOtpInput('');
  };

  const handleSendOtp = () => {
    setError('');
    if (!name.trim()) {
      setError('Enter your full name first.');
      return;
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    const code = generateDemoOtp();
    setGeneratedOtp(code);
    setOtpSent(true);
    setOtpInput('');
    pushToast(`Verification code sent: ${code} (demo mode)`, 'info');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Full name is required to continue.');
      return;
    }

    if (method === 'phone') {
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 10) {
        setError('Please enter a valid 10-digit mobile number.');
        return;
      }
      if (!otpSent) {
        handleSendOtp();
        return;
      }
      if (otpInput.trim() !== generatedOtp) {
        setError('Incorrect verification code. Enter the 6-digit code shown above.');
        return;
      }
      signIn({
        name: name.trim(),
        authMethod: 'phone',
        verified: true,
        phone: phone.trim(),
        email: email.trim() || undefined,
        emergencyContactName: emergencyName.trim() || undefined,
        emergencyContactPhone: emergencyPhone.trim() || undefined,
        defaultVehicleType: vehicleType,
        defaultVehicleName: vehicleName.trim() || undefined,
        signedInAt: new Date().toISOString(),
      });
      return;
    }

    // Gmail sign-in
    const cleanEmail = email.trim().toLowerCase();
    const isGmail = /^[a-z0-9._%+-]+@(gmail|googlemail)\.com$/i.test(cleanEmail);
    if (!isGmail) {
      setError('Please enter a valid Gmail address (ending with @gmail.com).');
      return;
    }

    signIn({
      name: name.trim(),
      authMethod: 'gmail',
      verified: true,
      email: cleanEmail,
      phone: phone.trim() || undefined,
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
      <header className="relative shrink-0 px-5 pt-safe pb-5 bg-gradient-to-br from-orange-500 via-orange-500 to-amber-600 text-white overflow-hidden">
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
            <div className="w-12 h-12 rounded-2xl bg-white text-orange-600 flex items-center justify-center shadow-lg">
              <Navigation className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight leading-none">RidePack</h1>
              <p className="text-[12px] text-orange-50 font-medium mt-1">
                Sign in required to access convoy maps
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="w-11 h-11 rounded-full bg-white/18 hover:bg-white/28 backdrop-blur-sm flex items-center justify-center transition cursor-pointer shrink-0 border border-white/25"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to night ride dark mode'}
          >
            {isDark ? <Sun className="w-4.5 h-4.5 text-amber-200" /> : <Moon className="w-4.5 h-4.5 text-white" />}
          </button>
        </div>

        {/* Mandatory Sign-in Method Switcher */}
        <div className="relative z-10 grid grid-cols-2 gap-1.5 bg-black/20 p-1 rounded-2xl mt-4">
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
      </header>

      {/* Scrollable Form */}
      <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto thin-scroll px-4 py-4 space-y-4">
          {/* Mandatory Account Card */}
          <section className="rp-card rounded-3xl p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                {method === 'phone' ? 'Phone Sign-In (Required)' : 'Gmail Sign-In (Required)'}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/12 text-orange-700 dark:text-orange-300">
                Mandatory
              </span>
            </div>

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

            {method === 'phone' ? (
              <>
                <div>
                  <label htmlFor="rp-phone" className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                    Mobile Number *
                  </label>
                  <div className="relative">
                    <Phone className="w-4.5 h-4.5 rp-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="rp-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (otpSent) setOtpSent(false);
                      }}
                      placeholder="+91 98450 00000"
                      autoComplete="tel"
                      className="w-full min-h-[50px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold font-mono-num focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>

                {otpSent && (
                  <div className="space-y-2.5 animate-fade-up pt-1">
                    <div className="rounded-2xl bg-emerald-500/12 border border-emerald-500/30 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verification Code Sent
                        </div>
                        <div className="text-[10px] rp-muted mt-0.5">
                          Demo OTP (connect SMS provider for live OTP)
                        </div>
                      </div>
                      <span className="font-mono-num text-base font-extrabold tracking-widest bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                        {generatedOtp}
                      </span>
                    </div>

                    <div>
                      <label htmlFor="rp-otp" className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                        Enter 6-Digit Code *
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4.5 h-4.5 rp-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="rp-otp"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="w-full min-h-[50px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border font-mono-num text-lg font-extrabold tracking-[0.28em] focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div>
                <label htmlFor="rp-gmail" className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                  Gmail Address *
                </label>
                <div className="relative">
                  <Mail className="w-4.5 h-4.5 rp-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="rp-gmail"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    autoComplete="email"
                    className="w-full min-h-[50px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <p className="text-[11px] rp-muted mt-1.5">
                  Must end with <strong>@gmail.com</strong>. (Real Google OAuth can be added via Firebase/Supabase.)
                </p>
              </div>
            )}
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
                    className={`min-h-[64px] rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition cursor-pointer active:scale-95 ${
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

        {/* Bottom Sticky CTA */}
        <div className="shrink-0 px-4 pt-3 pb-safe rp-card border-x-0 border-b-0 shadow-[0_-6px_24px_rgba(15,23,42,0.08)]">
          <button
            type="submit"
            className="min-h-[54px] w-full rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 cursor-pointer active:scale-[0.98] transition"
          >
            {method === 'phone' && !otpSent ? (
              <>
                Send Verification Code <ArrowRight className="w-5 h-5" />
              </>
            ) : method === 'phone' ? (
              <>
                Verify &amp; Start Fresh Setup <CheckCircle2 className="w-5 h-5" />
              </>
            ) : (
              <>
                Continue with Gmail <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
