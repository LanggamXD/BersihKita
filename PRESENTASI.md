# Panduan Presentasi Kode BersihKita

Panduan ini disusun dengan bahasa yang sederhana untuk membantu tim menjelaskan cara kerja aplikasi web **BersihKita** di depan dosen, termasuk bagi anggota tim yang baru mengenal HTML, CSS, dan JavaScript.

---

## 1. Gambaran Besar & Arsitektur Multi-Page HTML

BersihKita adalah aplikasi web *mobile-first* tanpa framework tambahan (hanya HTML, CSS, dan JavaScript murni). Setiap layar aplikasi dibuat sebagai file `.html` tersendiri agar strukturnya rapi, mudah dibaca, dan mudah dibagikan antar anggota tim.

```text
BersihKita/
├── index.html          -> Layar 1: Splash Screen di root (otomatis ke pages/login.html)
├── pages/
│   ├── login.html      -> Layar 2: Halaman Masuk
│   ├── daftar.html     -> Layar 3: Halaman Daftar Akun
│   ├── beranda.html    -> Layar 4: Beranda Utama + Bottom Nav
│   ├── lapor.html      -> Layar 5: Formulir Buat Laporan
│   ├── sukses.html     -> Layar 6: Konfirmasi Laporan Berhasil Dikirim
│   ├── riwayat.html    -> Layar 7: Riwayat Laporan + Filter Tab + Bottom Nav
│   ├── notifikasi.html -> Layar 8a: Daftar Notifikasi + Bottom Nav
│   └── profil.html     -> Layar 8b: Profil Pengguna & Tombol Keluar + Bottom Nav
├── vercel.json         -> Pengaturan security headers untuk deploy Vercel
├── css/
│   ├── tokens.css      -> Pusat variabel warna, font, dan ukuran frame
│   └── style.css       -> Pengaturan tata letak Flexbox dan gaya komponen
├── js/
│   └── app.js          -> Logika lintas halaman, localStorage, upload, dan filter
└── assets/
    ├── icons/          -> Ikon email dan gembok (SVG ringan)
    └── images/         -> Logo daun BersihKita dan gambar banner beranda
```

---

## 2. Cara Kerja HTML & Navigasi Antar-Halaman

- Semua halaman dibungkus dalam `<main class="app-frame">` agar tampil seperti layar HP `402px × 874px` di laptop, namun memenuhi layar penuh saat dibuka di smartphone.
- Perpindahan antar halaman menggunakan tautan HTML biasa (`<a href="./beranda.html">`, `<a href="./lapor.html">`, dll.) maupun pengalihan JavaScript (`window.location.href`) setelah form berhasil dikirim.
- Pada 4 halaman utama (`beranda.html`, `riwayat.html`, `notifikasi.html`, `profil.html`), terdapat **Bottom Navigation Bar** (`<nav class="bottom-nav">`) dengan `<a href="...">`, dan tab halaman yang sedang dibuka diberi kelas `.is-active`.

---

## 3. Cara Kerja CSS Variables, Flexbox, dan Frame `402px × 874px`

### a. CSS Variables (`css/tokens.css`)
`tokens.css` berfungsi seperti "kamus warna dan font". Jika ingin mengubah warna hijau utama `#126B32`, cukup ubah `--color-primary` di `tokens.css`, maka seluruh tombol, header, dan ikon di ke-9 file HTML otomatis ikut berubah. Seluruh permukaan terang memakai putih lembut non-`#FFFFFF` (`#F9FDFA`, `#F6FAF7`) agar nyaman di mata.

### b. Frame Mobile `402px × 874px` (`css/style.css`)
- **Di laptop/desktop (`@media (min-width: 481px)`):** `.app-frame` berukuran tepat `402px × 874px` di tengah layar dengan sudut membulat dan bayangan tipis, sama persis dengan ukuran artboard Figma.
- **Di HP (`<= 480px`):** `.app-frame` melebar penuh (`100%` × `100dvh`) layaknya aplikasi native tanpa scroll horizontal.

