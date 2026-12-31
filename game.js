const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score-val");
const bestEl = document.getElementById("best-val");
const levelEl = document.getElementById("level-val");
const weatherEl = document.getElementById("weather-val");
const hpFillEl = document.getElementById("hp-bar-fill");

const startOverlay = document.getElementById("start-overlay");
const pauseOverlay = document.getElementById("pause-overlay");
const gameoverOverlay = document.getElementById("gameover-overlay");
const winOverlay = document.getElementById("win-overlay");
const finalScoreEl = document.getElementById("final-score");
const finalBestEl = document.getElementById("final-best");
const winScoreEl = document.getElementById("win-score");
const winBestEl = document.getElementById("win-best");

const startBtn = document.getElementById("start-btn");
const pauseBtn = document.getElementById("pause-btn");
const resumeBtn = document.getElementById("resume-btn");
const restartBtn = document.getElementById("restart-btn");
const winRestartBtn = document.getElementById("win-restart-btn");

const W = 960;
const H = 540;
const GROUND_Y = H - 64;
const STORAGE_KEY = "weather_station_best_v1";

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

resizeCanvas();
window.addEventListener("resize", resizeCanvas);

const GAME_STATES = {
  MENU: "MENU",
  LEVEL_1: "LEVEL_1",
  LEVEL_2: "LEVEL_2",
  WIN: "WIN",
  LOSE: "LOSE",
};

const keys = { left: false, right: false };

const state = {
  mode: GAME_STATES.MENU,
  paused: false,
  score: 0,
  best: Number(localStorage.getItem(STORAGE_KEY) || 0),
  hp: 100,
  level: 1,
  combo: 0,
  forecast: "CLEAR",
  flashAlpha: 0,
  shakeTime: 0,
  spawnTimer: 0,
  probeCooldown: 0,
  windForce: 0,
  windTimer: 0,
  lastTime: 0,
};

function isPlaying() {
  return (
    !state.paused &&
    (state.mode === GAME_STATES.LEVEL_1 || state.mode === GAME_STATES.LEVEL_2)
  );
}

const drone = {
  x: W / 2,
  y: GROUND_Y - 26,
  w: 64,
  h: 24,
  vx: 0,
  speed: 440,
  dishAngle: 0,
};

const probes = [];
const entities = [];
const particles = [];
const popups = [];
const bgClouds = Array.from({ length: 7 }, (_, i) => ({
  x: (W / 7) * i + Math.random() * 60,
  y: 45 + Math.random() * 140,
  scale: 0.7 + Math.random() * 0.6,
  speed: 12 + Math.random() * 18,
}));

bestEl.textContent = state.best;

function resetGame() {
  state.score = 0;
  state.hp = 100;
  state.level = 1;
  state.combo = 0;
  state.forecast = "CLEAR";
  state.flashAlpha = 0;
  state.shakeTime = 0;
  state.spawnTimer = 0.6;
  state.probeCooldown = 0;
  state.windForce = 0;
  state.windTimer = 0;

  drone.x = W / 2;
  drone.vx = 0;

  probes.length = 0;
  entities.length = 0;
  particles.length = 0;
  popups.length = 0;

  updateHUD();
}

function updateHUD() {
  scoreEl.textContent = state.score;
  bestEl.textContent = state.best;
  levelEl.textContent = state.level;
  weatherEl.textContent = state.forecast;

  const pct = Math.max(0, Math.min(100, state.hp));
  hpFillEl.style.width = `${pct}%`;
  if (pct > 55) {
    hpFillEl.style.background = "linear-gradient(90deg, #34d399, #38bdf8)";
  } else if (pct > 25) {
    hpFillEl.style.background = "linear-gradient(90deg, #fbbf24, #f97316)";
  } else {
    hpFillEl.style.background = "linear-gradient(90deg, #f43f5e, #e11d48)";
  }
}

function addPopup(x, y, text, color = "#ffffff") {
  popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
}

function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 140;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 2 + Math.random() * 3,
      color,
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8,
    });
  }
}

