/* ==========================================================================
   BersihKita - Multi-Page App Controller
   Mengelola sesi user & data laporan di localStorage, validasi, upload foto,
   kompresi gambar via Canvas, dan filter riwayat laporan.
   ========================================================================== */

'use strict';

const STORAGE_KEY_USER = 'bersihkita_user';
const STORAGE_KEY_REPORTS = 'bersihkita_reports';
const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PHOTO_WIDTH = 500;
const PHOTO_JPEG_QUALITY = 0.7;
const MAX_DESC_LENGTH = 200;

const SAMPLE_LOCATIONS = [
  'Jl. Merdeka No. 12, Kec. Sukajadi',
  'Jl. Ahmad Yani No. 45, Taman Kota',
  'Jl. Diponegoro No. 8, Area Pasar Baru'
];

const DEFAULT_REPORTS = [
  {
    id: 'REP-DEMO-1',
    photo: '../assets/images/banner-lapor.jpg',
    photoName: 'sampah-jalan-merdeka.jpg',
    description: 'Tumpukan sampah rumah tangga di pinggir jalan utama.',
    location: 'Jl. Merdeka No. 12, Kec. Sukajadi',
    date: '25 Nov 2026',
    status: 'diproses'
  },
  {
    id: 'REP-DEMO-2',
    photo: '',
    photoName: 'sampah-taman-kota.jpg',
    description: 'Plastik dan botol bekas berserakan di sekitar bangku taman.',
    location: 'Jl. Ahmad Yani No. 45, Taman Kota',
    date: '24 Nov 2026',
    status: 'selesai'
  },
  {
    id: 'REP-DEMO-3',
    photo: '',
    photoName: 'sampah-pasar-baru.jpg',
    description: 'Saluran air tersumbat sampah organik dekat area pasar.',
    location: 'Jl. Diponegoro No. 8, Area Pasar Baru',
    date: '22 Nov 2026',
    status: 'selesai'
  }
];

/**
 * State sementara di halaman aktif (draft foto & indeks simulasi lokasi).
 */
const pageState = {
  draftPhotoDataUrl: '',
  draftPhotoName: '',
  sampleLocationIndex: 0,
  activeFilter: 'semua'
};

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
 * Memastikan sumber gambar hanya data URI gambar non-SVG atau aset lokal.
 * @param {string} url
 * @returns {boolean}
 */
function isSafeImageUrl(url) {
  if (typeof url !== 'string' || !url) return false;
  if (/^data:image\/(?!svg\+xml)[a-z0-9.+-]+;base64,/i.test(url)) return true;
  return /^(\.\.\/|\.\/)?assets\/[a-z0-9/_-]+\.(png|jpe?g|webp|gif)$/i.test(url);
}

/**
 * Mengambil username yang sedang login dari localStorage.
 * @returns {string}
 */
function getSavedUser() {
  try {
    const user = localStorage.getItem(STORAGE_KEY_USER);
    return user && user.trim() ? user.trim() : 'user';
  } catch (error) {
    return 'user';
  }
}

/**
 * Menyimpan username sesi login ke localStorage.
 * @param {string} username
 */
function saveUser(username) {
  try {
    localStorage.setItem(STORAGE_KEY_USER, username);
  } catch (error) {
    console.warn('[BersihKita] Gagal menyimpan sesi pengguna:', error);
  }
}

/**
 * Menghapus sesi pengguna saat Keluar.
 */
function clearUser() {
  try {
    localStorage.removeItem(STORAGE_KEY_USER);
  } catch (error) {
    console.warn('[BersihKita] Gagal menghapus sesi pengguna:', error);
  }
}

/**
 * Mengambil daftar laporan dari localStorage; mengisi contoh bawaan jika masih kosong.
 * @returns {Array<Object>}
 */
function getReports() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_REPORTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (error) {
    console.warn('[BersihKita] Gagal membaca data laporan:', error);
  }

  // Isi data awal bawaan jika localStorage masih kosong
  const initialData = DEFAULT_REPORTS.map((item) => ({ ...item }));
  saveReports(initialData);
  return initialData;
}

