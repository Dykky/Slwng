import { createClient, type User } from '@supabase/supabase-js';

interface ApiRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}
interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}
interface ActionBody {
  action?: unknown;
  memberId?: unknown;
  email?: unknown;
  password?: unknown;
}
interface ProfileRow {
  id: string;
  role: string;
  is_active: boolean;
}
interface MemberRow {
  id: string;
  full_name: string;
  status: string;
}

const OWNER_EMAIL = 'owner@lowbytes.id';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function memberIdFromMeta(user: User): string | null {
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const id = meta?.member_id;
  return typeof id === 'string' && UUID_RE.test(id) ? id : null;
}

async function listAllAuthUsers(supabase: NonNullable<ReturnType<typeof getAdminClient>>): Promise<User[]> {
  const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  return data.users;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'POST') {
    reject(res, 'method_not_allowed', 405);
    return;
  }

  const supabase = getAdminClient();
  if (!supabase) {
    console.error('member-admin: kredensial server belum diatur.');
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

  if (req.method === 'GET') {
    try {
      const [users, profilesRes] = await Promise.all([
        listAllAuthUsers(supabase),
        supabase.from('profiles').select('id, role, is_active'),
      ]);
      if (profilesRes.error) throw profilesRes.error;

      const profileMap = new Map<string, ProfileRow>();
      for (const p of profilesRes.data as ProfileRow[]) {
        profileMap.set(p.id, p);
      }

      const items: Record<string, { email: string; isAdmin: boolean; isActive: boolean }> = {};
      for (const u of users) {
        const memberId = memberIdFromMeta(u);
        if (!memberId) continue;
        const p = profileMap.get(u.id);
        items[memberId] = {
          email: u.email ?? '',
          isAdmin: p?.role === 'admin' && Boolean(p.is_active),
          isActive: Boolean(p?.is_active),
        };
      }

      res.status(200).json({ items });
    } catch (err) {
      console.error('member-admin GET error', err);
      reject(res, 'server_error', 500);
    }
    return;
  }

  const body: ActionBody = typeof req.body === 'object' && req.body !== null ? req.body : {};
  const action = body.action === 'promote' || body.action === 'demote' ? body.action : null;
  const memberId = typeof body.memberId === 'string' ? body.memberId.trim() : '';

  if (!action || !UUID_RE.test(memberId)) {
    reject(res, 'invalid_request', 400);
    return;
  }

  const { data: member, error: memberErr } = await supabase
    .from('members')
    .select('id, full_name, status')
    .eq('id', memberId)
    .maybeSingle<MemberRow>();

  if (memberErr) {
    console.error('member-admin member lookup error', memberErr);
    reject(res, 'server_error', 500);
    return;
  }
  if (!member) {
    reject(res, 'member_not_found', 404);
    return;
  }

  try {
    const users = await listAllAuthUsers(supabase);
    const linkedUser = users.find((u) => memberIdFromMeta(u) === memberId);

    if (action === 'promote') {
      if (member.status !== 'active') {
        reject(res, 'member_not_active', 400);
        return;
      }

      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (linkedUser) {
        if (linkedUser.id === caller.id || linkedUser.email?.toLowerCase() === OWNER_EMAIL) {
          reject(res, 'cannot_modify_owner', 400);
          return;
        }
        if (email && !EMAIL_RE.test(email)) {
          reject(res, 'invalid_email', 400);
          return;
        }
        if (email === OWNER_EMAIL) {
          reject(res, 'cannot_modify_owner', 400);
          return;
        }
        if (password && password.length < 8) {
          reject(res, 'weak_password', 400);
          return;
        }

        const updatePayload: {
          ban_duration: string;
          email?: string;
          email_confirm?: boolean;
          password?: string;
          user_metadata: Record<string, unknown>;
        } = {
          ban_duration: 'none',
          user_metadata: { ...(linkedUser.user_metadata ?? {}), member_id: memberId },
        };
        if (email && email !== linkedUser.email?.toLowerCase()) {
          if (users.some((u) => u.id !== linkedUser.id && u.email?.toLowerCase() === email)) {
            reject(res, 'email_exists', 409);
            return;
          }
          updatePayload.email = email;
          updatePayload.email_confirm = true;
        }
        if (password) updatePayload.password = password;

        const { data: updated, error: updateErr } = await supabase.auth.admin.updateUserById(
          linkedUser.id,
          updatePayload,
        );
        if (updateErr) {
          console.error('member-admin updateUser error', updateErr);
          reject(res, 'server_error', 500);
          return;
        }

        const { error: upsertErr } = await supabase.from('profiles').upsert({
          id: linkedUser.id,
          full_name: member.full_name,
          role: 'admin',
          is_active: true,
        });
        if (upsertErr) {
          console.error('member-admin upsert profile error', upsertErr);
          reject(res, 'server_error', 500);
          return;
        }

        res.status(200).json({
          ok: true,
          item: { email: updated.user.email ?? linkedUser.email ?? '', isAdmin: true, isActive: true },
        });
        return;
      }

      if (!EMAIL_RE.test(email)) {
        reject(res, 'invalid_email', 400);
        return;
      }
      if (email === OWNER_EMAIL) {
        reject(res, 'cannot_modify_owner', 400);
        return;
      }
      if (password.length < 8) {
        reject(res, 'weak_password', 400);
        return;
      }
      if (users.some((u) => u.email?.toLowerCase() === email)) {
        reject(res, 'email_exists', 409);
        return;
      }

      const { data: created, error: createErr } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { member_id: memberId },
      });
      if (createErr || !created.user) {
        console.error('member-admin createUser error', createErr);
        reject(res, 'server_error', 500);
        return;
      }

      const { error: profileErr } = await supabase.from('profiles').upsert({
        id: created.user.id,
        full_name: member.full_name,
        role: 'admin',
        is_active: true,
      });
      if (profileErr) {
        await supabase.auth.admin.deleteUser(created.user.id);
        console.error('member-admin insert profile error', profileErr);
        reject(res, 'server_error', 500);
        return;
      }

      res.status(201).json({
        ok: true,
        item: { email: created.user.email ?? email, isAdmin: true, isActive: true },
      });
      return;
    }

    // action === 'demote'
    if (!linkedUser) {
      reject(res, 'admin_account_not_found', 404);
      return;
    }
    if (linkedUser.id === caller.id || linkedUser.email?.toLowerCase() === OWNER_EMAIL) {
      reject(res, 'cannot_modify_owner', 400);
      return;
    }

    const { error: profileErr } = await supabase
      .from('profiles')
      .update({ role: 'petugas', is_active: false })
      .eq('id', linkedUser.id);
    if (profileErr) {
      console.error('member-admin demote profile error', profileErr);
      reject(res, 'server_error', 500);
      return;
    }

    const { error: banErr } = await supabase.auth.admin.updateUserById(linkedUser.id, {
      ban_duration: '876000h',
    });
    if (banErr) {
      console.error('member-admin banUser error', banErr);
      reject(res, 'server_error', 500);
      return;
    }

    res.status(200).json({
      ok: true,
      item: { email: linkedUser.email ?? '', isAdmin: false, isActive: false },
    });
  } catch (err) {
    console.error('member-admin POST error', err);
    reject(res, 'server_error', 500);
  }
}