function fireProbe() {
  if (!isPlaying() || state.probeCooldown > 0) return;
  probes.push({
    x: drone.x,
    y: drone.y - 18,
    vy: -560,
    r: 6,
  });
  state.probeCooldown = 0.22;
  spawnParticles(drone.x, drone.y - 16, "#38bdf8", 5);
}

function spawnEntity() {
  const roll = Math.random();
  const levelBoost = (state.level - 1) * 18;
  let type = "rain";

  if (roll < 0.24) {
    type = "solar";
  } else if (roll < 0.56) {
    type = "rain";
  } else if (roll < 0.84) {
    type = "storm";
  } else {
    type = "lightning";
  }

  const x = 44 + Math.random() * (W - 88);
  const baseSpeed =
    type === "lightning"
      ? 250 + levelBoost * 1.2
      : type === "storm"
      ? 110 + levelBoost * 0.8
      : 130 + levelBoost * 0.7;

  entities.push({
    type,
    x,
    y: -30,
    vy: baseSpeed + Math.random() * 35,
    vx: type === "storm" ? (Math.random() - 0.5) * 40 : 0,
    r: type === "storm" ? 26 : type === "lightning" ? 14 : 18,
    hp: type === "storm" ? 1 : 1,
    wobble: Math.random() * Math.PI * 2,
  });
}

function updateForecast() {
  if (state.mode === GAME_STATES.LEVEL_1 && state.score >= 500) {
    state.mode = GAME_STATES.LEVEL_2;
    state.level = 2;
    state.forecast = "GALE FORCE";
    state.windForce = (Math.random() < 0.5 ? -1 : 1) * 65;
    state.windTimer = 6;
    addPopup(W / 2, 120, "LEVEL 2!", "#fbbf24");
  } else if (state.mode === GAME_STATES.LEVEL_2 && state.score >= 1200) {
    winGame();
    return;
  }

  if (state.mode === GAME_STATES.LEVEL_2 && state.windTimer <= 0) {
    state.windForce = (Math.random() < 0.5 ? -1 : 1) * 65;
    state.windTimer = 5 + Math.random() * 4;
  }
}

function damageStation(amount) {
  state.hp = Math.max(0, state.hp - amount);
  state.combo = 0;
  state.shakeTime = 0.22;
  state.flashAlpha = 0.35;
  updateHUD();

  if (state.hp <= 0) {
    endGame();
  }
}

function endGame() {
  state.mode = GAME_STATES.LOSE;
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem(STORAGE_KEY, String(state.best));
  }
  finalScoreEl.textContent = state.score;
  finalBestEl.textContent = state.best;
  gameoverOverlay.classList.remove("hidden");
  updateHUD();
}

function winGame() {
  state.mode = GAME_STATES.WIN;
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem(STORAGE_KEY, String(state.best));
  }
  winScoreEl.textContent = state.score;
  winBestEl.textContent = state.best;
  winOverlay.classList.remove("hidden");
  updateHUD();
}