/**
 * Menyimpan daftar laporan ke localStorage.
 * Jika kuota penuh, otomatis mengganti foto besar dengan placeholder agar laporan tetap tersimpan.
 * @param {Array<Object>} data
 */
function saveReports(data) {
  try {
    localStorage.setItem(STORAGE_KEY_REPORTS, JSON.stringify(data));
  } catch (error) {
    console.warn('[BersihKita] Penyimpanan penuh, memakai fallback gambar placeholder.');
    try {
      const fallbackData = data.map((item) => {
        const isBase64Photo =
          typeof item.photo === 'string' && item.photo.startsWith('data:image/');
        return isBase64Photo ? { ...item, photo: '' } : item;
      });
      localStorage.setItem(STORAGE_KEY_REPORTS, JSON.stringify(fallbackData));
    } catch (retryError) {
      console.warn('[BersihKita] Gagal menyimpan laporan ke localStorage:', retryError);
    }
  }
}

/**
 * Menampilkan atau menyembunyikan pesan validasi/informasi di form.
 * @param {HTMLElement} element
 * @param {string} message
 * @param {'error'|'success'|'info'} [type='error']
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
 * Mengecilkan resolusi gambar memakai <canvas> (maks lebar 500px, JPEG 0.7)
 * agar ringan disimpan di localStorage.
 * @param {File} file
 * @param {(dataUrl: string) => void} callback
 */
function compressPhotoWithCanvas(file, callback) {
  if (typeof FileReader === 'undefined') {
    callback('');
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    const rawResult = typeof reader.result === 'string' ? reader.result : '';
    if (!isSafeImageUrl(rawResult)) {
      callback('');
      return;
    }

    if (typeof Image === 'undefined') {
      callback(rawResult);
      return;
    }

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = img.width > MAX_PHOTO_WIDTH ? MAX_PHOTO_WIDTH / img.width : 1;
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);

      const ctx = canvas.getContext ? canvas.getContext('2d') : null;
      if (!ctx) {
        callback(rawResult);
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      try {
        const compressed = canvas.toDataURL('image/jpeg', PHOTO_JPEG_QUALITY);
        callback(isSafeImageUrl(compressed) ? compressed : rawResult);
      } catch (canvasError) {
        callback(rawResult);
      }
    };
    img.onerror = () => callback(rawResult);
    img.src = rawResult;
  };
  reader.readAsDataURL(file);
}

/**
 * Membuat kartu laporan (<article class="report-card">) secara aman dengan textContent.
 * @param {Object} report
 * @returns {HTMLElement}
 */
