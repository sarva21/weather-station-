const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score-val");
const bestEl = document.getElementById("best-val");
const levelEl = document.getElementById("level-val");
const timerEl = document.getElementById("timer-val");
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
const hudRestartBtn = document.getElementById("hud-restart-btn");
const resumeBtn = document.getElementById("resume-btn");
const restartBtn = document.getElementById("restart-btn");
const winRestartBtn = document.getElementById("win-restart-btn");
const predBtns = document.querySelectorAll(".pred-btn");
const submitForecastBtn = document.getElementById("submit-forecast-btn");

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

const WEATHER_PATTERNS = {
  SUNNY: {
    name: "SUNNY",
    wind: { min: 5, max: 15, unit: "km/h" },
    temp: { min: 24, max: 34, unit: "°C" },
    pressure: { min: 1018, max: 1026, unit: "hPa" },
  },
  WINDY: {
    name: "WINDY",
    wind: { min: 35, max: 60, unit: "km/h" },
    temp: { min: 14, max: 22, unit: "°C" },
    pressure: { min: 1002, max: 1012, unit: "hPa" },
  },
  RAINY: {
    name: "RAINY",
    wind: { min: 18, max: 32, unit: "km/h" },
    temp: { min: 12, max: 19, unit: "°C" },
    pressure: { min: 998, max: 1008, unit: "hPa" },
  },
  STORMY: {
    name: "STORMY",
    wind: { min: 65, max: 95, unit: "km/h" },
    temp: { min: 10, max: 17, unit: "°C" },
    pressure: { min: 975, max: 992, unit: "hPa" },
  },
};

function sampleWeatherReadings(patternKey) {
  const p = WEATHER_PATTERNS[patternKey] || WEATHER_PATTERNS.SUNNY;
  const randIn = (min, max) => Math.round(min + Math.random() * (max - min));
  return {
    pattern: p.name,
    wind: randIn(p.wind.min, p.wind.max),
    temp: randIn(p.temp.min, p.temp.max),
    pressure: randIn(p.pressure.min, p.pressure.max),
  };
}

function updateSensorReadings(time) {
  const patternKey =
    gameState.mode === GAME_STATES.LEVEL_2
      ? gameState.forecast === "STORMY"
        ? "STORMY"
        : "WINDY"
      : gameState.score >= 250
      ? "RAINY"
      : "SUNNY";
  const p = WEATHER_PATTERNS[patternKey] || WEATHER_PATTERNS.SUNNY;

  const waveValue = (range, freq, phase, noiseAmp) => {
    const mid = (range.min + range.max) / 2;
    const amp = (range.max - range.min) / 2;
    const raw =
      mid +
      Math.sin(time * freq + phase) * (amp * 0.75) +
      (Math.random() - 0.5) * noiseAmp;
    return Math.round(Math.max(range.min, Math.min(range.max, raw)));
  };

  for (const sensor of dockSensors) {
    const prev = sensor.reading;
    if (sensor.slotType === "WIND") {
      sensor.reading = waveValue(p.wind, 1.4, 0, 2.2);
    } else if (sensor.slotType === "TEMP") {
      sensor.reading = waveValue(p.temp, 0.7, 1.8, 0.8);
    } else if (sensor.slotType === "PRESSURE") {
      sensor.reading = waveValue(p.pressure, 0.5, 3.4, 1.2);
    }
    sensor.trend =
      sensor.reading > prev ? "↑" : sensor.reading < prev ? "↓" : "→";
  }
}

class Sensor {
  constructor({ id, slotType, name, color, accentColor, unit, x = 0, y = 0, r = 16 }) {
    this.id = id;
    this.slotType = slotType;
    this.name = name;
    this.color = color;
    this.accentColor = accentColor;
    this.unit = unit;
    this.x = x;
    this.y = y;
    this.r = r;
    this.mounted = false;
    this.reading = 0;
  }
}

class Anemometer extends Sensor {
  constructor(x = 0, y = 0) {
    super({
      id: "anemometer",
      slotType: "WIND",
      name: "Anemometer",
      color: "#38bdf8",
      accentColor: "#bae6fd",
      unit: "km/h",
      x,
      y,
    });
    this.cupCount = 3;
    this.spinSpeed = 4.5;
  }
}

