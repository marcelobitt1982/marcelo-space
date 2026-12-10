(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const ui = {
    score: document.getElementById("scoreValue"),
    lives: document.getElementById("livesValue"),
    objectiveText: document.getElementById("objectiveText"),
    progressFill: document.getElementById("progressFill"),
    progressCount: document.getElementById("progressCount"),
    boostFill: document.getElementById("boostFill"),
    boostPercent: document.getElementById("boostPercent"),
    overlay: document.getElementById("overlay"),
    overlaySymbol: document.getElementById("overlaySymbol"),
    overlayKicker: document.getElementById("overlayKicker"),
    overlayTitle: document.getElementById("overlayTitle"),
    overlayText: document.getElementById("overlayText"),
    finalScoreBox: document.getElementById("finalScoreBox"),
    finalScore: document.getElementById("finalScore"),
    restartButton: document.getElementById("restartButton"),
    leftBtn: document.getElementById("leftBtn"),
    rightBtn: document.getElementById("rightBtn"),
    fireBtn: document.getElementById("fireBtn"),
    pauseBtn: document.getElementById("pauseBtn")
  };

  const WORLD = { width: 900, height: 600 };

  let state = "PLAYING"; // PLAYING | PAUSED | GAMEOVER | VICTORY
  let score = 0;
  let lives = 3;
  let distance = 0;
  const TARGET_DISTANCE = 4500;

  let boostEnergy = 100;
  let fireTimer = 0;
  let invincible = 0;
  let damageFlash = 0;
  let shake = 0;
  let finishTimer = 0;
  let lastFrame = 0;

  let stars = [];
  let asteroids = [];
  let enemies = [];
  let lasers = [];
  let particles = [];
  let boomTexts = [];

  const keys = { left: false, right: false, fire: false, boost: false };

  const player = {
    x: 450,
    y: 525,
    speed: 365,
    width: 42,
    height: 48
  };

  function setupCanvas() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
  }

  window.addEventListener("resize", setupCanvas);
  setupCanvas();

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function createSpace() {
    stars = Array.from({ length: 210 }, () => ({
      x: rand(0, WORLD.width),
      y: rand(0, WORLD.height),
      size: rand(0.35, 1.75),
      alpha: rand(0.2, 0.88),
      speed: rand(18, 95),
      drift: rand(-10, 15),
      phase: rand(0, Math.PI * 2),
      tint: Math.random() < 0.25 ? "aqua" : "ice"
    }));
  }

  function spawnWave() {
    asteroids = [];
    enemies = [];
    for (let i = 0; i < 6; i++) {
      asteroids.push({
        x: rand(60, WORLD.width - 60),
        y: rand(-550, -40),
        r: rand(16, 30),
        speed: rand(110, 185),
        rot: rand(0, Math.PI * 2),
        rotSpeed: rand(-1.5, 1.5),
        vertices: Array.from({ length: 8 }, () => rand(0.76, 1.15))
      });
    }
    for (let i = 0; i < 6; i++) {
      enemies.push({
        x: 110 + i * 135,
        y: rand(-340, -60),
        r: 20,
        speed: rand(95, 145),
        swayOffset: rand(0, Math.PI * 2),
        hp: 2
      });
    }
  }

  function resetGame() {
    score = 0;
    lives = 3;
    distance = 0;
    boostEnergy = 100;
    invincible = 0;
    damageFlash = 0;
    shake = 0;
    finishTimer = 0;
    player.x = WORLD.width / 2;
    lasers = [];
    particles = [];
    boomTexts = [];
    createSpace();
    spawnWave();
    state = "PLAYING";
    ui.overlay.classList.add("hidden");
    ui.finalScoreBox.classList.add("hidden");
    updateHUD();
  }

  function showOverlay(kicker, title, text, btnText, symbol, showScore = false) {
    ui.overlayKicker.textContent = kicker;
    ui.overlayTitle.textContent = title;
    ui.overlayText.textContent = text;
    ui.restartButton.textContent = btnText;
    ui.overlaySymbol.textContent = symbol;
    ui.finalScore.textContent = String(score).padStart(4, "0");
    ui.finalScoreBox.classList.toggle("hidden", !showScore);
    ui.overlay.classList.remove("hidden");
  }

  function togglePause() {
    if (state === "PLAYING") {
      state = "PAUSED";
      showOverlay("MISSION REPORT", "PAUSED", "Tap RESUME to continue", "RESUME", "❚❚", false);
    } else if (state === "PAUSED") {
      state = "PLAYING";
      ui.overlay.classList.add("hidden");
    }
  }

  function addExplosion(x, y, color, showBoom = true) {
    shake = 8;
    for (let i = 0; i < 18; i++) {
      const angle = rand(0, Math.PI * 2);
      const spd = rand(50, 220);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: rand(0.35, 0.75),
        maxLife: 0.75,
        size: rand(2, 4.5),
        color
      });
    }
    if (showBoom) {
      boomTexts.push({ x, y, life: 0.75 });
    }
  }

  function fireLaser() {
    if (fireTimer > 0 || state !== "PLAYING") return;
    lasers.push({ x: player.x, y: player.y - 28, speed: 620 });
    fireTimer = 0.2;
  }

  function damagePlayer() {
    if (invincible > 0) return;
    lives -= 1;
    invincible = 1.4;
    damageFlash = 0.35;
    addExplosion(player.x, player.y, "#ff7768", false);
    updateHUD();

    if (lives <= 0) {
      state = "GAMEOVER";
      showOverlay(
        "MISSION REPORT · HULL BREACH",
        "SHIP DESTROYED",
        "Your ship has run out of hull integrity. Rebuild and try the mission again.",
        "PLAY AGAIN",
        "✕",
        true
      );
    }
  }

  function updateHUD() {
    ui.score.textContent = String(score).padStart(4, "0");
    ui.lives.textContent = Math.max(0, lives);
    const pct = Math.min(100, Math.round((distance / TARGET_DISTANCE) * 100));
    ui.progressFill.style.width = `${pct}%`;
    ui.progressCount.textContent = `${pct}%`;
    ui.boostFill.style.width = `${Math.round(boostEnergy)}%`;
    ui.boostPercent.textContent = `${Math.round(boostEnergy)}%`;
  }

  function update(dt) {
    if (state !== "PLAYING") return;

    fireTimer = Math.max(0, fireTimer - dt);
    invincible = Math.max(0, invincible - dt);
    damageFlash = Math.max(0, damageFlash - dt);
    shake = Math.max(0, shake - dt * 28);

    // Thrust & movement
    const isBoosting = keys.boost && boostEnergy > 2;
    const speedMult = isBoosting ? 1.55 : 1;
    if (isBoosting) {
      boostEnergy = Math.max(0, boostEnergy - dt * 32);
    } else {
      boostEnergy = Math.min(100, boostEnergy + dt * 16);
    }

    if (keys.left) player.x -= player.speed * speedMult * dt;
    if (keys.right) player.x += player.speed * speedMult * dt;
    player.x = Math.max(36, Math.min(WORLD.width - 36, player.x));

    if (keys.fire) fireLaser();

    // Sector distance & Finish Line
    distance += (isBoosting ? 240 : 165) * dt;
    if (distance >= TARGET_DISTANCE) {
      finishTimer += dt;
      if (finishTimer > 1.2) {
        state = "VICTORY";
        showOverlay(
          "MISSION COMPLETE · SECTOR CLEARED",
          "FINISH LINE",
          "You crossed the orbital defense perimeter safely.",
          "NEXT MISSION",
          "★",
          true
        );
      }
    }

    // Stars
    for (const s of stars) {
      s.y += s.speed * (isBoosting ? 1.8 : 1) * dt;
      s.x += s.drift * dt * 0.2;
      if (s.y > WORLD.height) {
        s.y = -4;
        s.x = rand(0, WORLD.width);
      }
    }

    // Lasers
    for (let i = lasers.length - 1; i >= 0; i--) {
      lasers[i].y -= lasers[i].speed * dt;
      if (lasers[i].y < -20) lasers.splice(i, 1);
    }

    // Asteroids
    for (const a of asteroids) {
      a.y += a.speed * dt;
      a.rot += a.rotSpeed * dt;
      if (a.y > WORLD.height + 40) {
        a.y = rand(-220, -40);
        a.x = rand(50, WORLD.width - 50);
      }

      if (Math.hypot(a.x - player.x, a.y - player.y) < a.r + 18) {
        a.y = rand(-260, -60);
        damagePlayer();
      }

      for (let i = lasers.length - 1; i >= 0; i--) {
        if (Math.hypot(a.x - lasers[i].x, a.y - lasers[i].y) < a.r + 6) {
          lasers.splice(i, 1);
          score += 50;
          addExplosion(a.x, a.y, "#ffb55e", true);
          a.y = rand(-260, -60);
          a.x = rand(50, WORLD.width - 50);
          break;
        }
      }
    }

    // Enemies
    for (const e of enemies) {
      e.y += e.speed * dt;
      e.x += Math.sin(e.y * 0.015 + e.swayOffset) * 55 * dt;
      if (e.y > WORLD.height + 40) {
        e.y = rand(-280, -50);
        e.x = rand(70, WORLD.width - 70);
        e.hp = 2;
      }

      if (Math.hypot(e.x - player.x, e.y - player.y) < e.r + 18) {
        e.y = rand(-280, -50);
        damagePlayer();
      }

      for (let i = lasers.length - 1; i >= 0; i--) {
        if (Math.hypot(e.x - lasers[i].x, e.y - lasers[i].y) < e.r + 8) {
          lasers.splice(i, 1);
          e.hp -= 1;
          if (e.hp <= 0) {
            score += 120;
            addExplosion(e.x, e.y, "#ff7768", true);
            e.y = rand(-320, -60);
            e.x = rand(70, WORLD.width - 70);
            e.hp = 2;
          } else {
            addExplosion(e.x, e.y, "#42f2d0", false);
          }
          break;
        }
      }
    }

    // Particles & BOOM labels
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = boomTexts.length - 1; i >= 0; i--) {
      boomTexts[i].y -= 28 * dt;
      boomTexts[i].life -= dt;
      if (boomTexts[i].life <= 0) boomTexts.splice(i, 1);
    }

    updateHUD();
  }

  function drawPlanetBackdrop() {
    // Deep space background
    ctx.fillStyle = "#06111a";
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Nebula glow
    const neb = ctx.createRadialGradient(480, 260, 30, 480, 260, 430);
    neb.addColorStop(0, "rgba(25, 96, 134, 0.35)");
    neb.addColorStop(1, "rgba(6, 17, 26, 0)");
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Planet & orbital rings (seen in video background)
    ctx.save();
    ctx.translate(540, 250);
    const planetGrad = ctx.createLinearGradient(-110, -110, 110, 110);
    planetGrad.addColorStop(0, "#1c678f");
    planetGrad.addColorStop(1, "#071b2b");
    ctx.fillStyle = planetGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 115, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(86, 201, 255, 0.25)";
    ctx.lineWidth = 4;
    ctx.rotate(-0.32);
    ctx.beginPath();
    ctx.ellipse(0, 0, 210, 48, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer() {
    if (invincible > 0 && Math.floor(invincible * 14) % 2 === 0) return;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Thruster flame
    const flameH = keys.boost ? rand(24, 34) : rand(14, 22);
    const flameGrad = ctx.createLinearGradient(0, 16, 0, 16 + flameH);
    flameGrad.addColorStop(0, "#42f2d0");
    flameGrad.addColorStop(1, "rgba(66, 242, 208, 0)");
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(-8, 16);
    ctx.lineTo(0, 16 + flameH);
    ctx.lineTo(8, 16);
    ctx.closePath();
    ctx.fill();

    // Futuristic hull
    ctx.fillStyle = "#42f2d0";
    ctx.shadowColor = "#42f2d0";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(22, 18);
    ctx.lineTo(7, 13);
    ctx.lineTo(0, 20);
    ctx.lineTo(-7, 13);
    ctx.lineTo(-22, 18);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#07131d";
    ctx.beginPath();
    ctx.ellipse(0, -2, 4.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawEnemy(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.fillStyle = "#ff7768";
    ctx.strokeStyle = "#ffb55e";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(20, -14);
    ctx.lineTo(6, -8);
    ctx.lineTo(0, -16);
    ctx.lineTo(-6, -8);
    ctx.lineTo(-20, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawAsteroid(a) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = "#2b4252";
    ctx.strokeStyle = "#67899c";
    ctx.lineWidth = 2;

    ctx.beginPath();
    a.vertices.forEach((v, idx) => {
      const ang = (idx / a.vertices.length) * Math.PI * 2;
      const r = a.r * v;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    ctx.save();
    const scaleX = canvas.width / WORLD.width;
    const scaleY = canvas.height / WORLD.height;
    ctx.scale(scaleX, scaleY);

    if (shake > 0) {
      ctx.translate(rand(-shake, shake), rand(-shake, shake));
    }

    drawPlanetBackdrop();

    // Stars
    for (const s of stars) {
      ctx.fillStyle = s.tint === "aqua"
        ? `rgba(66, 242, 208, ${s.alpha})`
        : `rgba(233, 251, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Finish line banner near completion
    if (distance >= TARGET_DISTANCE - 350) {
      const lineY = 140 + Math.max(0, (TARGET_DISTANCE - distance) * 0.4);
      ctx.strokeStyle = "#42f2d0";
      ctx.setLineDash([12, 8]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(60, lineY);
      ctx.lineTo(WORLD.width - 60, lineY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#42f2d0";
      ctx.font = "700 14px Orbitron, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("FINISH LINE", WORLD.width / 2, lineY - 10);
    }

    // Lasers
    ctx.fillStyle = "#ffb55e";
    ctx.shadowColor = "#ffb55e";
    ctx.shadowBlur = 10;
    for (const l of lasers) {
      ctx.fillRect(l.x - 2.5, l.y - 12, 5, 22);
    }
    ctx.shadowBlur = 0;

    asteroids.forEach(drawAsteroid);
    enemies.forEach(drawEnemy);
    drawPlayer();

    // Explosion particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Comic "BOOM!" text
    ctx.font = "900 16px Orbitron, sans-serif";
    ctx.textAlign = "center";
    for (const b of boomTexts) {
      ctx.globalAlpha = Math.min(1, b.life * 1.5);
      ctx.fillStyle = "#ffb55e";
      ctx.fillText("BOOM!", b.x, b.y);
    }
    ctx.globalAlpha = 1;

    if (damageFlash > 0) {
      ctx.fillStyle = `rgba(255, 119, 104, ${damageFlash * 0.6})`;
      ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    }

    ctx.restore();
  }

  function loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastFrame) / 1000 || 0.016);
    lastFrame = timestamp;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Keyboard bindings
  window.addEventListener("keydown", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      keys.fire = true;
    }
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") keys.boost = true;
    if (e.code === "KeyP" || e.code === "Escape") togglePause();
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") keys.fire = false;
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") keys.boost = false;
  });

  // On-screen button bindings (mouse & touch)
  function bindHoldButton(btn, keyName) {
    const start = (e) => { e.preventDefault(); keys[keyName] = true; };
    const end = () => { keys[keyName] = false; };
    btn.addEventListener("mousedown", start);
    btn.addEventListener("touchstart", start, { passive: false });
    window.addEventListener("mouseup", end);
    window.addEventListener("touchend", end);
  }

  bindHoldButton(ui.leftBtn, "left");
  bindHoldButton(ui.rightBtn, "right");
  bindHoldButton(ui.fireBtn, "fire");

  ui.pauseBtn.addEventListener("click", togglePause);
  ui.restartButton.addEventListener("click", () => {
    if (state === "PAUSED") togglePause();
    else resetGame();
  });

  resetGame();
  requestAnimationFrame(loop);
})();