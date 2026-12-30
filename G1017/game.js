(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const startScreen = document.getElementById("startScreen");
  const startButton = document.getElementById("startButton");
  const retryButton = document.getElementById("retryButton");
  const missionText = document.getElementById("missionText");
  const statusText = document.getElementById("statusText");
  const toast = document.getElementById("toast");
  const windReadout = document.getElementById("windReadout");
  const W = canvas.width;
  const H = canvas.height;

  const platforms = [
    { x: 0, y: 440, w: 166, h: 100 },
    { x: 205, y: 399, w: 149, h: 141 },
    { x: 389, y: 359, w: 158, h: 181 },
    { x: 586, y: 396, w: 149, h: 144 },
    { x: 777, y: 351, w: 183, h: 189 }
  ];
  const mirrors = [
    { x: 113, y: 440, angle: -22, target: 34, aligned: false },
    { x: 462, y: 359, angle: 115, target: 167, aligned: false },
    { x: 856, y: 351, angle: 213, target: 251, aligned: false }
  ];
  const player = { x: 41, y: 400, w: 18, h: 35, vx: 0, vy: 0, grounded: false, facing: 1 };
  const tokens = [
    { x: 285, y: 378, vx: 0, taken: false, platform: 1 },
    { x: 507, y: 338, vx: 0, taken: false, platform: 2 },
    { x: 650, y: 375, vx: 0, taken: false, platform: 3 },
    { x: 892, y: 330, vx: 0, taken: false, platform: 4 }
  ];
  const keys = new Set();
  const stars = Array.from({ length: 60 }, (_, i) => ({
    x: (i * 163 + 37) % W,
    y: 25 + ((i * 71) % 205),
    r: 0.5 + (i % 3) * 0.35,
    phase: i * 0.72
  }));
  const shoals = Array.from({ length: 7 }, (_, i) => ({
    x: 55 + i * 150,
    y: 460 + (i % 3) * 21,
    phase: i * 1.31,
    speed: 0.42 + (i % 4) * 0.12,
    size: 12 + (i % 3) * 4
  }));
  const voltageArcs = [
    { x1: 165, x2: 205, y: 419, phase: 0.2 },
    { x1: 354, x2: 389, y: 379, phase: 2.4 },
    { x1: 547, x2: 586, y: 377, phase: 4.1 },
    { x1: 735, x2: 777, y: 372, phase: 1.5 }
  ];

  let running = false;
  let won = false;
  let elapsed = 0;
  let lastTime = 0;
  let gust = 0;
  let activeMirror = -1;
  let charting = false;
  let chartLane = 1;
  let chartGate = 0;
  let toastTimer = 0;
  let fallTimer = 0;
  let windTimer = 0;
  let totalTokens = 0;

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    toastTimer = 2.2;
  }

  function near(x, y, radius) {
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    return Math.hypot(px - x, py - y) < radius;
  }

  function resetGame() {
    player.x = 41;
    player.y = 400;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;
    mirrors.forEach((mirror, index) => {
      mirror.angle = [-22, 115, 213][index];
      mirror.aligned = false;
    });
    tokens.forEach(token => {
      token.taken = false;
      token.vx = 0;
      token.x = [285, 507, 650, 892][tokens.indexOf(token)];
    });
    elapsed = 0;
    gust = 0;
    windTimer = 0;
    activeMirror = -1;
    charting = false;
    chartGate = 0;
    chartLane = 1;
    totalTokens = 0;
    won = false;
    statusText.textContent = "FIELD ACTIVE";
    missionText.textContent = "Align the horizon mirrors";
    document.querySelectorAll(".pip").forEach(pip => pip.classList.remove("on"));
  }

  function startGame() {
    resetGame();
    running = true;
    startScreen.classList.add("hidden");
    showToast("WIND IS BUILDING — KEEP TO THE RELAY SPINES");
  }

  function allMirrorsAligned() {
    return mirrors.every(mirror => mirror.aligned);
  }

  function nearestMirror() {
    return mirrors.findIndex(mirror => !mirror.aligned && near(mirror.x, mirror.y - 20, 62));
  }

  function safeLane(gate) {
    const wave = Math.sin(elapsed * (0.78 + gate * 0.11) + gate * 2.05);
    return Math.max(0, Math.min(2, Math.floor((wave + 1) * 1.5)));
  }

  function interact() {
    if (!running || won) return;
    if (charting) {
      if (chartLane === safeLane(chartGate)) {
        chartGate += 1;
        if (chartGate >= 3) {
          charting = false;
          won = true;
          missionText.textContent = "A safe passage is charted";
          statusText.textContent = "EXPEDITION COMPLETE";
          showToast("PASSAGE CHARTED — THE ARRAY HOLDS");
        } else {
          chartLane = (chartLane + 1) % 3;
          showToast("LANE MARKED — READ THE NEXT WAKE");
        }
      } else {
        showToast("A SHOAL CROSSES THAT LANE — WAIT FOR THE CLEAR WAKE");
      }
      return;
    }

    if (activeMirror >= 0) {
      const mirror = mirrors[activeMirror];
      if (Math.abs(mirror.angle - mirror.target) <= 5) {
        mirror.aligned = true;
        document.getElementById(`pip${activeMirror}`).classList.add("on");
        activeMirror = -1;
        showToast(allMirrorsAligned() ? "ALL MIRRORS ALIGNED — REACH THE CHART TABLE" : "HORIZON LOCKED — ONE MORE MIRROR");
        if (allMirrorsAligned()) missionText.textContent = "Reach the chart table";
      } else {
        showToast("THE HORIZON IS OFF — NUDGE THE MIRROR AND TRY AGAIN");
      }
      return;
    }

    if (allMirrorsAligned() && near(898, 331, 72)) {
      charting = true;
      chartGate = 0;
      chartLane = 1;
      player.vx = 0;
      missionText.textContent = "Chart the safe lane";
      showToast("READ THE GLOWING WAKE — ↑ / ↓ SELECT, E TO PLOT");
      return;
    }

    const index = nearestMirror();
    if (index >= 0) {
      activeMirror = index;
      player.vx = 0;
      showToast("TUNE: ← / →  ·  LOCK: E");
    } else if (!allMirrorsAligned()) {
      showToast("FOLLOW THE TRENCH SPINES TO THE NEXT MIRROR");
    } else {
      showToast("THE CHART TABLE IS ON THE EASTERN LEDGE");
    }
  }

  function tune(direction) {
    if (activeMirror < 0 || !running || won) return false;
    const mirror = mirrors[activeMirror];
    mirror.angle = Math.max(0, Math.min(359, mirror.angle + direction * 3));
    return true;
  }

  function pointerPosition(event) {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    return {
      x: Math.max(0, Math.min(W, (event.clientX - bounds.left) * W / bounds.width)),
      y: Math.max(0, Math.min(H, (event.clientY - bounds.top) * H / bounds.height))
    };
  }

  function onPointerDown(event) {
    const point = pointerPosition(event);
    if (!point || !running || won) return;

    if (charting) {
      const lane = Math.floor((point.y - 147) / 54);
      if (lane >= 0 && lane < 3) {
        chartLane = lane;
        interact();
      }
      return;
    }

    if (activeMirror >= 0) {
      const mirror = mirrors[activeMirror];
      if (Math.abs(point.x - mirror.x) < 16) interact();
      else tune(point.x < mirror.x ? -1 : 1);
      return;
    }

    const clickedMirror = mirrors.findIndex(mirror =>
      !mirror.aligned &&
      Math.abs(point.x - mirror.x) < 30 &&
      point.y > mirror.y - 84 && point.y < mirror.y + 8
    );
    if (clickedMirror >= 0) {
      if (near(mirrors[clickedMirror].x, mirrors[clickedMirror].y - 20, 90)) interact();
      else showToast("MOVE CLOSER TO THE MIRROR ASSEMBLY");
      return;
    }

    if (allMirrorsAligned() && point.x > 820 && point.y > 270 && point.y < 390) interact();
  }

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) event.preventDefault();
    if (!keys.has(key)) {
      if (key === "e") interact();
      if (key === "arrowleft" || key === "a") {
        if (!tune(-1)) keys.add(key);
      }
      if (key === "arrowright" || key === "d") {
        if (!tune(1)) keys.add(key);
      }
      if (charting && (key === "arrowup" || key === "w")) chartLane = Math.max(0, chartLane - 1);
      if (charting && (key === "arrowdown" || key === "s")) chartLane = Math.min(2, chartLane + 1);
      if (key === " " && running && player.grounded && activeMirror < 0 && !charting) {
        player.vy = -320;
        player.grounded = false;
      }
    }
    keys.add(key);
  }

  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function update(dt) {
    if (!running || won) return;
    elapsed += dt;
    windTimer += dt;
    if (windTimer > 7.5) {
      windTimer = 0;
      gust = 2.3;
      showToast("GUST FROM THE WEST — HOLD YOUR FOOTING");
    }
    gust = Math.max(0, gust - dt);
    toastTimer -= dt;
    if (toastTimer <= 0) toast.classList.remove("show");

    let direction = 0;
    if (keys.has("arrowleft") || keys.has("a")) direction -= 1;
    if (keys.has("arrowright") || keys.has("d")) direction += 1;
    if (activeMirror < 0 && !charting) {
      player.vx = direction * 155;
      if (direction) player.facing = direction;
      player.vx += gust > 0 ? 35 : 0;
    } else {
      player.vx *= 0.72;
    }

    const oldBottom = player.y + player.h;
    player.x += player.vx * dt;
    player.x = Math.max(0, Math.min(W - player.w, player.x));
    player.vy += 700 * dt;
    player.y += player.vy * dt;
    player.grounded = false;

    for (const platform of platforms) {
      const newBottom = player.y + player.h;
      if (player.vy >= 0 && oldBottom <= platform.y + 2 && newBottom >= platform.y &&
          player.x + player.w > platform.x + 2 && player.x < platform.x + platform.w - 2) {
        player.y = platform.y - player.h;
        player.vy = 0;
        player.grounded = true;
      }
    }

    const arcHit = voltageArcs.some(arc =>
      Math.sin(elapsed * 3.2 + arc.phase) > 0.45 &&
      player.x + player.w > arc.x1 && player.x < arc.x2 &&
      player.y < arc.y + 9 && player.y + player.h > arc.y - 9
    );
    if (arcHit) {
      player.x = 41;
      player.y = 405;
      player.vx = 0;
      player.vy = 0;
      showToast("VOLTAGE SURGE — THE RELAY SPINE RESET YOUR POSITION");
    }

    if (player.y > H + 30) {
      fallTimer += dt;
      if (fallTimer > 0.55) {
        player.x = 42;
        player.y = 385;
        player.vx = 0;
        player.vy = 0;
        fallTimer = 0;
        showToast("THE TRENCH PULLED YOU UNDER — TRY THE SPINE AGAIN");
      }
    } else {
      fallTimer = 0;
    }

    for (const token of tokens) {
      if (token.taken) continue;
      const platform = platforms[token.platform];
      if (gust > 0 && token.x < platform.x + platform.w - 25) token.vx = Math.min(70, token.vx + 38 * dt);
      else token.vx *= 0.96;
      token.x += token.vx * dt;
      if (token.x > platform.x + platform.w - 10) {
        token.y += 68 * dt;
        if (token.y > H) token.taken = true;
      }
      if (near(token.x, token.y - 10, 25)) {
        token.taken = true;
        totalTokens += 1;
        showToast("TIDELIGHT CAPTURED — A LITTLE EXTRA BEARING");
      }
    }

    for (const shoal of shoals) {
      shoal.x += shoal.speed * dt;
      if (shoal.x > W + 30) shoal.x = -30;
    }
    windReadout.textContent = gust > 0 ? "GUSTING" : (Math.sin(elapsed * 0.25) > 0.85 ? "RISING" : "CALM");

    if (activeMirror >= 0 && !near(mirrors[activeMirror].x, mirrors[activeMirror].y - 20, 100)) {
      activeMirror = -1;
      showToast("MIRROR SIGNAL LOST — MOVE CLOSER TO THE ASSEMBLY");
    }
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#10262d");
    sky.addColorStop(0.55, "#315052");
    sky.addColorStop(1, "#14292b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    for (const star of stars) {
      ctx.globalAlpha = 0.24 + Math.sin(elapsed * 1.2 + star.phase) * 0.13;
      ctx.fillStyle = "#d9e2c6";
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const sunGlow = ctx.createRadialGradient(676, 174, 4, 676, 174, 132);
    sunGlow.addColorStop(0, "rgba(227, 188, 126, .42)");
    sunGlow.addColorStop(1, "rgba(227, 188, 126, 0)");
    ctx.fillStyle = sunGlow;
    ctx.fillRect(520, 20, 310, 310);
    ctx.fillStyle = "#e6c58e";
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.arc(676, 174, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#1c393b";
    ctx.beginPath();
    ctx.moveTo(0, 307);
    ctx.lineTo(115, 265); ctx.lineTo(227, 312); ctx.lineTo(334, 257);
    ctx.lineTo(460, 315); ctx.lineTo(563, 279); ctx.lineTo(706, 320);
    ctx.lineTo(823, 267); ctx.lineTo(960, 311); ctx.lineTo(960, 440); ctx.lineTo(0, 440);
    ctx.fill();
    ctx.fillStyle = "rgba(147, 186, 153, .15)";
    ctx.beginPath();
    ctx.moveTo(0, 307); ctx.lineTo(115, 265); ctx.lineTo(227, 312); ctx.lineTo(334, 257);
    ctx.lineTo(460, 315); ctx.lineTo(563, 279); ctx.lineTo(706, 320); ctx.lineTo(823, 267); ctx.lineTo(960, 311);
    ctx.lineTo(960, 317); ctx.lineTo(823, 273); ctx.lineTo(706, 326); ctx.lineTo(563, 285); ctx.lineTo(460, 321);
    ctx.lineTo(334, 263); ctx.lineTo(227, 318); ctx.lineTo(115, 271); ctx.lineTo(0, 313);
    ctx.fill();

    ctx.fillStyle = "#294e4b";
    ctx.fillRect(0, 431, W, 109);
    ctx.fillStyle = "#4e7161";
    ctx.fillRect(0, 431, W, 3);
    ctx.globalAlpha = .25;
    for (let x = 0; x < W; x += 44) {
      ctx.fillStyle = "#a3c4a0";
      ctx.fillRect(x + Math.sin(x) * 5, 437 + (x % 3), 18, 1);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(75, 181, 169, .14)";
    ctx.fillRect(0, 449, W, 91);
  }

  function drawWater() {
    const water = ctx.createLinearGradient(0, 440, 0, H);
    water.addColorStop(0, "rgba(15, 65, 66, .64)");
    water.addColorStop(1, "rgba(6, 28, 38, .92)");
    ctx.fillStyle = water;
    ctx.fillRect(0, 440, W, 100);
    for (let row = 0; row < 5; row++) {
      ctx.beginPath();
      ctx.moveTo(0, 458 + row * 17);
      for (let x = 0; x <= W; x += 18) {
        ctx.lineTo(x, 458 + row * 17 + Math.sin(x * .018 + elapsed * 1.5 + row) * 3);
      }
      ctx.strokeStyle = `rgba(111, 202, 177, ${.14 - row * .018})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    shoals.forEach((shoal, i) => {
      const x = shoal.x;
      const y = shoal.y + Math.sin(elapsed * 1.4 + shoal.phase) * 5;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(Math.sin(elapsed * .8 + shoal.phase) > 0 ? 1 : -1, 1);
      ctx.fillStyle = i % 2 ? "rgba(213, 176, 112, .48)" : "rgba(138, 197, 165, .5)";
      ctx.beginPath();
      ctx.moveTo(-shoal.size, 0); ctx.quadraticCurveTo(-3, -7, shoal.size, 0);
      ctx.quadraticCurveTo(0, 7, -shoal.size, 0); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-shoal.size + 2, 0); ctx.lineTo(-shoal.size - 6, -6); ctx.lineTo(-shoal.size - 5, 6); ctx.fill();
      ctx.restore();
    });
  }

  function drawPlatforms() {
    platforms.forEach((platform, index) => {
      const gradient = ctx.createLinearGradient(0, platform.y, 0, H);
      gradient.addColorStop(0, "#687864");
      gradient.addColorStop(.08, "#384a42");
      gradient.addColorStop(1, "#182b2a");
      ctx.fillStyle = gradient;
      ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
      ctx.fillStyle = "#b1aa7e";
      ctx.fillRect(platform.x, platform.y, platform.w, 3);
      ctx.fillStyle = "rgba(220, 202, 145, .23)";
      ctx.fillRect(platform.x + 4, platform.y + 6, platform.w - 8, 1);
      for (let x = platform.x + 14; x < platform.x + platform.w - 8; x += 31) {
        ctx.fillStyle = "rgba(14, 31, 31, .45)";
        ctx.fillRect(x, platform.y + 11 + (x % 4), 2, 12 + (x % 9));
      }
      if (index > 0) {
        ctx.fillStyle = "rgba(197, 204, 159, .28)";
        ctx.fillRect(platform.x + platform.w - 15, platform.y - 7, 2, 7);
        ctx.fillRect(platform.x + platform.w - 19, platform.y - 7, 10, 1);
      }
    });
    ctx.fillStyle = "rgba(186, 211, 170, .24)";
    for (let i = 0; i < 13; i++) {
      const x = (i * 89 + 22) % W;
      const y = 425 + (i % 4) * 3;
      ctx.fillRect(x, y, 1, 4 + (i % 3) * 2);
    }
  }

  function drawVoltageArcs() {
    voltageArcs.forEach(arc => {
      const active = Math.sin(elapsed * 3.2 + arc.phase) > 0.45;
      if (!active && Math.sin(elapsed * 3.2 + arc.phase) < 0.25) return;
      ctx.save();
      ctx.globalAlpha = active ? 0.9 : 0.27;
      ctx.shadowColor = "#8ee4e3";
      ctx.shadowBlur = active ? 13 : 4;
      ctx.strokeStyle = active ? "#b3fbf1" : "#7bcac4";
      ctx.lineWidth = active ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y + 4);
      const segments = 5;
      for (let i = 1; i < segments; i++) {
        const x = arc.x1 + (arc.x2 - arc.x1) * i / segments;
        const y = arc.y + Math.sin(elapsed * 25 + i * 8 + arc.phase) * (active ? 9 : 4);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(arc.x2, arc.y - 3);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawMirror(mirror, index) {
    const x = mirror.x;
    const y = mirror.y - 3;
    const close = near(x, mirror.y - 20, 66);
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = mirror.aligned ? "#9de2c1" : "#c5b589";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-7, -25); ctx.lineTo(8, -49); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-12, -48); ctx.lineTo(12, -48); ctx.moveTo(0, -49); ctx.lineTo(0, -59); ctx.stroke();
    ctx.translate(0, -49);
    ctx.rotate(mirror.angle * Math.PI / 180);
    ctx.shadowColor = mirror.aligned ? "#b1ffe0" : "#8ce1d5";
    ctx.shadowBlur = mirror.aligned ? 13 : 7;
    ctx.strokeStyle = mirror.aligned ? "#c6ffe0" : "#a8ebe0";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#eed7a1";
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (mirror.aligned) {
      ctx.save();
      ctx.globalAlpha = .22 + Math.sin(elapsed * 4 + index) * .1;
      ctx.strokeStyle = "#a0efce";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y - 49); ctx.lineTo(x + 190, 186); ctx.stroke();
      ctx.restore();
    } else if (close && activeMirror < 0) {
      ctx.fillStyle = "#d7d2bb";
      ctx.font = "9px monospace";
      ctx.textAlign = "center";
      ctx.fillText("E  TUNE", x, y - 73);
    }

    if (activeMirror === index) {
      ctx.fillStyle = "rgba(5, 18, 21, .88)";
      roundedRect(14, 14, 255, 54, 4);
      ctx.fill();
      ctx.strokeStyle = "rgba(150, 216, 190, .3)";
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.fillStyle = "#9ce0c0";
      ctx.font = "9px monospace";
      ctx.fillText(`HORIZON MIRROR 0${index + 1}`, 27, 34);
      ctx.fillStyle = "#d5d8c8";
      ctx.fillText(`ANGLE  ${String(Math.round(mirror.angle)).padStart(3, "0")}°`, 27, 53);
      ctx.fillStyle = "#8c9f96";
      ctx.fillText("← / → TUNE     E LOCK", 130, 53);
      const delta = Math.abs(mirror.angle - mirror.target);
      ctx.fillStyle = delta <= 5 ? "#a4e7c7" : "#dcb86f";
      ctx.fillText(delta <= 5 ? "SIGNAL CLEAR" : "SEARCHING HORIZON", 157, 34);
    }
  }

  function drawTokens() {
    tokens.forEach(token => {
      if (token.taken) return;
      const bob = Math.sin(elapsed * 3 + token.x) * 3;
      ctx.save();
      ctx.shadowBlur = 15;
      ctx.shadowColor = "#e8c879";
      ctx.fillStyle = "#f0d894";
      ctx.beginPath();
      ctx.arc(token.x, token.y + bob, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(241, 220, 160, .54)";
      ctx.beginPath();
      ctx.arc(token.x, token.y + bob, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawPlayer() {
    const x = player.x;
    const y = player.y;
    ctx.save();
    ctx.translate(x + player.w / 2, y + player.h / 2);
    ctx.scale(player.facing, 1);
    ctx.fillStyle = "rgba(3, 13, 16, .3)";
    ctx.beginPath(); ctx.ellipse(0, 19, 12, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d8bc84";
    ctx.beginPath(); ctx.arc(0, -10, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#263c39";
    ctx.fillRect(-7, -3, 14, 19);
    ctx.fillStyle = "#88c9a8";
    ctx.fillRect(-7, -3, 14, 4);
    ctx.fillStyle = "#d9d4b8";
    ctx.fillRect(-6, 14, 5, 6);
    ctx.fillRect(2, 14, 5, 6);
    ctx.fillStyle = "#f3d37d";
    ctx.fillRect(4, -11, 2, 2);
    ctx.restore();
  }

  function drawChart() {
    if (!charting) return;
    ctx.fillStyle = "rgba(4, 14, 19, .9)";
    roundedRect(288, 68, 384, 285, 5);
    ctx.fill();
    ctx.strokeStyle = "rgba(151, 213, 185, .36)";
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#e4d7b6";
    ctx.font = "11px monospace";
    ctx.fillText("SHOAL PASSAGE  /  GATE " + (chartGate + 1) + " OF 3", W / 2, 96);
    ctx.fillStyle = "#90a59c";
    ctx.font = "9px monospace";
    ctx.fillText("Plot through the clear wake", W / 2, 116);
    const labels = ["NORTH WAKE", "MID CHANNEL", "SOUTH WAKE"];
    for (let lane = 0; lane < 3; lane++) {
      const y = 147 + lane * 54;
      const safe = safeLane(chartGate) === lane;
      ctx.fillStyle = safe ? "rgba(116, 192, 154, .16)" : "rgba(110, 142, 135, .07)";
      roundedRect(324, y, 312, 39, 3);
      ctx.fill();
      if (lane === chartLane) {
        ctx.strokeStyle = "#c7dcae";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.textAlign = "left";
      ctx.fillStyle = lane === chartLane ? "#e1e3cc" : "#82938b";
      ctx.font = "9px monospace";
      ctx.fillText(labels[lane], 342, y + 24);
      ctx.textAlign = "right";
      ctx.fillStyle = safe ? "#a6ecc5" : "#536a64";
      ctx.fillText(safe ? "CLEAR WAKE" : "SHOAL", 616, y + 24);
      if (safe) {
        ctx.fillStyle = "#9fe5c2";
        ctx.beginPath(); ctx.arc(328, y + 19, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.textAlign = "center";
    ctx.fillStyle = "#91a49a";
    ctx.font = "8px monospace";
    ctx.fillText("↑ / ↓ SELECT LANE      E PLOT COURSE", W / 2, 331);
  }

  function drawOverlay() {
    if (!running || won) {
      ctx.fillStyle = "rgba(7, 16, 20, .22)";
      ctx.fillRect(0, 0, W, H);
    }
    if (won) {
      ctx.fillStyle = "rgba(5, 16, 19, .74)";
      roundedRect(292, 179, 376, 176, 5);
      ctx.fill();
      ctx.strokeStyle = "rgba(158, 226, 190, .45)";
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillStyle = "#a6e4c4";
      ctx.font = "9px monospace";
      ctx.fillText("FIELD NOTE 04  /  COMPLETE", W / 2, 214);
      ctx.fillStyle = "#e7e1cf";
      ctx.font = "25px Georgia";
      ctx.fillText("The clear line holds.", W / 2, 253);
      ctx.fillStyle = "#9caea3";
      ctx.font = "10px monospace";
      ctx.fillText(`${totalTokens} TIDELIGHT ${totalTokens === 1 ? "TOKEN" : "TOKENS"} RECOVERED`, W / 2, 282);
      ctx.fillStyle = "#94dabb";
      ctx.fillText("PRESS ENTER TO EXPLORE AGAIN", W / 2, 324);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawWater();
    drawPlatforms();
    drawVoltageArcs();
    drawTokens();
    mirrors.forEach(drawMirror);
    drawPlayer();
    drawChart();

    if (gust > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(211, 228, 197, ${.13 + Math.sin(elapsed * 20) * .05})`;
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        const x = (elapsed * 220 + i * 137) % (W + 80) - 40;
        const y = 108 + (i * 43) % 280;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 33, y - 4); ctx.stroke();
      }
      ctx.restore();
    }
    drawOverlay();
  }

  function frame(time) {
    const dt = Math.min((time - (lastTime || time)) / 1000, 0.04);
    lastTime = time;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  startButton.addEventListener("click", startGame);
  retryButton.addEventListener("click", startGame);
  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("keydown", event => {
    if (won && event.key === "Enter") {
      startGame();
      return;
    }
    onKeyDown(event);
  });
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", () => keys.clear());
  requestAnimationFrame(frame);
})();
