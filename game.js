(() => {
  'use strict';

  // --- DOM Elements ---
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const hudLevel = document.getElementById('hud-level');
  const hudProgress = document.getElementById('hud-progress');
  const hudPrecision = document.getElementById('hud-precision');
  const hudScore = document.getElementById('hud-score');
  const hudResonanceBar = document.getElementById('hud-resonance-bar');
  const levelHintEl = document.getElementById('level-hint');

  const btnSound = document.getElementById('btn-sound');
  const btnReset = document.getElementById('btn-reset');
  const btnLevels = document.getElementById('btn-levels');
  const btnNib = document.getElementById('btn-nib');
  const btnMirror = document.getElementById('btn-mirror');
  const ratioButtons = Array.from(document.querySelectorAll('#ratio-group .btn-seg'));

  const modalOverlay = document.getElementById('modal-overlay');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const modalStats = document.getElementById('modal-stats');
  const levelGrid = document.getElementById('level-grid');
  const btnModalPrimary = document.getElementById('btn-modal-primary');
  const btnModalSecondary = document.getElementById('btn-modal-secondary');

  // --- Web Audio Synthesizer ---
  class SoundEngine {
    constructor() {
      this.enabled = true;
      this.ctx = null;
    }

    init() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    playTone(freq, duration, type = 'sine', gainVal = 0.08) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    }

    click() {
      this.playTone(520, 0.05, 'triangle', 0.06);
    }

    engraveTick() {
      this.playTone(880 + Math.random() * 140, 0.03, 'sine', 0.025);
    }

    hazardHit() {
      this.playTone(110, 0.28, 'sawtooth', 0.12);
    }

    levelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.09), i * 85);
      });
    }
  }

  const sound = new SoundEngine();

  // --- Level Definitions ---
  // Coordinates are normalized [-1, 1] relative to the platen center.
  function sampleLine(x1, y1, x2, y2, steps = 22) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, hit: false });
    }
    return pts;
  }

  function sampleCircle(cx, cy, r, steps = 48, startAngle = 0, endAngle = Math.PI * 2) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = startAngle + ((endAngle - startAngle) * i) / steps;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, hit: false });
    }
    return pts;
  }

  function samplePolygon(cx, cy, r, sides, rotation = -Math.PI / 2) {
    let pts = [];
    for (let i = 0; i < sides; i++) {
      const a1 = rotation + (i * Math.PI * 2) / sides;
      const a2 = rotation + ((i + 1) * Math.PI * 2) / sides;
      pts = pts.concat(
        sampleLine(
          cx + Math.cos(a1) * r,
          cy + Math.sin(a1) * r,
          cx + Math.cos(a2) * r,
          cy + Math.sin(a2) * r,
          18
        )
      );
    }
    return pts;
  }

  const LEVELS = [
    {
      name: 'First Seal',
      hint: 'Trace the diamond rune. Press SPACE to lift/lower the engraving nib.',
      recommendedRatio: 1,
      build: () => ({
        paths: [samplePolygon(0, 0, 0.55, 4)],
        hazards: []
      })
    },
    {
      name: 'Twin Pillars',
      hint: 'Try Ratio 1.5× [3] to reach the outer conduits effortlessly.',
      recommendedRatio: 1.5,
      build: () => ({
        paths: [
          sampleLine(-0.55, -0.55, -0.55, 0.55, 24),
          sampleLine(0.55, -0.55, 0.55, 0.55, 24),
          sampleLine(-0.55, 0, 0.55, 0, 24)
        ],
        hazards: [{ x: 0, y: -0.35, r: 0.08, orbit: 0 }, { x: 0, y: 0.35, r: 0.08, orbit: 0 }]
      })
    },
    {
      name: 'Brass Crucible',
      hint: 'Avoid the central Void Spark while engraving the hexagon.',
      recommendedRatio: 1,
      build: () => ({
        paths: [samplePolygon(0, 0, 0.62, 6)],
        hazards: [{ x: 0, y: 0, r: 0.14, orbit: 0 }]
      })
    },
    {
      name: 'Inverted Echo',
      hint: 'Toggle Polarity [M] to mirror your motion around the orbiting sparks.',
      recommendedRatio: 1,
      build: () => ({
        paths: [
          sampleCircle(0, 0, 0.55, 40, -Math.PI * 0.85, -Math.PI * 0.15),
          sampleCircle(0, 0, 0.55, 40, Math.PI * 0.15, Math.PI * 0.85)
        ],
        hazards: [
          { x: 0, y: 0, r: 0.09, orbit: 0.28, speed: 1.4, phase: 0 },
          { x: 0, y: 0, r: 0.09, orbit: 0.28, speed: 1.4, phase: Math.PI }
        ]
      })
    },
    {
      name: 'Obsidian Mandala',
      hint: 'Precision matters! Trace both rings while dodging the sweeping sparks.',
      recommendedRatio: 1.5,
      build: () => ({
        paths: [sampleCircle(0, 0, 0.32, 36), samplePolygon(0, 0, 0.68, 5)],
        hazards: [
          { x: 0, y: 0, r: 0.08, orbit: 0.5, speed: -1.6, phase: 0 },
          { x: 0, y: 0, r: 0.08, orbit: 0.5, speed: -1.6, phase: (Math.PI * 2) / 3 },
          { x: 0, y: 0, r: 0.08, orbit: 0.5, speed: -1.6, phase: (Math.PI * 4) / 3 }
        ]
      })
    },
    {
      name: 'Free-Draw Studio',
      hint: 'Sandbox mode: experiment with ratios and polarity to create geometric art.',
      recommendedRatio: 1,
      isSandbox: true,
      build: () => ({
        paths: [],
        hazards: []
      })
    }
  ];

  // --- Game State ---
  const state = {
    levelIndex: 0,
    score: 0,
    resonance: 100,
    engraving: true,
    ratio: 1,
    mirrored: false,
    paused: true,
    time: 0,
    shake: 0,
    precisionSamples: 0,
    precisionHits: 0,
    master: { x: 0, y: 0 }, // normalized [-1, 1]
    slave: { x: 0, y: 0 },  // normalized [-1, 1]
    trail: [],
    particles: [],
    paths: [],
    hazards: [],
    keys: {}
  };

  // --- Layout Geometry ---
  let view = {
    w: 800,
    h: 500,
    leftCenter: { x: 200, y: 250 },
    rightCenter: { x: 600, y: 250 },
    platenRadius: 150,
    pivot: { x: 400, y: 120 }
  };

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    view.w = rect.width;
    view.h = rect.height;
    view.platenRadius = Math.min(view.w * 0.2, view.h * 0.38, 190);
    view.leftCenter = { x: view.w * 0.27, y: view.h * 0.54 };
    view.rightCenter = { x: view.w * 0.73, y: view.h * 0.54 };
    view.pivot = { x: view.w * 0.5, y: Math.max(48, view.h * 0.14) };
  }

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // --- Level Management ---
  function loadLevel(idx) {
    state.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, idx));
    const lvl = LEVELS[state.levelIndex];
    const data = lvl.build();

    state.paths = data.paths;
    state.hazards = data.hazards;
    state.trail = [];
    state.particles = [];
    state.resonance = 100;
    state.precisionSamples = 0;
    state.precisionHits = 0;
    state.master = { x: 0, y: 0 };
    state.slave = { x: 0, y: 0 };
    state.shake = 0;

    setRatio(lvl.recommendedRatio || 1);
    levelHintEl.textContent = lvl.hint;
    updateHUD();
  }

  function setRatio(r) {
    state.ratio = r;
    ratioButtons.forEach((btn) => {
      btn.classList.toggle('active', parseFloat(btn.dataset.ratio) === r);
    });
    sound.click();
  }

  function toggleNib(force) {
    state.engraving = typeof force === 'boolean' ? force : !state.engraving;
    btnNib.textContent = state.engraving ? 'ENGRAVING' : 'LIFTED';
    btnNib.classList.toggle('active', state.engraving);
    sound.click();
  }

  function toggleMirror() {
    state.mirrored = !state.mirrored;
    btnMirror.textContent = state.mirrored ? 'MIRRORED' : 'DIRECT';
    btnMirror.classList.toggle('active', state.mirrored);
    sound.click();
  }

  // --- Input Handling ---
  function pointerToMaster(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    // Allow controlling from anywhere on the left half of the canvas
    const dx = (px - view.leftCenter.x) / view.platenRadius;
    const dy = (py - view.leftCenter.y) / view.platenRadius;
    state.master.x = Math.max(-1, Math.min(1, dx));
    state.master.y = Math.max(-1, Math.min(1, dy));
  }

  let isDragging = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (state.paused) return;
    isDragging = true;
    pointerToMaster(e.clientX, e.clientY);
  });

  window.addEventListener('pointermove', (e) => {
    if (state.paused) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    if (isDragging || px < view.w * 0.5) {
      pointerToMaster(e.clientX, e.clientY);
    }
  });

  window.addEventListener('pointerup', () => {
    isDragging = false;
  });

  window.addEventListener('keydown', (e) => {
    state.keys[e.code] = true;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!state.paused) toggleNib();
    } else if (e.code === 'Digit1') setRatio(0.5);
    else if (e.code === 'Digit2') setRatio(1);
    else if (e.code === 'Digit3') setRatio(1.5);
    else if (e.code === 'Digit4') setRatio(2);
    else if (e.code === 'KeyM') toggleMirror();
    else if (e.code === 'KeyR') loadLevel(state.levelIndex);
    else if (e.code === 'KeyS') toggleSound();
  });

  window.addEventListener('keyup', (e) => {
    state.keys[e.code] = false;
  });

  function toggleSound() {
    sound.enabled = !sound.enabled;
    btnSound.textContent = sound.enabled ? '🔊' : '🔇';
  }

  btnSound.addEventListener('click', toggleSound);
  btnReset.addEventListener('click', () => loadLevel(state.levelIndex));
  btnNib.addEventListener('click', () => toggleNib());
  btnMirror.addEventListener('click', toggleMirror);
  ratioButtons.forEach((btn) => {
    btn.addEventListener('click', () => setRatio(parseFloat(btn.dataset.ratio)));
  });

  // --- Modals ---
  function showModal(mode) {
    state.paused = true;
    modalOverlay.classList.remove('hidden');
    modalStats.classList.add('hidden');
    levelGrid.classList.add('hidden');
    btnModalSecondary.classList.add('hidden');

    if (mode === 'start') {
      modalTitle.textContent = 'OBSIDIAN PANTOGRAPH';
      modalDesc.textContent =
        'Guide the brass Master Stylus on the left platen. The articulated obsidian pantograph transfers your motion to the Engraving Nib on the right slate. Trace every rune without touching Void Sparks.';
      btnModalPrimary.textContent = 'Begin Engraving';
      btnModalSecondary.textContent = 'Level Select';
      btnModalSecondary.classList.remove('hidden');
      btnModalPrimary.onclick = () => {
        modalOverlay.classList.add('hidden');
        state.paused = false;
        sound.init();
      };
      btnModalSecondary.onclick = () => showModal('levels');
    } else if (mode === 'levels') {
      modalTitle.textContent = 'SELECT SEAL';
      modalDesc.textContent = 'Choose a platen configuration to engrave.';
      levelGrid.classList.remove('hidden');
      levelGrid.innerHTML = '';
      LEVELS.forEach((lvl, i) => {
        const card = document.createElement('div');
        card.className = 'level-card';
        card.innerHTML = `<div class="lvl-title">${i + 1}. ${lvl.name}</div><div class="lvl-sub">Ratio ${lvl.recommendedRatio}×</div>`;
        card.onclick = () => {
          loadLevel(i);
          modalOverlay.classList.add('hidden');
          state.paused = false;
          sound.init();
        };
        levelGrid.appendChild(card);
      });
      btnModalPrimary.textContent = 'Resume';
      btnModalPrimary.onclick = () => {
        modalOverlay.classList.add('hidden');
        state.paused = false;
      };
    } else if (mode === 'complete') {
      const precision =
        state.precisionSamples > 0
          ? Math.round((state.precisionHits / state.precisionSamples) * 100)
          : 100;
      modalTitle.textContent = 'SEAL ENGRAVED';
      modalDesc.textContent = `${LEVELS[state.levelIndex].name} completed with harmonic precision.`;
      modalStats.classList.remove('hidden');
      modalStats.innerHTML = `
        <div class="stat-box"><div class="label">PRECISION</div><div class="val">${precision}%</div></div>
        <div class="stat-box"><div class="label">SCORE</div><div class="val">${state.score}</div></div>
        <div class="stat-box"><div class="label">RESONANCE</div><div class="val">${Math.round(state.resonance)}%</div></div>
      `;
      const hasNext = state.levelIndex < LEVELS.length - 1;
      btnModalPrimary.textContent = hasNext ? 'Next Seal' : 'Free-Draw Studio';
      btnModalSecondary.textContent = 'Replay';
      btnModalSecondary.classList.remove('hidden');
      btnModalPrimary.onclick = () => {
        loadLevel(hasNext ? state.levelIndex + 1 : LEVELS.length - 1);
        modalOverlay.classList.add('hidden');
        state.paused = false;
      };
      btnModalSecondary.onclick = () => {
        loadLevel(state.levelIndex);
        modalOverlay.classList.add('hidden');
        state.paused = false;
      };
    }
  }

  btnLevels.addEventListener('click', () => showModal('levels'));

  // --- Simulation Update ---
  function update(dt) {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);

    // Keyboard nudging
    const speed = 1.15 * dt;
    if (state.keys['KeyW'] || state.keys['ArrowUp']) state.master.y -= speed;
    if (state.keys['KeyS'] || state.keys['ArrowDown']) state.master.y += speed;
    if (state.keys['KeyA'] || state.keys['ArrowLeft']) state.master.x -= speed;
    if (state.keys['KeyD'] || state.keys['ArrowRight']) state.master.x += speed;
    state.master.x = Math.max(-1, Math.min(1, state.master.x));
    state.master.y = Math.max(-1, Math.min(1, state.master.y));

    // Pantograph mapping: Master -> Slave
    const sign = state.mirrored ? -1 : 1;
    state.slave.x = Math.max(-1.05, Math.min(1.05, state.master.x * state.ratio * sign));
    state.slave.y = Math.max(-1.05, Math.min(1.05, state.master.y * state.ratio * sign));

    // Resonance & Engraving
    const lvl = LEVELS[state.levelIndex];
    if (state.engraving && !state.paused) {
      if (!lvl.isSandbox) {
        state.resonance = Math.max(0, state.resonance - dt * 9);
        if (state.resonance <= 0) toggleNib(false);
      }

      // Record trail
      const last = state.trail[state.trail.length - 1];
      const dist = last ? Math.hypot(state.slave.x - last.x, state.slave.y - last.y) : 1;
      if (dist > 0.018) {
        state.trail.push({ x: state.slave.x, y: state.slave.y, break: false });
        if (state.trail.length > 1400) state.trail.shift();

        // Spawn spark particle
        state.particles.push({
          x: state.slave.x,
          y: state.slave.y,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          life: 0.35
        });
      }

      // Check rune point hits
      let hitAny = false;
      const hitRadius = 0.095;
      for (const path of state.paths) {
        for (const pt of path) {
          const d = Math.hypot(state.slave.x - pt.x, state.slave.y - pt.y);
          if (d < hitRadius) {
            hitAny = true;
            if (!pt.hit) {
              pt.hit = true;
              state.score += 25;
              sound.engraveTick();
            }
          }
        }
      }

      if (!lvl.isSandbox && dist > 0.01) {
        state.precisionSamples++;
        if (hitAny) state.precisionHits++;
      }
    } else {
      state.resonance = Math.min(100, state.resonance + dt * 22);
      if (state.trail.length > 0 && !state.trail[state.trail.length - 1].break) {
        state.trail.push({ x: state.slave.x, y: state.slave.y, break: true });
      }
    }

    // Update hazards & check collision
    for (const h of state.hazards) {
      const hx = h.orbit ? Math.cos(state.time * h.speed + h.phase) * h.orbit : h.x;
      const hy = h.orbit ? Math.sin(state.time * h.speed + h.phase) * h.orbit : h.y;
      h.currX = hx;
      h.currY = hy;

      if (state.engraving && !state.paused) {
        const d = Math.hypot(state.slave.x - hx, state.slave.y - hy);
        if (d < h.r + 0.03) {
          sound.hazardHit();
          state.shake = 12;
          loadLevel(state.levelIndex);
          return;
        }
      }
    }

    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    // Check level completion
    if (!lvl.isSandbox && state.paths.length > 0) {
      let total = 0;
      let hit = 0;
      for (const path of state.paths) {
        for (const pt of path) {
          total++;
          if (pt.hit) hit++;
        }
      }
      if (total > 0 && hit === total && !state.paused) {
        sound.levelComplete();
        showModal('complete');
      }
    }

    updateHUD();
  }

  function updateHUD() {
    hudLevel.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
    let total = 0;
    let hit = 0;
    for (const path of state.paths) {
      for (const pt of path) {
        total++;
        if (pt.hit) hit++;
      }
    }
    const pct = total > 0 ? Math.round((hit / total) * 100) : 100;
    hudProgress.textContent = LEVELS[state.levelIndex].isSandbox ? 'FREE' : `${pct}%`;

    const prec =
      state.precisionSamples > 0
        ? Math.round((state.precisionHits / state.precisionSamples) * 100)
        : 100;
    hudPrecision.textContent = `${prec}%`;
    hudScore.textContent = state.score;
    hudResonanceBar.style.width = `${state.resonance}%`;
  }

  // --- Rendering ---
  function drawVolcanicBackdrop() {
    // Subtle pulsing magma veins beneath the obsidian surface
    const pulse = 0.45 + 0.25 * Math.sin(state.time * 1.4);
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(255, 107, 26, ${0.14 * pulse})`;
    ctx.shadowColor = '#ff6b1a';
    ctx.shadowBlur = 14;

    const veins = [
      [[0.05, 0.92], [0.18, 0.78], [0.34, 0.85], [0.48, 0.72]],
      [[0.95, 0.88], [0.78, 0.74], [0.64, 0.82], [0.52, 0.68]],
      [[0.12, 0.14], [0.28, 0.22], [0.42, 0.12]],
      [[0.88, 0.16], [0.72, 0.24], [0.58, 0.14]]
    ];
    for (const vein of veins) {
      ctx.beginPath();
      vein.forEach(([vx, vy], idx) => {
        const px = vx * view.w;
        const py = vy * view.h;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlaten(center, title, isMaster) {
    const r = view.platenRadius;
    ctx.save();
    ctx.translate(center.x, center.y);

    // Outer holographic glow ring
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = isMaster ? 'rgba(168, 85, 247, 0.35)' : 'rgba(0, 240, 255, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Obsidian disc with volcanic radial gradient
    const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    grad.addColorStop(0, isMaster ? '#151226' : '#0c1524');
    grad.addColorStop(1, '#07060b');

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = isMaster ? '#a855f7' : '#00f0ff';
    ctx.shadowColor = isMaster ? '#a855f7' : '#00f0ff';
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Subtle futuristic drafting grid
    ctx.strokeStyle = isMaster ? 'rgba(168, 85, 247, 0.09)' : 'rgba(0, 240, 255, 0.09)';
    ctx.lineWidth = 1;
    const step = r / 4;
    for (let g = -3; g <= 3; g++) {
      const offset = g * step;
      const chord = Math.sqrt(Math.max(0, r * r - offset * offset));
      ctx.beginPath();
      ctx.moveTo(offset, -chord);
      ctx.lineTo(offset, chord);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-chord, offset);
      ctx.lineTo(chord, offset);
      ctx.stroke();
    }

    // Label
    ctx.fillStyle = isMaster ? '#c084fc' : '#00f0ff';
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 0, -r - 16);

    ctx.restore();
  }

  function drawPantographArm(x1, y1, x2, y2) {
    // Two-segment articulated futuristic obsidian/cyan/lava linkage
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5 - 28;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer obsidian casing
    ctx.strokeStyle = '#141322';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(mx, my);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Inner glowing cyan/purple energy conduit
    ctx.strokeStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(mx, my);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Joint rivet with orange lava core
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff6b1a';
    ctx.beginPath();
    ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, view.w, view.h);

    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    drawVolcanicBackdrop();
    drawPlaten(view.leftCenter, 'MASTER PLATEN', true);
    drawPlaten(view.rightCenter, 'OBSIDIAN SLATE', false);

    const r = view.platenRadius;

    // Draw target rune paths on right platen
    ctx.save();
    ctx.translate(view.rightCenter.x, view.rightCenter.y);
    for (const path of state.paths) {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        ctx.beginPath();
        ctx.moveTo(a.x * r, a.y * r);
        ctx.lineTo(b.x * r, b.y * r);
        ctx.lineWidth = a.hit && b.hit ? 5 : 4;
        ctx.strokeStyle = a.hit && b.hit ? '#00f0ff' : 'rgba(255, 158, 44, 0.42)';
        ctx.stroke();
      }
    }

    // Draw engraved trail
    ctx.beginPath();
    let started = false;
    for (const pt of state.trail) {
      if (pt.break) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(pt.x * r, pt.y * r);
        started = true;
      } else {
        ctx.lineTo(pt.x * r, pt.y * r);
      }
    }
    ctx.strokeStyle = 'rgba(77, 238, 234, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Draw Void Spark hazards
    for (const h of state.hazards) {
      const hx = (h.currX ?? h.x) * r;
      const hy = (h.currY ?? h.y) * r;
      const hr = h.r * r;
      const grad = ctx.createRadialGradient(hx, hy, 2, hx, hy, hr);
      grad.addColorStop(0, '#ff4757');
      grad.addColorStop(1, 'rgba(255, 71, 87, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ff4757';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, hy, hr * 0.65, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw particles
    for (const p of state.particles) {
      ctx.fillStyle = `rgba(77, 238, 234, ${p.life * 2.5})`;
      ctx.beginPath();
      ctx.arc(p.x * r, p.y * r, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Master & Slave screen coordinates
    const mx = view.leftCenter.x + state.master.x * r;
    const my = view.leftCenter.y + state.master.y * r;
    const sx = view.rightCenter.x + state.slave.x * r;
    const sy = view.rightCenter.y + state.slave.y * r;

    // Draw Pantograph arms from central pivot
    drawPantographArm(view.pivot.x, view.pivot.y, mx, my);
    drawPantographArm(view.pivot.x, view.pivot.y, sx, sy);

    // Central lava/purple pivot
    ctx.fillStyle = '#ff6b1a';
    ctx.shadowColor = '#ff6b1a';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(view.pivot.x, view.pivot.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Master Stylus handle (purple/lava)
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.arc(mx, my, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#07060b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Slave Engraving Nib
    ctx.fillStyle = state.engraving ? '#4deeea' : '#8b93a7';
    ctx.beginPath();
    ctx.arc(sx, sy, state.engraving ? 6.5 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (state.engraving) {
      ctx.strokeStyle = 'rgba(77, 238, 234, 0.4)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    ctx.restore();
  }

  // --- Main Loop ---
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!state.paused) update(dt);
    render();
    requestAnimationFrame(loop);
  }

  loadLevel(0);
  showModal('start');
  requestAnimationFrame(loop);
})();
