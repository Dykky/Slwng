const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const dateOnly = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' });
const time = new Intl.DateTimeFormat('id-ID', { timeStyle: 'short' });

export const formatDateTime = (iso: string): string => dateTime.format(new Date(iso));
export const formatTime = (iso: string): string => time.format(new Date(iso));

export function formatTTL(birthPlace: string | null, birthDate: string | null): string | null {
  const place = birthPlace?.trim() || null;
  let formattedDate: string | null = null;
  if (birthDate && /^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    formattedDate = dateOnly.format(new Date(`${birthDate}T00:00:00`));
  }
  if (place && formattedDate) return `${place}, ${formattedDate}`;
  return place ?? formattedDate;
}

export type EventState = 'upcoming' | 'open' | 'closed';

export const STATE_LABEL: Record<EventState, string> = {
  upcoming: 'Belum mulai',
  open: 'Berlangsung',
  closed: 'Selesai',
};

export function eventState(event: { starts_at: string; ends_at: string }, now = Date.now()): EventState {
  if (now < new Date(event.starts_at).getTime()) return 'upcoming';
  if (now > new Date(event.ends_at).getTime()) return 'closed';
  return 'open';
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return (parts[0] ?? '').slice(0, 2).toUpperCase();
  return `${(parts[0] ?? '')[0] ?? ''}${(parts[parts.length - 1] ?? '')[0] ?? ''}`.toUpperCase();
}

export const OWNER_EMAIL = 'owner@lowbytes.id';

export function isOwnerEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === OWNER_EMAIL;
}
