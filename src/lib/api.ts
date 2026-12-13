// Satu-satunya tempat yang memanggil Supabase / API. Halaman hanya memakai fungsi di sini.
import type { PostgrestError } from '@supabase/supabase-js';
import type {
  AuditLog,
  EventDetail,
  EventSummary,
  GeoPoint,
  Member,
  MemberAdminInfo,
  MemberStatus,
  NewEvent,
  Profile,
  RegisterInput,
  ReviewStatus,
  RosterRow,
} from '../types';
import { supabase } from './supabase';

interface DbResponse {
  data: unknown;
  error: PostgrestError | null;
}

function unwrap<T>(response: DbResponse): T {
  if (response.error) throw response.error;
  return response.data as T;
}

function check(response: DbResponse): void {
  if (response.error) throw response.error;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  return unwrap<Profile | null>(
    await supabase.from('profiles').select('id, full_name, role, is_active').eq('id', userId).maybeSingle(),
  );
}

export async function listEvents(): Promise<EventSummary[]> {
  return unwrap<EventSummary[]>(
    await supabase
      .from('events')
      .select('id, title, location_name, starts_at, ends_at')
      .order('starts_at', { ascending: false }),
  );
}

export async function getEvent(id: string): Promise<EventDetail> {
  return unwrap<EventDetail>(await supabase.from('events').select('*').eq('id', id).single());
}

export async function createEvent(input: NewEvent): Promise<void> {
  check(await supabase.from('events').insert(input));
}

export async function getRoster(eventId: string): Promise<RosterRow[]> {
  return unwrap<RosterRow[]>(await supabase.rpc('event_roster', { p_event_id: eventId }));
}

export async function recordAttendance(
  eventId: string,
  memberId: string,
  position: GeoPoint | null,
): Promise<void> {
  check(
    await supabase.rpc('record_attendance', {
      p_event_id: eventId,
      p_member_id: memberId,
      p_lat: position?.lat ?? null,
      p_lng: position?.lng ?? null,
      p_accuracy: position?.accuracy ?? null,
      p_method: 'manual',
    }),
  );
}

export async function correctAttendance(
  eventId: string,
  memberId: string,
  present: boolean,
  reason: string,
): Promise<void> {
  check(
    await supabase.rpc('correct_attendance', {
      p_event_id: eventId,
      p_member_id: memberId,
      p_present: present,
      p_reason: reason,
    }),
  );
}

export async function listMembers(status: MemberStatus): Promise<Member[]> {
  return unwrap<Member[]>(
    await supabase
      .from('members')
      .select('id, member_no, full_name, phone, birth_place, birth_date, photo_path, status_reason, created_at')
      .eq('status', status)
      .order('created_at', { ascending: true }),
  );
}

export async function setMemberStatus(
  memberId: string,
  status: ReviewStatus,
  reason?: string,
): Promise<void> {
  check(
    await supabase.rpc('set_member_status', {
      p_member_id: memberId,
      p_status: status,
      p_reason: reason ?? null,
    }),
  );
}

export async function listAuditLogs(): Promise<{ logs: AuditLog[]; names: Record<string, string> }> {
  const [logs, profiles] = await Promise.all([
    supabase.from('audit_logs').select('*').order('at', { ascending: false }).limit(200),
    supabase.from('profiles').select('id, full_name'),
  ]);
  const names: Record<string, string> = {};
  for (const profile of unwrap<Pick<Profile, 'id' | 'full_name'>[]>(profiles)) {
    names[profile.id] = profile.full_name;
  }
  return { logs: unwrap<AuditLog[]>(logs), names };
}

export async function signPhotoUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await supabase.storage.from('member-photos').createSignedUrls(paths, 3600);
  if (error) throw error;
  const urls: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
  }
  return urls;
}

export async function registerMember(input: RegisterInput): Promise<void> {
  const response = await fetch('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? 'server_error');
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('forbidden');
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function listMemberAdminMap(): Promise<Record<string, MemberAdminInfo>> {
  const response = await fetch('/api/member-admin', {
    headers: await authHeaders(),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? 'server_error');
  }
  const data = (await response.json()) as { items?: Record<string, MemberAdminInfo> };
  return data.items ?? {};
}

export async function promoteMemberToAdmin(input: {
  memberId: string;
  email: string;
  password: string;
}): Promise<MemberAdminInfo> {
  const response = await fetch('/api/member-admin', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ action: 'promote', ...input }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? 'server_error');
  }
  const data = (await response.json()) as { item: MemberAdminInfo };
  return data.item;
}

export async function demoteMemberAdmin(memberId: string): Promise<MemberAdminInfo> {
  const response = await fetch('/api/member-admin', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ action: 'demote', memberId }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? 'server_error');
  }
  const data = (await response.json()) as { item: MemberAdminInfo };
  return data.item;
}
