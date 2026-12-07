// Shared data and helpers for the student game and the dashboard.

const N_RANGE = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];

const SIGNALS = [
  { id: 'e1', name: 'n² − 4',          f: n => n * n - 4,                       type: 'Even' },
  { id: 'e2', name: '|n| − 2',         f: n => Math.abs(n) - 2,                 type: 'Even' },
  { id: 'e3', name: '3',               f: n => 3,                               type: 'Even' },
  { id: 'e4', name: '(−1)ⁿ',           f: n => (Math.abs(n) % 2 === 0 ? 1 : -1), type: 'Even' },
  { id: 'e5', name: 'n⁴ − 3n²',        f: n => n ** 4 - 3 * n * n,              type: 'Even' },
  { id: 'e6', name: 'u(n) + u(−n)',    f: n => (n >= 0 ? 1 : 0) + (n <= 0 ? 1 : 0), type: 'Even' },
  { id: 'o1', name: '−n',              f: n => -n,                              type: 'Odd' },
  { id: 'o2', name: '2n',              f: n => 2 * n,                           type: 'Odd' },
  { id: 'o3', name: 'n³ − n',          f: n => n ** 3 - n,                      type: 'Odd' },
  { id: 'o4', name: 'n · |n|',         f: n => n * Math.abs(n),                 type: 'Odd' },
  { id: 'o5', name: 'u(n) − u(−n)',    f: n => (n >= 0 ? 1 : 0) - (n <= 0 ? 1 : 0), type: 'Odd' },
  { id: 'x1', name: 'n + 2',           f: n => n + 2,                           type: 'Neither' },
  { id: 'x2', name: 'u(n − 1)',        f: n => (n >= 1 ? 1 : 0),                type: 'Neither' },
  { id: 'x3', name: 'n² + n',          f: n => n * n + n,                       type: 'Neither' },
  { id: 'x4', name: '(n + 1)²',        f: n => (n + 1) ** 2,                    type: 'Neither' },
  { id: 'x5', name: 'n³ + 1',          f: n => n ** 3 + 1,                      type: 'Neither' }
];

const TOTAL_ROUNDS = SIGNALS.length; // one call per square
const BOARD_SIZE = 4;
const PENALTY_MS = 5000; // added to the time for each wrong answer or skip

function firebaseReady() {
  const c = window.FIREBASE_CONFIG || {};
  return Boolean(c.apiKey && c.databaseURL);
}

function initDb() {
  if (!firebaseReady()) return null;
  if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
  return firebase.database();
}

function fmtTime(ms) {
  if (ms == null || isNaN(ms)) return '–';
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const rest = String(s % 60).padStart(2, '0');
  const tenths = Math.floor((ms % 1000) / 100);
  return `${m}:${rest}.${tenths}`;
}

// Rank: more correct first, then less time.
function rankPlayers(list, now) {
  return list
    .map(p => ({ ...p, elapsed: p.finished ? p.timeMs : (p.startedAt ? now - p.startedAt + (p.penaltyMs || 0) : null) }))
    .sort((a, b) => {
      if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return (a.elapsed ?? Infinity) - (b.elapsed ?? Infinity);
    });
}

// Tiny stem plot as SVG for a bingo square.
function miniStem(sig) {
  const xs = N_RANGE.map(sig.f);
  const W = 110, H = 54, P = 6;
  const lo = Math.min(0, ...xs), hi = Math.max(0, ...xs);
  const span = (hi - lo) || 1;
  const sx = i => P + i * (W - 2 * P) / (N_RANGE.length - 1);
  const sy = v => P + (hi - v) / span * (H - 2 * P);
  const z = sy(0);
  let g = `<line x1="${P}" x2="${W - P}" y1="${z}" y2="${z}" stroke="currentColor" stroke-opacity="0.45" stroke-width="1"/>`;
  g += `<line x1="${sx(5)}" x2="${sx(5)}" y1="${P}" y2="${H - P}" stroke="currentColor" stroke-opacity="0.25" stroke-dasharray="2 2"/>`;
  xs.forEach((v, i) => {
    g += `<line x1="${sx(i)}" x2="${sx(i)}" y1="${z}" y2="${sy(v)}" stroke="currentColor" stroke-width="1.6"/>`;
    g += `<circle cx="${sx(i)}" cy="${sy(v)}" r="2.3" fill="currentColor"/>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`;
}
