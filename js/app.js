/* ==========================================================================
   BersihKita - App Navigation, Auth, Report & History Controller
   ========================================================================== */

'use strict';

const STORAGE_KEY_REPORTS = 'bersihkita_reports';
const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DESC_LENGTH = 200;
const SAMPLE_LOCATIONS = [
  'Jl. Merdeka No. 12, Kec. Sukajadi',
  'Jl. Ahmad Yani No. 45, Taman Kota',
  'Jl. Diponegoro No. 8, Area Pasar Baru'
];
const TAB_SCREENS = new Set([
  'screen-home',
  'screen-history',
  'screen-notifications',
  'screen-profile'
]);

/**
 * Data contoh awal riwayat laporan (campuran status Diproses & Selesai).
 */
const DEFAULT_REPORTS = [
  {
    id: 'REP-DEMO-1',
    photo: './assets/images/banner-lapor.jpg',
    photoName: 'sampah-jalan-merdeka.jpg',
    description: 'Tumpukan sampah rumah tangga di pinggir jalan utama.',
    location: 'Jl. Merdeka No. 12, Kec. Sukajadi',
    date: '25 Nov 2026',
    status: 'Diproses'
  },
  {
    id: 'REP-DEMO-2',
    photo: '',
    photoName: 'sampah-taman-kota.jpg',
    description: 'Plastik dan botol bekas berserakan di sekitar bangku taman.',
    location: 'Jl. Ahmad Yani No. 45, Taman Kota',
    date: '24 Nov 2026',
    status: 'Selesai'
  },
  {
    id: 'REP-DEMO-3',
    photo: '',
    photoName: 'sampah-pasar-baru.jpg',
    description: 'Saluran air tersumbat sampah organik dekat area pasar.',
    location: 'Jl. Diponegoro No. 8, Area Pasar Baru',
    date: '22 Nov 2026',
    status: 'Selesai'
  }
];

/**
 * State aplikasi sementara (user aktif, daftar laporan, filter aktif, draft foto).
 */
const appState = {
  currentUser: 'user',
  reports: [],
  activeHistoryFilter: 'semua',
  draftPhotoDataUrl: '',
  draftPhotoName: '',
  sampleLocationIndex: 0
};

/**
 * Menyimpan referensi timer agar tidak terjadi bentrok perpindahan layar.
 */
const appTimers = {
  splash: null,
  registerRedirect: null
};

/**
 * Memuat daftar laporan dari localStorage dan memastikan data contoh bawaan tersedia.
 */
function loadSavedReports() {
  let savedList = [];

  try {
    const raw = localStorage.getItem(STORAGE_KEY_REPORTS);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      savedList = parsed;
    }
  } catch (error) {
    savedList = [];
  }

  // Pastikan data contoh awal ikut tampil di bawah laporan baru jika belum ada
  const hasDemoData = savedList.some((item) => item && item.id === 'REP-DEMO-1');
  appState.reports = hasDemoData ? savedList : [...savedList, ...DEFAULT_REPORTS];
}

/**
 * Menyimpan daftar laporan ke localStorage (aman jika kuota penuh).
 */
function saveReports() {
  try {
    localStorage.setItem(STORAGE_KEY_REPORTS, JSON.stringify(appState.reports));
  } catch (error) {
    console.warn('[BersihKita] Gagal menyimpan laporan ke localStorage:', error);
  }
}

/**
 * Mengamankan teks dari karakter HTML berbahaya (pencegahan XSS).
 * @param {string} value
 * @returns {string}
 */
