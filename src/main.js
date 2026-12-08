import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  WORLD_CENTER_X,
  COLORS,
  BG_COLOR,
  RAIL_COLOR,
  HITSTOP_DURATION,
  DEATH_DELAY_DURATION,
  HALF_PI,
  TWO_PI,
} from './core/Constants.js';
import { GameLoop } from './core/GameLoop.js';
import { StateMachine, GameState } from './core/StateMachine.js';
import { InputManager } from './core/InputManager.js';
import { AudioManager } from './core/AudioManager.js';
import { PWAManager } from './core/PWAManager.js';
import { Camera } from './world/Camera.js';
import { Ball } from './world/Ball.js';
import { ObstacleSpawner } from './world/ObstacleSpawner.js';
import { checkBallVsObstacle, checkBallVsCircle } from './physics/Collision.js';
import { ParticleSystem } from './vfx/ParticleSystem.js';

class ColorSwitchGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });

    // Cached DOM references (updated only on discrete state/score transitions)
    this.ui = {
      hudLayer: document.getElementById('hud-layer'),
      hudScore: document.getElementById('hud-score'),
      hudBest: document.getElementById('hud-best'),
      menuBest: document.getElementById('menu-best'),
      pauseScore: document.getElementById('pause-score'),
      pauseBest: document.getElementById('pause-best'),
      gameoverScore: document.getElementById('gameover-score'),
      gameoverBest: document.getElementById('gameover-best'),
      gameoverTier: document.getElementById('gameover-tier'),
      gameoverNewBest: document.getElementById('gameover-new-best'),
      screenMenu: document.getElementById('screen-menu'),
      screenPaused: document.getElementById('screen-paused'),
      screenGameover: document.getElementById('screen-gameover'),
      btnPlay: document.getElementById('btn-play'),
      btnMute: document.getElementById('btn-mute'),
      btnMenuMute: document.getElementById('btn-menu-mute'),
      btnPause: document.getElementById('btn-pause'),
      btnResume: document.getElementById('btn-resume'),
      btnPauseRestart: document.getElementById('btn-pause-restart'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),
      btnRetry: document.getElementById('btn-retry'),
      btnGameoverMenu: document.getElementById('btn-gameover-menu'),
    };

    // Viewport & HiDPI transform state
    this.dpr = 1;
    this.viewportWidth = window.innerWidth;
    this.viewportHeight = window.innerHeight;
    this.worldScale = 1;
    this.worldOffsetX = 0;
    this.worldOffsetY = 0;
    this._bgGradient = null;

    // Pre-allocated menu showcase ring configs (zero GC)
    this._menuRings = [
      { r: 122, w: 17, speed: 0.72, phase: 0 },
      { r: 90, w: 14, speed: -1.05, phase: 0.6 },
      { r: 60, w: 11, speed: 1.42, phase: 1.4 },
    ];

    // Core subsystems
    this.stateMachine = new StateMachine();
    this.audio = new AudioManager();
    this.camera = new Camera();
    this.ball = new Ball();
    this.spawner = new ObstacleSpawner();
    this.particles = new ParticleSystem();
    this.pwa = new PWAManager({
      installButton: document.getElementById('btn-pwa-install'),
      iosModal: document.getElementById('screen-ios-install'),
      iosCloseButton: document.getElementById('btn-ios-install-close'),
      offlineBanner: document.getElementById('offline-notice'),
      onUiClick: () => {
        this.audio.unlock();
        this.audio.playUiClick();
      },
    });

    // Juice & timing state
    this.hitstopTimer = 0;
    this.deathTimer = 0;
    this.hitFlashAlpha = 0;
    this.menuTime = 0;

    // Pre-allocated subtle background motes (zero GC)
    this._bgMotes = new Array(28);
    for (let i = 0; i < this._bgMotes.length; i++) {
      this._bgMotes[i] = {
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * WORLD_HEIGHT,
        r: 1.2 + Math.random() * 1.8,
        parallax: 0.14 + Math.random() * 0.22,
        alpha: 0.08 + Math.random() * 0.14,
      };
    }

    this.input = new InputManager(this.canvas, {
      onPauseToggle: () => this.togglePause(),
      onMuteToggle: () => this.toggleMute(),
      onConfirmStart: (code) => this._handleConfirmShortcut(code),
    });

    this.loop = new GameLoop({
      onFixedUpdate: (dt) => this.fixedUpdate(dt),
      onRender: (alpha, frameTime) => this.render(alpha, frameTime),
    });

    this._bindUI();
    this._bindResizeAndVisibility();
    this.stateMachine.subscribe((state, _prev, eventType) => this._syncUI(state, eventType));

    this._updateCanvasMetrics();
    this._syncMuteButtons();
    this._syncUI(this.stateMachine.state, 'init');

    // Support ?autostart=1 for automated testing and direct entry
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startNewRun(true);
    }

    this.loop.start();
  }

  _bindUI() {
    const blurAndRun = (fn) => (event) => {
      event.preventDefault();
      if (event.currentTarget && typeof event.currentTarget.blur === 'function') {
        event.currentTarget.blur();
      }
      fn();
    };

    this.ui.btnPlay.addEventListener(
      'click',
      blurAndRun(() => {
        this.audio.unlock();
        this.audio.playUiClick();
        this.startNewRun();
      })
    );

    this.ui.btnRetry.addEventListener(
      'click',
      blurAndRun(() => {
        this.audio.unlock();
        this.audio.playUiClick();
        this.startNewRun();
      })
    );

    this.ui.btnPause.addEventListener(
      'click',
      blurAndRun(() => {
        this.togglePause();
      })
    );

    this.ui.btnResume.addEventListener(
      'click',
      blurAndRun(() => {
        this.resumeGame();
      })
    );

    this.ui.btnPauseRestart.addEventListener(
      'click',
      blurAndRun(() => {
        this.audio.playUiClick();
        this.startNewRun();
      })
    );

    this.ui.btnPauseMenu.addEventListener(
      'click',
      blurAndRun(() => {
        this.audio.playUiClick();
        this.returnToMenu();
      })
    );

    this.ui.btnGameoverMenu.addEventListener(
      'click',
      blurAndRun(() => {
        this.audio.playUiClick();
        this.returnToMenu();
      })
    );

    this.ui.btnMute.addEventListener(
      'click',
      blurAndRun(() => {
        this.toggleMute();
      })
    );

    this.ui.btnMenuMute.addEventListener(
      'click',
      blurAndRun(() => {
        this.toggleMute();
      })
    );
  }

  _bindResizeAndVisibility() {
    const onResize = () => this._updateCanvasMetrics();
    window.addEventListener('resize', onResize);

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(onResize);
      ro.observe(document.documentElement);
    }

    // Automatic pause when browser tab loses visibility
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.input.clearAll();
        if (this.stateMachine.state === GameState.PLAYING && this.ball.alive) {
          this.stateMachine.transition(GameState.PAUSED);
        }
      } else {
        this.loop.resetClock();
      }
    });
  }

  _updateCanvasMetrics() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.viewportWidth = Math.max(1, rect.width || window.innerWidth);
    this.viewportHeight = Math.max(1, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    this.canvas.width = Math.round(this.viewportWidth * this.dpr);
    this.canvas.height = Math.round(this.viewportHeight * this.dpr);

    this.worldScale = Math.min(this.viewportWidth / WORLD_WIDTH, this.viewportHeight / WORLD_HEIGHT);
    this.worldOffsetX = (this.viewportWidth - WORLD_WIDTH * this.worldScale) * 0.5;
    this.worldOffsetY = (this.viewportHeight - WORLD_HEIGHT * this.worldScale) * 0.5;

    // Cache radial backdrop gradient on resize (zero allocation in render loop)
    const cx = this.viewportWidth * 0.5;
    const cy = this.viewportHeight * 0.48;
    const grad = this.ctx.createRadialGradient(
      cx,
      cy,
      20,
      cx,
      cy,
      Math.max(this.viewportWidth, this.viewportHeight) * 0.65
    );
    grad.addColorStop(0, 'rgba(34, 34, 62, 0.42)');
    grad.addColorStop(1, 'rgba(15, 15, 26, 0)');
    this._bgGradient = grad;
  }

  _handleConfirmShortcut(code) {
    const state = this.stateMachine.state;
    if (state === GameState.MENU) {
      if (code === 'Space' || code === 'Enter') {
        this.audio.unlock();
        this.audio.playUiClick();
        this.startNewRun();
        return true;
      }
    } else if (state === GameState.GAME_OVER) {
      if (code === 'Space' || code === 'Enter') {
        this.audio.unlock();
        this.audio.playUiClick();
        this.startNewRun();
        return true;
      }
    } else if (state === GameState.PAUSED) {
      if (code === 'Enter') {
        this.resumeGame();
        return true;
      }
    }
    return false;
  }

  startNewRun(silent = false) {
    if (!silent) this.audio.unlock();

    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }

    const startColor = Math.floor(Math.random() * COLORS.length);
    this.hitstopTimer = 0;
    this.deathTimer = 0;
    this.hitFlashAlpha = 0;

    this.camera.reset();
    this.ball.reset(startColor);
    this.spawner.reset(startColor);
    this.particles.clear();
    this.input.clearAll();
    this.loop.resetClock();

    // Force clean transition to READY even when restarting from READY
    if (this.stateMachine.state === GameState.READY) {
      this.stateMachine.score = 0;
      this.stateMachine.isNewBest = false;
      this._syncUI(GameState.READY, 'state');
    } else {
      this.stateMachine.transition(GameState.READY);
    }
  }

  togglePause() {
    const state = this.stateMachine.state;
    if ((state === GameState.PLAYING || state === GameState.READY) && this.ball.alive) {
      this.input.clearAll();
      this.stateMachine.transition(GameState.PAUSED);
    } else if (state === GameState.PAUSED) {
      this.resumeGame();
    }
  }

  resumeGame() {
    if (this.stateMachine.state !== GameState.PAUSED) return;
    this.input.clearAll();
    this.loop.resetClock();
    const resumeTarget =
      this.stateMachine.previousState === GameState.READY ? GameState.READY : GameState.PLAYING;
    this.stateMachine.transition(resumeTarget);
  }

  returnToMenu() {
    this.hitstopTimer = 0;
    this.deathTimer = 0;
    this.hitFlashAlpha = 0;
    this.input.clearAll();
    this.particles.clear();
    this.stateMachine.transition(GameState.MENU);
  }

  toggleMute() {
    this.audio.toggleMute();
    this._syncMuteButtons();
  }

  _syncMuteButtons() {
    const muted = this.audio.isMuted();
    const label = muted ? 'Sesi aç' : 'Sesi kapat';
    const buttons = [this.ui.btnMute, this.ui.btnMenuMute];
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      if (!btn) continue;
      btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
      btn.setAttribute('aria-label', label);
    }
  }

  _syncUI(state, eventType) {
    // Mirror phase & canonical game-shell state on body dataset for styling & testing
    document.body.dataset.phase = state;
    document.body.dataset.score = String(this.stateMachine.score);
    document.body.dataset.best = String(this.stateMachine.highScore);

    let shellState = 'title';
    if (state === GameState.READY || state === GameState.PLAYING) shellState = 'playing';
    else if (state === GameState.PAUSED) shellState = 'paused';
    else if (state === GameState.GAME_OVER) shellState = 'gameover';
    document.body.dataset.state = shellState;

    this.ui.hudScore.textContent = String(Math.round(this.stateMachine.score));
    this.ui.hudBest.textContent = String(Math.round(this.stateMachine.highScore));
    this.ui.menuBest.textContent = String(Math.round(this.stateMachine.highScore));

    if (eventType === 'score') return;

    this.ui.hudLayer.hidden = state === GameState.MENU || state === GameState.GAME_OVER;
    this.ui.screenMenu.hidden = state !== GameState.MENU;
    this.ui.screenPaused.hidden = state !== GameState.PAUSED;
    this.ui.screenGameover.hidden = state !== GameState.GAME_OVER;

    if (state === GameState.PAUSED) {
      this.ui.pauseScore.textContent = String(Math.round(this.stateMachine.score));
      this.ui.pauseBest.textContent = String(Math.round(this.stateMachine.highScore));
    }

    if (state === GameState.GAME_OVER) {
      const snap = this.stateMachine.lastRunSnapshot;
      this.ui.gameoverScore.textContent = String(Math.round(snap.score));
      this.ui.gameoverBest.textContent = String(Math.round(snap.highScore));
      this.ui.gameoverTier.textContent = String(snap.tier);
      this.ui.gameoverNewBest.hidden = !snap.isNewBest;
    }
  }

  _triggerDeath(fellOffBottom = false) {
    if (!this.ball.alive) return;

    this.ball.alive = false;
    this.ball.visible = false;
    this.hitstopTimer = HITSTOP_DURATION;
    this.deathTimer = DEATH_DELAY_DURATION;
    this.hitFlashAlpha = 0.28;
    this.camera.addTrauma(0.86);
    this.audio.playCrash();

    const explosionY = fellOffBottom ? this.camera.getBottomBound() - 12 : this.ball.y;
    this.particles.emitExplosion(this.ball.x, explosionY, this.ball.getColorHex());
  }

  /**
   * 120Hz Fixed Timestep Simulation.
   * Strict deterministic order during PLAYING:
   * (1) Input & Movement -> (2) Triggers (ColorSwitcher & Star) -> (3) Obstacle Collision Test
   */
  fixedUpdate(dt) {
    const state = this.stateMachine.state;

    if (state === GameState.MENU) {
      this.menuTime += dt;
      return;
    }

    if (state === GameState.PAUSED || state === GameState.GAME_OVER) {
      this.particles.update(dt);
      this.camera.updateShake(dt);
      return;
    }

    if (this.hitFlashAlpha > 0) {
      this.hitFlashAlpha = Math.max(0, this.hitFlashAlpha - 1.9 * dt);
    }

    // Impact hitstop freezes simulation physics while VFX & camera shake continue
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.particles.update(dt);
      this.camera.updateShake(dt);
      return;
    }

    // Dramatic post-crash delay before revealing Game Over modal
    if (!this.ball.alive) {
      this.deathTimer -= dt;
      this.particles.update(dt);
      this.camera.updateShake(dt);
      if (this.deathTimer <= 0) {
        this.stateMachine.transition(GameState.GAME_OVER);
      }
      return;
    }

    // READY state: gentle bobbing until first jump input triggers gravity
    if (state === GameState.READY) {
      if (this.input.consumeJump()) {
        this.audio.unlock();
        this.stateMachine.transition(GameState.PLAYING);
        this.ball.jump();
        this.audio.playJump();
        this.particles.emitJump(this.ball.x, this.ball.y, this.ball.getColorHex());
      } else {
        this.ball.updateReady(dt);
      }

      this.input.update(dt);
      this.spawner.update(dt);
      this.particles.update(dt);
      this.camera.updateShake(dt);
      return;
    }

    // PLAYING state — Step (1): Input & Movement
    if (this.input.consumeJump()) {
      this.ball.jump();
      this.audio.playJump();
      this.particles.emitJump(this.ball.x, this.ball.y, this.ball.getColorHex());
    }
    this.input.update(dt);

    this.ball.updatePhysics(dt);
    this.spawner.update(dt);
    this.camera.follow(this.ball.y, dt);

    // PLAYING state — Step (2): Triggers (ColorSwitcher and Star)
    const switchers = this.spawner.switchers;
    for (let i = 0; i < switchers.length; i++) {
      const sw = switchers[i];
      if (!sw.active || sw.consumed) continue;
      if (checkBallVsCircle(this.ball, sw.x, sw.y, sw.radius)) {
        const newColor = sw.trigger(this.ball);
        if (newColor !== -1) {
          this.audio.playColorSwitch();
          this.particles.emitColorSwitch(sw.x, sw.y, COLORS[newColor]);
        }
      }
    }

    const stars = this.spawner.stars;
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      if (!star.active || star.collected) continue;
      if (checkBallVsCircle(this.ball, star.x, star.y, star.radius)) {
        if (star.collect()) {
          this.stateMachine.addScore(1);
          this.audio.playStar();
          this.particles.emitStarCollect(star.x, star.y);
        }
      }
    }

    // PLAYING state — Step (3): Swept CCD Obstacle Collision Test & Fall Check
    const obstacles = this.spawner.obstacles;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (!obs.active) continue;
      if (checkBallVsObstacle(this.ball, obs)) {
        this._triggerDeath(false);
        break;
      }
    }

    if (this.ball.alive && this.ball.y > this.camera.getDeathY()) {
      this._triggerDeath(true);
    }

    // Stream upcoming obstacles & recycle off-screen objects into Object Pools
    this.spawner.fillAhead(this.camera.getTopBound(), this.stateMachine.score);
    this.spawner.recycleBelow(this.camera.getBottomBound());
    this.particles.update(dt);
    this.camera.updateShake(dt);
  }

  _renderBackdrop(ctx, cameraRenderY) {
    // Full-viewport deep obsidian-indigo fill
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, this.viewportWidth, this.viewportHeight);

    // Cached soft radial core lighting behind the play corridor
    if (this._bgGradient) {
      ctx.fillStyle = this._bgGradient;
      ctx.fillRect(0, 0, this.viewportWidth, this.viewportHeight);
    }

    // Subtle architectural framing rails delineating the 450x800 world lane on wide monitors
    if (this.worldOffsetX > 12) {
      ctx.strokeStyle = RAIL_COLOR;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(this.worldOffsetX, 0);
      ctx.lineTo(this.worldOffsetX, this.viewportHeight);
      ctx.moveTo(this.worldOffsetX + WORLD_WIDTH * this.worldScale, 0);
      ctx.lineTo(this.worldOffsetX + WORLD_WIDTH * this.worldScale, this.viewportHeight);
      ctx.stroke();
    }

    // Subtle parallax geometric dust motes inside the virtual lane
    ctx.save();
    ctx.translate(this.worldOffsetX, this.worldOffsetY);
    ctx.scale(this.worldScale, this.worldScale);

    ctx.fillStyle = '#D8DDF2';
    for (let i = 0; i < this._bgMotes.length; i++) {
      const m = this._bgMotes[i];
      const wrappedY = (((m.y - cameraRenderY * m.parallax) % WORLD_HEIGHT) + WORLD_HEIGHT) % WORLD_HEIGHT;
      ctx.globalAlpha = m.alpha;
      ctx.beginPath();
      ctx.arc(m.x, wrappedY, m.r, 0, TWO_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  _renderMenuShowcase(ctx) {
    const cx = WORLD_CENTER_X;
    const cy = 415;
    const t = this.menuTime;

    ctx.save();
    ctx.translate(this.worldOffsetX, this.worldOffsetY);
    ctx.scale(this.worldScale, this.worldScale);

    ctx.lineCap = 'butt';
    for (let rIdx = 0; rIdx < this._menuRings.length; rIdx++) {
      const ring = this._menuRings[rIdx];
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * ring.speed + ring.phase);
      ctx.lineWidth = ring.w;
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = COLORS[i];
        ctx.beginPath();
        ctx.arc(0, 0, ring.r, i * HALF_PI, (i + 1) * HALF_PI);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Breathing hero ball at the centerpiece
    const pulse = 1 + Math.sin(t * 3.4) * 0.1;
    const heroColor = COLORS[Math.floor(t * 0.45) % 4];
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = heroColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 22 * pulse, 0, TWO_PI);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.fillStyle = heroColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 13 * pulse, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(cx - 3.6, cy - 3.6, 4, 0, TWO_PI);
    ctx.fill();

    ctx.restore();
  }

  render(alpha) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const state = this.stateMachine.state;

    if (state === GameState.MENU) {
      this._renderBackdrop(ctx, -this.menuTime * 28);
      this._renderMenuShowcase(ctx);
      return;
    }

    const camY = this.camera.getRenderY(alpha);
    const camX = this.camera.getRenderX();

    this._renderBackdrop(ctx, camY);

    // Transform into 450x800 virtual world space with one-way camera offset
    ctx.save();
    ctx.translate(this.worldOffsetX, this.worldOffsetY);
    ctx.scale(this.worldScale, this.worldScale);

    // Clip cleanly to vertical corridor on desktop while keeping crisp edges
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.clip();

    ctx.translate(camX, -camY);

    // Draw obstacles, collectibles, ball, and pooled particles
    this.spawner.render(ctx, alpha);
    this.ball.render(ctx, alpha);
    this.particles.render(ctx);

    ctx.restore();

    // Brief subtle hit flash on collision impact
    if (this.hitFlashAlpha > 0) {
      ctx.fillStyle = `rgba(245, 247, 255, ${this.hitFlashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, this.viewportWidth, this.viewportHeight);
    }
  }
}

// Boot the game once DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.__colorSwitchGame = new ColorSwitchGame();
  });
} else {
  window.__colorSwitchGame = new ColorSwitchGame();
}