### c. Tata Letak dengan Flexbox
Aplikasi ini tidak memakai `position: absolute` mentah dari ekspor Figma. Elemen disusun memakai **Flexbox** (`display: flex; flex-direction: column;`) agar rapi, fleksibel, dan mudah dijelaskan.

---

## 4. Peran `localStorage` & Cara Kerja JavaScript (`js/app.js`)

Karena berpindah file `.html` akan memuat ulang (*reload*) halaman browser, data sementara tidak bisa hanya disimpan di variabel JS biasa—kita menyimpannya di **`localStorage`** browser:

1. **Sesi Pengguna (`bersihkita_user`):**
   - Saat login di `login.html`, username disimpan ke `localStorage` lalu halaman berpindah ke `beranda.html`.
   - Saat `beranda.html` dan `profil.html` dibuka, JS membaca `localStorage` untuk menampilkan sapaan `"Halo, [username]"` dan info akun. Saat tombol **Keluar** diklik, data `bersihkita_user` dihapus dan kembali ke `login.html`.

2. **Data Laporan (`bersihkita_reports`):**
   - Fungsi `getReports()` membaca daftar laporan dari `localStorage` (jika masih kosong, otomatis diisi 3 laporan contoh bawaan).
   - Di `lapor.html`, upload foto divalidasi (harus gambar, maks 5 MB) lalu diperkecil otomatis memakai `<canvas>` (lebar maks `500px`, JPEG `0.7`) agar ringan disimpan di `localStorage`.
   - Saat **Kirim Laporan** diklik, objek laporan baru (`status: 'diproses'`) dimasukkan ke paling atas (`unshift`), disimpan lewat `saveReports()`, lalu berpindah ke `sukses.html`.

3. **Filter Tab Riwayat (`forEach` + `if / else`):**
   - Saat `riwayat.html` dibuka, `getReports()` merender semua laporan menjadi kartu dengan atribut `data-status="diproses"` atau `data-status="selesai"`.
   - Saat tab **Semua**, **Diproses**, atau **Selesai** diklik, JS memakai perulangan `forEach` dan `if / else` untuk menampilkan kartu yang statusnya cocok dan menyembunyikan sisanya.

4. **Satu File `js/app.js` untuk Semua Halaman:**
   - Setiap fungsi inisialisasi (`initLoginPage`, `initReportPage`, `initHistoryPage`, dll.) selalu mengecek keberadaan elemen HTML terlebih dahulu (`if (!form) return;`) sehingga tidak pernah menimbulkan error di console saat dipakai bersama di ke-9 file HTML.

---

## 5. Skrip Demo 2 Menit di Depan Dosen

1. **Splash & Autentikasi (0:00 – 0:40):**
   - Buka `index.html` → biarkan 2 detik otomatis masuk ke `login.html`.
   - Tunjukkan validasi error jika **Masuk** diklik kosong, buka `daftar.html` sebentar lalu kembali ke `login.html`, kemudian isi username (misal `andi`) & password lalu klik **Masuk**.
2. **Beranda & Buat Laporan (0:40 – 1:15):**
   - Di `beranda.html`, tunjukkan sapaan `"Halo, andi"` terbawa dari `localStorage` dan 2 menu utama.
   - Klik **Buat Laporan** (`lapor.html`) → pilih foto (tunjukkan preview), ketik deskripsi (tunjukkan counter `0/200`), klik kotak peta untuk isi lokasi otomatis → klik **Kirim Laporan**.
3. **Laporan Terkirim & Filter Riwayat (1:15 – 1:45):**
   - Di `sukses.html`, klik **Lihat Riwayat Laporan** (`riwayat.html`) → tunjukkan laporan baru langsung muncul paling atas berstatus **Diproses**.
   - Klik tab **Diproses**, **Selesai**, dan **Semua** untuk mendemonstrasikan filter otomatis.
4. **Notifikasi, Profil & Keluar (1:45 – 2:00):**
   - Klik **Notifikasi** (`notifikasi.html`) di Bottom Nav dan klik salah satu kartu.
   - Klik **Profil** (`profil.html`), tunjukkan username aktif dan 4 menu, lalu klik **Keluar** untuk menghapus sesi dan kembali ke `login.html`.