function escapeHTML(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Memastikan sumber gambar hanya berasal dari data URI gambar non-SVG atau aset lokal.
 * @param {string} url
 * @returns {boolean}
 */
function isSafeImageUrl(url) {
  if (typeof url !== 'string' || !url) return false;
  if (/^data:image\/(?!svg\+xml)[a-z0-9.+-]+;base64,/i.test(url)) return true;
  return /^(\.\/)?assets\/[a-z0-9/_-]+\.(png|jpe?g|webp|gif)$/i.test(url);
}

/**
 * Membuat elemen kartu laporan (<article class="report-card">) secara aman.
 * @param {Object} report - Data satu laporan
 * @returns {HTMLElement}
 */
function createReportCard(report) {
  const statusLower = (report.status || 'Diproses').toLowerCase();
  const card = document.createElement('article');
  card.className = 'report-card';
  card.dataset.status = statusLower;

  const thumb = document.createElement('div');
  thumb.className = 'report-thumb';

  if (isSafeImageUrl(report.photo)) {
    const img = document.createElement('img');
    img.src = report.photo;
    img.alt = report.photoName || 'Foto laporan sampah';
    thumb.appendChild(img);
  } else {
    thumb.innerHTML =
      '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';
  }

  const body = document.createElement('div');
  body.className = 'report-card-body';

  const topRow = document.createElement('div');
  topRow.className = 'report-card-top';

  const dateEl = document.createElement('span');
  dateEl.className = 'report-date';
  dateEl.textContent = report.date || '-';

  const badgeEl = document.createElement('span');
  badgeEl.className =
    statusLower === 'selesai'
      ? 'status-badge status-badge--selesai'
      : 'status-badge status-badge--diproses';
  badgeEl.textContent = statusLower === 'selesai' ? 'Selesai' : 'Diproses';

  topRow.appendChild(dateEl);
  topRow.appendChild(badgeEl);

  const descEl = document.createElement('p');
  descEl.className = 'report-desc';
  descEl.textContent = report.description || '';

  const locEl = document.createElement('span');
  locEl.className = 'report-location';
  locEl.textContent = `Lokasi: ${report.location || '-'}`;

  body.appendChild(topRow);
  body.appendChild(descEl);
  body.appendChild(locEl);

  card.appendChild(thumb);
  card.appendChild(body);
  return card;
}

/**
 * Merender daftar kartu laporan ke #history-list lalu menerapkan filter aktif.
 */
function renderHistoryList() {
  const listEl = document.getElementById('history-list');
  if (!listEl) return;

  listEl.innerHTML = '';
  appState.reports.forEach((report) => {
    listEl.appendChild(createReportCard(report));
  });

  applyHistoryFilter(appState.activeHistoryFilter);
}

/**
 * Menyaring kartu laporan berdasarkan tab status (semua / diproses / selesai)
 * menggunakan perulangan forEach dan if/else pada atribut data-status.
 * @param {string} filterStatus
 */
function applyHistoryFilter(filterStatus) {
  appState.activeHistoryFilter = filterStatus;

  const filterTabs = document.querySelectorAll('.filter-tab');
  filterTabs.forEach((tab) => {
    const isActive = tab.dataset.filter === filterStatus;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });

  const cards = document.querySelectorAll('#history-list .report-card');
  let visibleCount = 0;

  cards.forEach((card) => {
    const cardStatus = card.dataset.status;

    if (filterStatus === 'semua') {
      card.hidden = false;
      visibleCount += 1;
    } else if (cardStatus === filterStatus) {
      card.hidden = false;
      visibleCount += 1;
    } else {
      card.hidden = true;
    }
  });

  const emptyEl = document.getElementById('history-empty');
  if (emptyEl) {
    emptyEl.hidden = visibleCount > 0;
  }
}

/**
 * Membuka panel detail info ringan di dalam frame aplikasi.
 * @param {string} title
 * @param {string} meta
 * @param {string} body
 */
function openInfoPanel(title, meta, body) {
  const panelEl = document.getElementById('info-panel');
  const titleEl = document.getElementById('info-panel-title');
  const metaEl = document.getElementById('info-panel-meta');
  const bodyEl = document.getElementById('info-panel-body');

  if (!panelEl) return;
  if (titleEl) titleEl.textContent = title || 'Informasi';
  if (metaEl) metaEl.textContent = meta || '';
  if (bodyEl) bodyEl.textContent = body || '';

  panelEl.hidden = false;
}

/**
 * Menutup panel detail info ringan.
 */
function closeInfoPanel() {
  const panelEl = document.getElementById('info-panel');
  if (panelEl) panelEl.hidden = true;
}

/**
 * Memperbarui tampilan nama & email pengguna pada layar Profil.
 */
function updateProfileDisplay() {
  const nameEl = document.getElementById('profile-display-name');
  const emailEl = document.getElementById('profile-email');
  const activeUser = appState.currentUser || 'user';
  const displayName = activeUser === 'user' ? 'User BersihKita' : activeUser;

  if (nameEl) nameEl.textContent = displayName;
  if (emailEl) {
    emailEl.textContent = activeUser.includes('@')
      ? activeUser
      : `${activeUser}@bersihkita.id`;
  }
}

/**
 * Menampilkan satu screen berdasarkan ID-nya, menyembunyikan screen lain,
 * dan memperbarui status Bottom Navigation Bar.
 * @param {string} screenId - ID elemen section tujuan (contoh: 'screen-home')
 */
function showScreen(screenId) {
  const targetScreen = document.getElementById(screenId);

  if (!targetScreen || !targetScreen.classList.contains('screen')) {
    console.warn(`[BersihKita] Screen "${screenId}" tidak ditemukan.`);
    return;
  }

  // Batalkan timer redirect splash/register jika berpindah layar secara manual
  if (appTimers.splash) {
    clearTimeout(appTimers.splash);
    appTimers.splash = null;
  }
  if (appTimers.registerRedirect) {
    clearTimeout(appTimers.registerRedirect);
    appTimers.registerRedirect = null;
  }

  // Sembunyikan semua screen lalu aktifkan screen tujuan
  const allScreens = document.querySelectorAll('.screen');
  allScreens.forEach((screen) => {
    screen.classList.remove('is-active');
  });

  targetScreen.classList.add('is-active');
  targetScreen.scrollTop = 0;

  // Tutup panel detail info setiap kali berpindah layar
  closeInfoPanel();

  // Tampilkan Bottom Nav hanya pada layar tab utama & tandai tab aktif
  const bottomNav = document.getElementById('bottom-nav');
  if (bottomNav) {
    const showNav = TAB_SCREENS.has(screenId);
    bottomNav.hidden = !showNav;

    const navItems = bottomNav.querySelectorAll('.bottom-nav-item');
    navItems.forEach((item) => {
      item.classList.toggle('is-active', item.dataset.navTarget === screenId);
    });
  }

  if (screenId === 'screen-history') {
    renderHistoryList();
  }
  if (screenId === 'screen-profile') {
    updateProfileDisplay();
  }
}

/**
 * Menampilkan atau menyembunyikan pesan validasi/informasi di form.
 * @param {HTMLElement} element - Elemen pesan feedback
 * @param {string} message - Pesan yang ditampilkan (kosongkan untuk menyembunyikan)
 * @param {'error'|'success'|'info'} [type='error'] - Tipe status pesan
 */
function setFormFeedback(element, message, type = 'error') {
  if (!element) return;

  element.classList.remove('is-error', 'is-success', 'is-info');

  if (!message) {
    element.textContent = '';
    element.hidden = true;
    return;
  }

  element.textContent = message;
  const typeClass =
    type === 'success' ? 'is-success' : type === 'info' ? 'is-info' : 'is-error';
  element.classList.add(typeClass);
  element.hidden = false;
}

/**
 * Menangani submit form Login (#form-login).
 * @param {SubmitEvent} event
 */
function handleLoginSubmit(event) {
  event.preventDefault();

  const identifierInput = document.getElementById('login-identifier');
  const passwordInput = document.getElementById('login-password');
  const feedbackEl = document.getElementById('login-feedback');
  const homeGreetingEl = document.getElementById('home-greeting');

  const identifier = identifierInput.value.trim();
  const password = passwordInput.value.trim();

  if (!identifier || !password) {
    setFormFeedback(feedbackEl, 'Email/username dan password wajib diisi.', 'error');
    if (!identifier) {
      identifierInput.focus();
    } else {
      passwordInput.focus();
    }
    return;
  }

  setFormFeedback(feedbackEl, '');
  appState.currentUser = identifier;

  if (homeGreetingEl) {
    homeGreetingEl.textContent = `Halo, ${identifier}`;
  }
  updateProfileDisplay();

  showScreen('screen-home');
}

/**
 * Menangani submit form Register (#form-register).
 * @param {SubmitEvent} event
 */
function handleRegisterSubmit(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const identifierInput = document.getElementById('register-identifier');
  const passwordInput = document.getElementById('register-password');
  const confirmInput = document.getElementById('register-confirm-password');
  const feedbackEl = document.getElementById('register-feedback');
  const submitBtn = document.getElementById('btn-register-submit');

  const identifier = identifierInput.value.trim();
  const password = passwordInput.value.trim();
  const confirmPassword = confirmInput.value.trim();

  if (!identifier || !password || !confirmPassword) {
    setFormFeedback(feedbackEl, 'Semua kolom pendaftaran wajib diisi.', 'error');
    if (!identifier) {
      identifierInput.focus();
    } else if (!password) {
      passwordInput.focus();
    } else {
      confirmInput.focus();
    }
    return;
  }

  if (password !== confirmPassword) {
    setFormFeedback(
      feedbackEl,
      'Password dan Konfirmasi Password tidak sama.',
      'error'
    );
    confirmInput.focus();
    return;
  }

  // Validasi lolos: tampilkan pesan sukses singkat lalu arahkan ke Login
  setFormFeedback(
    feedbackEl,
    'Pendaftaran berhasil! Mengarahkan ke halaman masuk...',
    'success'
  );
  if (submitBtn) submitBtn.disabled = true;

  appTimers.registerRedirect = setTimeout(() => {
    form.reset();
    setFormFeedback(feedbackEl, '');
    if (submitBtn) submitBtn.disabled = false;
    showScreen('screen-login');
  }, 1200);
}

/**
 * Mereset kondisi form dan feedback saat berpindah antar-screen auth.
 */
function resetAuthForms() {
  const loginForm = document.getElementById('form-login');
  const registerForm = document.getElementById('form-register');
  const registerSubmitBtn = document.getElementById('btn-register-submit');

  if (loginForm) loginForm.reset();
  if (registerForm) registerForm.reset();
  if (registerSubmitBtn) registerSubmitBtn.disabled = false;

  setFormFeedback(document.getElementById('login-feedback'), '');
  setFormFeedback(document.getElementById('register-feedback'), '');
}

/**
 * Memperbarui penghitung karakter deskripsi laporan secara real-time (0/200).
 */
function updateCharCounter() {
  const descInput = document.getElementById('report-description');
  const counterEl = document.getElementById('report-char-count');
  if (!descInput || !counterEl) return;

  if (descInput.value.length > MAX_DESC_LENGTH) {
    descInput.value = descInput.value.slice(0, MAX_DESC_LENGTH);
  }

  counterEl.textContent = `${descInput.value.length}/${MAX_DESC_LENGTH}`;
}

/**
 * Menangani pemilihan file foto pada form Buat Laporan dan menampilkan preview.
 * Memvalidasi tipe file gambar dan ukuran maksimal 5 MB.
 * @param {Event} event
 */
function handlePhotoChange(event) {
  const input = event.target;
  const file = input.files && input.files[0];
  const placeholderEl = document.getElementById('upload-placeholder');
  const previewEl = document.getElementById('upload-preview');
  const previewImgEl = document.getElementById('report-photo-preview');
  const fileNameEl = document.getElementById('report-photo-name');
  const feedbackEl = document.getElementById('report-feedback');

  if (!file) return;

  if (!file.type || !file.type.startsWith('image/')) {
    input.value = '';
    setFormFeedback(
      feedbackEl,
      'Format file tidak didukung. Pilih file gambar (JPG, PNG, WEBP).',
      'error'
    );
    return;
  }

  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    input.value = '';
    setFormFeedback(feedbackEl, 'Ukuran foto terlalu besar. Maksimal 5 MB.', 'error');
    return;
  }

  setFormFeedback(feedbackEl, '');
  appState.draftPhotoName = file.name;
  if (fileNameEl) fileNameEl.textContent = file.name;
  if (placeholderEl) placeholderEl.hidden = true;
  if (previewEl) previewEl.hidden = false;

  if (typeof FileReader !== 'undefined' && previewImgEl) {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      appState.draftPhotoDataUrl = isSafeImageUrl(result) ? result : '';
      previewImgEl.src = appState.draftPhotoDataUrl;
    };
    reader.readAsDataURL(file);
  }
}

