const DIFFICULTIES = [
  { id: "easy", name: "FÁCIL", sizes: [15, 17, 21] },
  { id: "medium", name: "MÉDIO", sizes: [23, 25, 29] },
  { id: "hard", name: "DIFÍCIL", sizes: [31, 35, 39] },
  { id: "extreme", name: "EXTREMO", sizes: [43, 47, 51] }
];
const STORAGE_KEY = "labirinto.player.v1";
const screens = {
  home: document.querySelector("#homeScreen"),
  levels: document.querySelector("#levelsScreen"),
  game: document.querySelector("#gameScreen")
};
const state = {
  maze: null,
  position: null,
  moves: 0,
  seconds: 0,
  timer: null,
  paused: false,
  solving: false,
  level: 1,
  lives: 3,
  trapTimer: null,
  trapStartedAt: 0,
  fireBoostUntil: 0,
  activatedPlates: new Set(),
  lastFireCycles: new Map(),
  lastMobileSteps: new Map(),
  gameOver: false,
  requestId: 0,
  solverId: 0,
  sound: false,
  audio: null,
  toastTimer: null,
  facing: "down"
};

function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      unlocked: Math.min(12, Math.max(1, Math.floor(Number(saved.unlocked) || 1))),
      completed: Array.isArray(saved.completed)
        ? [...new Set(saved.completed.filter(level => Number.isInteger(level) && level >= 1 && level <= 12))]
        : [],
      games: Array.isArray(saved.games) ? saved.games.slice(0, 30) : [],
      gamesPlayed: Math.max(0, Number(saved.gamesPlayed) || 0),
      bestTime: Number.isFinite(saved.bestTime) ? saved.bestTime : null,
      bestScore: Number.isFinite(saved.bestScore) ? saved.bestScore : 0,
      sound: saved.sound === true
    };
  } catch {
    showToast("Não foi possível ler o progresso salvo neste navegador.");
    return { unlocked: 1, completed: [], games: [], gamesPlayed: 0, bestTime: null, bestScore: 0, sound: false };
  }
}

let progress = readProgress();
state.sound = progress.sound;

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    showToast("O navegador não permitiu salvar seu progresso.");
  }
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  return `${minutes}:${(seconds % 60).toString().padStart(2, "0")}`;
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("visible"), 3000);
}

function refreshHome() {
  document.querySelector("#homeBestTime").textContent =
    progress.bestTime === null ? "—" : formatTime(progress.bestTime);
  document.querySelector("#homeCompleted").innerHTML =
    `${progress.completed.length} <small>/ 12</small>`;
  document.querySelector("#homeGames").textContent = progress.gamesPlayed;
  document.querySelector("#homeBestScore").textContent =
    String(progress.bestScore).padStart(6, "0");
}

function showScreen(name) {
  Object.entries(screens).forEach(([key, screen]) => screen.classList.toggle("hidden", key !== name));
  if (name !== "game") {
    stopTimer();
    stopTrapTimer();
  }
  if (name === "home") refreshHome();
  if (name === "levels") renderLevels();
}

function getStage(level) {
  const difficultyIndex = Math.floor((level - 1) / 3);
  return { difficulty: DIFFICULTIES[difficultyIndex], stage: ((level - 1) % 3) + 1 };
}

function renderLevels() {
  const grid = document.querySelector("#levelsGrid");
  grid.replaceChildren();
  for (let level = 1; level <= 12; level++) {
    const { difficulty, stage } = getStage(level);
    const unlocked = level <= progress.unlocked;
    const completed = progress.completed.includes(level);
    const button = document.createElement("button");
    button.className = `level-card${completed ? " completed" : ""}`;
    button.disabled = !unlocked;
    button.innerHTML = `<span class="level-card-top"><span>FASE ${String(level).padStart(2, "0")}</span><span class="level-status">${completed ? "✓ CONCLUÍDA" : unlocked ? "↗ ABERTA" : "🔒"}</span></span><strong>${difficulty.name}</strong><small>Labirinto ${difficulty.sizes[stage - 1]} × ${difficulty.sizes[stage - 1]}</small>`;
    button.addEventListener("click", () => startGame(level));
    grid.append(button);
  }
}

