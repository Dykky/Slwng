// Kode error dari database / API -> pesan untuk pengguna.
const MESSAGES: Record<string, string> = {
  forbidden: 'Anda tidak punya izin untuk tindakan ini.',
  event_not_found: 'Kegiatan tidak ditemukan.',
  member_not_found: 'Anggota tidak ditemukan.',
  member_not_active: 'Anggota belum aktif atau sedang ditangguhkan.',
  outside_window: 'Saat ini di luar jam kegiatan.',
  location_required: 'Lokasi perangkat dibutuhkan. Izinkan akses lokasi lalu coba lagi.',
  location_denied: 'Izin lokasi ditolak oleh browser. Aktifkan izin lokasi di pengaturan situs lalu coba lagi.',
  location_timeout: 'Deteksi lokasi GPS memakan waktu terlalu lama. Pastikan GPS aktif lalu coba lagi.',
  location_unavailable: 'Lokasi perangkat tidak tersedia saat ini. Pastikan GPS atau layanan lokasi aktif.',
  location_unsupported: 'Browser ini tidak mendukung deteksi lokasi.',
  low_accuracy: 'Akurasi GPS terlalu rendah (lebih dari 100 m). Pindah ke area terbuka lalu coba lagi.',
  outside_radius: 'Perangkat Anda berada di luar radius kegiatan.',
  already_recorded: 'Anggota ini sudah tercatat hadir.',
  reason_required: 'Alasan wajib diisi.',
  invalid_transition: 'Perubahan status ini tidak diperbolehkan.',
  invalid_name: 'Nama harus 2–100 karakter.',
  invalid_phone: 'Nomor HP tidak valid.',
  invalid_birth_place: 'Tempat lahir harus 2–100 karakter.',
  invalid_birth_date: 'Tanggal lahir tidak valid.',
  invalid_photo: 'Foto tidak valid. Gunakan foto wajah dalam format gambar.',
  captcha_failed: 'Verifikasi CAPTCHA gagal. Muat ulang halaman lalu coba lagi.',
  phone_exists: 'Nomor HP ini sudah terdaftar.',
  invalid_email: 'Format email tidak valid.',
  weak_password: 'Kata sandi minimal 8 karakter.',
  email_exists: 'Email ini sudah digunakan oleh akun lain.',
  cannot_modify_owner: 'Akun owner utama tidak dapat diubah dari menu ini.',
  admin_account_not_found: 'Akun administrator untuk anggota ini tidak ditemukan.',
  invalid_request: 'Permintaan tidak valid.',
};

export function errorMessage(error: unknown): string {
  const { code, message } = (typeof error === 'object' && error !== null ? error : {}) as {
    code?: unknown;
    message?: unknown;
  };
  if (code === '23514') return 'Data tidak valid. Periksa waktu, koordinat, dan radius.';
  return (typeof message === 'string' ? MESSAGES[message] : undefined) ?? 'Terjadi kesalahan. Coba lagi.';
}