function createReportCard(report) {
  const statusLower = (report.status || 'diproses').toLowerCase();
  const card = document.createElement('article');
  card.className = 'report-card';
  card.dataset.status = statusLower;

  const thumb = document.createElement('div');
  thumb.className = 'report-thumb';

  if (isSafeImageUrl(report.photo)) {
    const img = document.createElement('img');
    img.src =
      report.photo === './assets/images/banner-lapor.jpg'
        ? '../assets/images/banner-lapor.jpg'
        : report.photo;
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
  descEl.textContent = (report.description || '').slice(0, MAX_DESC_LENGTH);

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
 * Menyaring kartu laporan di riwayat.html dengan forEach + if/else berdasarkan data-status.
 * @param {string} filterStatus
 */
function applyHistoryFilter(filterStatus) {
  pageState.activeFilter = filterStatus;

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

/* ==========================================================================
   Inisialisasi Khusus Per Halaman (Aman di Ke-9 File HTML)
   ========================================================================== */

function initSplashPage() {
  const splashEl = document.getElementById('screen-splash');
  if (!splashEl) return;

  setTimeout(() => {
    window.location.href = './pages/login.html';
  }, 2000);
}

function initLoginPage() {
  const loginForm = document.getElementById('form-login');
  if (!loginForm) return;

  const identifierInput = document.getElementById('login-identifier');
  const passwordInput = document.getElementById('login-password');
  const feedbackEl = document.getElementById('login-feedback');
  const forgotPasswordBtn = document.getElementById('btn-forgot-password');
  const callCenterBtn = document.getElementById('btn-call-center');

  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const identifier = identifierInput ? identifierInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value.trim() : '';

    if (!identifier || !password) {
      setFormFeedback(feedbackEl, 'Email/username dan password wajib diisi.', 'error');
      if (!identifier && identifierInput) {
        identifierInput.focus();
      } else if (passwordInput) {
        passwordInput.focus();
      }
      return;
    }

    setFormFeedback(feedbackEl, '');
    saveUser(identifier);
    window.location.href = './beranda.html';
  });

  if (forgotPasswordBtn) {
    forgotPasswordBtn.addEventListener('click', () => {
      setFormFeedback(
        feedbackEl,
        'Untuk reset sandi, silakan hubungi admin BersihKita melalui Call center.',
        'info'
      );
    });
  }

  if (callCenterBtn) {
    callCenterBtn.addEventListener('click', () => {
      setFormFeedback(
        feedbackEl,
        'Call center BersihKita: 0800-123-4567 (Senin–Sabtu, 08.00–17.00 WIB).',
        'info'
      );
    });
  }
}

function initRegisterPage() {
  const registerForm = document.getElementById('form-register');
  if (!registerForm) return;

  const identifierInput = document.getElementById('register-identifier');
  const passwordInput = document.getElementById('register-password');
  const confirmInput = document.getElementById('register-confirm-password');
  const feedbackEl = document.getElementById('register-feedback');
  const submitBtn = document.getElementById('btn-register-submit');
  const registerCallCenterBtn = document.getElementById('btn-register-call-center');

  registerForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const identifier = identifierInput ? identifierInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value.trim() : '';
    const confirmPassword = confirmInput ? confirmInput.value.trim() : '';

    if (!identifier || !password || !confirmPassword) {
      setFormFeedback(feedbackEl, 'Semua kolom pendaftaran wajib diisi.', 'error');
      if (!identifier && identifierInput) {
        identifierInput.focus();
      } else if (!password && passwordInput) {
        passwordInput.focus();
      } else if (confirmInput) {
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
      if (confirmInput) confirmInput.focus();
      return;
    }

    setFormFeedback(
      feedbackEl,
      'Pendaftaran berhasil! Mengarahkan ke halaman masuk...',
      'success'
    );
    if (submitBtn) submitBtn.disabled = true;

    setTimeout(() => {
      window.location.href = './login.html';
    }, 1200);
  });

  if (registerCallCenterBtn) {
    registerCallCenterBtn.addEventListener('click', () => {
      setFormFeedback(
        feedbackEl,
        'Call center BersihKita: 0800-123-4567 (Senin–Sabtu, 08.00–17.00 WIB).',
        'info'
      );
    });
  }
}

function initHomePage() {
  const homeGreetingEl = document.getElementById('home-greeting');
  if (!homeGreetingEl) return;

  homeGreetingEl.textContent = `Halo, ${getSavedUser()}`;
}