/**
 * Simulasi memilih lokasi dari peta dan mengisi alamat otomatis.
 */
function handlePickMapLocation() {
  const locationInput = document.getElementById('report-location');
  const mapBox = document.getElementById('btn-pick-location');
  const mapStatusEl = document.getElementById('map-status-text');

  const chosenLocation =
    SAMPLE_LOCATIONS[appState.sampleLocationIndex % SAMPLE_LOCATIONS.length];
  appState.sampleLocationIndex += 1;

  if (locationInput) locationInput.value = chosenLocation;
  if (mapBox) mapBox.classList.add('is-selected');
  if (mapStatusEl) mapStatusEl.textContent = `Lokasi dipilih: ${chosenLocation}`;
}

/**
 * Mereset seluruh input dan preview pada form Buat Laporan (#form-report).
 */
function resetReportForm() {
  const reportForm = document.getElementById('form-report');
  const placeholderEl = document.getElementById('upload-placeholder');
  const previewEl = document.getElementById('upload-preview');
  const previewImgEl = document.getElementById('report-photo-preview');
  const fileNameEl = document.getElementById('report-photo-name');
  const mapBox = document.getElementById('btn-pick-location');
  const mapStatusEl = document.getElementById('map-status-text');

  if (reportForm) reportForm.reset();
  appState.draftPhotoDataUrl = '';
  appState.draftPhotoName = '';

  if (placeholderEl) placeholderEl.hidden = false;
  if (previewEl) previewEl.hidden = true;
  if (previewImgEl) previewImgEl.removeAttribute('src');
  if (fileNameEl) fileNameEl.textContent = '';
  if (mapBox) mapBox.classList.remove('is-selected');
  if (mapStatusEl) {
    mapStatusEl.textContent = 'Ketuk peta simulasi untuk isi lokasi otomatis';
  }

  setFormFeedback(document.getElementById('report-feedback'), '');
  updateCharCounter();
}