function update(dt) {
  // Background clouds always drift
  for (const c of bgClouds) {
    c.x += (c.speed + state.windForce * 0.25) * dt;
    if (c.x > W + 90) c.x = -90;
    if (c.x < -90) c.x = W + 90;
  }

  if (!isPlaying()) return;

  state.probeCooldown = Math.max(0, state.probeCooldown - dt);
  state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.4);
  state.shakeTime = Math.max(0, state.shakeTime - dt);

  if (state.windTimer > 0) {
    state.windTimer -= dt;
    if (state.windTimer <= 0) state.windForce = 0;
  }

  // Drone movement
  let moveDir = 0;
  if (keys.left) moveDir -= 1;
  if (keys.right) moveDir += 1;

  drone.vx = moveDir * drone.speed + state.windForce * 0.55;
  drone.x += drone.vx * dt;
  drone.x = Math.max(drone.w / 2 + 10, Math.min(W - drone.w / 2 - 10, drone.x));
  drone.dishAngle += dt * 3.5;

  // Spawn weather entities
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawnEntity();
    const interval = Math.max(0.32, 1.05 - (state.level - 1) * 0.1);
    state.spawnTimer = interval;
  }

  // Update probes
  for (let i = probes.length - 1; i >= 0; i--) {
    const p = probes[i];
    p.y += p.vy * dt;
    if (p.y < -20) {
      probes.splice(i, 1);
    }
  }

  // Update weather entities
  for (let i = entities.length - 1; i >= 0; i--) {
    const e = entities[i];
    e.wobble += dt * 4;
    e.y += e.vy * dt;
    e.x += (e.vx + Math.sin(e.wobble) * 18) * dt;
    e.x = Math.max(e.r + 8, Math.min(W - e.r - 8, e.x));

    // Probe collision (neutralizes storm clouds)
    let hitByProbe = false;
    if (e.type === "storm") {
      for (let j = probes.length - 1; j >= 0; j--) {
        const p = probes[j];
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        if (dx * dx + dy * dy < (e.r + p.r) * (e.r + p.r)) {
          probes.splice(j, 1);
          hitByProbe = true;
          break;
        }
      }
    }

    if (hitByProbe) {
      state.combo += 1;
      const pts = 120 + state.combo * 15;
      state.score += pts;
      spawnParticles(e.x, e.y, "#a855f7", 14);
      addPopup(e.x, e.y, `+${pts} SCANNED!`, "#c084fc");
      entities.splice(i, 1);
      updateForecast();
      updateHUD();
      continue;
    }

    // Drone collision
    const nearX = Math.max(drone.x - drone.w / 2, Math.min(e.x, drone.x + drone.w / 2));
    const nearY = Math.max(drone.y - drone.h / 2, Math.min(e.y, drone.y + drone.h / 2));
    const dx = e.x - nearX;
    const dy = e.y - nearY;

    if (dx * dx + dy * dy < e.r * e.r) {
      if (e.type === "solar") {
        state.combo += 1;
        const pts = 60 + state.combo * 10;
        state.score += pts;
        state.hp = Math.min(100, state.hp + 8);
        spawnParticles(e.x, e.y, "#fbbf24", 12);
        addPopup(e.x, e.y, `+${pts} SOLAR`, "#fbbf24");
      } else if (e.type === "rain") {
        state.combo += 1;
        const pts = 80 + state.combo * 10;
        state.score += pts;
        spawnParticles(e.x, e.y, "#38bdf8", 12);
        addPopup(e.x, e.y, `+${pts} DATA`, "#38bdf8");
      } else if (e.type === "storm") {
        spawnParticles(e.x, e.y, "#f43f5e", 16);
        addPopup(e.x, e.y, `-18 HP`, "#f43f5e");
        damageStation(18);
      } else if (e.type === "lightning") {
        spawnParticles(e.x, e.y, "#fde047", 16);
        addPopup(e.x, e.y, `-22 HP SHOCK!`, "#fde047");
        damageStation(22);
      }

      entities.splice(i, 1);
      updateForecast();
      updateHUD();
      continue;
    }

    // Ground collision
    if (e.y + e.r >= GROUND_Y) {
      if (e.type === "storm") {
        spawnParticles(e.x, GROUND_Y, "#f43f5e", 12);
        addPopup(e.x, GROUND_Y - 16, `-12 STATION HIT`, "#f43f5e");
        damageStation(12);
      } else {
        spawnParticles(e.x, GROUND_Y, "#64748b", 5);
      }
      entities.splice(i, 1);
    }
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }

  // Update popups
  for (let i = popups.length - 1; i >= 0; i--) {
    const pop = popups[i];
    pop.y -= 36 * dt;
    pop.life -= dt;
    if (pop.life <= 0) popups.splice(i, 1);
  }
}

