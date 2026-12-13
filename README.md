# Absensi Anggota

Petugas mencatat kehadiran anggota (anggota tidak membawa HP).
React 19 + TypeScript + Vite, Vercel Functions, Supabase (Postgres, Auth, Storage).

## Persyaratan
Node.js `^20.19`, `^22.13`, atau `>=24` (cek dengan `node -v`).

## Setup
1. Buat proyek Supabase, jalankan `supabase-schema.sql` di SQL Editor.
2. Authentication: buat user admin, **matikan sign-up publik**, lalu jalankan
   `insert into public.profiles ...` (bagian 8 di file SQL).
3. `copy .env.example .env` (Windows) / `cp .env.example .env`, lalu isi:
   - `VITE_SUPABASE_URL`
   - **satu** dari `VITE_SUPABASE_PUBLISHABLE_KEY` (sb_publishable_...) atau `VITE_SUPABASE_ANON_KEY`
4. `npm install`, lalu `npm run dev`. Untuk menguji pendaftaran (`/api/register`) pakai `vercel dev`
   dan isi juga `SUPABASE_SECRET_KEY` (sb_secret_...) atau `SUPABASE_SERVICE_ROLE_KEY`.
5. Deploy ke Vercel; isi variabel yang sama di Environment Variables.
   Kunci secret/service_role **tidak boleh** berawalan `VITE_`.

Jika konfigurasi salah, halaman menampilkan pesan yang menjelaskan variabel mana yang bermasalah.

## Perintah
| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run typecheck` | Cek tipe TypeScript |
| `npm run lint` | ESLint (typed linting) |
| `npm run build` | Typecheck + build produksi |

## Struktur
```
├─ supabase-schema.sql      skema, RLS, RPC, audit, storage
├─ api/register.ts          pendaftaran publik (server)
├─ src/
│  ├─ main.tsx · App.tsx
│  ├─ types.ts              tipe domain
│  ├─ lib/                  env, supabase, api (satu-satunya pemanggil Supabase),
│  │                        geo, image, format, messages, useSignedUrls
│  ├─ context/              auth-context.ts, AuthProvider.tsx
│  ├─ components/           Layout, ProtectedRoute, Sheet, Turnstile
│  └─ pages/                Register, Login, Events, EventRoster, Members, Audit
├─ eslint.config.js · tsconfig*.json · vite.config.ts · vercel.json
```
