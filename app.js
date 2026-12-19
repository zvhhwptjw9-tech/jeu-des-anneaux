const SIZE = 4;
const SEARCH_MAX_DEPTH_AFTER_ROOT = 2;
const SEARCH_TIME_LIMIT_MS = 250;
const SEARCH_TIMEOUT = Symbol("search-timeout");
const PLAYER_NAMES = { black: "noirs", white: "blancs" };
const boardElement = document.querySelector("#board");
const statusElement = document.querySelector("#status");
const hintElement = document.querySelector("#hint");
const menuScreen = document.querySelector("#menu-screen");
const gameScreen = document.querySelector("#game-screen");
const placeButton = document.querySelector("#place-button");
const moveButton = document.querySelector("#move-button");
const installButton = document.querySelector("#install-button");

let state;
let mode = "two";
let actionMode = "place";
let selectedCell = null;
let deferredInstallPrompt;

function newGame() {
  return {
    pawns: Array(SIZE * SIZE).fill(null),
    rings: Array(SIZE * SIZE).fill(null),
    pawnsLeft: { black: 4, white: 4 },
    ringsLeft: { black: 16, white: 16 },
    player: "black",
    winner: null,
    draw: false,
  };
}

function isFinished(game) {
  return Boolean(game.winner || game.draw);
}

function getLegalActions(game) {
  if (isFinished(game) || game.ringsLeft[game.player] === 0) return [];
  const actions = [];
  for (let cell = 0; cell < SIZE * SIZE; cell += 1) {
    if (game.pawns[cell] !== null) continue;
    if (game.pawnsLeft[game.player] > 0) actions.push({ type: "place", to: cell });
    const row = Math.floor(cell / SIZE);
    const column = cell % SIZE;
    for (let from = 0; from < SIZE * SIZE; from += 1) {
      if (game.pawns[from] !== game.player) continue;
      const fromRow = Math.floor(from / SIZE);
      const fromColumn = from % SIZE;
      if (Math.max(Math.abs(row - fromRow), Math.abs(column - fromColumn)) === 1) {
        actions.push({ type: "move", from, to: cell });
      }
    }
  }
  return actions;
}

function hasFourRings(game, player) {
  const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let row = 0; row < SIZE; row += 1) {
    for (let column = 0; column < SIZE; column += 1) {
      if (game.rings[row * SIZE + column] !== player) continue;
      for (const [rowStep, columnStep] of directions) {
        let aligned = true;
        for (let step = 1; step < SIZE; step += 1) {
          const nextRow = row + step * rowStep;
          const nextColumn = column + step * columnStep;
          if (
            nextRow < 0 || nextRow >= SIZE || nextColumn < 0 || nextColumn >= SIZE ||
            game.rings[nextRow * SIZE + nextColumn] !== player
          ) {
            aligned = false;
            break;
          }
        }
        if (aligned) return true;
      }
    }
  }
  return false;
}

function applyAction(game, action) {
  const next = {
    ...game,
    pawns: [...game.pawns],
    rings: [...game.rings],
    pawnsLeft: { ...game.pawnsLeft },
    ringsLeft: { ...game.ringsLeft },
  };
  if (action.type === "place") {
    if (next.pawnsLeft[next.player] <= 0 || next.pawns[action.to] !== null) {
      throw new Error("Cette pose n’est pas possible.");
    }
    next.pawns[action.to] = next.player;
    next.pawnsLeft[next.player] -= 1;
  } else {
    const fromRow = Math.floor(action.from / SIZE);
    const fromColumn = action.from % SIZE;
    const toRow = Math.floor(action.to / SIZE);
    const toColumn = action.to % SIZE;
    if (
      next.pawns[action.from] !== next.player || next.pawns[action.to] !== null ||
      Math.max(Math.abs(toRow - fromRow), Math.abs(toColumn - fromColumn)) !== 1
    ) {
      throw new Error("Ce déplacement n’est pas possible.");
    }
    next.pawns[action.from] = null;
    next.pawns[action.to] = next.player;
  }

  next.rings[action.to] = next.player;
  next.ringsLeft[next.player] -= 1;
  if (hasFourRings(next, next.player)) {
    next.winner = next.player;
    return next;
  }
  if (next.ringsLeft.black + next.ringsLeft.white === 0) {
    next.draw = true;
    return next;
  }
  const opponent = next.player === "black" ? "white" : "black";
  next.player = next.ringsLeft[opponent] > 0 ? opponent : next.player;
  return next;
}

