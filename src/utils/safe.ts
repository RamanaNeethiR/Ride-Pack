export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getInviteUrl(joinCode: string): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin;
    // Use real deployed HTTPS origin; on localhost/capacitor provide clean fallback
    if (origin.startsWith('http://') || origin.startsWith('https://')) {
      return `${origin}/?join=${encodeURIComponent(joinCode)}`;
    }
  }
  return `https://github.com/RamanaNeethiR/Ride-Pack/releases/latest?join=${encodeURIComponent(joinCode)}`;
}

export function formatTelUri(phone: string): string | null {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (cleaned.replace(/\D/g, '').length < 6) return null;
  return `tel:${cleaned}`;
}

export function formatSmsUri(phone: string, body: string): string | null {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (cleaned.replace(/\D/g, '').length < 6) return null;
  return `sms:${cleaned}?body=${encodeURIComponent(body)}`;
}

/**
 * Generates a unique 8-character group ride invite code like "MOTO-7K4P".
 */
export function generateMotoCode(prefix = 'MOTO'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}