async function requestMaze(level) {
  const { difficulty, stage } = getStage(level);
  const response = await fetch("/api/mazes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ difficulty: difficulty.id, stage })
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Não foi possível gerar o labirinto.");
  return payload;
}

async function startGame(level) {
  const requestId = ++state.requestId;
  state.solverId++;
  stopTimer();
  stopTrapTimer();
  state.level = level;
  state.facing = "down";
  state.paused = false;
  state.solving = false;
  state.gameOver = false;
  state.lives = 3;
  state.fireBoostUntil = 0;
  state.activatedPlates = new Set();
  state.lastFireCycles = new Map();
  state.lastMobileSteps = new Map();
  state.maze = null;
  state.position = null;
  updateLives();
  const dialog = document.querySelector("#infoDialog");
  if (dialog.open) dialog.close();
  document.querySelector(".dialog-close").classList.remove("hidden");
  document.querySelector("#boardOverlay").classList.add("hidden");
  document.querySelector("#pauseButton").textContent = "Ⅱ PAUSAR";
  document.querySelector("#solverStatus").textContent = "";
  document.querySelector("#pauseButton").disabled = false;
  document.querySelector("#solveButton").disabled = false;
  showScreen("game");
  document.querySelector("#mazeBoard").replaceChildren();
  document.querySelector("#gameLevel").textContent = String(level).padStart(2, "0");
  const { difficulty, stage } = getStage(level);
  document.querySelector("#gameDifficulty").textContent = difficulty.name;
  try {
    const maze = await requestMaze(level);
    if (requestId !== state.requestId) return;
    state.maze = maze;
    state.position = { ...state.maze.start };
    state.moves = 0;
    state.seconds = 0;
    state.trapStartedAt = Date.now();
    document.querySelector("#moves").textContent = "000";
    document.querySelector("#timer").textContent = "00:00";
    drawMaze();
    startTimer();
    startTrapTimer();
    playTone(440, 0.07);
  } catch (error) {
    if (requestId !== state.requestId) return;
    showToast(error.message || "Falha ao conectar com o servidor.");
    showScreen("home");
  }
}

function drawMaze() {
  const board = document.querySelector("#mazeBoard");
  const { rows, size, start, exit } = state.maze;
  board.replaceChildren();
  board.style.setProperty("--maze-size", size);
  const cells = document.createDocumentFragment();
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const cell = document.createElement("div");
      cell.className = `maze-cell${rows[row][column] === "#" ? " wall" : ""}`;
      if (row === start.row && column === start.column) cell.classList.add("start");
      if (row === exit.row && column === exit.column) cell.classList.add("exit");
      cell.dataset.row = row;
      cell.dataset.column = column;
      cells.append(cell);
    }
  }
  board.append(cells);
  state.maze.traps.forEach((trap, index) => {
    const cell = document.querySelector(`.maze-cell[data-row="${trap.position.row}"][data-column="${trap.position.column}"]`);
    if (!cell) return;
    cell.classList.add(`trap-${trap.type}`);
    cell.dataset.trapIndex = index;
    if (state.activatedPlates.has(index)) cell.classList.add("trap-activated");
  });
  renderPlayer();
  updateTrapVisuals();
}

function renderPlayer() {
  document.querySelectorAll(".maze-cell.player").forEach(cell => {
    cell.classList.remove("player", "facing-up", "facing-down", "facing-left", "facing-right");
    cell.querySelector(".adventurer")?.remove();
  });
  if (!state.position) return;
  const cell = document.querySelector(`.maze-cell[data-row="${state.position.row}"][data-column="${state.position.column}"]`);
  if (cell) {
    cell.classList.add("player", `facing-${state.facing}`);
    cell.innerHTML += `<span class="adventurer" aria-hidden="true"><svg viewBox="0 0 48 56" xmlns="http://www.w3.org/2000/svg"><ellipse cx="24" cy="51" rx="14" ry="4" fill="#08090d" opacity=".55"/><path d="M12 26 7 48l9-2 8 5 8-5 9 2-5-22-12-7z" fill="#7b3929" stroke="#d49a63" stroke-width="2"/><path d="m15 28 9-7 9 7-2 13-7 5-8-5z" fill="#c78b51" stroke="#f0c78a" stroke-width="2"/><path d="m14 29-5 8 7 5m18-13 5 8-7 5" fill="none" stroke="#e7b777" stroke-width="4" stroke-linecap="round"/><path d="M16 17a8 8 0 0 1 16 0v7H16z" fill="#e5bd82" stroke="#fff0c4" stroke-width="2"/><path d="m12 18 12-8 12 8z" fill="#564132" stroke="#c28a56" stroke-width="2"/><path d="M19 19h2" stroke="#38271f" stroke-width="2" stroke-linecap="round"/></svg></span>`;
  }
}

