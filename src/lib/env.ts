// Validasi konfigurasi Supabase. Fungsi murni (tanpa import.meta) agar mudah diuji.
export interface SupabaseConfig {
  url: string;
  key: string;
}

export type EnvResult = { ok: true; config: SupabaseConfig } | { ok: false; problems: string[] };

type RawEnv = Record<string, string | undefined>;

function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}

function jwtRole(token: string): string | null {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const role = (JSON.parse(json) as { role?: unknown }).role;
    return typeof role === 'string' ? role : null;
  } catch {
    return null;
  }
}

/** Kunci frontend: publishable key (baru) atau anon key (legacy). Publishable diutamakan. */
export function parseSupabaseEnv(raw: RawEnv): EnvResult {
  const problems: string[] = [];
  const url = raw.VITE_SUPABASE_URL?.trim() ?? '';
  const key = raw.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || raw.VITE_SUPABASE_ANON_KEY?.trim() || '';

  if (!url) problems.push('VITE_SUPABASE_URL belum diisi.');
  else if (!isHttpUrl(url)) problems.push('VITE_SUPABASE_URL harus URL lengkap, contoh https://abcd.supabase.co.');

  if (!key) {
    problems.push('Isi VITE_SUPABASE_PUBLISHABLE_KEY atau VITE_SUPABASE_ANON_KEY.');
  } else if (key.startsWith('sb_secret_') || jwtRole(key) === 'service_role') {
    problems.push('Kunci rahasia (secret / service_role) tidak boleh dipakai di frontend. Pakai publishable key atau anon key.');
  }

  return problems.length > 0 ? { ok: false, problems } : { ok: true, config: { url, key } };
}