class Thermometer extends Sensor {
  constructor(x = 0, y = 0) {
    super({
      id: "thermometer",
      slotType: "TEMP",
      name: "Thermometer",
      color: "#fb923c",
      accentColor: "#fed7aa",
      unit: "°C",
      x,
      y,
    });
    this.minTemp = -10;
    this.maxTemp = 45;
    this.mercuryLevel = 0.6;
  }
}

class Barometer extends Sensor {
  constructor(x = 0, y = 0) {
    super({
      id: "barometer",
      slotType: "PRESSURE",
      name: "Barometer",
      color: "#a855f7",
      accentColor: "#e9d5ff",
      unit: "hPa",
      x,
      y,
    });
    this.baselinePressure = 1013;
    this.needleAngle = 0.25;
  }
}

const keys = { left: false, right: false };

const gameState = {
  mode: GAME_STATES.MENU,
  paused: false,
  score: 0,
  best: Number(localStorage.getItem(STORAGE_KEY) || 0),
  timer: 0,
  level2TimeLeft: 60,
  attempts: 0,
  weatherTarget: { condition: "CLEAR", targetScore: 500 },
  sensors: [
    { id: "WIND", label: "WIND", color: "#38bdf8", x: W / 2 - 54, y: GROUND_Y - 26, r: 18, mounted: false },
    { id: "TEMP", label: "TEMP", color: "#fb923c", x: W / 2, y: GROUND_Y - 26, r: 18, mounted: false },
    { id: "PRESSURE", label: "PRESSURE", color: "#a855f7", x: W / 2 + 54, y: GROUND_Y - 26, r: 18, mounted: false },
  ],
  dragging: { active: false, startX: 0, currentX: 0 },
  pointer: { x: -999, y: -999 },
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
    !gameState.paused &&
    (gameState.mode === GAME_STATES.LEVEL_1 || gameState.mode === GAME_STATES.LEVEL_2)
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
const blockers = [];
const particles = [];
const popups = [];
let dockSensors = [];

function createDockSensors() {
  const dockY = H - 26;
  const spacing = 105;
  return [
    new Anemometer(W / 2 - spacing, dockY),
    new Thermometer(W / 2, dockY),
    new Barometer(W / 2 + spacing, dockY),
  ];
}

dockSensors = createDockSensors();
const bgClouds = Array.from({ length: 7 }, (_, i) => ({
  x: (W / 7) * i + Math.random() * 60,
  y: 45 + Math.random() * 140,
  scale: 0.7 + Math.random() * 0.6,
  speed: 12 + Math.random() * 18,
}));

bestEl.textContent = gameState.best;

function resetLevel() {
  gameState.spawnTimer = 0.6;
  gameState.probeCooldown = 0;
  gameState.windForce = 0;
  gameState.windTimer = 0;
  gameState.flashAlpha = 0;
  gameState.shakeTime = 0;

  drone.x = W / 2;
  drone.vx = 0;

  probes.length = 0;
  entities.length = 0;
  blockers.length = 0;
  particles.length = 0;
  popups.length = 0;
  dockSensors = createDockSensors();
}

function resetGame() {
  gameState.score = 0;
  gameState.timer = 0;
  gameState.hp = 100;
  gameState.level = 1;
  gameState.combo = 0;
  gameState.forecast = "CLEAR";
  gameState.weatherTarget = { condition: "CLEAR", targetScore: 500 };
  gameState.dragging = { active: false, startX: 0, currentX: 0 };

  resetLevel();
  updateForecastControls();
  updateHUD();
}

function formatTime(seconds) {
  const total = Math.floor(seconds);
  const mins = String(Math.floor(total / 60)).padStart(2, "0");
  const secs = String(total % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function allSensorsDeployed() {
  return gameState.sensors.every((s) => s.mounted);
}

function updateForecastControls() {
  const ready = allSensorsDeployed();
  predBtns.forEach((btn) => {
    btn.disabled = !ready;
    if (!ready) btn.classList.remove("active");
  });
  submitForecastBtn.disabled = !ready;
  if (!ready) {
    gameState.selectedForecast = null;
  }
}

function updateHUD() {
  scoreEl.textContent = gameState.score;
  bestEl.textContent = gameState.best;
  levelEl.textContent = gameState.level;
  timerEl.textContent = formatTime(gameState.timer);
  weatherEl.textContent = gameState.forecast;

  const pct = Math.max(0, Math.min(100, gameState.hp));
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
  if (!isPlaying() || gameState.probeCooldown > 0) return;
  probes.push({
    x: drone.x,
    y: drone.y - 18,
    vy: -560,
    r: 6,
  });
  gameState.probeCooldown = 0.22;
  spawnParticles(drone.x, drone.y - 16, "#38bdf8", 5);
}

function spawnEntity() {
  const roll = Math.random();
  const levelBoost = (gameState.level - 1) * 18;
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
  if (gameState.mode === GAME_STATES.LEVEL_1 && gameState.score >= 500) {
    gameState.mode = GAME_STATES.LEVEL_2;
    gameState.level = 2;
    gameState.level2TimeLeft = 60;
    gameState.forecast = "GALE FORCE";
    gameState.weatherTarget = { condition: "GALE FORCE", targetScore: 1200 };
    gameState.windForce = (Math.random() < 0.5 ? -1 : 1) * 65;
    gameState.windTimer = 6;
    blockers.push(
      { x: 200, y: 210, vx: 130, r: 20 },
      { x: 700, y: 290, vx: -150, r: 20 }
    );
    addPopup(W / 2, 120, "LEVEL 2: TIMED CHALLENGE (60s)!", "#fbbf24");
  } else if (gameState.mode === GAME_STATES.LEVEL_2 && gameState.score >= 1200) {
    winGame();
    return;
  }

  if (gameState.mode === GAME_STATES.LEVEL_2 && gameState.windTimer <= 0) {
    gameState.windForce = (Math.random() < 0.5 ? -1 : 1) * 65;
    gameState.windTimer = 5 + Math.random() * 4;
  }
}

function damageStation(amount) {
  gameState.hp = Math.max(0, gameState.hp - amount);
  gameState.combo = 0;
  gameState.shakeTime = 0.22;
  gameState.flashAlpha = 0.35;
  updateHUD();

  if (gameState.hp <= 0) {
    endGame();
  }
}

function endGame() {
  gameState.mode = GAME_STATES.LOSE;
  if (gameState.score > gameState.best) {
    gameState.best = gameState.score;
    localStorage.setItem(STORAGE_KEY, String(gameState.best));
  }
  finalScoreEl.textContent = gameState.score;
  finalBestEl.textContent = gameState.best;
  gameoverOverlay.classList.remove("hidden");
  updateHUD();
}

function winGame() {
  gameState.mode = GAME_STATES.WIN;
  if (gameState.score > gameState.best) {
    gameState.best = gameState.score;
    localStorage.setItem(STORAGE_KEY, String(gameState.best));
  }
  winScoreEl.textContent = gameState.score;
  winBestEl.textContent = gameState.best;
  winOverlay.classList.remove("hidden");
  updateHUD();
}

function update(dt) {
  // Background clouds always drift
  for (const c of bgClouds) {
    c.x += (c.speed + gameState.windForce * 0.25) * dt;
    if (c.x > W + 90) c.x = -90;
    if (c.x < -90) c.x = W + 90;
  }

  if (!isPlaying()) return;

  gameState.timer += dt;
  if (gameState.mode === GAME_STATES.LEVEL_2) {
    gameState.level2TimeLeft = Math.max(0, gameState.level2TimeLeft - dt);
    timerEl.textContent = formatTime(gameState.level2TimeLeft);
    if (gameState.level2TimeLeft <= 0) {
      endGame();
      return;
    }
  } else {
    timerEl.textContent = formatTime(gameState.timer);
  }
  updateSensorReadings(gameState.timer);
  gameState.probeCooldown = Math.max(0, gameState.probeCooldown - dt);
  gameState.flashAlpha = Math.max(0, gameState.flashAlpha - dt * 1.4);
  gameState.shakeTime = Math.max(0, gameState.shakeTime - dt);

  if (gameState.windTimer > 0) {
    gameState.windTimer -= dt;
    if (gameState.windTimer <= 0) gameState.windForce = 0;
  }

  // Drone movement
  let moveDir = 0;
  if (keys.left) moveDir -= 1;
  if (keys.right) moveDir += 1;

  drone.vx = moveDir * drone.speed + gameState.windForce * 0.55;
  drone.x += drone.vx * dt;
  drone.x = Math.max(drone.w / 2 + 10, Math.min(W - drone.w / 2 - 10, drone.x));
  drone.dishAngle += dt * 3.5;

  // Spawn weather entities
  gameState.spawnTimer -= dt;
  if (gameState.spawnTimer <= 0) {
    spawnEntity();
    const interval = Math.max(0.32, 1.05 - (gameState.level - 1) * 0.1);
    gameState.spawnTimer = interval;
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
      gameState.combo += 1;
      const pts = 120 + gameState.combo * 15;
      gameState.score += pts;
      spawnParticles(e.x, e.y, "#a855f7", 14);
      addPopup(e.x, e.y, `+${pts} SCANNED!`, "#c084fc");
      entities.splice(i, 1);
      updateForecast();
      updateForecastControls();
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
        gameState.combo += 1;
        const pts = 60 + gameState.combo * 10;
        gameState.score += pts;
        gameState.hp = Math.min(100, gameState.hp + 8);
        spawnParticles(e.x, e.y, "#fbbf24", 12);
        addPopup(e.x, e.y, `+${pts} SOLAR`, "#fbbf24");
      } else if (e.type === "rain") {
        gameState.combo += 1;
        const pts = 80 + gameState.combo * 10;
        gameState.score += pts;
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
      updateForecastControls();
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

  // Update moving blockers
  for (const b of blockers) {
    b.x += b.vx * dt;
    if (b.x < b.r + 20 || b.x > W - b.r - 20) {
      b.vx *= -1;
    }
    for (let j = probes.length - 1; j >= 0; j--) {
      const p = probes[j];
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      if (dx * dx + dy * dy < (b.r + p.r) * (b.r + p.r)) {
        probes.splice(j, 1);
        spawnParticles(p.x, p.y, "#94a3b8", 6);
        addPopup(b.x, b.y - 14, "BLOCKED!", "#94a3b8");
      }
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
  if (gameState.shakeTime > 0) {
    const mag = 6 * (gameState.shakeTime / 0.22);
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // Colourful sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
  if (gameState.level >= 2) {
    skyGrad.addColorStop(0, "#1e1b4b");
    skyGrad.addColorStop(0.55, "#312e81");
    skyGrad.addColorStop(1, "#0f766e");
  } else {
    skyGrad.addColorStop(0, "#0284c7");
    skyGrad.addColorStop(0.55, "#38bdf8");
    skyGrad.addColorStop(1, "#bae6fd");
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  // Sun / atmospheric glow
  ctx.fillStyle = gameState.level >= 2 ? "rgba(253, 224, 71, 0.25)" : "rgba(253, 224, 71, 0.9)";
  ctx.beginPath();
  ctx.arc(W - 110, 82, 34, 0, Math.PI * 2);
  ctx.fill();

  // Background parallax clouds
  for (const c of bgClouds) {
    drawCloudShape(c.x, c.y, 32 * c.scale, "rgba(255, 255, 255, 0.25)");
  }

  // Rolling hills
  ctx.fillStyle = "#15803d";
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(180, GROUND_Y - 95, 390, GROUND_Y);
  ctx.quadraticCurveTo(620, GROUND_Y - 75, W, GROUND_Y - 15);
  ctx.lineTo(W, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#166534";
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(260, GROUND_Y - 55, 520, GROUND_Y);
  ctx.quadraticCurveTo(760, GROUND_Y - 60, W, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Coastal water below deck
  ctx.fillStyle = "#0369a1";
  ctx.fillRect(0, GROUND_Y + 18, W, H - (GROUND_Y + 18));
  ctx.fillStyle = "rgba(125, 211, 252, 0.35)";
  for (let wx = 20; wx < W; wx += 90) {
    ctx.fillRect(wx, GROUND_Y + 32, 42, 3);
    ctx.fillRect(wx + 28, GROUND_Y + 46, 36, 3);
  }

  // Coastal deck
  ctx.fillStyle = "#92400e";
  ctx.fillRect(0, GROUND_Y, W, 20);
  ctx.fillStyle = "#b45309";
  ctx.fillRect(0, GROUND_Y, W, 5);
  for (let px = 0; px < W; px += 48) {
    ctx.fillStyle = "#78350f";
    ctx.fillRect(px, GROUND_Y + 5, 3, 15);
  }

  // Wind tower (left side)
  const towerX = 110;
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(towerX - 10, GROUND_Y);
  ctx.lineTo(towerX - 4, GROUND_Y - 110);
  ctx.lineTo(towerX + 4, GROUND_Y - 110);
  ctx.lineTo(towerX + 10, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(towerX - 6, GROUND_Y - 75, 12, 14);
  ctx.fillRect(towerX - 5, GROUND_Y - 38, 10, 14);

  // Spinning wind turbine blades
  ctx.save();
  ctx.translate(towerX, GROUND_Y - 110);
  ctx.rotate(drone.dishAngle * 0.8);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 4;
  for (let b = 0; b < 3; b++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -28);
    ctx.stroke();
  }
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Weather Station platform (center)
  ctx.fillStyle = "#334155";
  ctx.fillRect(W / 2 - 90, GROUND_Y - 10, 180, 12);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(W / 2 - 90, GROUND_Y - 10, 180, 3);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(W / 2 - 70, GROUND_Y + 2, 12, 16);
  ctx.fillRect(W / 2 + 58, GROUND_Y + 2, 12, 16);

  // Three mounting slots for WIND, TEMP, and PRESSURE sensors
  for (const slot of gameState.sensors) {
    ctx.save();
    // Outer colourful glow ring
    ctx.beginPath();
    ctx.arc(slot.x, slot.y, slot.r + 3, 0, Math.PI * 2);
    ctx.strokeStyle = slot.color;
    ctx.globalAlpha = slot.mounted ? 0.85 : 0.35;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Dashed circular slot
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(slot.x, slot.y, slot.r, 0, Math.PI * 2);
    ctx.fillStyle = slot.mounted ? "rgba(52, 211, 153, 0.28)" : "rgba(15, 23, 42, 0.78)";
    ctx.fill();
    ctx.setLineDash(slot.mounted ? [] : [5, 4]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = slot.mounted ? "#34d399" : slot.color;
    ctx.stroke();
    ctx.setLineDash([]);

    // Clear label
    ctx.font = "bold 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(slot.label, slot.x, slot.y);
    ctx.restore();
  }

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

  // Moving blockers
  for (const b of blockers) {
    ctx.fillStyle = "#475569";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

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

  // Translucent bottom sensor dock
  const dockW = 340;
  const dockH = 44;
  const dockX = W / 2 - dockW / 2;
  const dockY = H - dockH - 4;
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.strokeStyle = "rgba(148, 197, 255, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(dockX, dockY, dockW, dockH, 12);
  ctx.fill();
  ctx.stroke();

  // Three evenly spaced sensors in the dock
  for (const sensor of dockSensors) {
    const dx = gameState.pointer.x - sensor.x;
    const dy = gameState.pointer.y - sensor.y;
    const isCovered = dx * dx + dy * dy <= (sensor.r + 6) * (sensor.r + 6);

    ctx.save();
    ctx.translate(sensor.x, sensor.y);
    if (isCovered) {
      ctx.scale(1.18, 1.18);
      ctx.shadowColor = sensor.color;
      ctx.shadowBlur = 16;
    }

    ctx.beginPath();
    ctx.arc(0, 0, sensor.r, 0, Math.PI * 2);
    ctx.fillStyle = sensor.color;
    ctx.fill();
    ctx.lineWidth = isCovered ? 3 : 2;
    ctx.strokeStyle = sensor.accentColor;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = "bold 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0f172a";
    ctx.fillText(sensor.slotType, 0, 0);
    ctx.restore();

    // Telemetry badge for mounted sensors
    if (sensor.mounted) {
      const trend = sensor.trend || "→";
      const badgeText = `${sensor.reading} ${sensor.unit} ${trend}`;
      ctx.save();
      ctx.font = "bold 10px Segoe UI, sans-serif";
      const textW = ctx.measureText(badgeText).width;
      const badgeW = textW + 14;
      const badgeH = 20;
      const bx = sensor.x - badgeW / 2;
      const by = sensor.y - sensor.r - 28;

      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.strokeStyle = sensor.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, badgeW, badgeH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(badgeText, sensor.x, by + badgeH / 2);
      ctx.restore();
    }
  }
  ctx.restore();

  // Lightning / damage flash
  if (gameState.flashAlpha > 0) {
    ctx.fillStyle = `rgba(244, 63, 94, ${gameState.flashAlpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.restore();
}

function loop(timestamp) {
  if (!gameState.lastTime) gameState.lastTime = timestamp;
  const dt = Math.min(0.05, (timestamp - gameState.lastTime) / 1000);
  gameState.lastTime = timestamp;

  update(dt);
  draw();
  predBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    predBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    gameState.selectedForecast = btn.dataset.weather;
  });
});

submitForecastBtn.addEventListener("click", () => {
  if (!isPlaying() || !allSensorsDeployed()) return;
  if (!gameState.selectedForecast) {
    addPopup(W / 2, H - 70, "SELECT A FORECAST FIRST!", "#fbbf24");
    return;
  }

  const currentPattern =
    gameState.mode === GAME_STATES.LEVEL_2
      ? gameState.forecast === "STORMY"
        ? "STORMY"
        : "WINDY"
      : gameState.score >= 250
      ? "RAINY"
      : "SUNNY";

  if (gameState.selectedForecast === currentPattern) {
    let pts = 100;
    let msg = "FORECAST CORRECT! +100";
    if (gameState.mode === GAME_STATES.LEVEL_2) {
      const timeBonus = Math.max(10, Math.round(60 - gameState.timer));
      pts += timeBonus;
      msg = `FORECAST CORRECT! +100 (+${timeBonus} TIME BONUS)`;
    }
    gameState.score += pts;
    addPopup(W / 2, H - 70, msg, "#34d399");
    updateForecast();
    updateHUD();
  } else {
    gameState.attempts = Math.max(0, gameState.attempts - 1);
    const hints = {
      SUNNY: "Hint: Low wind, warm temp & high pressure",
      WINDY: "Hint: Strong wind & moderate pressure",
      RAINY: "Hint: Cool temp, moderate wind & lower pressure",
      STORMY: "Hint: Very high wind & low pressure",
    };
    addPopup(
      W / 2,
      H - 70,
      `INCORRECT! ${hints[currentPattern] || ""}`,
      "#f43f5e"
    );
    updateHUD();
  }
});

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

function getCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener("pointerdown", (e) => {
  const pos = getCanvasCoords(e);
  gameState.pointer.x = pos.x;
  gameState.pointer.y = pos.y;

  // Check if user grabbed a sensor from the dock
  for (const sensor of dockSensors) {
    if (sensor.mounted) continue;
    const dx = pos.x - sensor.x;
    const dy = pos.y - sensor.y;
    if (dx * dx + dy * dy <= (sensor.r + 6) * (sensor.r + 6)) {
      gameState.dragging = {
        active: true,
        sensor,
        originX: sensor.x,
        originY: sensor.y,
        offsetX: dx,
        offsetY: dy,
      };
      if (canvas.setPointerCapture) {
        canvas.setPointerCapture(e.pointerId);
      }
      return;
    }
  }

  fireProbe();
});

canvas.addEventListener("pointermove", (e) => {
  const pos = getCanvasCoords(e);
  gameState.pointer.x = pos.x;
  gameState.pointer.y = pos.y;

  if (gameState.dragging.active && gameState.dragging.sensor) {
    const s = gameState.dragging.sensor;
    const rawX = pos.x - gameState.dragging.offsetX;
    const rawY = pos.y - gameState.dragging.offsetY;
    s.x = Math.max(s.r, Math.min(W - s.r, rawX));
    s.y = Math.max(s.r, Math.min(H - s.r, rawY));
    return;
  }

  if (!isPlaying()) return;
  drone.x = Math.max(drone.w / 2 + 10, Math.min(W - drone.w / 2 - 10, pos.x));
});

function handlePointerEnd() {
  if (!gameState.dragging.active || !gameState.dragging.sensor) {
    gameState.dragging.active = false;
    return;
  }

  const sensor = gameState.dragging.sensor;
  const matchingSlot = gameState.sensors.find((s) => s.id === sensor.slotType);

  if (matchingSlot && !matchingSlot.mounted) {
    const dx = sensor.x - matchingSlot.x;
    const dy = sensor.y - matchingSlot.y;
    const snapDist = matchingSlot.r + sensor.r + 8;
    if (dx * dx + dy * dy <= snapDist * snapDist) {
      sensor.x = matchingSlot.x;
      sensor.y = matchingSlot.y;
      sensor.mounted = true;
      matchingSlot.mounted = true;
      gameState.score += 100;
      spawnParticles(matchingSlot.x, matchingSlot.y, sensor.color, 14);
      addPopup(matchingSlot.x, matchingSlot.y - 20, `${sensor.slotType} MOUNTED! +100`, sensor.color);
      updateForecast();
      updateForecastControls();
      updateHUD();
    } else {
      sensor.x = gameState.dragging.originX;
      sensor.y = gameState.dragging.originY;
    }
  } else {
    sensor.x = gameState.dragging.originX;
    sensor.y = gameState.dragging.originY;
  }

  gameState.dragging = { active: false, sensor: null, originX: 0, originY: 0, offsetX: 0, offsetY: 0 };
}

canvas.addEventListener("pointerup", handlePointerEnd);
canvas.addEventListener("pointercancel", handlePointerEnd);

function startGame() {
  resetGame();
  gameState.attempts += 1;
  gameState.mode = GAME_STATES.LEVEL_1;
  gameState.paused = false;
  startOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  winOverlay.classList.add("hidden");
}

function togglePause() {
  if (gameState.mode !== GAME_STATES.LEVEL_1 && gameState.mode !== GAME_STATES.LEVEL_2) return;
  gameState.paused = !gameState.paused;
  if (gameState.paused) {
    pauseOverlay.classList.remove("hidden");
  } else {
    pauseOverlay.classList.add("hidden");
  }
}

startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);
winRestartBtn.addEventListener("click", startGame);
hudRestartBtn.addEventListener("click", startGame);
pauseBtn.addEventListener("click", togglePause);
resumeBtn.addEventListener("click", togglePause);

predBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    predBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    gameState.selectedForecast = btn.dataset.weather;
  });
});

submitForecastBtn.addEventListener("click", () => {
  if (!isPlaying() || !allSensorsDeployed()) return;
  if (!gameState.selectedForecast) {
    addPopup(W / 2, H - 70, "SELECT A FORECAST FIRST!", "#fbbf24");
    return;
  }

  const currentPattern =
    gameState.mode === GAME_STATES.LEVEL_2
      ? gameState.forecast === "STORMY"
        ? "STORMY"
        : "WINDY"
      : gameState.score >= 250
      ? "RAINY"
      : "SUNNY";

  if (gameState.selectedForecast === currentPattern) {
    let pts = 100;
    let msg = "FORECAST CORRECT! +100";
    if (gameState.mode === GAME_STATES.LEVEL_2) {
      const timeBonus = Math.max(10, Math.round(60 - gameState.timer));
      pts += timeBonus;
      msg = `FORECAST CORRECT! +100 (+${timeBonus} TIME BONUS)`;
    }
    gameState.score += pts;
    addPopup(W / 2, H - 70, msg, "#34d399");
    updateForecast();
    updateHUD();
  } else {
    gameState.attempts = Math.max(0, gameState.attempts - 1);
    const hints = {
      SUNNY: "Hint: Low wind, warm temp & high pressure",
      WINDY: "Hint: Strong wind & moderate pressure",
      RAINY: "Hint: Cool temp, moderate wind & lower pressure",
      STORMY: "Hint: Very high wind & low pressure",
    };
    addPopup(
      W / 2,
      H - 70,
      `INCORRECT! ${hints[currentPattern] || ""}`,
      "#f43f5e"
    );
    updateHUD();
  }
});

requestAnimationFrame(loop);
