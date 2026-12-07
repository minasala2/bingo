// Student side of Symmetry Bingo.
(function () {
  const db = initDb();
  if (!db) document.getElementById('cfgBanner').classList.remove('hidden');

  const $ = id => document.getElementById(id);
  const screens = ['screen-name', 'screen-menu', 'screen-game', 'screen-result'];
  const show = id => screens.forEach(s => $(s).classList.toggle('hidden', s !== id));

  const LINES = (() => {
    const k = BOARD_SIZE, L = [];
    for (let r = 0; r < k; r++) L.push([...Array(k)].map((_, c) => r * k + c));
    for (let c = 0; c < k; c++) L.push([...Array(k)].map((_, r) => r * k + c));
    L.push([...Array(k)].map((_, i) => i * k + i));
    L.push([...Array(k)].map((_, i) => i * k + (k - 1 - i)));
    return L;
  })();

  let name = '';
  let playerRef = null;
  let card = [];
  let marked = [];
  let round = 0;
  let score = 0;
  let call = null;
  let startedAt = 0;
  let timer = null;
  let locked = false;
  let bingoLines = 0;
  let penaltyMs = 0;
  const history = [];

  function shuffle(a) {
    const b = [...a];
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  }

  function save(extra) {
    if (!playerRef) return;
    playerRef.update({
      name,
      score,
      answered: history.length,
      total: TOTAL_ROUNDS,
      startedAt: startedAt || null,
      penaltyMs,
      updatedAt: firebase.database.ServerValue.TIMESTAMP,
      ...extra
    }).catch(() => {});
  }

  // ---- name screen ----
  $('nameBtn').addEventListener('click', () => {
    const v = $('nameInput').value.trim().replace(/\s+/g, ' ');
    if (v.split(' ').length < 2) {
      $('nameErr').textContent = 'Please write your first and last name.';
      return;
    }
    name = v;
    if (db) {
      playerRef = db.ref('bingo/players').push();
      playerRef.set({
        name, score: 0, answered: 0, total: TOTAL_ROUNDS,
        finished: false, joinedAt: firebase.database.ServerValue.TIMESTAMP
      }).catch(() => {});
      playerRef.onDisconnect().update({ disconnected: true });
    }
    $('menuName').textContent = name.split(' ')[0];
    show('screen-menu');
  });
  $('nameInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('nameBtn').click(); });

  // ---- start ----
  $('startBtn').addEventListener('click', () => {
    card = shuffle(SIGNALS);
    marked = new Array(card.length).fill(false);
    round = 0; score = 0; bingoLines = 0; penaltyMs = 0; history.length = 0;
    startedAt = Date.now();
    save({ startedAt, finished: false });
    $('hudName').textContent = name;
    $('hudTotal').textContent = TOTAL_ROUNDS;
    drawBoard();
    show('screen-game');
    timer = setInterval(() => { $('hudTime').textContent = fmtTime(Date.now() - startedAt + penaltyMs); }, 100);
    nextRound();
  });

  function nextRound() {
    const open = card.filter((s, i) => !marked[i]);
    if (round >= TOTAL_ROUNDS || open.length === 0) return finish();
    const types = [...new Set(open.map(s => s.type))];
    call = types[Math.floor(Math.random() * types.length)];
    round += 1;
    $('hudRound').textContent = round;
    $('callType').textContent = call;
    $('feedback').textContent = '';
    $('feedback').className = 'feedback';
    locked = false;
  }

  function drawBoard() {
    const winning = new Set(LINES.filter(l => l.every(i => marked[i])).flat());
    $('board').innerHTML = '';
    card.forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cell' + (marked[i] ? ' marked' : '') + (winning.has(i) ? ' bingo' : '');
      b.innerHTML = `${miniStem(s)}<span>${s.name}</span>`;
      b.setAttribute('aria-label', `${s.name}${marked[i] ? ', marked' : ''}`);
      b.disabled = marked[i];
      b.addEventListener('click', () => pick(i, b));
      $('board').appendChild(b);
    });
  }

  function pick(i, el) {
    if (locked || marked[i]) return;
    locked = true;
    const s = card[i];
    const right = s.type === call;
    history.push({ call, picked: s.name, actual: s.type, right });
    if (right) {
      score += 1;
      marked[i] = true;
      $('hudScore').textContent = score;
      $('feedback').textContent = `Correct! ${s.name} is ${s.type}.`;
      $('feedback').className = 'feedback good';
      const lines = LINES.filter(l => l.every(k => marked[k])).length;
      if (lines > bingoLines) {
        bingoLines = lines;
        $('bingoFlash').textContent = 'BINGO!';
        setTimeout(() => { $('bingoFlash').textContent = ''; }, 1400);
      }
      drawBoard();
    } else {
      el.classList.add('wrong');
      penaltyMs += PENALTY_MS;
      $('feedback').textContent = `Not quite: ${s.name} is ${s.type}. +5 s`;
      $('feedback').className = 'feedback bad';
    }
    save({ bingoLines });
    setTimeout(() => { drawBoard(); nextRound(); }, right ? 700 : 1300);
  }

  $('skipBtn').addEventListener('click', () => {
    if (locked) return;
    locked = true;
    const answer = card.find((sig, i) => !marked[i] && sig.type === call);
    history.push({ call, picked: null, actual: null, right: false, answer: answer ? answer.name : '' });
    penaltyMs += PENALTY_MS;
    $('feedback').textContent = answer ? `Skipped. ${answer.name} was ${call}. +5 s` : 'Skipped. +5 s';
    $('feedback').className = 'feedback bad';
    save({ bingoLines });
    setTimeout(() => { drawBoard(); nextRound(); }, 1800);
  });

  function finish() {
    clearInterval(timer);
    const timeMs = Date.now() - startedAt + penaltyMs;
    save({ finished: true, timeMs, bingoLines, finishedAt: firebase.database.ServerValue.TIMESTAMP });
    if (playerRef) playerRef.onDisconnect().cancel();
    $('resName').textContent = name.split(' ')[0];
    $('resScore').textContent = score;
    $('resTotal').textContent = history.length;
    $('resTime').textContent = fmtTime(timeMs);
    $('resPenalty').textContent = penaltyMs ? `includes +${penaltyMs / 1000} s penalty` : 'no penalty';
    $('resLines').textContent = bingoLines;
    $('review').innerHTML = history.map((h, k) =>
      `<tr><td>${k + 1}</td><td>Call: ${h.call}</td><td>${h.picked ? `${h.picked} is ${h.actual}` : `Skipped (answer: ${h.answer})`}</td><td class="${h.right ? 'ok' : 'no'}">${h.right ? '✓' : '✗'}</td></tr>`
    ).join('');
    show('screen-result');
  }
})();