/**
 * Menangani submit form Buat Laporan (#form-report).
 * @param {SubmitEvent} event
 */
function handleReportSubmit(event) {
  event.preventDefault();

  const descInput = document.getElementById('report-description');
  const locationInput = document.getElementById('report-location');
  const feedbackEl = document.getElementById('report-feedback');

  const description = (descInput ? descInput.value.trim() : '').slice(0, MAX_DESC_LENGTH);
  const location = locationInput ? locationInput.value.trim() : '';

  if (!description || !location) {
    setFormFeedback(
      feedbackEl,
      'Deskripsi dan lokasi sampah wajib diisi sebelum mengirim laporan.',
      'error'
    );
    if (!description && descInput) {
      descInput.focus();
    } else if (locationInput) {
      locationInput.focus();
    }
    return;
  }

  const newReport = {
    id: `REP-${Date.now()}`,
    photo: appState.draftPhotoDataUrl || '',
    photoName: appState.draftPhotoName || 'Tanpa foto',
    description,
    location,
    date: new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }),
    status: 'Diproses'
  };

  appState.reports.unshift(newReport);
  saveReports();
  resetReportForm();
  showScreen('screen-report-success');
}

/**
 * Inisialisasi aplikasi, data laporan, auto-redirect Splash Screen, dan event listener.
 */
