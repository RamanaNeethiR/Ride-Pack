import React, { useState } from 'react';
import {
  ArrowRight,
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

export const LoginScreen: React.FC = () => {
  const { signIn, isDark, toggleDarkMode } = useTrip();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('bike');
  const [vehicleName, setVehicleName] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      setError('Please enter a valid mobile number.');
      return;
    }
    signIn({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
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
                Group convoy &amp; road-trip companion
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

        <p className="relative z-10 text-xs text-orange-50/95 mt-4 leading-relaxed">
          Sign in with your rider profile so your pack sees who you are on the map, crew list, and expense splits.
        </p>
      </header>

      {/* Scrollable Form */}
      <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto thin-scroll px-4 py-4 space-y-4">
          {/* Basic Details */}
          <section className="rp-card rounded-3xl p-4 space-y-3 shadow-sm">
            <div className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              Your Rider Profile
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
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98450 00000"
                  autoComplete="tel"
                  className="w-full min-h-[50px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold font-mono-num focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="rp-email" className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                Email (Optional)
              </label>
              <div className="relative">
                <Mail className="w-4.5 h-4.5 rp-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="rp-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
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

            <div>
              <label htmlFor="rp-vehicle" className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                Vehicle Model (Optional)
              </label>
              <input
                id="rp-vehicle"
                type="text"
                value={vehicleName}
                onChange={(e) => setVehicleName(e.target.value)}
                placeholder={
                  vehicleType === 'bike'
                    ? 'e.g., Royal Enfield Himalayan'
                    : vehicleType === 'suv'
                      ? 'e.g., Mahindra Thar'
                      : 'e.g., Maruti Swift'
                }
                className="w-full min-h-[48px] px-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </section>

          {/* Emergency Contact */}
          <section className="rp-card rounded-3xl p-4 space-y-3 shadow-sm">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span className="text-[11px] font-bold uppercase tracking-wider rp-muted">
                Emergency Contact (Optional)
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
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
            </div>
          </section>

          {error && (
            <div className="rounded-2xl bg-red-500/12 border border-red-500/35 px-3.5 py-2.5 text-xs font-bold text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <p className="text-[11px] rp-muted text-center pb-2 leading-relaxed">
            Your details stay saved offline on this device so RidePack works even in highway dead zones.
          </p>
        </div>

        {/* Bottom Sticky CTA */}
        <div className="shrink-0 px-4 pt-3 pb-safe rp-card border-x-0 border-b-0 shadow-[0_-6px_24px_rgba(15,23,42,0.08)]">
          <button
            type="submit"
            className="min-h-[54px] w-full rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 cursor-pointer active:scale-[0.98] transition"
          >
            Continue &amp; Start Fresh Setup <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
};
