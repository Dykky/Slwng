import { createClient } from '@supabase/supabase-js';

interface ApiRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}
interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}
interface ProfileRow {
  id: string;
  role: string;
  is_active: boolean;
}
interface StorageItem {
  name: string;
}

const OWNER_EMAIL = 'owner@lowbytes.id';
const BUCKET = 'member-photos';
const CONFIRM_TEXT = 'HAPUS SEMUA';
const ZERO_UUID = '00000000-0000-0000-0000-000000000000';

function reject(res: ApiResponse, code: string, status = 400): void {
  res.status(status).json({ error: code });
}

function getAdminClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function getBearerToken(req: ApiRequest): string | null {
  const raw = req.headers.authorization;
  const header = Array.isArray(raw) ? raw[0] : raw;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

async function clearBucket(supabase: NonNullable<ReturnType<typeof getAdminClient>>): Promise<number> {
  let removed = 0;
  for (;;) {
    const { data, error } = await supabase.storage.from(BUCKET).list('', { limit: 100 });
    if (error) throw error;
    const files = (data as StorageItem[]).map((item) => item.name).filter(Boolean);
    if (files.length === 0) break;
    const { error: rmErr } = await supabase.storage.from(BUCKET).remove(files);
    if (rmErr) throw rmErr;
    removed += files.length;
    if (files.length < 100) break;
  }
  return removed;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    reject(res, 'method_not_allowed', 405);
    return;
  }

  const supabase = getAdminClient();
  if (!supabase) {
    console.error('maintenance: kredensial server belum diatur.');
    reject(res, 'server_error', 500);
    return;
  }

  const token = getBearerToken(req);
  if (!token) {
    reject(res, 'forbidden', 401);
    return;
  }

  const { data: authData, error: authErr } = await supabase.auth.getUser(token);
  const caller = authData.user;
  if (authErr || !caller || caller.email?.toLowerCase() !== OWNER_EMAIL) {
    reject(res, 'forbidden', 403);
    return;
  }

  const { data: callerProfile, error: profErr } = await supabase
    .from('profiles')
    .select('id, role, is_active')
    .eq('id', caller.id)
    .maybeSingle<ProfileRow>();

  if (profErr || !callerProfile?.is_active || callerProfile.role !== 'admin') {
    reject(res, 'forbidden', 403);
    return;
  }

  const body = (typeof req.body === 'object' && req.body !== null ? req.body : {}) as { confirm?: unknown };
  if (typeof body.confirm !== 'string' || body.confirm.trim() !== CONFIRM_TEXT) {
    reject(res, 'invalid_confirm', 400);
    return;
  }

  try {
    const removedPhotos = await clearBucket(supabase);

    const { data: usersData, error: listUsersErr } = await supabase.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listUsersErr) throw listUsersErr;

    let removedUsers = 0;
    for (const u of usersData.users) {
      if (u.id === caller.id || u.email?.toLowerCase() === OWNER_EMAIL) continue;
      const { error: delUserErr } = await supabase.auth.admin.deleteUser(u.id);
      if (delUserErr) throw delUserErr;
      removedUsers += 1;
    }

    let auditCleared = false;
    const { error: rpcErr } = await supabase.rpc('owner_reset_data', { p_owner_id: caller.id });
    if (!rpcErr) {
      auditCleared = true;
    } else if (rpcErr.code === 'PGRST202' || rpcErr.message.includes('owner_reset_data')) {
      // Fallback bila fungsi owner_reset_data belum dipasang di Supabase SQL Editor.
      const att = await supabase.from('attendances').delete().neq('id', ZERO_UUID);
      if (att.error) throw att.error;
      const ev = await supabase.from('events').delete().neq('id', ZERO_UUID);
      if (ev.error) throw ev.error;
      const mem = await supabase.from('members').delete().neq('id', ZERO_UUID);
      if (mem.error) throw mem.error;
      const prof = await supabase.from('profiles').delete().neq('id', caller.id);
      if (prof.error) throw prof.error;
    } else {
      throw rpcErr;
    }

    res.status(200).json({
      ok: true,
      removedPhotos,
      removedUsers,
      auditCleared,
    });
  } catch (err) {
    console.error('maintenance destroy error', err);
    reject(res, 'server_error', 500);
  }
}