function move(direction) {
  if (!state.maze || state.paused || state.solving || state.gameOver) return;
  const delta = {
    up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1]
  }[direction];
  if (!delta) return;
  state.facing = direction;
  const row = state.position.row + delta[0];
  const column = state.position.column + delta[1];
  if (row < 0 || row >= state.maze.size || column < 0 || column >= state.maze.size) return;
  if (state.maze.rows[row][column] === "#") {
    playTone(115, 0.045);
    return;
  }
  const previousCell = document.querySelector(`.maze-cell[data-row="${state.position.row}"][data-column="${state.position.column}"]`);
  const previousRect = previousCell?.getBoundingClientRect();
  const oldCell = document.querySelector(`.maze-cell[data-row="${state.position.row}"][data-column="${state.position.column}"]`);
  if (oldCell && !oldCell.classList.contains("start")) oldCell.classList.add("visited");
  state.position = { row, column };
  state.moves++;
  document.querySelector("#moves").textContent = String(state.moves).padStart(3, "0");
  renderPlayer();
  const sprite = document.querySelector(".maze-cell.player .adventurer");
  const nextRect = sprite?.getBoundingClientRect();
  if (previousRect && nextRect && sprite?.animate) {
    const offsetX = previousRect.left + previousRect.width / 2 - (nextRect.left + nextRect.width / 2);
    const offsetY = previousRect.top + previousRect.height / 2 - (nextRect.top + nextRect.height / 2);
    sprite.animate(
      [{ translate: `${offsetX}px ${offsetY}px` }, { translate: "0 0" }],
      { duration: 145, easing: "cubic-bezier(.2,.75,.25,1)" }
    );
  }
  updateTrapVisuals();
  activateTrapsAtPlayer();
  if (state.gameOver) return;
  playTone(310 + Math.random() * 90, 0.035);
  if (row === state.maze.exit.row && column === state.maze.exit.column) finishGame();
}

function startTimer() {
  stopTimer();
  state.timer = setInterval(() => {
    if (!state.paused && !state.solving) {
      state.seconds++;
      document.querySelector("#timer").textContent = formatTime(state.seconds);
    }
  }, 1000);
}

function stopTimer() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
}

function stopTrapTimer() {
  if (state.trapTimer) clearInterval(state.trapTimer);
  state.trapTimer = null;
}

function updateLives() {
  const lives = document.querySelector("#lives");
  lives.innerHTML = Array.from({ length: 3 }, (_, index) =>
    `<span class="life-heart${index < state.lives ? " alive" : ""}">♥</span>`).join("");
  lives.setAttribute("aria-label", `${state.lives} de 3 vidas restantes`);
}

function trapPosition(trap, elapsed) {
  if (trap.type !== "mobile" || trap.patrolPath.length === 0) return trap.position;
  const step = Math.floor(elapsed / 800);
  return trap.patrolPath[step % trap.patrolPath.length];
}

function fireCycle(trap, elapsed) {
  return Math.floor((elapsed + trap.offsetMilliseconds) / trap.periodMilliseconds);
}

function isFireActive(trap, elapsed) {
  if (Date.now() < state.fireBoostUntil) return true;
  const phase = (elapsed + trap.offsetMilliseconds) % trap.periodMilliseconds;
  return phase < trap.activeMilliseconds;
}

function damagePlayer(reason) {
  if (state.gameOver) return;
  state.lives--;
  updateLives();
  playTone(150, 0.12);
  const cell = document.querySelector(`.maze-cell[data-row="${state.position.row}"][data-column="${state.position.column}"]`);
  const board = document.querySelector("#mazeBoard");
  cell?.classList.add("trap-hit");
  board.classList.add("damage-flash");
  setTimeout(() => {
    cell?.classList.remove("trap-hit");
    board.classList.remove("damage-flash");
  }, 420);
  if (state.lives === 0) {
    state.gameOver = true;
    stopTimer();
    stopTrapTimer();
    const dialog = document.querySelector("#infoDialog");
    document.querySelector(".dialog-close").classList.add("hidden");
    document.querySelector("#dialogContent").innerHTML =
      `<div class="eyebrow"><span class="eyebrow-line"></span> FIM DE JOGO</div><h2>As armadilhas venceram<span class="hero-period">.</span></h2><p>Suas vidas acabaram na fase ${String(state.level).padStart(2, "0")}. Recomece e tente outro caminho.</p><div class="dialog-actions"><button class="button button-primary sidebar-button" data-action="restart">↺ TENTAR NOVAMENTE</button><button class="button button-outline" data-action="home">MENU</button></div>`;
    dialog.showModal();
    return;
  }
  showToast(`${reason}: você perdeu uma vida. Restam ${state.lives}.`);
}

