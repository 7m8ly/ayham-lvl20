/**
 * ============================================================
 *  AYHAM_OS // PROTOCOL 2027 — Main Controller
 *  - Ambient Starfield & Fireworks Engine
 *  - Stage 1: Terminal Boot & «فكّر كمبرمج» Code Challenge
 *  - Stage 2: Bridges to ABYSSHEART Mini-Game (js/game.js)
 *  - Stage 3: Celebration Hub, Mic Candle Blow, Story PNG Export
 * ============================================================
 */
(function () {
  const cfg = window.AYHAM_CONFIG;
  const audio = window.ayhamAudio;

  // State
  let currentStage = 1;
  let bootSkipped = false;
  let bootTimers = [];
  let lastGameScore = 0;
  let candlesBlown = false;
  let micStream = null;
  let micRaf = null;
  let avatarImgObj = null;

  // DOM
  const stageTerminal = document.getElementById("stageTerminal");
  const stageGame = document.getElementById("stageGame");
  const stageCelebrate = document.getElementById("stageCelebrate");
  const pill1 = document.getElementById("pillStage1");
  const pill2 = document.getElementById("pillStage2");
  const pill3 = document.getElementById("pillStage3");
  const muteBtn = document.getElementById("muteBtn");
  const muteIcon = document.getElementById("muteIcon");

  // Unlock audio on first interaction anywhere
  const unlockAudioOnce = () => {
    audio.init();
    window.removeEventListener("pointerdown", unlockAudioOnce);
    window.removeEventListener("keydown", unlockAudioOnce);
  };
  window.addEventListener("pointerdown", unlockAudioOnce);
  window.addEventListener("keydown", unlockAudioOnce);

  muteBtn.addEventListener("click", () => {
    const muted = audio.toggleMute();
    muteIcon.textContent = muted ? "🔇" : "🔊";
  });

  // Preload avatar image for Canvas (Game + Story Card)
  avatarImgObj = new Image();
  avatarImgObj.src = cfg.avatarPath;

  /* ============================================================
     1. AMBIENT STARFIELD + FIREWORKS ENGINE
     ============================================================ */
  const bgCanvas = document.getElementById("bgCanvas");
  const bgCtx = bgCanvas.getContext("2d");
  const fxCanvas = document.getElementById("fxCanvas");
  const fxCtx = fxCanvas.getContext("2d");

  let stars = [];
  let fireworks = [];
  let confetti = [];

  function resizeCanvases() {
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
    initStars();
  }

  function initStars() {
    const count = Math.min(85, Math.floor((bgCanvas.width * bgCanvas.height) / 18000));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * bgCanvas.width,
      y: Math.random() * bgCanvas.height,
      r: Math.random() > 0.7 ? 3 : 2,
      a: Math.random() * 0.55 + 0.15,
      da: (Math.random() - 0.5) * 0.01,
      vy: Math.random() * 0.14 + 0.04,
      hue: Math.random() > 0.75 ? "#E6FF00" : "#F4F4F0"
    }));
  }

  function launchFirework(x, y, playSfx = true) {
    const cx = x ?? Math.random() * fxCanvas.width * 0.76 + fxCanvas.width * 0.12;
    const cy = y ?? Math.random() * fxCanvas.height * 0.42 + fxCanvas.height * 0.12;
    const palette = ["#E6FF00", "#FF2E4C", "#00E676", "#2563EB", "#FF6B00", "#F4F4F0"];
    const baseColor = palette[Math.floor(Math.random() * palette.length)];
    const count = 42;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
      const speed = Math.random() * 5.2 + 2.0;
      fireworks.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: Math.random() * 0.016 + 0.012,
        color: Math.random() > 0.25 ? baseColor : "#F4F4F0",
        size: Math.random() * 4 + 3
      });
    }
    if (playSfx) audio.playFirework();
  }

  function launchConfettiBurst(count = 75) {
    const colors = ["#E6FF00", "#FF2E4C", "#00E676", "#2563EB", "#FF6B00", "#F4F4F0"];
    for (let i = 0; i < count; i++) {
      confetti.push({
        x: fxCanvas.width * (0.15 + Math.random() * 0.7),
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 4,
        vy: Math.random() * 3.5 + 2.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.2,
        w: Math.random() * 8 + 5,
        h: Math.random() * 5 + 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1
      });
    }
  }

  function launchFireworksSalvo(num = 6) {
    for (let i = 0; i < num; i++) {
      setTimeout(() => launchFirework(undefined, undefined, i < 4), i * 240);
    }
  }

  function animateBackgroundAndFx() {
    // Stars
    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
    for (const s of stars) {
      s.y -= s.vy;
      if (s.y < -4) {
        s.y = bgCanvas.height + 4;
        s.x = Math.random() * bgCanvas.width;
      }
      s.a += s.da;
      if (s.a > 0.9 || s.a < 0.15) s.da *= -1;
      bgCtx.globalAlpha = Math.max(0.1, Math.min(0.85, s.a));
      bgCtx.fillStyle = s.hue;
      bgCtx.fillRect(Math.round(s.x), Math.round(s.y), s.r, s.r);
    }
    bgCtx.globalAlpha = 1;

    // Fireworks & Confetti (crisp square pixel sparks)
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const p = fireworks[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.065;
      p.vx *= 0.985;
      p.life -= p.decay;
      if (p.life <= 0) {
        fireworks.splice(i, 1);
        continue;
      }
      fxCtx.globalAlpha = p.life;
      fxCtx.fillStyle = p.color;
      fxCtx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    }

    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx;
      c.y += c.vy;
      c.rot += c.vrot;
      c.vx *= 0.99;
      if (c.y > fxCanvas.height + 30) {
        confetti.splice(i, 1);
        continue;
      }
      fxCtx.save();
      fxCtx.translate(c.x, c.y);
      fxCtx.rotate(c.rot);
      fxCtx.fillStyle = c.color;
      fxCtx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      fxCtx.restore();
    }
    fxCtx.globalAlpha = 1;

    requestAnimationFrame(animateBackgroundAndFx);
  }

  window.addEventListener("resize", resizeCanvases);
  resizeCanvases();
  requestAnimationFrame(animateBackgroundAndFx);

  /* ============================================================
     2. STAGE SWITCHER
     ============================================================ */
  function setStage(stageNum) {
    currentStage = stageNum;
    stageTerminal.classList.toggle("active", stageNum === 1);
    stageGame.classList.toggle("active", stageNum === 2);
    stageCelebrate.classList.toggle("active", stageNum === 3);

    pill1.className = "step-pill" + (stageNum === 1 ? " active" : " done");
    pill2.className = "step-pill" + (stageNum === 2 ? " active" : stageNum > 2 ? " done" : "");
    pill3.className = "step-pill" + (stageNum === 3 ? " active" : "");

    window.scrollTo({ top: 0, behavior: "smooth" });

    if (stageNum === 2) {
      document.getElementById("gameBriefing").classList.remove("hidden");
    }

    if (stageNum === 3) {
      onEnterCelebration();
    }
  }

  /* ============================================================
     3. STAGE 1: TERMINAL BOOT & CHALLENGE
     ============================================================ */
  const terminalLog = document.getElementById("terminalLog");
  const codeChallengeBox = document.getElementById("codeChallengeBox");
  const skipBootBtn = document.getElementById("skipBootBtn");
  const challengeFeedback = document.getElementById("challengeFeedback");

  const bootLines = [
    { text: "INIT AYHAM_OS :: KERNEL 2027.01.01 [BAGHDAD_NODE]", cls: "" },
    { text: "TARGET_VERIFIED: @a_iqi202 (Ayham Hammad) — UOB College of Excellence", cls: "ok" },
    { text: "MOUNTING MODULES: [barmej_hub] [TAA_STUDIO] [ABYSSHEART.godot] [Arduino_Core]", cls: "" },
    { text: "SYNCING TROPHIES: NASA Space Apps #3 ✓ | Baghdad Game Jam #5 ✓ | Noor Al-Mu'min ✓", cls: "ok" },
    { text: "WARNING: تم رصد حدث أسطوري اليوم… عيد ميلاد المبرمج! 🎂", cls: "warn ar-line" },
    { text: "LOCKED: ملف المفاجأة مشفّر — أثبت إنك أيهم الحقيقي حتى تفتحه 👇", cls: "alert ar-line" }
  ];

  function appendLogLine(lineObj) {
    const div = document.createElement("div");
    div.className = "log-line " + (lineObj.cls || "");
    if (!lineObj.cls.includes("ar-line")) {
      const pre = document.createElement("span");
      pre.className = "prefix";
      pre.textContent = ">";
      div.appendChild(pre);
    }
    const span = document.createElement("span");
    span.textContent = lineObj.text;
    div.appendChild(span);
    terminalLog.appendChild(div);
  }

  function showChallenge() {
    skipBootBtn.classList.add("hidden");
    codeChallengeBox.classList.remove("hidden");
  }

  function runTerminalBoot() {
    terminalLog.innerHTML = "";
    let delay = 220;
    bootLines.forEach((line, idx) => {
      const t = setTimeout(() => {
        if (bootSkipped) return;
        appendLogLine(line);
        audio.playKeyClick();
        if (idx === bootLines.length - 1) {
          const t2 = setTimeout(() => {
            if (!bootSkipped) showChallenge();
          }, 420);
          bootTimers.push(t2);
        }
      }, delay);
      bootTimers.push(t);
      delay += 520;
    });
  }

  skipBootBtn.addEventListener("click", () => {
    bootSkipped = true;
    bootTimers.forEach(clearTimeout);
    terminalLog.innerHTML = "";
    bootLines.forEach(appendLogLine);
    showChallenge();
  });

  document.querySelectorAll(".opt-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const choice = btn.dataset.opt;
      if (choice === "legend") {
        btn.classList.add("correct");
        audio.playAccessGranted();
        challengeFeedback.className = "challenge-feedback ok";
        challengeFeedback.textContent = "✅ ACCESS GRANTED! هذا أيهم الحقيقي! جاري تحميل بوابة ABYSSHEART 2027...";
        document.querySelectorAll(".opt-btn").forEach((b) => (b.disabled = true));
        setTimeout(() => setStage(2), 1150);
      } else if (choice === "sleep") {
        btn.classList.remove("wrong");
        void btn.offsetWidth;
        btn.classList.add("wrong");
        audio.playError();
        challengeFeedback.className = "challenge-feedback err";
        challengeFeedback.textContent = "❌ مستحيل! أيهم والمشاريع و 8 ساعات نوم ما يجتمعون سوية 😂 جرّب غيرها!";
      } else {
        btn.classList.remove("wrong");
        void btn.offsetWidth;
        btn.classList.add("wrong");
        audio.playError();
        challengeFeedback.className = "challenge-feedback err";
        challengeFeedback.textContent = "❌ تأجّل الـ Bugs لباجر؟ مو هذا أيهم الـ Builder & Documenter! اختار الخيار الصح 😉";
      }
    });
  });

  /* ============================================================
     4. STAGE 2: MINI-GAME WIRING
     ============================================================ */
  const startGameBtn = document.getElementById("startGameBtn");
  const skipGameBtn = document.getElementById("skipGameBtn");
  const inGameSkipBtn = document.getElementById("inGameSkipBtn");
  const gameBriefing = document.getElementById("gameBriefing");

  function finishGameAndCelebrate(score) {
    lastGameScore = score || 0;
    setStage(3);
  }

  startGameBtn.addEventListener("click", () => {
    audio.init();
    gameBriefing.classList.add("hidden");
    if (window.ayhamGame) {
      window.ayhamGame.start({
        avatarImage: avatarImgObj,
        onComplete: (score) => {
          launchFireworksSalvo(5);
          launchConfettiBurst(90);
          setTimeout(() => finishGameAndCelebrate(score), 750);
        }
      });
    }
  });

  const handleSkipGame = () => {
    if (window.ayhamGame) window.ayhamGame.stop();
    finishGameAndCelebrate(0);
  };
  skipGameBtn.addEventListener("click", handleSkipGame);
  inGameSkipBtn.addEventListener("click", handleSkipGame);

  /* ============================================================
     5. STAGE 3: CELEBRATION HUB POPULATION & INTERACTIONS
     ============================================================ */
  let celebrationInitialized = false;

  function populateCelebrationContent() {
    if (celebrationInitialized) return;
    celebrationInitialized = true;

    document.getElementById("heroName").textContent = cfg.firstNameAr;
    document.getElementById("heroAvatar").src = cfg.avatarPath;

    if (cfg.age !== null && cfg.age !== undefined && cfg.age !== "") {
      const ageBadge = document.getElementById("ageBadge");
      ageBadge.textContent = `LVL ${cfg.age}`;
      ageBadge.classList.remove("hidden");
      document.getElementById("heroLevelPill").textContent = `LEVEL ${cfg.age} UNLOCKED // ${cfg.year}`;
    } else {
      document.getElementById("heroLevelPill").textContent = `LEVEL UP // EDITION ${cfg.year}`;
    }

    // Personal Letter
    document.getElementById("letterTitle").textContent = cfg.letterTitle;
    const letterBody = document.getElementById("letterBody");
    letterBody.innerHTML = "";
    cfg.letterParagraphs.forEach((pText) => {
      const p = document.createElement("p");
      p.textContent = pText;
      letterBody.appendChild(p);
    });
    document.getElementById("letterQuote").textContent = `"${cfg.letterFooterQuote}"`;
    document.getElementById("senderNameEl").textContent = cfg.senderName;

    // RPG Stats
    const statsList = document.getElementById("statsList");
    statsList.innerHTML = "";
    cfg.stats.forEach((st) => {
      const row = document.createElement("div");
      row.className = "stat-row";
      row.innerHTML = `
        <div class="stat-top">
          <span>${st.label}</span>
          <span class="stat-val" style="color:${st.color}">${st.value}%</span>
        </div>
        <div class="stat-track">
          <div class="stat-fill" data-target="${st.value}" style="background: ${st.color};"></div>
        </div>
      `;
      statsList.appendChild(row);
    });

    // Achievements
    const achGrid = document.getElementById("achievementsGrid");
    achGrid.innerHTML = "";
    cfg.achievements.forEach((ach) => {
      const card = document.createElement("article");
      card.className = "ach-card";
      card.style.setProperty("--ach-accent", ach.accent);
      card.innerHTML = `
        <div class="ach-top">
          <span class="ach-icon">${ach.icon}</span>
          <span class="ach-tag">${ach.tag}</span>
        </div>
        <h3>${ach.title}</h3>
        <p>${ach.desc}</p>
      `;
      achGrid.appendChild(card);
    });
  }

  function onEnterCelebration() {
    populateCelebrationContent();

    if (lastGameScore > 0) {
      document.getElementById("finalGameScore").textContent = lastGameScore;
      document.getElementById("gameScoreBanner").classList.remove("hidden");
    }

    // Animate RPG Stat Bars
    setTimeout(() => {
      document.querySelectorAll(".stat-fill").forEach((el) => {
        el.style.width = el.dataset.target + "%";
      });
    }, 260);

    // Fireworks + Confetti + Birthday Chiptune
    launchFireworksSalvo(6);
    launchConfettiBurst(85);
    audio.playBirthdayMelody();

    // Render Story Card Preview
    renderStoryCardToCanvas(document.getElementById("storyPreviewCanvas"), 360, 640);
  }

  // Celebration Buttons
  document.getElementById("fireworksBtn").addEventListener("click", () => {
    launchFireworksSalvo(6);
    launchConfettiBurst(55);
  });

  document.getElementById("musicBtn").addEventListener("click", () => {
    audio.stopBirthdayMelody();
    audio.playBirthdayMelody();
  });

  document.getElementById("replayGameBtn").addEventListener("click", () => {
    stopMicBlowListener();
    setStage(2);
  });

  /* ============================================================
     6. INTERACTIVE CAKE & MICROPHONE BLOW DETECTION
     ============================================================ */
  const cakeStage = document.getElementById("cakeStage");
  const micBlowBtn = document.getElementById("micBlowBtn");
  const tapBlowBtn = document.getElementById("tapBlowBtn");
  const relightBtn = document.getElementById("relightBtn");
  const micMeterWrap = document.getElementById("micMeterWrap");
  const micBarFill = document.getElementById("micBarFill");
  const wishMessage = document.getElementById("wishMessage");

  function extinguishCandles() {
    if (candlesBlown) return;
    candlesBlown = true;
    stopMicBlowListener();
    cakeStage.classList.remove("blowing");
    cakeStage.classList.add("blown");
    wishMessage.classList.remove("hidden");
    relightBtn.classList.remove("hidden");
    audio.playCandleBlow();
    launchFireworksSalvo(8);
    launchConfettiBurst(110);
  }

  function relightCandles() {
    candlesBlown = false;
    cakeStage.classList.remove("blown", "blowing");
    wishMessage.classList.add("hidden");
    relightBtn.classList.add("hidden");
    audio.playKeyClick();
  }

  function stopMicBlowListener() {
    if (micRaf) {
      cancelAnimationFrame(micRaf);
      micRaf = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    micMeterWrap.classList.add("hidden");
    micBarFill.style.width = "0%";
    cakeStage.classList.remove("blowing");
  }

  tapBlowBtn.addEventListener("click", extinguishCandles);
  cakeStage.addEventListener("click", extinguishCandles);
  relightBtn.addEventListener("click", relightCandles);

  micBlowBtn.addEventListener("click", async () => {
    if (candlesBlown) relightCandles();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      extinguishCandles();
      return;
    }
    try {
      audio.init();
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const micCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = micCtx.createMediaStreamSource(micStream);
      const analyser = micCtx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      micMeterWrap.classList.remove("hidden");
      let blowFrames = 0;

      const checkBlow = () => {
        if (candlesBlown || !micStream) {
          micCtx.close().catch(() => {});
          return;
        }
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const pct = Math.min(100, Math.round((avg / 68) * 100));
        micBarFill.style.width = pct + "%";

        if (avg > 38) {
          cakeStage.classList.add("blowing");
          blowFrames++;
          if (blowFrames >= 12) {
            micCtx.close().catch(() => {});
            extinguishCandles();
            return;
          }
        } else {
          cakeStage.classList.remove("blowing");
          blowFrames = Math.max(0, blowFrames - 1);
        }
        micRaf = requestAnimationFrame(checkBlow);
      };
      micRaf = requestAnimationFrame(checkBlow);
    } catch (_err) {
      // Permission denied or no mic -> fallback smoothly
      micMeterWrap.classList.add("hidden");
      extinguishCandles();
    }
  });

  /* ============================================================
     7. INSTAGRAM STORY PLAYER CARD GENERATOR (1080x1920 PNG)
        RAW NEO-BRUTALIST POSTER — ZERO GRADIENTS, ZERO CURVES
     ============================================================ */
  function renderStoryCardToCanvas(canvas, W, H) {
    const ctx = canvas.getContext("2d");
    const scale = W / 1080;
    ctx.save();
    ctx.scale(scale, scale);

    // 1. Solid Matte Raw Background
    ctx.fillStyle = "#0B0B0C";
    ctx.fillRect(0, 0, 1080, 1920);

    // Crisp Architectural Grid Lines
    ctx.strokeStyle = "rgba(244,244,240,0.06)";
    ctx.lineWidth = 2;
    for (let x = 0; x <= 1080; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1920);
      ctx.stroke();
    }
    for (let y = 0; y <= 1920; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1080, y);
      ctx.stroke();
    }

    // Hard Outer Poster Border + Corner Blocks
    ctx.strokeStyle = "#F4F4F0";
    ctx.lineWidth = 6;
    ctx.strokeRect(42, 42, 996, 1836);

    ctx.fillStyle = "#E6FF00";
    ctx.fillRect(42, 42, 34, 34);
    ctx.fillRect(1004, 42, 34, 34);
    ctx.fillStyle = "#FF2E4C";
    ctx.fillRect(42, 1844, 34, 34);
    ctx.fillRect(1004, 1844, 34, 34);

    // Header Solid Block
    ctx.fillStyle = "#E6FF00";
    ctx.fillRect(240, 106, 600, 68);
    ctx.strokeStyle = "#F4F4F0";
    ctx.lineWidth = 4;
    ctx.strokeRect(240, 106, 600, 68);

    ctx.fillStyle = "#0B0B0C";
    ctx.font = "900 30px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    const lvlStr = cfg.age ? `LEVEL ${cfg.age} UNLOCKED // ${cfg.year}` : `AYHAM_OS // LEVEL UP ${cfg.year}`;
    ctx.fillText(lvlStr, 540, 151);

    // Sharp Square Portrait Frame with Hard Offset Block Shadow
    const size = 380;
    const px = 540 - size / 2;
    const py = 236;

    // Hard crimson + cobalt offset blocks
    ctx.fillStyle = "#FF2E4C";
    ctx.fillRect(px + 22, py + 22, size, size);
    ctx.fillStyle = "#2563EB";
    ctx.fillRect(px - 14, py - 14, size, size);

    ctx.fillStyle = "#121215";
    ctx.fillRect(px, py, size, size);

    if (avatarImgObj && avatarImgObj.complete && avatarImgObj.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, size, size);
      ctx.clip();
      const aspect = avatarImgObj.naturalWidth / avatarImgObj.naturalHeight;
      let drawW = size;
      let drawH = size;
      if (aspect > 1) drawW = drawH * aspect;
      else drawH = drawW / aspect;
      ctx.drawImage(avatarImgObj, px + (size - drawW) / 2, py + (size - drawH) / 2, drawW, drawH);
      ctx.restore();
    }

    ctx.strokeStyle = "#F4F4F0";
    ctx.lineWidth = 8;
    ctx.strokeRect(px, py, size, size);

    // Main Birthday Heading
    ctx.fillStyle = "#F4F4F0";
    ctx.font = "900 72px 'Cairo', sans-serif";
    ctx.fillText(`كل عام وأنت بخير يا ${cfg.firstNameAr}!`, 540, 738);

    // Highlight Nameplate Bar
    ctx.fillStyle = "#E6FF00";
    ctx.fillRect(210, 774, 660, 56);
    ctx.fillStyle = "#0B0B0C";
    ctx.font = "800 32px 'JetBrains Mono', monospace";
    ctx.fillText(`${cfg.nameEn} • ${cfg.handle}`, 540, 813);

    ctx.fillStyle = "#9A9AA6";
    ctx.font = "700 32px 'Cairo', sans-serif";
    ctx.fillText("Builder & Documenter 🛠️ | UOB College of Excellence", 540, 892);

    // RPG Stats Panel (Sharp Solid Box + Offset Shadow)
    ctx.fillStyle = "#00E676";
    ctx.fillRect(108, 954, 888, 430);
    ctx.fillStyle = "#121215";
    ctx.fillRect(96, 942, 888, 430);
    ctx.strokeStyle = "#F4F4F0";
    ctx.lineWidth = 4;
    ctx.strokeRect(96, 942, 888, 430);

    ctx.fillStyle = "#E6FF00";
    ctx.font = "800 26px 'JetBrains Mono', monospace";
    ctx.fillText("PLAYER RPG STATS // 2027", 540, 996);

    cfg.stats.slice(0, 4).forEach((st, idx) => {
      const y = 1058 + idx * 78;
      ctx.textAlign = "left";
      ctx.fillStyle = "#F4F4F0";
      ctx.font = "700 26px 'Cairo', sans-serif";
      ctx.fillText(st.label, 136, y);

      ctx.textAlign = "right";
      ctx.fillStyle = st.color;
      ctx.font = "900 26px 'JetBrains Mono', monospace";
      ctx.fillText(st.value + "%", 944, y);

      ctx.fillStyle = "#1E1E24";
      ctx.fillRect(136, y + 14, 808, 20);
      ctx.strokeStyle = "#2F2F38";
      ctx.lineWidth = 2;
      ctx.strokeRect(136, y + 14, 808, 20);

      ctx.fillStyle = st.color;
      ctx.fillRect(136, y + 14, (808 * st.value) / 100, 20);
    });

    // Achievement Blocks (Sharp Rectangles with Raw Accent Strip)
    const badges = [
      { txt: "🚀 NASA Space Apps #3", col: "#E6FF00" },
      { txt: "🎮 TAA STUDIO Co-Founder", col: "#2563EB" },
      { txt: "⚔️ ABYSSHEART (Godot)", col: "#FF2E4C" },
      { txt: "🏆 Threshold #5 (Game Jam)", col: "#FF6B00" },
      { txt: "💻 Founder @barmej_hub", col: "#00E676" },
      { txt: "🔌 Arduino Guy", col: "#E6FF00" }
    ];
    ctx.textAlign = "center";
    badges.forEach((b, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = col === 0 ? 96 : 556;
      const by = 1422 + row * 86;

      ctx.fillStyle = "#121215";
      ctx.fillRect(bx, by, 428, 66);
      ctx.fillStyle = b.col;
      ctx.fillRect(bx, by, 10, 66);
      ctx.strokeStyle = "#F4F4F0";
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, by, 428, 66);

      ctx.fillStyle = "#F4F4F0";
      ctx.font = "800 26px 'Cairo', sans-serif";
      ctx.fillText(b.txt, bx + 220, by + 43);
    });

    // Mission Score + Footer
    ctx.fillStyle = "#00E676";
    ctx.font = "800 28px 'JetBrains Mono', monospace";
    const scoreLine = lastGameScore > 0
      ? `ABYSSHEART MISSION SCORE: ${lastGameScore} PTS`
      : "PROTOCOL 2027 // UNLOCKED";
    ctx.fillText(scoreLine, 540, 1742);

    ctx.fillStyle = "#F4F4F0";
    ctx.font = "700 30px 'Cairo', sans-serif";
    ctx.fillText(`معايدة خاصة من: ${cfg.senderName}`, 540, 1808);

    ctx.restore();
  }

  document.getElementById("previewStoryBtn").addEventListener("click", () => {
    renderStoryCardToCanvas(document.getElementById("storyPreviewCanvas"), 360, 640);
    audio.playKeyClick();
  });

  document.getElementById("downloadStoryBtn").addEventListener("click", () => {
    const off = document.createElement("canvas");
    off.width = 1080;
    off.height = 1920;
    renderStoryCardToCanvas(off, 1080, 1920);
    try {
      const url = off.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `Ayham-Birthday-${cfg.year}-Story.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      audio.playAccessGranted();
    } catch (_err) {
      alert("لتحميل الصورة، شغّل الموقع عبر رابط ويب (مثل Vercel/Netlify/GitHub Pages أو خادم محلي).");
    }
  });

  // Boot Stage 1 on load
  runTerminalBoot();
})();
