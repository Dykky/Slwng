"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { formatDateID } from "@/lib/format";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | "ADMIN";
  isActive: boolean;
  createdAt: string;
  _count?: {
    attendances: number;
    cashTransactions: number;
    expenses: number;
  };
}

export default function UsersManager({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form tambah Admin
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Modal edit Admin
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/users");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat daftar akun.");
      } else {
        setUsers(data.users || []);
      }
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchUsers();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  async function handleCreateAdmin(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFeedback(null);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal membuat akun Admin.");
      } else {
        setFeedback(`Akun Admin "${data.user.name}" berhasil dibuat.`);
        setName("");
        setEmail("");
        setPassword("");
        setShowAddForm(false);
        await fetchUsers();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  function openEditModal(u: UserRow) {
    setEditingUser(u);
    setEditName(u.name);
    setEditEmail(u.email);
    setEditPassword("");
    setError(null);
    setFeedback(null);
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          email: editEmail,
          password: editPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memperbarui akun.");
      } else {
        setFeedback(`Akun "${data.user.name}" berhasil diperbarui.`);
        setEditingUser(null);
        await fetchUsers();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(u: UserRow) {
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengubah status akun.");
      } else {
        setFeedback(
          `Akun "${u.name}" sekarang ${data.user.isActive ? "Aktif" : "Nonaktif"}.`
        );
        await fetchUsers();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    }
  }

  async function handleDeleteAdmin(u: UserRow) {
    if (
      !window.confirm(
        `Yakin ingin menghapus permanen akun Admin "${u.name}"? Jika sudah pernah menginput data, gunakan tombol Nonaktifkan.`
      )
    ) {
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menghapus akun.");
      } else {
        setFeedback(`Akun Admin "${u.name}" telah dihapus.`);
        await fetchUsers();
      }
    } catch {
      setError("Gagal terhubung ke server.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Kelola Akun Admin</h1>
          <p className="mt-1 text-sm text-muted">
            Khusus Owner: tambah, edit, nonaktifkan, atau hapus akun Admin pengelola.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAddForm((prev) => !prev);
            setError(null);
          }}
          className="inline-flex items-center justify-center min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover cursor-pointer"
        >
          {showAddForm ? "Tutup Form" : "Tambah Akun Admin"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900">
          {feedback}
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleCreateAdmin}
          className="rounded-xl border border-border bg-surface p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-foreground">Buat Akun Admin Baru</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="admin-name" className="block text-sm font-medium mb-1">
                Nama Lengkap
              </label>
              <input
                id="admin-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama Admin"
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-email" className="block text-sm font-medium mb-1">
                Email Login
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@pramuka.local"
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-password" className="block text-sm font-medium mb-1">
                Password Awal (min. 8 karakter)
              </label>
              <input
                id="admin-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-stone-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Menyimpan..." : "Simpan Admin"}
            </button>
          </div>
        </form>
      )}

      {/* Daftar Akun */}
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
          Memuat daftar akun pengelola...
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
          Belum ada akun pengelola terdaftar.
        </div>
      ) : (
        <div className="space-y-3">
          {users.map((u) => {
            const isSelf = u.id === currentUserId;
            const isOwner = u.role === "OWNER";
            return (
              <div
                key={u.id}
                className="rounded-xl border border-border bg-surface p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-bold text-foreground">{u.name}</p>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                        isOwner
                          ? "bg-amber-100 text-amber-900"
                          : "bg-stone-100 text-stone-800"
                      }`}
                    >
                      {isOwner ? "Owner" : "Admin"}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                        u.isActive
                          ? "bg-green-100 text-green-900"
                          : "bg-red-100 text-red-900"
                      }`}
                    >
                      {u.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                    {isSelf && (
                      <span className="rounded-md border border-brand/30 bg-green-50 px-2 py-0.5 text-xs font-semibold text-brand">
                        Akun Anda
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted">{u.email}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    Dibuat {formatDateID(u.createdAt)}
                    {u._count
                      ? ` · ${u._count.attendances} absensi · ${u._count.cashTransactions} kas · ${u._count.expenses} pengeluaran`
                      : ""}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(!isOwner || isSelf) && (
                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      className="min-h-[44px] rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground hover:bg-stone-100 cursor-pointer"
                    >
                      Edit
                    </button>
                  )}
                  {!isOwner && !isSelf && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u)}
                        className="min-h-[44px] rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground hover:bg-stone-100 cursor-pointer"
                      >
                        {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAdmin(u)}
                        className="min-h-[44px] rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-900 hover:bg-red-100 cursor-pointer"
                      >
                        Hapus
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Edit Akun */}
      {editingUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-xl border border-border bg-surface p-6 space-y-4 shadow-lg"
          >
            <h2 id="edit-user-title" className="text-lg font-bold text-foreground">
              Edit Akun: {editingUser.name}
            </h2>
            <div>
              <label htmlFor="edit-name" className="block text-sm font-medium mb-1">
                Nama Lengkap
              </label>
              <input
                id="edit-name"
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="edit-email" className="block text-sm font-medium mb-1">
                Email
              </label>
              <input
                id="edit-email"
                type="email"
                required
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="edit-password" className="block text-sm font-medium mb-1">
                Password Baru (kosongkan jika tidak diubah)
              </label>
              <input
                id="edit-password"
                type="password"
                minLength={8}
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-stone-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