function updateTrapVisuals() {
  if (!state.maze || state.paused || state.solving || state.gameOver) return;
  const elapsed = Math.max(0, Date.now() - state.trapStartedAt);
  const mobileStep = Math.floor(elapsed / 800);
  document.querySelectorAll(".maze-cell.trap-mobile-current").forEach(cell =>
    cell.classList.remove("trap-mobile-current"));

  state.maze.traps.forEach((trap, index) => {
    const cell = document.querySelector(`.maze-cell[data-trap-index="${index}"]`);
    if (trap.type === "fire") {
      const active = isFireActive(trap, elapsed);
      cell?.classList.toggle("trap-active", active);
      if (active && state.position.row === trap.position.row && state.position.column === trap.position.column) {
        const cycle = fireCycle(trap, elapsed);
        if (state.lastFireCycles.get(index) !== cycle) {
          state.lastFireCycles.set(index, cycle);
          damagePlayer("Fogo");
        }
      }
    } else if (trap.type === "mobile") {
      const position = trapPosition(trap, elapsed);
      const mobileCell = document.querySelector(`.maze-cell[data-row="${position.row}"][data-column="${position.column}"]`);
      mobileCell?.classList.add("trap-mobile-current");
      if (state.position.row === position.row && state.position.column === position.column &&
          state.lastMobileSteps.get(index) !== mobileStep) {
        state.lastMobileSteps.set(index, mobileStep);
        damagePlayer("Armadilha móvel");
      }
    }
  });
}

function activateTrapsAtPlayer() {
  state.maze.traps.forEach((trap, index) => {
    if (trap.position.row !== state.position.row || trap.position.column !== state.position.column) return;
    if (trap.type === "spikes") {
      damagePlayer("Espinhos");
    } else if (trap.type === "pressure" && !state.activatedPlates.has(index)) {
      state.activatedPlates.add(index);
      document.querySelector(`.maze-cell[data-trap-index="${index}"]`)?.classList.add("trap-activated");
      state.fireBoostUntil = Date.now() + 2200;
      showToast("Placa ativada: as armadilhas de fogo acenderam!");
      playTone(520, 0.1);
      updateTrapVisuals();
    }
  });
}

function startTrapTimer() {
  stopTrapTimer();
  state.trapTimer = setInterval(updateTrapVisuals, 120);
}

function setPaused(paused) {
  if (state.solving || state.gameOver) return;
  state.paused = paused;
  document.querySelector("#boardOverlay").classList.toggle("hidden", !paused);
  document.querySelector("#pauseButton").textContent = paused ? "▶ RETOMAR" : "Ⅱ PAUSAR";
}

function calculateScore() {
  const difficultyIndex = Math.floor((state.level - 1) / 3);
  const base = Math.max(100, 1200 - state.seconds * 4 - state.moves * 2);
  return Math.round(base * (1 + difficultyIndex * 0.35));
}

function finishGame() {
  stopTimer();
  stopTrapTimer();
  state.gameOver = true;
  const score = calculateScore();
  progress.completed = [...new Set([...progress.completed, state.level])].sort((a, b) => a - b);
  progress.unlocked = Math.max(progress.unlocked, Math.min(12, state.level + 1));
  progress.games.unshift({ level: state.level, time: state.seconds, moves: state.moves, score, date: new Date().toISOString() });
  progress.games = progress.games.slice(0, 30);
  progress.gamesPlayed++;
  if (progress.bestTime === null || state.seconds < progress.bestTime) progress.bestTime = state.seconds;
  progress.bestScore = Math.max(progress.bestScore, score);
  saveProgress();
  playTone(660, 0.12);
  setTimeout(() => playTone(880, 0.16), 110);
  const dialog = document.querySelector("#infoDialog");
  document.querySelector("#dialogContent").innerHTML = `<div class="eyebrow"><span class="eyebrow-line"></span> SAÍDA ENCONTRADA</div><h2>Você escapou<span class="hero-period">.</span></h2><p>Fase ${String(state.level).padStart(2, "0")} concluída. Um novo caminho espera por você.</p><p class="dialog-score">+ ${score.toLocaleString("pt-BR")} PONTOS</p><p>Tempo ${formatTime(state.seconds)} &nbsp;·&nbsp; ${state.moves} movimentos</p><div class="dialog-actions"><button class="button button-primary sidebar-button" data-action="next-level">PRÓXIMA FASE →</button><button class="button button-outline" data-action="home">MENU</button></div>`;
  dialog.showModal();
  showScreen("game");
}

