'use strict';

const LIFE_YEARS = 85;
const MS_PER_DAY = 86400 * 1000;

// ── DOM REFS ──────────────────────────────────────────────────────────────────
const modalOverlay  = document.getElementById('modal-overlay');
const inputName     = document.getElementById('input-name');
const inputDob      = document.getElementById('input-dob');
const modalSubmit   = document.getElementById('modal-submit');
const modalError    = document.getElementById('modal-error');

const hudUser       = document.getElementById('hud-user');
const resetBtn      = document.getElementById('reset-btn');

const cdDays        = document.getElementById('cd-days');
const cdHours       = document.getElementById('cd-hours');
const cdMinutes     = document.getElementById('cd-minutes');
const cdSeconds     = document.getElementById('cd-seconds');

const statElapsed   = document.getElementById('stat-elapsed');
const statRemaining = document.getElementById('stat-remaining');
const statPercent   = document.getElementById('stat-percent');
const gridTotal     = document.getElementById('grid-total');

const canvas        = document.getElementById('life-grid');
const ctx           = canvas.getContext('2d');

// ── STATE ─────────────────────────────────────────────────────────────────────
let userName   = null;
let birthDate  = null;  // Date object (midnight local time)
let expiryDate = null;  // birthDate + 85 years (midnight local)
let totalDays  = 0;
let tickInterval = null;

// ── STORAGE ───────────────────────────────────────────────────────────────────
function loadProfile() {
  const name = localStorage.getItem('mortal_name');
  const dob  = localStorage.getItem('mortal_dob');  // "YYYY-MM-DD"
  if (name && dob) {
    userName  = name;
    birthDate = parseLocalDate(dob);
    return true;
  }
  return false;
}

function saveProfile(name, dobString) {
  localStorage.setItem('mortal_name', name);
  localStorage.setItem('mortal_dob', dobString);
}

function clearProfile() {
  localStorage.removeItem('mortal_name');
  localStorage.removeItem('mortal_dob');
}

// ── DATE HELPERS ──────────────────────────────────────────────────────────────
/** Parse "YYYY-MM-DD" as local midnight to avoid UTC-offset shifts. */
function parseLocalDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/** Add N years, preserving month/day (handles Feb-29 edge case). */
function addYears(date, years) {
  const d = new Date(date);
  d.setFullYear(d.getFullYear() + years);
  return d;
}

/** Floor a Date to midnight local time. */
function floorToDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

// ── INIT HUD ──────────────────────────────────────────────────────────────────
function initHud() {
  expiryDate = addYears(birthDate, LIFE_YEARS);
  totalDays  = Math.round((floorToDay(expiryDate) - floorToDay(birthDate)) / MS_PER_DAY);

  hudUser.textContent = `USER: ${userName.toUpperCase()}  |  DOB: ${birthDate.toLocaleDateString()} → EXPIRY: ${expiryDate.toLocaleDateString()}`;
  gridTotal.textContent = totalDays.toLocaleString();

  drawGrid();
  tick();
  if (tickInterval) clearInterval(tickInterval);
  tickInterval = setInterval(tick, 1000);
}

// ── COUNTDOWN TICK ────────────────────────────────────────────────────────────
function tick() {
  const now  = new Date();
  const diff = expiryDate - now;

  if (diff <= 0) {
    cdDays.textContent    = '000';
    cdHours.textContent   = '00';
    cdMinutes.textContent = '00';
    cdSeconds.textContent = '00';
    statRemaining.textContent = '0';
    statPercent.textContent   = '100.00%';
    return;
  }

  const totalSec = Math.floor(diff / 1000);
  const secs  = totalSec % 60;
  const mins  = Math.floor(totalSec / 60) % 60;
  const hours = Math.floor(totalSec / 3600) % 24;
  const days  = Math.floor(totalSec / 86400);

  cdDays.textContent    = String(days).padStart(4, '0');
  cdHours.textContent   = String(hours).padStart(2, '0');
  cdMinutes.textContent = String(mins).padStart(2, '0');
  cdSeconds.textContent = String(secs).padStart(2, '0');

  // Stats (day-resolution)
  const today   = floorToDay(now);
  const birth   = floorToDay(birthDate);
  const elapsed = Math.max(0, Math.round((today - birth) / MS_PER_DAY));
  const remaining = Math.max(0, totalDays - elapsed);
  const pct = ((elapsed / totalDays) * 100).toFixed(2);

  statElapsed.textContent   = elapsed.toLocaleString();
  statRemaining.textContent = remaining.toLocaleString();
  statPercent.textContent   = pct + '%';
}