function drawCloudShape(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
  ctx.arc(x - r * 0.55, y + r * 0.15, r * 0.52, 0, Math.PI * 2);
  ctx.arc(x + r * 0.55, y + r * 0.15, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
}

function draw() {
  ctx.save();
  if (state.shakeTime > 0) {
    const mag = 6 * (state.shakeTime / 0.22);
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // Sky gradient shifts with level
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
  if (state.level >= 4) {
    skyGrad.addColorStop(0, "#140f2d");
    skyGrad.addColorStop(1, "#2a1b4e");
  } else if (state.level >= 2) {
    skyGrad.addColorStop(0, "#0f213d");
    skyGrad.addColorStop(1, "#1e3a5f");
  } else {
    skyGrad.addColorStop(0, "#0c2340");
    skyGrad.addColorStop(1, "#1d4e78");
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  // Background parallax clouds
  for (const c of bgClouds) {
    drawCloudShape(c.x, c.y, 32 * c.scale, "rgba(255, 255, 255, 0.08)");
  }

  // Hilltop ground & Weather Station base
  ctx.fillStyle = "#142438";
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.fillStyle = "#1e3552";
  ctx.fillRect(0, GROUND_Y, W, 6);

  // Station Tower silhouette in center
  ctx.fillStyle = "#243b55";
  ctx.fillRect(W / 2 - 26, GROUND_Y + 6, 52, 46);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(W / 2 - 14, GROUND_Y + 18, 28, 8);

  // Probes
  for (const p of probes) {
    ctx.fillStyle = "#7dd3fc";
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
    ctx.fillRect(p.x - 2, p.y, 4, 16);
  }

  // Weather entities
  for (const e of entities) {
    if (e.type === "solar") {
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
      ctx.lineWidth = 4;
      ctx.stroke();
    } else if (e.type === "rain") {
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(e.x, e.y - e.r);
      ctx.quadraticCurveTo(e.x + e.r, e.y + 4, e.x, e.y + e.r);
      ctx.quadraticCurveTo(e.x - e.r, e.y + 4, e.x, e.y - e.r);
      ctx.fill();
    } else if (e.type === "storm") {
      drawCloudShape(e.x, e.y, e.r, "#4c1d95");
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.type === "lightning") {
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.moveTo(e.x + 4, e.y - 16);
      ctx.lineTo(e.x - 8, e.y + 2);
      ctx.lineTo(e.x + 1, e.y + 2);
      ctx.lineTo(e.x - 5, e.y + 18);
      ctx.lineTo(e.x + 9, e.y - 2);
      ctx.lineTo(e.x, e.y - 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Weather Drone
  ctx.save();
  ctx.translate(drone.x, drone.y);
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.roundRect(-drone.w / 2, -drone.h / 2, drone.w, drone.h, 8);
  ctx.fill();

  // Drone glowing core
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(-14, -4, 28, 8);

  // Rotating anemometer dish
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -drone.h / 2);
  ctx.lineTo(0, -drone.h / 2 - 10);
  ctx.stroke();

  const dishX = Math.cos(drone.dishAngle) * 10;
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(dishX, -drone.h / 2 - 10, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Particles
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating popups
  ctx.font = "bold 14px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  for (const pop of popups) {
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  // Lightning / damage flash
  if (state.flashAlpha > 0) {
    ctx.fillStyle = `rgba(244, 63, 94, ${state.flashAlpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.restore();
}

function loop(timestamp) {
  if (!state.lastTime) state.lastTime = timestamp;
  const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000);
  state.lastTime = timestamp;

  update(dt);
  draw();
  requestAnimationFrame(loop);
}

// Input listeners
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
  if (e.code === "Space") {
    e.preventDefault();
    fireProbe();
  }
  if (e.key === "p" || e.key === "P") {
    togglePause();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
});

canvas.addEventListener("pointermove", (e) => {
  if (!isPlaying()) return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = W / rect.width;
  const targetX = (e.clientX - rect.left) * scaleX;
  drone.x = Math.max(drone.w / 2 + 10, Math.min(W - drone.w / 2 - 10, targetX));
});

canvas.addEventListener("pointerdown", () => {
  fireProbe();
});

function startGame() {
  resetGame();
  state.mode = GAME_STATES.LEVEL_1;
  state.paused = false;
  startOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  winOverlay.classList.add("hidden");
}

function togglePause() {
  if (state.mode !== GAME_STATES.LEVEL_1 && state.mode !== GAME_STATES.LEVEL_2) return;
  state.paused = !state.paused;
  if (state.paused) {
    pauseOverlay.classList.remove("hidden");
  } else {
    pauseOverlay.classList.add("hidden");
  }
}

startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);
winRestartBtn.addEventListener("click", startGame);
pauseBtn.addEventListener("click", togglePause);
resumeBtn.addEventListener("click", togglePause);

requestAnimationFrame(loop);