function restartGame() {
  if (!state.maze) return;
  const dialog = document.querySelector("#infoDialog");
  if (dialog.open) dialog.close();
  document.querySelector(".dialog-close").classList.remove("hidden");
  state.solverId++;
  state.facing = "down";
  state.solving = false;
  state.paused = false;
  state.gameOver = false;
  state.lives = 3;
  state.fireBoostUntil = 0;
  state.activatedPlates = new Set();
  state.lastFireCycles = new Map();
  state.lastMobileSteps = new Map();
  document.querySelectorAll(".maze-cell.trap-activated").forEach(cell => cell.classList.remove("trap-activated"));
  state.position = { ...state.maze.start };
  state.moves = 0;
  state.seconds = 0;
  state.trapStartedAt = Date.now();
  document.querySelectorAll(".maze-cell.visited, .maze-cell.path").forEach(cell => {
    cell.classList.remove("visited", "path");
  });
  document.querySelector("#moves").textContent = "000";
  document.querySelector("#timer").textContent = "00:00";
  updateLives();
  document.querySelector("#solverStatus").textContent = "";
  document.querySelector("#boardOverlay").classList.add("hidden");
  document.querySelector("#pauseButton").textContent = "Ⅱ PAUSAR";
  document.querySelector("#pauseButton").disabled = false;
  document.querySelector("#solveButton").disabled = false;
  renderPlayer();
  updateTrapVisuals();
  startTimer();
  startTrapTimer();
}

