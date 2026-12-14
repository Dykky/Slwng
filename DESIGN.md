# DESIGN.md — Sistem Manajemen Kehadiran & Kas Pramuka

## Identitas Produk
Aplikasi operasional internal untuk pembina dan pengelola gugus depan Pramuka: mencatat presensi latihan di lapangan (via HP) dan merekap arus kas organisasi (via laptop/HP).

## Arah Visual & Dials
- **ENERGY:** 2 (Terstruktur, tegas, fungsional untuk kerja lapangan)
- **RHYTHM:** 2 (Hierarki jelas antara ringkasan saldo/kehadiran, aksi cepat lapangan, dan tabel rekap)
- **MOTION:** 1 (Transisi hover/focus/active singkat dan fungsional, tanpa animasi loop)

## Palet Warna (WCAG AA)
- **Canvas:** `#FAF8F5` (Warm Parchment, nyaman dibaca di luar ruangan)
- **Surface:** `#FFFFFF` dengan border `#E5DFD5`
- **Teks Utama:** `#1C1917` (Deep Charcoal)
- **Teks Sekunder:** `#57534E` (Warm Stone)
- **Warna Utama (Brand):** `#2D4F38` (Scout Forest Pine) — tombol utama, navigasi aktif, header identitas
- **Aksen:** `#B45309` (Scout Ochre/Amber) — penekanan aksi penting & indikator khusus secara selektif
- **Status Semantik (selalu berpasangan dengan teks/ikon):**
  - Hadir / Kas Masuk: `#166534` di atas `#DCFCE7`
  - Izin: `#1E40AF` di atas `#DBEAFE`
  - Sakit: `#92400E` di atas `#FEF3C7`
  - Alfa / Pengeluaran: `#991B1B` di atas `#FEE2E2`

## Tipografi
- **Sans:** `Plus Jakarta Sans` — keterbacaan tinggi untuk nama anggota, tabel, dan tombol di layar kecil
- **Angka Keuangan & Tanggal:** `tabular-nums` agar nominal Rupiah rata kanan dengan rapi

## Prinsip Responsif Lapangan
- Target sentuh minimal `44px x 44px` pada tombol presensi (`Hadir`, `Izin`, `Sakit`, `Alfa`) dan input kas cepat.
- Navigasi desktop menggunakan sidebar kiri; navigasi mobile menggunakan bottom bar ringkas untuk 4 menu utama + drawer/menu untuk fitur lainnya agar tidak ada scroll horizontal.
