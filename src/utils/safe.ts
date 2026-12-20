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
