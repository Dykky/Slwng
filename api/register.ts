import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

interface ApiRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}
interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}
interface RegisterBody {
  fullName?: unknown;
  phone?: unknown;
  birthPlace?: unknown;
  birthDate?: unknown;
  photo?: unknown;
  turnstileToken?: unknown;
}

const BUCKET = 'member-photos';
const MAX_PHOTO_BYTES = 500 * 1024;
const PHOTO_PREFIX = 'data:image/jpeg;base64,';

function reject(res: ApiResponse, code: string, status = 400): void {
  res.status(status).json({ error: code });
}

function getAdminClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function normalizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  const digits = value.replace(/\D/g, '');
  return digits.startsWith('62') ? `0${digits.slice(2)}` : digits;
}

function parseBirthDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    return null;
  }
  const today = new Date().toISOString().slice(0, 10);
  if (trimmed < '1920-01-01' || trimmed > today) return null;
  return trimmed;
}

function decodePhoto(value: unknown): Buffer | null {
  if (typeof value !== 'string' || !value.startsWith(PHOTO_PREFIX)) return null;
  if (value.length > MAX_PHOTO_BYTES * 1.4) return null;
  const buffer = Buffer.from(value.slice(PHOTO_PREFIX.length), 'base64');
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  return isJpeg && buffer.length >= 1024 && buffer.length <= MAX_PHOTO_BYTES ? buffer : null;
}

async function verifyTurnstile(token: unknown, secret: string, req: ApiRequest): Promise<boolean> {
  if (typeof token !== 'string' || !token) return false;
  const body = new URLSearchParams({ secret, response: token });
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim();
  if (ip) body.set('remoteip', ip);
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    return ((await response.json()) as { success?: boolean }).success === true;
  } catch {
    return false;
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    reject(res, 'method_not_allowed', 405);
    return;
  }

  const body: RegisterBody = typeof req.body === 'object' && req.body !== null ? req.body : {};
  const name = typeof body.fullName === 'string' ? body.fullName.trim().replace(/\s+/g, ' ') : '';
  const digits = normalizePhone(body.phone);
  const birthPlace = typeof body.birthPlace === 'string' ? body.birthPlace.trim().replace(/\s+/g, ' ') : '';
  const birthDate = parseBirthDate(body.birthDate);
  const buffer = decodePhoto(body.photo);

  if (name.length < 2 || name.length > 100) return reject(res, 'invalid_name');
  if (!/^[0-9]{8,15}$/.test(digits)) return reject(res, 'invalid_phone');
  if (birthPlace.length < 2 || birthPlace.length > 100) return reject(res, 'invalid_birth_place');
  if (!birthDate) return reject(res, 'invalid_birth_date');
  if (!buffer) return reject(res, 'invalid_photo');

  const turnstileSecret = process.env.TURNSTILE_SECRET;
  if (turnstileSecret && !(await verifyTurnstile(body.turnstileToken, turnstileSecret, req))) {
    return reject(res, 'captcha_failed');
  }

  const supabase = getAdminClient();
  if (!supabase) {
    console.error('register: cridential belum diatur.');
    return reject(res, 'server_error', 500);
  }

  const path = `${randomUUID()}.jpg`;
  const upload = await supabase.storage.from(BUCKET).upload(path, buffer, { contentType: 'image/jpeg', upsert: false });
  if (upload.error) {
    console.error('register: upload gagal', upload.error);
    return reject(res, 'server_error', 500);
  }

  const insert = await supabase
    .from('members')
    .insert({ full_name: name, phone: digits, birth_place: birthPlace, birth_date: birthDate, photo_path: path });
  if (insert.error) {
    await supabase.storage.from(BUCKET).remove([path]);
    if (insert.error.code === '23505') return reject(res, 'phone_exists', 409);
    console.error('register: insert gagal', insert.error);
    return reject(res, 'server_error', 500);
  }

  res.status(201).json({ ok: true });
}