function evaluate(game, computer) {
  const opponent = computer === "black" ? "white" : "black";
  if (game.winner === computer) return 100000;
  if (game.winner === opponent) return -100000;
  if (game.draw) return 0;

  const lines = [];
  for (let row = 0; row < SIZE; row += 1) {
    lines.push(Array.from({ length: SIZE }, (_, column) => row * SIZE + column));
    lines.push(Array.from({ length: SIZE }, (_, column) => column * SIZE + row));
  }
  lines.push([0, 5, 10, 15], [3, 6, 9, 12]);
  const values = [0, 2, 12, 100, 0];
  let score = 0;
  for (const line of lines) {
    const rings = line.map((cell) => game.rings[cell]);
    if (rings.includes(computer) && !rings.includes(opponent)) {
      score += values[rings.filter((ring) => ring === computer).length];
    } else if (rings.includes(opponent) && !rings.includes(computer)) {
      score -= values[rings.filter((ring) => ring === opponent).length];
    }
  }
  for (const cell of [5, 6, 9, 10]) {
    if (game.rings[cell] === computer) score += 1;
    if (game.rings[cell] === opponent) score -= 1;
  }
  return score;
}

function orderActions(game, actions, computer, maximizing, deadline) {
  const ordered = [];
  for (const action of actions) {
    if (performance.now() >= deadline) throw SEARCH_TIMEOUT;
    const next = applyAction(game, action);
    ordered.push({ action, next, score: evaluate(next, computer) });
  }
  return ordered.sort((a, b) => maximizing ? b.score - a.score : a.score - b.score);
}

function search(game, depth, computer, alpha, beta, deadline) {
  if (performance.now() >= deadline) throw SEARCH_TIMEOUT;
  if (isFinished(game) || depth === 0) return evaluate(game, computer);
  const actions = getLegalActions(game);
  if (actions.length === 0) return evaluate(game, computer);
  const maximizing = game.player === computer;
  let best = maximizing ? -Infinity : Infinity;
  for (const { next } of orderActions(game, actions, computer, maximizing, deadline)) {
    const score = search(next, depth - 1, computer, alpha, beta, deadline);
    best = maximizing ? Math.max(best, score) : Math.min(best, score);
    if (maximizing) alpha = Math.max(alpha, best);
    else beta = Math.min(beta, best);
    if (alpha >= beta) break;
  }
  return best;
}

function chooseComputerMove(game) {
  const legalActions = getLegalActions(game);
  let bestAction = legalActions[0];
  if (!bestAction) return null;

  const deadline = performance.now() + SEARCH_TIME_LIMIT_MS;
  try {
    const actions = orderActions(game, legalActions, game.player, true, deadline);
    for (let depth = 0; depth <= SEARCH_MAX_DEPTH_AFTER_ROOT; depth += 1) {
      let iterationBestAction = bestAction;
      let iterationBestScore = -Infinity;
      let alpha = -Infinity;
      for (const { action, next } of actions) {
        const score = search(next, depth, game.player, alpha, Infinity, deadline);
        if (score > iterationBestScore) {
          iterationBestScore = score;
          iterationBestAction = action;
        }
        alpha = Math.max(alpha, iterationBestScore);
      }
      bestAction = iterationBestAction;
      actions.sort((a, b) => {
        if (a.action === bestAction) return -1;
        if (b.action === bestAction) return 1;
        return b.score - a.score;
      });
    }
  } catch (error) {
    if (error !== SEARCH_TIMEOUT) throw error;
  }
  return bestAction;
}

function computerIsPlaying() {
  return mode === "computer" && state.player === "white" && !isFinished(state);
}

function setHint(message) {
  hintElement.textContent = message;
}

function formatCounts(player) {
  const pawns = state.pawnsLeft[player];
  const rings = state.ringsLeft[player];
  return `${pawns} ${pawns === 1 ? "pion" : "pions"} · ${rings} ${rings === 1 ? "anneau" : "anneaux"}`;
}

