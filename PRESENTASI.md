# Panduan Presentasi Kode BersihKita

Panduan ini disusun dengan bahasa yang sederhana untuk membantu tim menjelaskan cara kerja aplikasi web **BersihKita** di depan dosen, termasuk bagi anggota tim yang baru mengenal HTML, CSS, dan JavaScript.

---

## 1. Gambaran Besar & Struktur Folder

BersihKita adalah aplikasi web *mobile-first* tanpa framework tambahan (hanya HTML, CSS, dan JavaScript murni). Semua tampilan berada dalam satu halaman HTML agar perpindahan antar layar terasa cepat seperti aplikasi HP.

```text
BersihKita/
├── index.html          -> Kerangka seluruh 8 layar aplikasi
├── css/
│   ├── tokens.css      -> Pusat variabel warna, font, dan ukuran frame
│   └── style.css       -> Pengaturan tata letak Flexbox dan gaya komponen
├── js/
│   └── app.js          -> Logika pindah layar, validasi, upload, dan filter
└── assets/
    ├── icons/          -> Ikon email dan gembok (SVG ringan)
    └── images/         -> Logo daun BersihKita dan gambar banner beranda
```

---

## 2. Cara Kerja HTML & Pemisahan 8 Layar (`index.html`)

Di dalam `index.html`, terdapat satu kotak utama bernama `<main class="app-frame">` yang berfungsi seperti "layar HP". Di dalamnya terdapat **8 bagian (`<section class="screen">`)** yang masing-masing mewakili satu halaman desain Figma:

1. `#screen-splash` — Layar pembuka (logo, nama aplikasi, tulisan *"Memuat..."*).
2. `#screen-login` — Halaman masuk dengan input *Email/username* & *Password*.
3. `#screen-register` — Halaman daftar akun baru.
4. `#screen-home` — Beranda utama (sapaan user, banner hijau, dan menu utama).
5. `#screen-report` — Formulir Buat Laporan (upload foto, deskripsi, lokasi peta).
6. `#screen-report-success` — Konfirmasi *"Laporan Berhasil Dikirim!"*.
7. `#screen-history` — Riwayat Laporan dengan 3 tab status.
8. `#screen-notifications` & `#screen-profile` — Layar Notifikasi dan Profil akun.

**Triknya sederhana:** Secara default semua layar disembunyikan (`display: none`). Hanya layar yang memiliki kelas `is-active` yang ditampilkan (`display: flex`). Di paling bawah `<main>`, ada satu `<nav id="bottom-nav">` (Bottom Navigation Bar) yang otomatis muncul hanya saat user berada di tab utama (Beranda, Riwayat, Notifikasi, Profil).

---

## 3. Cara Kerja CSS Variables, Flexbox, dan Frame `402px × 874px`

### a. CSS Variables (`css/tokens.css`)
Bayangkan `tokens.css` seperti "kamus warna dan font". Jika kita ingin mengganti warna hijau utama `#126B32`, kita cukup mengubah satu baris `--color-primary: #126B32;` di `tokens.css`, dan semua tombol serta judul otomatis ikut berubah. Untuk kenyamanan mata, seluruh permukaan terang memakai putih lembut non-`#FFFFFF` seperti `#F9FDFA` dan `#F6FAF7`.

### b. Frame Mobile `402px × 874px` (`css/style.css`)
- **Saat dibuka di laptop/desktop:** Media query `@media (min-width: 481px)` mengatur `.app-frame` tepat berukuran `402px × 874px` di tengah layar dengan sudut membulat dan bayangan tipis (persis ukuran artboard Figma).
- **Saat dibuka di HP:** Ukuran layar di bawah `481px` membuat `.app-frame` otomatis melebar penuh (`100%` lebar dan `100dvh` tinggi) tanpa bingkai luar sehingga terasa seperti aplikasi asli.

### c. Tata Letak dengan Flexbox
Kita tidak memakai `position: absolute` mentah dari ekspor Figma karena sulit dirapikan dan mudah berantakan di ukuran layar berbeda. Sebagai gantinya, kita memakai **Flexbox** (`display: flex; flex-direction: column;`) untuk menyusun elemen dari atas ke bawah (atau kiri ke kanan dengan `justify-content: space-between;`), sehingga rapi dan tidak saling menumpuk.

---

## 4. Cara Kerja JavaScript (`js/app.js`) dengan Konsep Sederhana

JavaScript bertugas membuat tampilan HTML yang statis menjadi hidup saat diklik atau diisi oleh pengguna:

