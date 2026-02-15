// Ion Flip Match v3 (audio only; timer starts when audio is played)

const IONS = [
  { key:"silver",     name:"silver ion",        symbol:"Ag⁺",    audio:"silver.mp3" },
  { key:"carbonate",  name:"carbonate ion",     symbol:"CO₃²⁻",  audio:"carbonate.mp3" },
  { key:"potassium",  name:"potassium ion",    symbol:"K⁺",     audio:"potassium.mp3" },
  { key:"iron3",      name:"iron(III) ion",     symbol:"Fe³⁺",   audio:"iron 3.mp3" },
  { key:"chloride",   name:"chloride ion",      symbol:"Cl⁻",    audio:"chloride.mp3" },
  { key:"oxide",      name:"oxide ion",         symbol:"O²⁻",    audio:"oxide.mp3" },
  { key:"nitrate",    name:"nitrate ion",       symbol:"NO₃⁻",   audio:"nitrate.mp3" },
  { key:"sulfate",    name:"sulfate ion",       symbol:"SO₄²⁻",  audio:"sulfate.mp3" },
  { key:"iron2",      name:"iron(II) ion",      symbol:"Fe²⁺",   audio:"iron 2.mp3" },
  { key:"ammonium",   name:"ammonium ion",      symbol:"NH₄⁺",   audio:"ammonium.mp3" },
  { key:"sodium",     name:"sodium ion",        symbol:"Na⁺",    audio:"sodium.mp3" },
];

const BONUS_WINDOW_SEC = 5;      // +1 if correct within this window (from audio start)
const REMOVE_DELAY_MS = 420;
const FEEDBACK_FLASH_MS = 520;

// State
let deck = [];
let promptOrder = [];
let promptIndex = -1;
let locked = true;

let score = 0, correct = 0, wrong = 0, bonusHits = 0;

// Timer state
let roundStartMs = null;         // null until audio starts
let timerInterval = null;
let misses = new Map();

// Elements
const gridEl = document.getElementById('grid');
const ionNameEl = document.getElementById('ionName');
const playBtn = document.getElementById('playBtn');
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const scoreTxt = document.getElementById('scoreTxt');
const correctTxt = document.getElementById('correctTxt');
const wrongTxt = document.getElementById('wrongTxt');
const bonusTxt = document.getElementById('bonusTxt');
const roundTxt = document.getElementById('roundTxt');
const totalTxt = document.getElementById('totalTxt');
const logEl = document.getElementById('log');
const timerBar = document.getElementById('timerBar');
const timeLeftTxt = document.getElementById('timeLeftTxt');
const bonusSecTxt = document.getElementById('bonusSecTxt');
const audioEl = document.getElementById('audio');
const endPanel = document.getElementById('endPanel');
const finalScoreEl = document.getElementById('finalScore');
const missTable = document.getElementById('missTable');

bonusSecTxt.textContent = BONUS_WINDOW_SEC.toString();

