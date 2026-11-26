/* ==========================================================================
   BersihKita - App Navigation & Auth Flow Controller
   Milestone 2: Splash Screen -> Login -> Register -> Home Placeholder
   ========================================================================== */

'use strict';

/**
 * Menyimpan referensi timer agar tidak terjadi bentrok perpindahan layar.
 */
const appTimers = {
  splash: null,
  registerRedirect: null
};

/**
 * Menampilkan satu screen berdasarkan ID-nya dan menyembunyikan screen lain.
 * @param {string} screenId - ID elemen section tujuan (contoh: 'screen-login')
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
  const greetingEl = document.getElementById('home-user-greeting');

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

  if (greetingEl) {
    greetingEl.textContent = `Halo, ${identifier}! Anda telah masuk ke Beranda.`;
  }

  showScreen('screen-home-placeholder');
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
 * Inisialisasi aplikasi, auto-redirect Splash Screen, dan event listener.
 */
function initApp() {
  const loginForm = document.getElementById('form-login');
  const registerForm = document.getElementById('form-register');
  const logoutBtn = document.getElementById('btn-logout');
  const forgotPasswordBtn = document.getElementById('btn-forgot-password');
  const callCenterBtn = document.getElementById('btn-call-center');
  const registerCallCenterBtn = document.getElementById('btn-register-call-center');
  const loginFeedbackEl = document.getElementById('login-feedback');
  const registerFeedbackEl = document.getElementById('register-feedback');

  // Navigasi otomatis dari Splash Screen ke Login setelah 2 detik
  showScreen('screen-splash');
  appTimers.splash = setTimeout(() => {
    showScreen('screen-login');
  }, 2000);

  // Delegasi klik untuk tombol/tautan berpindah screen ([data-nav-target])
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-nav-target]');
    if (!trigger) return;

    event.preventDefault();
    resetAuthForms();
    showScreen(trigger.dataset.navTarget);
  });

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

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      resetAuthForms();
      showScreen('screen-login');
    });
  }
}

document.addEventListener('DOMContentLoaded', initApp);