// ── LIFE GRID (CANVAS) ────────────────────────────────────────────────────────
function drawGrid() {
  const today   = floorToDay(new Date());
  const birth   = floorToDay(birthDate);
  const elapsed = Math.max(0, Math.round((today - birth) / MS_PER_DAY));

  // Responsive sizing
  const containerWidth = canvas.parentElement.clientWidth || 900;
  const CELL  = 8;    // px per cell (including gap)
  const GAP   = 1;    // px gap
  const INNER = CELL - GAP;  // drawn square size

  // Fit columns to container, clamp sensibly
  const cols = Math.max(30, Math.min(365, Math.floor(containerWidth / CELL)));
  const rows = Math.ceil(totalDays / cols);

  canvas.width  = cols * CELL;
  canvas.height = rows * CELL;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < totalDays; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x   = col * CELL;
    const y   = row * CELL;

    if (i < elapsed) {
      // Elapsed: solid black
      ctx.fillStyle = '#000000';
      ctx.fillRect(x, y, INNER, INNER);
    } else {
      // Remaining: outline only
      ctx.strokeStyle = '#000000';
      ctx.lineWidth   = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, INNER - 1, INNER - 1);
    }
  }
}

// ── MODAL ─────────────────────────────────────────────────────────────────────
function showModal() {
  modalOverlay.classList.remove('hidden');
}

function hideModal() {
  modalOverlay.classList.add('hidden');
}

modalSubmit.addEventListener('click', () => {
  const name = inputName.value.trim();
  const dob  = inputDob.value;   // "YYYY-MM-DD" or ""

  if (!name) {
    modalError.textContent = '! DESIGNATION REQUIRED';
    return;
  }
  if (!dob) {
    modalError.textContent = '! DATE OF BIRTH REQUIRED';
    return;
  }

  const parsed = parseLocalDate(dob);
  const now    = new Date();
  if (parsed >= now) {
    modalError.textContent = '! DATE OF BIRTH MUST BE IN THE PAST';
    return;
  }

  const expiry = addYears(parsed, LIFE_YEARS);
  if (expiry <= now) {
    modalError.textContent = `! LIMIT OF ${LIFE_YEARS} YEARS ALREADY EXCEEDED`;
    return;
  }

  saveProfile(name, dob);
  userName  = name;
  birthDate = parsed;

  hideModal();
  initHud();
});

// Allow Enter key to submit
[inputName, inputDob].forEach(el => {
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter') modalSubmit.click();
  });
});

// ── RESET ─────────────────────────────────────────────────────────────────────
resetBtn.addEventListener('click', () => {
  if (!confirm('RESET USER PROFILE? THIS CANNOT BE UNDONE.')) return;
  clearProfile();
  userName  = null;
  birthDate = null;
  expiryDate = null;
  if (tickInterval) { clearInterval(tickInterval); tickInterval = null; }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  hudUser.textContent = '';
  inputName.value = '';
  inputDob.value  = '';
  modalError.textContent = '';
  showModal();
});

// ── RESIZE ────────────────────────────────────────────────────────────────────
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (birthDate) drawGrid();
  }, 150);
});

// ── BOOTSTRAP ─────────────────────────────────────────────────────────────────
if (loadProfile()) {
  hideModal();
  initHud();
} else {
  showModal();
}