async function solveMaze() {
  if (!state.maze || state.paused || state.solving) return;
  const maze = state.maze;
  const solverId = ++state.solverId;
  state.solving = true;
  const button = document.querySelector("#solveButton");
  const status = document.querySelector("#solverStatus");
  button.disabled = true;
  document.querySelector("#pauseButton").disabled = true;
  status.textContent = "BUSCANDO...";
  try {
    const response = await fetch("/api/mazes/solve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rows: maze.rows,
        start: state.position,
        exit: maze.exit,
        traps: maze.traps
          .flatMap(trap => [trap.position, ...(trap.patrolPath || [])])
          .filter(position => position.row !== state.position.row || position.column !== state.position.column)
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Não foi possível resolver o labirinto.");
    if (solverId !== state.solverId || maze !== state.maze) return;
    if (!result.solved || result.path.length === 0) {
      status.textContent = "";
      showToast("Não foi encontrada uma solução para este labirinto.");
      return;
    }

    const interval = maze.size > 35 ? 9 : 17;
    for (let index = 0; index < result.path.length; index++) {
      if (solverId !== state.solverId || maze !== state.maze) return;
      const point = result.path[index];
      const cell = document.querySelector(`.maze-cell[data-row="${point.row}"][data-column="${point.column}"]`);
      if (cell && !cell.classList.contains("start") && !cell.classList.contains("exit")) cell.classList.add("path");
      if (index % 12 === 0) await new Promise(resolve => setTimeout(resolve, interval));
    }
    status.textContent = `${result.exploredCells} CÉLULAS EXPLORADAS`;
    showToast("Caminho encontrado pela busca recursiva. Agora siga a trilha.");
  } catch (error) {
    if (solverId !== state.solverId || maze !== state.maze) return;
    showToast(error.message || "Falha ao conectar com o servidor.");
    status.textContent = "";
  } finally {
    if (solverId === state.solverId) {
      state.solving = false;
      button.disabled = false;
      document.querySelector("#pauseButton").disabled = false;
    }
  }
}

function playTone(frequency, duration) {
  if (!state.sound) return;
  try {
    state.audio ||= new AudioContext();
    const oscillator = state.audio.createOscillator();
    const gain = state.audio.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = "sine";
    gain.gain.setValueAtTime(0.055, state.audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, state.audio.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(state.audio.destination);
    oscillator.start();
    oscillator.stop(state.audio.currentTime + duration);
  } catch {
    showToast("O áudio não está disponível neste navegador.");
  }
}

function openDialog(kind) {
  const content = document.querySelector("#dialogContent");
  if (kind === "howto") {
    content.innerHTML = `<div class="eyebrow"><span class="eyebrow-line"></span> GUIA RÁPIDO</div><h2>Encontre seu caminho.</h2><p>Leve o ponto luminoso ciano até a saída verde. Cada labirinto é gerado na hora — não existe um mapa igual ao outro.</p><ul><li>Use <b>W A S D</b> ou as setas do teclado.</li><li>No celular, use os controles abaixo do labirinto.</li><li>Você começa com 3 vidas: evite espinhos, fogo ativo e armadilhas móveis.</li><li>Placas de pressão acendem temporariamente as armadilhas de fogo.</li><li>Resolver revela uma rota segura encontrada pelo algoritmo recursivo.</li></ul>`;
  } else if (kind === "history") {
    const recent = progress.games.slice(0, 10);
    const rows = recent.length
      ? recent.map(game => `<p>FASE ${String(game.level).padStart(2, "0")} &nbsp;·&nbsp; ${formatTime(game.time)} &nbsp;·&nbsp; ${game.moves} MOV. &nbsp;·&nbsp; ${game.score.toLocaleString("pt-BR")} PTS</p>`).join("")
      : "<p>As partidas concluídas aparecerão aqui.</p>";
    content.innerHTML = `<div class="eyebrow"><span class="eyebrow-line"></span> SEU PROGRESSO</div><h2>Histórico.</h2><p>${progress.gamesPlayed} partidas jogadas · ${progress.completed.length} fases concluídas</p>${rows}`;
  } else {
    content.innerHTML = `<div class="eyebrow"><span class="eyebrow-line"></span> PREFERÊNCIAS</div><h2>Configurações</h2><label class="setting-row"><span>Efeitos sonoros</span><input id="soundToggle" class="switch" type="checkbox" ${state.sound ? "checked" : ""}></label><p>Recorde, fases e histórico ficam salvos somente neste navegador.</p>`;
  }
  document.querySelector("#infoDialog").showModal();
  const toggle = document.querySelector("#soundToggle");
  if (toggle) toggle.addEventListener("change", () => {
    state.sound = toggle.checked;
    progress.sound = state.sound;
    saveProgress();
    playTone(520, 0.06);
  });
}

document.addEventListener("click", event => {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  if (action === "home") {
    state.requestId++;
    state.solverId++;
    const dialog = document.querySelector("#infoDialog");
    if (dialog.open) dialog.close();
    state.maze = null;
    state.solving = false;
    showScreen("home");
  }
  if (action === "play") startGame(progress.unlocked);
  if (action === "levels") showScreen("levels");
  if (action === "settings" || action === "howto") openDialog(action);
  if (action === "history") openDialog(action);
  if (action === "close-dialog") document.querySelector("#infoDialog").close();
  if (action === "pause") setPaused(true);
  if (action === "resume") setPaused(false);
  if (action === "restart") restartGame();
  if (action === "new-maze" && state.maze) startGame(state.level);
  if (action === "solve") solveMaze();
  if (action === "next-level") {
    document.querySelector("#infoDialog").close();
    if (state.level < 12) startGame(state.level + 1);
    else showScreen("levels");
  }
});

document.addEventListener("keydown", event => {
  const dialog = document.querySelector("#infoDialog");
  if (dialog.open) return;
  const direction = {
    ArrowUp: "up", w: "up", W: "up",
    ArrowDown: "down", s: "down", S: "down",
    ArrowLeft: "left", a: "left", A: "left",
    ArrowRight: "right", d: "right", D: "right"
  }[event.key];
  if (direction && !screens.game.classList.contains("hidden")) {
    event.preventDefault();
    move(direction);
  }
  if (event.key === "Escape" && !screens.game.classList.contains("hidden")) {
    event.preventDefault();
    setPaused(!state.paused);
  }
});

document.querySelectorAll("[data-move]").forEach(button => {
  button.addEventListener("click", () => move(button.dataset.move));
});

document.querySelector("#infoDialog").addEventListener("click", event => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});

refreshHome();
