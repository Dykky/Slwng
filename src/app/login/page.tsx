"use client";

import { FormEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login gagal. Periksa kembali kredensial Anda.");
        setLoading(false);
        return;
      }

      router.push(nextPath.startsWith("/") ? nextPath : "/dashboard");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server. Periksa koneksi Anda.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
        >
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="email"
          className="block text-sm font-medium text-foreground mb-1.5"
        >
          Email Pengelola
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@pramuka.local"
          className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3.5 py-2 text-base text-foreground placeholder:text-stone-400 focus:border-brand focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="block text-sm font-medium text-foreground mb-1.5"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Masukkan password"
          className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3.5 py-2 text-base text-foreground placeholder:text-stone-400 focus:border-brand focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full min-h-[44px] rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
      >
        {loading ? "Memverifikasi..." : "Masuk ke Sistem"}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-dvh flex items-center justify-center px-4 py-8 bg-background">
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 sm:p-8 shadow-sm">
        <div className="mb-6 border-b border-border pb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Sistem Internal Gugus Depan
          </p>
          <h1 className="mt-1 text-2xl font-bold text-foreground">
            Buku Induk & Kas Pramuka
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Masuk menggunakan akun Owner atau Admin yang telah terdaftar.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="py-6 text-center text-sm text-muted">
              Memuat formulir login...
            </div>
          }
        >
          <LoginForm />
        </Suspense>

        <p className="mt-6 text-center text-xs text-muted">
          Tidak ada pendaftaran publik. Hubungi Owner/Pembina jika membutuhkan akses Admin.
        </p>
      </div>
    </main>
  );
}