function render() {
  boardElement.replaceChildren();
  for (let cell = 0; cell < SIZE * SIZE; cell += 1) {
    const button = document.createElement("button");
    button.className = "board-cell";
    button.type = "button";
    button.dataset.cell = String(cell);
    button.setAttribute("aria-label", `Ligne ${Math.floor(cell / SIZE) + 1}, colonne ${cell % SIZE + 1}`);
    if (selectedCell === cell) button.classList.add("selected");
    const ring = state.rings[cell];
    if (ring) {
      const ringElement = document.createElement("span");
      ringElement.className = `ring ${ring}`;
      ringElement.setAttribute("aria-hidden", "true");
      button.append(ringElement);
    }
    const pawn = state.pawns[cell];
    if (pawn) {
      const pawnElement = document.createElement("span");
      pawnElement.className = `pawn ${pawn}`;
      pawnElement.setAttribute("aria-hidden", "true");
      button.append(pawnElement);
    }
    boardElement.append(button);
  }

  const activePlayer = PLAYER_NAMES[state.player];
  if (state.winner) {
    statusElement.textContent = `Les ${PLAYER_NAMES[state.winner]} ont gagné`;
    setHint("Belle partie. Lancez une nouvelle partie pour rejouer.");
  } else if (state.draw) {
    statusElement.textContent = "Égalité";
    setHint("Tous les anneaux ont été posés.");
  } else {
    statusElement.textContent = computerIsPlaying() ? "À l’ordinateur (blanc)" : `Aux ${activePlayer}`;
    setHint(computerIsPlaying() ? "L’ordinateur réfléchit…" : "Choisissez de poser ou déplacer un pion.");
  }

  document.querySelector("#black-count").textContent = formatCounts("black");
  document.querySelector("#white-count").textContent = formatCounts("white");
  const locked = isFinished(state) || computerIsPlaying();
  placeButton.disabled = locked || state.pawnsLeft[state.player] === 0;
  moveButton.disabled = locked || !state.pawns.some((pawn) => pawn === state.player);
  placeButton.classList.toggle("active", actionMode === "place");
  moveButton.classList.toggle("active", actionMode === "move");
}

function startGame(selectedMode = mode) {
  mode = selectedMode;
  state = newGame();
  actionMode = "place";
  selectedCell = null;
  menuScreen.hidden = true;
  gameScreen.hidden = false;
  render();
}

function playComputerTurn() {
  if (!computerIsPlaying()) return;
  window.setTimeout(() => {
    if (!computerIsPlaying()) return;
    state = applyAction(state, chooseComputerMove(state));
    selectedCell = null;
    actionMode = state.pawnsLeft[state.player] > 0 ? "place" : "move";
    render();
    if (computerIsPlaying()) playComputerTurn();
  }, 220);
}

function playCell(cell) {
  if (isFinished(state) || computerIsPlaying()) return;
  try {
    if (actionMode === "place") {
      state = applyAction(state, { type: "place", to: cell });
      selectedCell = null;
      actionMode = state.pawnsLeft[state.player] > 0 ? "place" : "move";
    } else if (selectedCell === null) {
      if (state.pawns[cell] !== state.player) throw new Error("Touchez d’abord l’un de vos pions.");
      selectedCell = cell;
    } else if (state.pawns[cell] === state.player) {
      selectedCell = cell;
    } else {
      state = applyAction(state, { type: "move", from: selectedCell, to: cell });
      selectedCell = null;
      actionMode = state.pawnsLeft[state.player] > 0 ? "place" : "move";
    }
    render();
    playComputerTurn();
  } catch (error) {
    setHint(error.message);
  }
}

document.querySelectorAll("[data-mode]").forEach((button) => {
  button.addEventListener("click", () => startGame(button.dataset.mode));
});
boardElement.addEventListener("click", (event) => {
  const cell = event.target.closest("[data-cell]");
  if (cell) playCell(Number(cell.dataset.cell));
});
placeButton.addEventListener("click", () => {
  actionMode = "place";
  selectedCell = null;
  render();
});
moveButton.addEventListener("click", () => {
  actionMode = "move";
  selectedCell = null;
  render();
});
document.querySelector("#restart-button").addEventListener("click", () => startGame());
document.querySelector("#menu-button").addEventListener("click", () => {
  gameScreen.hidden = true;
  menuScreen.hidden = false;
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installButton.hidden = false;
});
installButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installButton.hidden = true;
});
window.addEventListener("appinstalled", () => {
  installButton.hidden = true;
  deferredInstallPrompt = null;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}