function initReportPage() {
  const reportForm = document.getElementById('form-report');
  if (!reportForm) return;

  const photoInput = document.getElementById('report-photo');
  const placeholderEl = document.getElementById('upload-placeholder');
  const previewEl = document.getElementById('upload-preview');
  const previewImgEl = document.getElementById('report-photo-preview');
  const fileNameEl = document.getElementById('report-photo-name');
  const descInput = document.getElementById('report-description');
  const counterEl = document.getElementById('report-char-count');
  const pickLocationBtn = document.getElementById('btn-pick-location');
  const mapStatusEl = document.getElementById('map-status-text');
  const locationInput = document.getElementById('report-location');
  const feedbackEl = document.getElementById('report-feedback');

  const updateCounter = () => {
    if (!descInput || !counterEl) return;
    if (descInput.value.length > MAX_DESC_LENGTH) {
      descInput.value = descInput.value.slice(0, MAX_DESC_LENGTH);
    }
    counterEl.textContent = `${descInput.value.length}/${MAX_DESC_LENGTH}`;
  };

  updateCounter();

  if (descInput) {
    descInput.addEventListener('input', updateCounter);
  }

  if (photoInput) {
    photoInput.addEventListener('change', (event) => {
      const input = event.target;
      const file = input.files && input.files[0];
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
      pageState.draftPhotoName = file.name;
      if (fileNameEl) fileNameEl.textContent = file.name;
      if (placeholderEl) placeholderEl.hidden = true;
      if (previewEl) previewEl.hidden = false;

      compressPhotoWithCanvas(file, (compressedUrl) => {
        pageState.draftPhotoDataUrl = compressedUrl;
        if (previewImgEl && compressedUrl) {
          previewImgEl.src = compressedUrl;
        }
      });
    });
  }

  if (pickLocationBtn) {
    pickLocationBtn.addEventListener('click', () => {
      const chosenLocation =
        SAMPLE_LOCATIONS[pageState.sampleLocationIndex % SAMPLE_LOCATIONS.length];
      pageState.sampleLocationIndex += 1;

      if (locationInput) locationInput.value = chosenLocation;
      pickLocationBtn.classList.add('is-selected');
      if (mapStatusEl) mapStatusEl.textContent = `Lokasi dipilih: ${chosenLocation}`;
    });
  }

  reportForm.addEventListener('submit', (event) => {
    event.preventDefault();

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
      photo: pageState.draftPhotoDataUrl || '',
      photoName: pageState.draftPhotoName || 'Tanpa foto',
      description,
      location,
      date: new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }),
      status: 'diproses'
    };

    const reports = getReports();
    reports.unshift(newReport);
    saveReports(reports);

    window.location.href = './sukses.html';
  });
}

function initHistoryPage() {
  const historyListEl = document.getElementById('history-list');
  if (!historyListEl) return;

  const reports = getReports();
  historyListEl.innerHTML = '';
  reports.forEach((report) => {
    historyListEl.appendChild(createReportCard(report));
  });

  applyHistoryFilter(pageState.activeFilter);

  const filterTabs = document.querySelectorAll('.filter-tab[data-filter]');
  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      applyHistoryFilter(tab.dataset.filter);
    });
  });
}

function initInfoPanel() {
  const panelEl = document.getElementById('info-panel');
  if (!panelEl) return;

  const titleEl = document.getElementById('info-panel-title');
  const metaEl = document.getElementById('info-panel-meta');
  const bodyEl = document.getElementById('info-panel-body');
  const closeBtn = document.getElementById('btn-close-info');
  const triggers = document.querySelectorAll('[data-info-title]');

  triggers.forEach((trigger) => {
    trigger.addEventListener('click', () => {
      let bodyText = trigger.dataset.infoBody || '';

      if (trigger.id === 'menu-data-diri') {
        const activeUser = getSavedUser();
        const displayName = activeUser === 'user' ? 'User BersihKita' : activeUser;
        const totalReports = getReports().length;
        bodyText = `Nama: ${displayName} • Total laporan tercatat: ${totalReports} laporan.`;
      }

      if (titleEl) titleEl.textContent = trigger.dataset.infoTitle || 'Informasi';
      if (metaEl) metaEl.textContent = trigger.dataset.infoMeta || '';
      if (bodyEl) bodyEl.textContent = bodyText;
      panelEl.hidden = false;
    });
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      panelEl.hidden = true;
    });
  }
}

function initProfilePage() {
  const profileScreenEl = document.getElementById('screen-profile');
  if (!profileScreenEl) return;

  const nameEl = document.getElementById('profile-display-name');
  const emailEl = document.getElementById('profile-email');
  const logoutBtn = document.getElementById('btn-logout');

  const activeUser = getSavedUser();
  const displayName = activeUser === 'user' ? 'User BersihKita' : activeUser;

  if (nameEl) nameEl.textContent = displayName;
  if (emailEl) {
    emailEl.textContent = activeUser.includes('@')
      ? activeUser
      : `${activeUser}@bersihkita.id`;
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      clearUser();
      window.location.href = './login.html';
    });
  }
}

/**
 * Jalankan inisialisasi halaman yang sesuai dengan elemen DOM yang tersedia.
 */
function initApp() {
  initSplashPage();
  initLoginPage();
  initRegisterPage();
  initHomePage();
  initReportPage();
  initHistoryPage();
  initInfoPanel();
  initProfilePage();
}

document.addEventListener('DOMContentLoaded', initApp);