function shuffle(arr){
  const a = arr.slice();
  for(let i=a.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function setLog(msg, tone=""){
  logEl.textContent = msg || "";
  logEl.style.color = tone==="good" ? "rgba(43,213,118,.95)"
                  : tone==="bad"  ? "rgba(255,92,122,.95)"
                  : tone==="warn" ? "rgba(255,209,102,.95)"
                  : "var(--muted)";
}

function updateStats(){
  scoreTxt.textContent = score.toString();
  correctTxt.textContent = correct.toString();
  wrongTxt.textContent = wrong.toString();
  bonusTxt.textContent = bonusHits.toString();
  roundTxt.textContent = Math.max(0, promptIndex+1).toString();
  totalTxt.textContent = promptOrder.length.toString();
}

function buildDeck(){
  deck = shuffle(IONS);
  gridEl.innerHTML = "";
  deck.forEach((ion, idx) => {
    const card = document.createElement('div');
    card.className = "card";
    card.dataset.key = ion.key;
    card.dataset.idx = idx.toString();
    card.textContent = ion.symbol;

    card.addEventListener('click', () => onCardClick(card));
    gridEl.appendChild(card);
  });
}

function startGame(){
  endPanel.style.display = "none";
  score = 0; correct = 0; wrong = 0; bonusHits = 0;
  misses = new Map();
  locked = false;
  promptOrder = shuffle(IONS);
  promptIndex = -1;

  buildDeck();

  playBtn.disabled = false;
  resetBtn.disabled = false;
  updateStats();
  nextPrompt();
}

function resetAll(){
  stopTimer();
  buildDeck();
  ionNameEl.textContent = "Listen and choose the correct ion symbol";
  setLog("");
  locked = true;
  promptOrder = [];
  promptIndex = -1;
  score = 0; correct = 0; wrong = 0; bonusHits = 0;
  misses = new Map();
  updateStats();
  playBtn.disabled = true;
  resetBtn.disabled = true;
  endPanel.style.display = "none";
  timerBar.style.transform = "scaleX(1)";
  timeLeftTxt.textContent = "—";
  roundStartMs = null;
}

function nextPrompt(){
  stopTimer();
  roundStartMs = null;
  timerBar.style.transform = "scaleX(1)";
  timeLeftTxt.textContent = "—";

  promptIndex++;
  if(promptIndex >= promptOrder.length){
    endGame();
    return;
  }

  // Do NOT reveal ion name. Wait for audio to start timer.
  ionNameEl.textContent = "Listen and choose the correct ion symbol";
  setLog("Press Play Audio to begin this round (timer starts on audio).", "warn");

  // Preload audio (but do not start timer yet)
  const ion = promptOrder[promptIndex];
  audioEl.src = encodeURI(ion.audio);
  audioEl.load();

  updateStats();
}

function startTimer(){
  const start = performance.now();
  const duration = BONUS_WINDOW_SEC * 1000;
  timerBar.style.transform = "scaleX(1)";
  timeLeftTxt.textContent = BONUS_WINDOW_SEC.toString() + "s";

  timerInterval = setInterval(() => {
    const t = performance.now() - start;
    const remaining = Math.max(0, duration - t);
    const frac = remaining / duration;
    timerBar.style.transform = `scaleX(${frac})`;
    timeLeftTxt.textContent = (remaining/1000).toFixed(1) + "s";
    if(remaining <= 0){
      clearInterval(timerInterval);
      timerInterval = null;
      timeLeftTxt.textContent = "0.0s";
    }
  }, 60);
}

function stopTimer(){
  if(timerInterval){
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function playAudio(){
  if(locked || promptIndex < 0 || promptIndex >= promptOrder.length) return;
  const ion = promptOrder[promptIndex];
  audioEl.src = encodeURI(ion.audio);

  // Start timer on first play of the round
  if(roundStartMs === null){
    roundStartMs = performance.now();
    startTimer();
    setLog("Timer started. Click the correct symbol.", "");
  }

  audioEl.play().catch(() => {
    setLog("Audio couldn't play. Ensure mp3 files are in the same folder as index.html.", "warn");
  });
}

function flash(card, good){
  card.classList.remove('flashGood','flashBad');
  card.classList.add(good ? 'flashGood' : 'flashBad');
  setTimeout(() => card.classList.remove('flashGood','flashBad'), FEEDBACK_FLASH_MS);
}

function disableAllCards(disabled){
  document.querySelectorAll('.card').forEach(c => {
    if(c.classList.contains('removed')) return;
    c.classList.toggle('disabled', disabled);
  });
}

function onCardClick(card){
  if(locked || promptIndex < 0) return;
  if(card.classList.contains('removed')) return;
  if(card.classList.contains('disabled')) return;

  // Require audio start before guessing (timer begins when audio is played)
  if(roundStartMs === null){
    setLog("Press Play Audio first to start the timer.", "warn");
    return;
  }

  locked = true;
  disableAllCards(true);

  const ion = promptOrder[promptIndex];
  const chosenKey = card.dataset.key;
  const elapsedSec = (performance.now() - roundStartMs) / 1000;
  const gotBonus = elapsedSec <= BONUS_WINDOW_SEC;

  if(chosenKey === ion.key){
    const delta = 2 + (gotBonus ? 1 : 0);
    score += delta;
    correct += 1;
    if(gotBonus) bonusHits += 1;
    flash(card, true);
    setLog(
      gotBonus
        ? `Correct! +2 points, plus +1 timer bonus (${elapsedSec.toFixed(1)}s).`
        : `Correct! +2 points. (${elapsedSec.toFixed(1)}s)`,
      "good"
    );
    stopTimer();

    setTimeout(() => {
      card.classList.add('removed');
      locked = false;
      disableAllCards(false);
      setTimeout(nextPrompt, REMOVE_DELAY_MS);
    }, 260);

  } else {
    score -= 1;
    wrong += 1;
    misses.set(ion.key, (misses.get(ion.key) || 0) + 1);
    flash(card, false);
    setLog("Not quite. −1 point.", "bad");

    setTimeout(() => {
      locked = false;
      disableAllCards(false);
    }, 360);
  }

  updateStats();
}

function endGame(){
  locked = true;
  playBtn.disabled = true;
  stopTimer();
  ionNameEl.textContent = "Game complete";
  timeLeftTxt.textContent = "—";
  timerBar.style.transform = "scaleX(1)";
  setLog("Finished. Reset to play again.", "");
  finalScoreEl.textContent = score.toString();

  // Show symbols in results (no names)
  missTable.innerHTML = "";
  const rows = IONS.map(i => ({symbol:i.symbol, wrong:(misses.get(i.key)||0)}))
                  .filter(r => r.wrong > 0)
                  .sort((a,b)=>b.wrong-a.wrong);

  if(rows.length === 0){
    const tr = document.createElement('tr');
    tr.innerHTML = `<td colspan="2">No wrong clicks recorded. Suspiciously impressive.</td>`;
    missTable.appendChild(tr);
  } else {
    rows.forEach(r => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${r.symbol}</td><td class="right">${r.wrong}</td>`;
      missTable.appendChild(tr);
    });
  }

  endPanel.style.display = "block";
}

// Buttons / shortcuts
startBtn.addEventListener('click', startGame);
resetBtn.addEventListener('click', resetAll);
playBtn.addEventListener('click', playAudio);

window.addEventListener('keydown', (e) => {
  if(e.code === "Space"){
    e.preventDefault();
    playAudio();
  }
  if(e.code === "Enter"){
    e.preventDefault();
    if(resetBtn.disabled){
      startGame();
    }
  }
});

// Initial setup
totalTxt.textContent = IONS.length.toString();
resetAll();