function initApp() {
  const loginForm = document.getElementById('form-login');
  const registerForm = document.getElementById('form-register');
  const reportForm = document.getElementById('form-report');
  const reportPhotoInput = document.getElementById('report-photo');
  const reportDescInput = document.getElementById('report-description');
  const pickLocationBtn = document.getElementById('btn-pick-location');
  const logoutBtn = document.getElementById('btn-logout');
  const forgotPasswordBtn = document.getElementById('btn-forgot-password');
  const callCenterBtn = document.getElementById('btn-call-center');
  const registerCallCenterBtn = document.getElementById('btn-register-call-center');
  const loginFeedbackEl = document.getElementById('login-feedback');
  const registerFeedbackEl = document.getElementById('register-feedback');
  const closeInfoBtn = document.getElementById('btn-close-info');

  loadSavedReports();
  renderHistoryList();
  updateProfileDisplay();
  updateCharCounter();

  // Navigasi otomatis dari Splash Screen ke Login setelah 2 detik
  showScreen('screen-splash');
  appTimers.splash = setTimeout(() => {
    showScreen('screen-login');
  }, 2000);

  // Delegasi klik untuk navigasi screen, filter riwayat, dan panel detail info
  document.addEventListener('click', (event) => {
    const navTrigger = event.target.closest('[data-nav-target]');
    if (navTrigger) {
      event.preventDefault();
      resetAuthForms();
      showScreen(navTrigger.dataset.navTarget);
      return;
    }

    const filterTrigger = event.target.closest('.filter-tab[data-filter]');
    if (filterTrigger) {
      applyHistoryFilter(filterTrigger.dataset.filter);
      return;
    }

    const infoTrigger = event.target.closest('[data-info-title]');
    if (infoTrigger) {
      let bodyText = infoTrigger.dataset.infoBody || '';
      if (infoTrigger.id === 'menu-data-diri') {
        const activeUser = appState.currentUser || 'user';
        const displayName = activeUser === 'user' ? 'User BersihKita' : activeUser;
        bodyText = `Nama: ${displayName} • Total laporan tercatat: ${appState.reports.length} laporan.`;
      }
      openInfoPanel(
        infoTrigger.dataset.infoTitle,
        infoTrigger.dataset.infoMeta || '',
        bodyText
      );
    }
  });

  if (closeInfoBtn) {
    closeInfoBtn.addEventListener('click', closeInfoPanel);
  }

  if (loginForm) {
    loginForm.addEventListener('submit', handleLoginSubmit);
  }

  if (forgotPasswordBtn) {
    forgotPasswordBtn.addEventListener('click', () => {
      setFormFeedback(
        loginFeedbackEl,
        'Untuk reset sandi, silakan hubungi admin BersihKita melalui Call center.',
        'info'
      );
    });
  }

  if (callCenterBtn) {
    callCenterBtn.addEventListener('click', () => {
      setFormFeedback(
        loginFeedbackEl,
        'Call center BersihKita: 0800-123-4567 (Senin–Sabtu, 08.00–17.00 WIB).',
        'info'
      );
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', handleRegisterSubmit);
  }

  if (registerCallCenterBtn) {
    registerCallCenterBtn.addEventListener('click', () => {
      setFormFeedback(
        registerFeedbackEl,
        'Call center BersihKita: 0800-123-4567 (Senin–Sabtu, 08.00–17.00 WIB).',
        'info'
      );
    });
  }

  if (reportPhotoInput) {
    reportPhotoInput.addEventListener('change', handlePhotoChange);
  }

  if (reportDescInput) {
    reportDescInput.addEventListener('input', updateCharCounter);
  }

  if (pickLocationBtn) {
    pickLocationBtn.addEventListener('click', handlePickMapLocation);
  }

  if (reportForm) {
    reportForm.addEventListener('submit', handleReportSubmit);
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      resetAuthForms();
      showScreen('screen-login');
    });
  }
}

document.addEventListener('DOMContentLoaded', initApp);
