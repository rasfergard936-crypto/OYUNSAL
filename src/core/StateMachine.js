export const GameState = Object.freeze({
  MENU: 'MENU',
  READY: 'READY',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
});

const HIGH_SCORE_KEY = 'color_switch_high_score_v1';

function readStoredHighScore(storage) {
  if (!storage) return 0;
  try {
    const raw = storage.getItem(HIGH_SCORE_KEY);
    const parsed = Number.parseInt(raw || '0', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredHighScore(storage, score) {
  if (!storage) return;
  try {
    storage.setItem(HIGH_SCORE_KEY, String(score));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

/**
 * Deterministic finite state machine managing game phases, score, and highScore persistence.
 */
export class StateMachine {
  constructor(storage = typeof globalThis !== 'undefined' ? globalThis.localStorage : null) {
    this.storage = storage;
    this.state = GameState.MENU;
    this.previousState = GameState.MENU;
    this.score = 0;
    this.highScore = readStoredHighScore(storage);
    this.isNewBest = false;
    this.lastRunSnapshot = { score: 0, highScore: this.highScore, tier: 1, isNewBest: false };
    this._listeners = [];
  }

  subscribe(listener) {
    this._listeners.push(listener);
    return () => {
      const idx = this._listeners.indexOf(listener);
      if (idx !== -1) this._listeners.splice(idx, 1);
    };
  }

  _emit(eventType = 'state') {
    for (let i = 0; i < this._listeners.length; i++) {
      this._listeners[i](this.state, this.previousState, eventType);
    }
  }

  getTier(score = this.score) {
    if (score >= 15) return 3;
    if (score >= 5) return 2;
    return 1;
  }

  transition(nextState) {
    if (!Object.prototype.hasOwnProperty.call(GameState, nextState)) {
      return false;
    }
    if (this.state === nextState) return false;

    this.previousState = this.state;
    this.state = nextState;

    if (nextState === GameState.READY) {
      this.score = 0;
      this.isNewBest = false;
    }

    if (nextState === GameState.GAME_OVER) {
      this.lastRunSnapshot = {
        score: this.score,
        highScore: this.highScore,
        tier: this.getTier(this.score),
        isNewBest: this.isNewBest,
      };
    }

    this._emit('state');
    return true;
  }

  addScore(points = 1) {
    if (this.state !== GameState.PLAYING) return;
    this.score += points;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.isNewBest = true;
      writeStoredHighScore(this.storage, this.highScore);
    }
    this._emit('score');
  }

  isActiveSimulation() {
    return this.state === GameState.READY || this.state === GameState.PLAYING;
  }
}