1. **Navigasi Antar-Layar (`showScreen`)**
   - Setiap tombol navigasi diberi tanda `data-nav-target="nama-id-layar"`.
   - Saat diklik, fungsi `showScreen(screenId)` menghapus kelas `is-active` dari semua `<section class="screen">`, lalu menambahkan `is-active` ke layar tujuan saja.
   - Saat pertama kali dibuka, `setTimeout(..., 2000)` menunggu **2 detik** di Splash Screen lalu otomatis memanggil `showScreen('screen-login')`.

2. **Validasi Login & Daftar (Simulasi)**
   - Saat tombol **Masuk** diklik, JS mengecek apakah kolom email/username dan password masih kosong. Jika kosong, muncul pesan error merah di dalam kotak form. Jika terisi, nama user disimpan ke `appState.currentUser` lalu masuk ke `#screen-home`.
   - Saat **Daftar** diklik, JS mengecek semua kolom terisi dan memastikan `Password === Konfirmasi Password`.

3. **Counter `0/200`, Preview Foto, Peta & Simpan Laporan**
   - **Counter `0/200`:** Setiap kali user mengetik di `<textarea>`, JS menghitung panjang huruf (`value.length`) dan langsung memperbarui teks `0/200`.
   - **Preview Foto & Peta:** File gambar yang dipilih dibaca dengan `FileReader` untuk ditampilkan sebagai preview. Klik pada kotak peta mengisi alamat contoh otomatis.
   - **Kirim Laporan:** Laporan baru dibungkus menjadi objek (`id`, `photo`, `description`, `location`, `date`, `status: 'Diproses'`), ditambahkan ke paling atas array `appState.reports` dan disimpan ke `localStorage` browser agar tidak hilang.

4. **Filter Tab Riwayat (`forEach` + `if / else`)**
   - Setiap kartu laporan di Riwayat diberi label `data-status="diproses"` atau `data-status="selesai"`.
   - Saat tab **Semua**, **Diproses**, atau **Selesai** diklik, JS mengulang setiap kartu dengan `forEach`:
     - **Jika** tab yang dipilih `semua` → semua kartu ditampilkan (`hidden = false`).
     - **Jika tidak**, JS mengecek dengan `if / else`: apakah `card.dataset.status` sama dengan tab yang diklik? Jika sama tampilkan, jika berbeda sembunyikan (`hidden = true`).

---

## 5. Skrip Demo 2 Menit di Depan Dosen

Gunakan urutan ini agar seluruh fitur terlihat mulus tanpa jeda:

1. **Pembukaan & Splash (0:00 – 0:15):**
   - Buka web di browser laptop → tunjukkan tampilan frame HP `402×874px` yang proporsinya sama persis dengan Figma. Biarkan 2 detik agar otomatis berpindah dari *Splash Screen* ke *Login*.
2. **Alur Autentikasi (0:15 – 0:40):**
   - Klik **Masuk** dalam keadaan kosong untuk menunjukkan validasi error → lalu klik **Daftar Akun** untuk memperlihatkan halaman *Register* dan klik **Sudah Punya Akun?** untuk kembali.
   - Isi username (misal: `andi`) dan password bebas → klik **Masuk**.
3. **Beranda & Buat Laporan (0:40 – 1:15):**
   - Di Beranda, tunjukkan sapaan berubah menjadi `"Halo, andi"`, banner hijau, dan 2 menu utama.
   - Klik **Buat Laporan** → pilih foto (tunjukkan *preview* muncul) → ketik deskripsi (tunjukkan *counter* `0/200` bergerak *real-time*) → klik kotak peta untuk isi lokasi otomatis → klik **Kirim Laporan**.
4. **Laporan Terkirim & Riwayat Filter (1:15 – 1:45):**
   - Di layar sukses, klik **Lihat Riwayat Laporan** → tunjukkan laporan yang baru dikirim langsung muncul paling atas berstatus **Diproses**.
   - Klik tab **Diproses**, **Selesai**, lalu **Semua** untuk mendemonstrasikan filter otomatis.
5. **Notifikasi, Profil & Penutup (1:45 – 2:00):**
   - Klik tab **Notifikasi** di Bottom Nav dan klik salah satu kartu untuk membuka detail info.
   - Klik tab **Profil**, tunjukkan menu berurutan + nama akun aktif, lalu klik **Keluar** untuk kembali ke layar Login.

---

## 6. Cara Push ke GitHub & Deploy ke Vercel

1. Pastikan file `index.html`, folder `css/`, `js/`, dan `assets/` sudah ter-commit ke repository GitHub.
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih repository GitHub BersihKita.
3. Pada *Framework Preset*, pilih **Other** (Static HTML/CSS/JS), biarkan *Build Command* kosong, dan *Output Directory* default (`.` / root).
4. Klik **Deploy** — dalam hitungan detik link web live siap dibuka di laptop maupun smartphone!
