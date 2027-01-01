/**
 * ============================================================
 *  ABYSSHEART: BAGHDAD PROTOCOL (Mini-Game Engine)
 *  60fps HTML5 Canvas 2D Action-Arcade tailored for @a_iqi202
 * ============================================================
 */
(function () {
  const audio = window.ayhamAudio;

  class AyhamMiniGame {
    constructor() {
      this.canvas = document.getElementById("gameCanvas");
      this.ctx = this.canvas.getContext("2d");
      this.hudHpFill = document.getElementById("hudHpFill");
      this.hudProgFill = document.getElementById("hudProgFill");
      this.hudPhaseLabel = document.getElementById("hudPhaseLabel");
      this.hudScore = document.getElementById("hudScore");
      this.bossBanner = document.getElementById("bossBanner");
      this.pulseBtn = document.getElementById("pulseBtn");
      this.pulseCooldownText = document.getElementById("pulseCooldownText");
      this.activeBuffBadge = document.getElementById("activeBuffBadge");

      this.running = false;
      this.rafId = null;
      this.lastTime = 0;
      this.w = 600;
      this.h = 520;
      this.dpr = 1;

      this.keys = {};
      this.pointerActive = false;
      this.pointerX = 0;
      this.pointerY = 0;

      this.onComplete = null;
      this.avatarImg = null;

      this._bindInputs();
    }

    _bindInputs() {
      window.addEventListener("keydown", (e) => {
        if (!this.running) return;
        this.keys[e.code] = true;
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
          e.preventDefault();
        }
        if (e.code === "Space") {
          this.triggerPulse();
        }
      });

      window.addEventListener("keyup", (e) => {
        this.keys[e.code] = false;
      });

      const updatePointer = (clientX, clientY, isTouch) => {
        const rect = this.canvas.getBoundingClientRect();
        this.pointerX = clientX - rect.left;
        this.pointerY = clientY - rect.top - (isTouch ? 44 : 0);
      };

      this.canvas.addEventListener("pointerdown", (e) => {
        if (!this.running) return;
        this.pointerActive = true;
        updatePointer(e.clientX, e.clientY, e.pointerType === "touch");
      });

      this.canvas.addEventListener("pointermove", (e) => {
        if (!this.running) return;
        if (this.pointerActive || e.pointerType === "mouse") {
          this.pointerActive = true;
          updatePointer(e.clientX, e.clientY, e.pointerType === "touch");
        }
      });

      window.addEventListener("pointerup", () => {
        this.pointerActive = false;
      });

      this.pulseBtn.addEventListener("click", () => {
        if (this.running) this.triggerPulse();
      });

      window.addEventListener("resize", () => {
        if (this.running) this._resize();
      });
    }

    _resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.w = Math.max(300, Math.floor(rect.width));
      this.h = Math.max(340, Math.floor(rect.height));
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.canvas.width = this.w * this.dpr;
      this.canvas.height = this.h * this.dpr;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    start(options = {}) {
      this.stop();
      this.avatarImg = options.avatarImage || null;
      this.onComplete = options.onComplete || null;
      this._resize();

      // Reset Game State
      this.running = true;
      this.score = 0;
      this.elapsed = 0;
      this.phase = "wave"; // wave -> boss_intro -> boss -> victory
      this.waveDuration = 14; // seconds before boss
      this.shakeTime = 0;
      this.shakeIntensity = 0;

      this.player = {
        x: this.w / 2,
        y: this.h - 76,
        r: 22,
        hp: 100,
        maxHp: 100,
        invuln: 0,
        fireTimer: 0,
        tripleTimer: 0,
        turboTimer: 0,
        shield: 1
      };

      this.pulseCooldown = 0;
      this.pulseMaxCooldown = 5.5;
      this.pulseRings = [];

      this.bullets = [];
      this.enemyBullets = [];
      this.enemies = [];
      this.powerups = [];
      this.particles = [];
      this.floats = [];
      this.stars = Array.from({ length: 48 }, () => ({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        s: Math.random() * 1.8 + 0.5,
        vy: Math.random() * 36 + 18
      }));

      this.spawnTimer = 0.4;
      this.powerupTimer = 3.2;
      this.boss = null;
      this.bossIntroTimer = 0;
      this.victoryTimer = 0;

      this.bossBanner.classList.add("hidden");
      this.activeBuffBadge.classList.add("hidden");
      this._updateHud();

      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame((t) => this._loop(t));
    }

    stop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.bossBanner.classList.add("hidden");
    }

    triggerPulse() {
      if (this.pulseCooldown > 0 || this.phase === "victory") return;
      this.pulseCooldown = this.pulseMaxCooldown;
      this.pulseRings.push({
        x: this.player.x,
        y: this.player.y,
        r: 18,
        maxR: Math.max(this.w, this.h) * 0.62,
        alpha: 1
      });
      this._shake(0.28, 8);
      audio.playPulse();

      // Clear enemy bullets & damage enemies
      this.enemyBullets = [];
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        e.hp -= 45;
        this._spawnParticles(e.x, e.y, "#E6FF00", 8);
        if (e.hp <= 0) {
          this._destroyEnemy(i);
        }
      }
      if (this.boss && this.phase === "boss") {
        this.boss.hp -= 70;
        this.boss.flash = 0.18;
        this._spawnFloat(this.boss.x, this.boss.y, "⚡ CODE PULSE -70!", "#E6FF00");
        if (this.boss.hp <= 0) this._defeatBoss();
      }
    }

    _shake(duration, intensity) {
      this.shakeTime = Math.max(this.shakeTime, duration);
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    _spawnParticles(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = Math.random() * 170 + 40;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 1,
          decay: Math.random() * 1.4 + 1.1,
          color,
          size: Math.random() * 3.5 + 1.8
        });
      }
    }

    _spawnFloat(x, y, text, color = "#E6FF00") {
      this.floats.push({ x, y, text, color, life: 1, vy: -48 });
    }

    _spawnEnemy() {
      const types = ["bug", "creeper", "deadline"];
      const type = types[Math.floor(Math.random() * types.length)];
      const margin = 36;
      const x = margin + Math.random() * (this.w - margin * 2);

      if (type === "bug") {
        this.enemies.push({
          type,
          x,
          y: -26,
          r: 20,
          hp: 26,
          maxHp: 26,
          vx: (Math.random() - 0.5) * 65,
          vy: 85 + Math.random() * 35,
          color: "#FF2E4C",
          label: "ERR",
          flash: 0,
          shootTimer: 1.4 + Math.random()
        });
      } else if (type === "creeper") {
        this.enemies.push({
          type,
          x,
          y: -26,
          r: 20,
          hp: 34,
          maxHp: 34,
          vx: 0,
          vy: 74 + Math.random() * 26,
          color: "#22c55e",
          label: "RL",
          flash: 0,
          shootTimer: 99
        });
      } else {
        this.enemies.push({
          type,
          x,
          y: -22,
          r: 16,
          hp: 16,
          maxHp: 16,
          vx: (Math.random() - 0.5) * 90,
          vy: 145 + Math.random() * 45,
          color: "#FF6B00",
          label: "DUE",
          flash: 0,
          shootTimer: 99
        });
      }
    }

    _spawnPowerup(x, y) {
      const pool = [
        { kind: "flutter", color: "#E6FF00", icon: "⚡", label: "FLUTTER TRIPLE" },
        { kind: "arduino", color: "#00E676", icon: "🛡️", label: "ARDUINO SHIELD" },
        { kind: "nasa", color: "#FF6B00", icon: "🚀", label: "NASA TURBO" }
      ];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.powerups.push({
        x: x ?? (40 + Math.random() * (this.w - 80)),
        y: y ?? -20,
        r: 16,
        vy: 85,
        ...pick
      });
    }

    _startBossIntro() {
      this.phase = "boss_intro";
      this.bossIntroTimer = 2.0;
      this.enemies = [];
      this.enemyBullets = [];
      this.bossBanner.classList.remove("hidden");
      this._shake(0.5, 6);
      audio.playBossWarning();

      this.boss = {
        x: this.w / 2,
        y: -80,
        targetY: 112,
        r: 48,
        hp: 420,
        maxHp: 420,
        vx: 95,
        rot: 0,
        flash: 0,
        attackTimer: 1.0,
        minionTimer: 3.8,
        pattern: 0
      };
    }

    _destroyEnemy(index) {
      const e = this.enemies[index];
      this.enemies.splice(index, 1);
      this.score += e.type === "creeper" ? 150 : 100;
      this._spawnParticles(e.x, e.y, e.color, 14);
      audio.playEnemyDestroy();
      const quips = ["FIXED!", "O(1)!", "CLEAN!", "DEBUGGED!"];
      if (Math.random() < 0.35) {
        this._spawnFloat(e.x, e.y, quips[Math.floor(Math.random() * quips.length)], e.color);
      }
      if (Math.random() < 0.16) {
        this._spawnPowerup(e.x, e.y);
      }
    }

    _damagePlayer(amount) {
      if (this.player.invuln > 0 || this.phase === "victory") return;
      if (this.player.shield > 0) {
        this.player.shield--;
        this.player.invuln = 0.7;
        this._spawnParticles(this.player.x, this.player.y, "#00E676", 16);
        this._spawnFloat(this.player.x, this.player.y - 24, "🛡️ ARDUINO BLOCKED!", "#00E676");
        audio.playHit();
        return;
      }

      this.player.hp -= amount;
      this.player.invuln = 0.85;
      this._shake(0.22, 7);
      this._spawnParticles(this.player.x, this.player.y, "#FF2E4C", 14);
      audio.playPlayerDamage();

      // Birthday Auto-Revive so Ayham never gets frustrated!
      if (this.player.hp <= 0) {
        this.player.hp = 75;
        this.player.shield = 1;
        this.player.invuln = 1.6;
        this.enemyBullets = [];
        this._spawnParticles(this.player.x, this.player.y, "#FF6B00", 32);
        this._spawnFloat(this.player.x, this.player.y - 28, "🛡️ إرث بغداد — AUTO REVIVE!", "#E6FF00");
        audio.playPowerup();
      }
    }

    _defeatBoss() {
      if (this.phase === "victory") return;
      this.phase = "victory";
      this.victoryTimer = 1.6;
      this.score += 1000;
      this.enemyBullets = [];
      this.enemies = [];
      this._shake(0.65, 11);
      audio.playBossDefeat();

      const bx = this.boss ? this.boss.x : this.w / 2;
      const by = this.boss ? this.boss.y : 120;
      this._spawnParticles(bx, by, "#FF2E4C", 45);
      this._spawnParticles(bx, by, "#E6FF00", 45);
      this._spawnParticles(bx, by, "#FF6B00", 45);
      this._spawnFloat(this.w / 2, this.h * 0.42, "🎉 LEVEL UP! بوابة 2027 انفتحت!", "#E6FF00");
      this.boss = null;
    }

    _loop(now) {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      this._update(dt);
      this._render();
      this._updateHud();

      this.rafId = requestAnimationFrame((t) => this._loop(t));
    }

    _update(dt) {
      this.elapsed += dt;

      // Shake decay
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

      // Stars scroll
      for (const s of this.stars) {
        s.y += s.vy * dt;
        if (s.y > this.h) {
          s.y = -4;
          s.x = Math.random() * this.w;
        }
      }

      // Cooldowns & Buffs
      if (this.pulseCooldown > 0) this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
      if (this.player.invuln > 0) this.player.invuln = Math.max(0, this.player.invuln - dt);
      if (this.player.tripleTimer > 0) this.player.tripleTimer = Math.max(0, this.player.tripleTimer - dt);
      if (this.player.turboTimer > 0) this.player.turboTimer = Math.max(0, this.player.turboTimer - dt);

      // Player Movement (Keyboard + Smooth Pointer)
      const speed = 340;
      let dx = 0;
      let dy = 0;
      if (this.keys["ArrowLeft"] || this.keys["KeyA"]) dx -= 1;
      if (this.keys["ArrowRight"] || this.keys["KeyD"]) dx += 1;
      if (this.keys["ArrowUp"] || this.keys["KeyW"]) dy -= 1;
      if (this.keys["ArrowDown"] || this.keys["KeyS"]) dy += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        this.player.x += (dx / len) * speed * dt;
        this.player.y += (dy / len) * speed * dt;
        this.pointerActive = false;
      } else if (this.pointerActive) {
        this.player.x += (this.pointerX - this.player.x) * Math.min(1, dt * 15);
        this.player.y += (this.pointerY - this.player.y) * Math.min(1, dt * 15);
      }

      this.player.x = Math.max(26, Math.min(this.w - 26, this.player.x));
      this.player.y = Math.max(60, Math.min(this.h - 32, this.player.y));

      // Auto-Fire
      if (this.phase !== "victory") {
        this.player.fireTimer -= dt;
        const fireInterval = this.player.turboTimer > 0 ? 0.095 : 0.16;
        if (this.player.fireTimer <= 0) {
          this.player.fireTimer = fireInterval;
          const baseDmg = this.player.turboTimer > 0 ? 15 : 13;
          this.bullets.push({ x: this.player.x, y: this.player.y - 24, vx: 0, vy: -520, dmg: baseDmg, color: "#E6FF00" });
          if (this.player.tripleTimer > 0) {
            this.bullets.push({ x: this.player.x - 14, y: this.player.y - 16, vx: -115, vy: -500, dmg: baseDmg - 2, color: "#F4F4F0" });
            this.bullets.push({ x: this.player.x + 14, y: this.player.y - 16, vx: 115, vy: -500, dmg: baseDmg - 2, color: "#F4F4F0" });
          }
          audio.playLaser();
        }
      }

      // Phase Logic
      if (this.phase === "wave") {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this._spawnEnemy();
          this.spawnTimer = Math.max(0.42, 0.92 - this.elapsed * 0.03);
        }

        this.powerupTimer -= dt;
        if (this.powerupTimer <= 0) {
          this._spawnPowerup();
          this.powerupTimer = 4.6;
        }

        if (this.elapsed >= this.waveDuration) {
          this._startBossIntro();
        }
      } else if (this.phase === "boss_intro") {
        this.bossIntroTimer -= dt;
        if (this.boss) {
          this.boss.y += (this.boss.targetY - this.boss.y) * Math.min(1, dt * 3.5);
          this.boss.rot += dt * 1.4;
        }
        if (this.bossIntroTimer <= 0) {
          this.bossBanner.classList.add("hidden");
          this.phase = "boss";
        }
      } else if (this.phase === "boss" && this.boss) {
        const b = this.boss;
        b.rot += dt * 1.8;
        if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);

        b.x += b.vx * dt;
        if (b.x < 68 || b.x > this.w - 68) b.vx *= -1;

        // Boss Attack Patterns
        b.attackTimer -= dt;
        if (b.attackTimer <= 0) {
          b.attackTimer = 1.05;
          b.pattern = (b.pattern + 1) % 2;
          if (b.pattern === 0) {
            // Fan burst
            for (let k = -2; k <= 2; k++) {
              const ang = Math.PI / 2 + k * 0.24;
              this.enemyBullets.push({
                x: b.x,
                y: b.y + 34,
                vx: Math.cos(ang) * 210,
                vy: Math.sin(ang) * 210,
                r: 6,
                color: "#FF2E4C"
              });
            }
          } else {
            // Aimed triple shot
            const aim = Math.atan2(this.player.y - b.y, this.player.x - b.x);
            for (let k = -1; k <= 1; k++) {
              const ang = aim + k * 0.16;
              this.enemyBullets.push({
                x: b.x,
                y: b.y + 30,
                vx: Math.cos(ang) * 245,
                vy: Math.sin(ang) * 245,
                r: 6,
                color: "#FF6B00"
              });
            }
          }
        }

        // Occasional minion or powerup drop during boss
        b.minionTimer -= dt;
        if (b.minionTimer <= 0) {
          b.minionTimer = 4.2;
          this._spawnPowerup(b.x, b.y + 20);
        }
      } else if (this.phase === "victory") {
        this.victoryTimer -= dt;
        if (this.victoryTimer <= 0) {
          const finalScore = this.score;
          this.stop();
          if (this.onComplete) this.onComplete(finalScore);
          return;
        }
      }

      // Update Player Bullets
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const bl = this.bullets[i];
        bl.x += bl.vx * dt;
        bl.y += bl.vy * dt;
        if (bl.y < -20 || bl.x < -20 || bl.x > this.w + 20) {
          this.bullets.splice(i, 1);
          continue;
        }

        // Hit Enemies
        let hit = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (Math.hypot(bl.x - e.x, bl.y - e.y) < e.r + 7) {
            e.hp -= bl.dmg;
            e.flash = 0.08;
            this._spawnParticles(bl.x, bl.y, "#E6FF00", 4);
            hit = true;
            if (e.hp <= 0) {
              this._destroyEnemy(j);
            } else {
              audio.playHit();
            }
            break;
          }
        }
        if (hit) {
          this.bullets.splice(i, 1);
          continue;
        }

        // Hit Boss
        if (this.boss && this.phase === "boss") {
          if (Math.hypot(bl.x - this.boss.x, bl.y - this.boss.y) < this.boss.r + 8) {
            this.boss.hp -= bl.dmg;
            this.boss.flash = 0.08;
            this.score += 15;
            this._spawnParticles(bl.x, bl.y, "#FF6B00", 4);
            if (Math.random() < 0.14) {
              const tags = ["GODOT CRIT!", "TAA POWER!", "O(log n)!", "BARMEJ HIT!"];
              this._spawnFloat(bl.x, bl.y, tags[Math.floor(Math.random() * tags.length)], "#E6FF00");
            }
            audio.playHit();
            this.bullets.splice(i, 1);
            if (this.boss.hp <= 0) {
              this._defeatBoss();
            }
          }
        }
      }

      // Update Enemies
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e) continue;
        if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);

        // RL Creeper adapts gently toward player X
        if (e.type === "creeper") {
          const dir = Math.sign(this.player.x - e.x);
          e.x += dir * 68 * dt;
        } else {
          e.x += e.vx * dt;
          if (e.x < 24 || e.x > this.w - 24) e.vx *= -1;
        }
        e.y += e.vy * dt;

        // Bug fires occasional shot
        if (e.type === "bug") {
          e.shootTimer -= dt;
          if (e.shootTimer <= 0 && e.y < this.h * 0.65) {
            e.shootTimer = 2.1;
            this.enemyBullets.push({ x: e.x, y: e.y + 18, vx: 0, vy: 215, r: 5, color: "#FF2E4C" });
          }
        }

        if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < e.r + this.player.r - 4) {
          this._destroyEnemy(i);
          this._damagePlayer(18);
          continue;
        }

        if (e.y > this.h + 40) {
          this.enemies.splice(i, 1);
        }
      }

      // Update Enemy Bullets
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const eb = this.enemyBullets[i];
        if (!eb) continue;
        eb.x += eb.vx * dt;
        eb.y += eb.vy * dt;
        if (eb.y > this.h + 20 || eb.x < -20 || eb.x > this.w + 20) {
          this.enemyBullets.splice(i, 1);
          continue;
        }
        if (Math.hypot(eb.x - this.player.x, eb.y - this.player.y) < eb.r + this.player.r - 5) {
          this.enemyBullets.splice(i, 1);
          this._damagePlayer(14);
          if (this.enemyBullets.length === 0) break;
        }
      }

      // Update Powerups
      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const pw = this.powerups[i];
        pw.y += pw.vy * dt;
        if (Math.hypot(pw.x - this.player.x, pw.y - this.player.y) < pw.r + this.player.r + 4) {
          this.powerups.splice(i, 1);
          this.score += 200;
          audio.playPowerup();
          this._spawnParticles(this.player.x, this.player.y, pw.color, 18);
          this._spawnFloat(this.player.x, this.player.y - 26, `${pw.icon} ${pw.label}!`, pw.color);

          if (pw.kind === "flutter") this.player.tripleTimer = 7;
          if (pw.kind === "nasa") this.player.turboTimer = 6;
          if (pw.kind === "arduino") {
            this.player.shield = Math.min(2, this.player.shield + 1);
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
          }
          continue;
        }
        if (pw.y > this.h + 30) this.powerups.splice(i, 1);
      }

      // Update Pulse Rings
      for (let i = this.pulseRings.length - 1; i >= 0; i--) {
        const pr = this.pulseRings[i];
        pr.r += 560 * dt;
        pr.alpha = Math.max(0, 1 - pr.r / pr.maxR);
        if (pr.r >= pr.maxR) this.pulseRings.splice(i, 1);
      }

      // Update Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= p.decay * dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      // Update Floats
      for (let i = this.floats.length - 1; i >= 0; i--) {
        const f = this.floats[i];
        f.y += f.vy * dt;
        f.life -= dt * 1.15;
        if (f.life <= 0) this.floats.splice(i, 1);
      }
    }

    _updateHud() {
      this.hudHpFill.style.width = `${Math.max(0, (this.player.hp / this.player.maxHp) * 100)}%`;
      this.hudScore.textContent = String(this.score).padStart(4, "0");

      if (this.phase === "wave") {
        this.hudPhaseLabel.textContent = "WAVE 1 // BAGHDAD SKY";
        const pct = Math.min(100, (this.elapsed / this.waveDuration) * 100);
        this.hudProgFill.style.width = pct + "%";
      } else if (this.phase === "boss_intro" || this.phase === "boss") {
        this.hudPhaseLabel.textContent = "BOSS // ABYSSHEART CORE";
        const pct = this.boss ? Math.max(0, (this.boss.hp / this.boss.maxHp) * 100) : 0;
        this.hudProgFill.style.width = pct + "%";
      } else {
        this.hudPhaseLabel.textContent = "MISSION COMPLETE ✓";
        this.hudProgFill.style.width = "100%";
      }

      if (this.pulseCooldown > 0) {
        this.pulseBtn.disabled = true;
        this.pulseBtn.classList.remove("ready");
        this.pulseCooldownText.textContent = this.pulseCooldown.toFixed(1) + "s";
      } else {
        this.pulseBtn.disabled = false;
        this.pulseBtn.classList.add("ready");
        this.pulseCooldownText.textContent = "READY";
      }

      if (this.player.tripleTimer > 0) {
        this.activeBuffBadge.textContent = `⚡ FLUTTER TRIPLE (${Math.ceil(this.player.tripleTimer)}s)`;
        this.activeBuffBadge.classList.remove("hidden");
      } else if (this.player.turboTimer > 0) {
        this.activeBuffBadge.textContent = `🚀 NASA TURBO (${Math.ceil(this.player.turboTimer)}s)`;
        this.activeBuffBadge.classList.remove("hidden");
      } else {
        this.activeBuffBadge.classList.add("hidden");
      }
    }

    _drawBaghdadSkyline(ctx) {
      // Raw Architectural Grid in Arena
      ctx.save();
      ctx.strokeStyle = "rgba(244, 244, 240, 0.045)";
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= this.w; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, this.h);
        ctx.stroke();
      }
      for (let gy = 0; gy <= this.h; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(this.w, gy);
        ctx.stroke();
      }

      // Raw Geometric Square Moon (nod to Moon highlight)
      const mx = this.w - 66;
      const my = 38;
      ctx.strokeStyle = "rgba(230, 255, 0, 0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(mx - 6, my - 6, 40, 40);
      ctx.fillStyle = "#E6FF00";
      ctx.fillRect(mx, my, 28, 28);
      ctx.fillStyle = "#0B0B0C";
      ctx.fillRect(mx + 14, my + 4, 8, 8);

      // Sharp Architectural University of Baghdad Tower + Skyline Silhouette
      ctx.fillStyle = "#141419";
      const base = this.h;
      const tx = Math.floor(this.w * 0.5);
      // Side buildings
      ctx.fillRect(0, base - 38, this.w * 0.22, 38);
      ctx.fillRect(this.w * 0.24, base - 58, this.w * 0.14, 58);
      ctx.fillRect(this.w * 0.62, base - 48, this.w * 0.18, 48);
      ctx.fillRect(this.w * 0.82, base - 34, this.w * 0.18, 34);

      // Iconic Baghdad University Tower (crisp geometric blocks)
      ctx.fillRect(tx - 10, base - 122, 20, 122);
      ctx.fillRect(tx - 24, base - 102, 48, 8);
      ctx.fillRect(tx - 20, base - 82, 40, 7);
      ctx.fillRect(tx - 18, base - 62, 36, 7);
      ctx.fillRect(tx - 16, base - 144, 32, 24);

      // Crisp volt yellow skyline baseline
      ctx.fillStyle = "#2F2F38";
      ctx.fillRect(0, base - 38, this.w, 2);
      ctx.restore();
    }

    _render() {
      const ctx = this.ctx;
      ctx.save();

      // Screen Shake
      if (this.shakeTime > 0) {
        const sx = (Math.random() - 0.5) * this.shakeIntensity;
        const sy = (Math.random() - 0.5) * this.shakeIntensity;
        ctx.translate(sx, sy);
      }

      // Raw Solid Matte Arena Background (zero gradients)
      ctx.fillStyle = "#0B0B0C";
      ctx.fillRect(0, 0, this.w, this.h);

      // Square Pixel Stars
      ctx.fillStyle = "rgba(244, 244, 240, 0.55)";
      for (const s of this.stars) {
        const sz = Math.max(2, Math.round(s.s));
        ctx.fillRect(Math.round(s.x), Math.round(s.y), sz, sz);
      }

      this._drawBaghdadSkyline(ctx);

      // Square Expanding Pulse Shockwaves
      for (const pr of this.pulseRings) {
        ctx.save();
        ctx.strokeStyle = `rgba(230, 255, 0, ${pr.alpha})`;
        ctx.lineWidth = 4;
        ctx.strokeRect(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2);
        ctx.restore();
      }

      // Square Powerup Crates
      for (const pw of this.powerups) {
        ctx.save();
        const sz = pw.r * 2;
        ctx.fillStyle = "#121215";
        ctx.fillRect(pw.x - pw.r, pw.y - pw.r, sz, sz);
        ctx.strokeStyle = pw.color;
        ctx.lineWidth = 3;
        ctx.strokeRect(pw.x - pw.r, pw.y - pw.r, sz, sz);
        ctx.font = "16px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pw.icon, pw.x, pw.y + 1);
        ctx.restore();
      }

      // Sharp Rectangular Player Bullets
      for (const bl of this.bullets) {
        ctx.fillStyle = bl.color;
        ctx.fillRect(Math.round(bl.x - 2.5), Math.round(bl.y - 10), 5, 16);
      }

      // Sharp Square Enemy Bullets
      for (const eb of this.enemyBullets) {
        const sz = eb.r * 2;
        ctx.fillStyle = eb.color;
        ctx.fillRect(Math.round(eb.x - eb.r), Math.round(eb.y - eb.r), sz, sz);
        ctx.strokeStyle = "#0B0B0C";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(eb.x - eb.r), Math.round(eb.y - eb.r), sz, sz);
      }

      // Enemies (100% sharp flat geometry)
      for (const e of this.enemies) {
        ctx.save();
        ctx.translate(e.x, e.y);
        const col = e.flash > 0 ? "#FFFFFF" : e.color;

        if (e.type === "creeper") {
          ctx.fillStyle = col;
          ctx.fillRect(-16, -16, 32, 32);
          ctx.fillStyle = "#052E16";
          ctx.fillRect(-10, -8, 6, 6);
          ctx.fillRect(4, -8, 6, 6);
          ctx.fillRect(-4, -2, 8, 8);
          ctx.fillRect(-9, 3, 5, 9);
          ctx.fillRect(4, 3, 5, 9);
        } else if (e.type === "bug") {
          // Sharp crimson square Bug block
          ctx.fillStyle = col;
          ctx.fillRect(-18, -18, 36, 36);
          ctx.strokeStyle = "#F4F4F0";
          ctx.lineWidth = 2;
          ctx.strokeRect(-18, -18, 36, 36);
          ctx.fillStyle = "#0B0B0C";
          ctx.font = "900 10px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(e.label, 0, 1);
        } else {
          // Sharp diamond Deadline Drone
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(0, -e.r);
          ctx.lineTo(e.r, 0);
          ctx.lineTo(0, e.r);
          ctx.lineTo(-e.r, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#F4F4F0";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = "#0B0B0C";
          ctx.font = "900 9px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("DUE", 0, 1);
        }
        ctx.restore();
      }

      // Boss (ABYSSHEART RAW GEOMETRIC CORE)
      if (this.boss) {
        const b = this.boss;
        ctx.save();
        ctx.translate(b.x, b.y);

        // Outer rotating square frame
        ctx.save();
        ctx.rotate(b.rot);
        ctx.strokeStyle = b.flash > 0 ? "#FFFFFF" : "#E6FF00";
        ctx.lineWidth = 3;
        ctx.strokeRect(-(b.r + 10), -(b.r + 10), (b.r + 10) * 2, (b.r + 10) * 2);
        ctx.restore();

        // Inner rotating crimson octagon/hexagon
        ctx.save();
        ctx.rotate(-b.rot * 0.7);
        ctx.fillStyle = b.flash > 0 ? "#FFFFFF" : "#FF2E4C";
        ctx.strokeStyle = "#F4F4F0";
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI * 2 * k) / 6;
          const px = Math.cos(ang) * b.r;
          const py = Math.sin(ang) * b.r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Square core eye
        ctx.fillStyle = "#E6FF00";
        ctx.fillRect(-15, -15, 30, 30);
        ctx.strokeStyle = "#0B0B0C";
        ctx.lineWidth = 2;
        ctx.strokeRect(-15, -15, 30, 30);
        ctx.fillStyle = "#0B0B0C";
        ctx.font = "900 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("BUG", 0, 1);

        ctx.restore();
      }

      // Player Avatar (Sharp Square Frame — Zero Circles)
      if (this.player) {
        const p = this.player;
        const blinkSkip = p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0;
        if (!blinkSkip) {
          ctx.save();
          ctx.translate(p.x, p.y);

          // Sharp rectangular thruster
          ctx.fillStyle = "#E6FF00";
          ctx.fillRect(-7, p.r + 2, 14, 10 + Math.random() * 8);

          // Square Arduino Shield Frame
          if (p.shield > 0) {
            ctx.strokeStyle = "#00E676";
            ctx.lineWidth = 3;
            ctx.strokeRect(-(p.r + 8), -(p.r + 8), (p.r + 8) * 2, (p.r + 8) * 2);
          }

          // Portrait clipped inside crisp square
          if (this.avatarImg && this.avatarImg.complete && this.avatarImg.naturalWidth > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(-p.r, -p.r, p.r * 2, p.r * 2);
            ctx.clip();
            ctx.drawImage(this.avatarImg, -p.r, -p.r, p.r * 2, p.r * 2);
            ctx.restore();
          } else {
            ctx.fillStyle = "#121215";
            ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2);
            ctx.fillStyle = "#E6FF00";
            ctx.font = "900 13px 'JetBrains Mono', monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("</>", 0, 1);
          }

          // Crisp volt border
          ctx.strokeStyle = "#E6FF00";
          ctx.lineWidth = 3;
          ctx.strokeRect(-p.r, -p.r, p.r * 2, p.r * 2);

          ctx.restore();
        }
      }

      // Square Pixel Particles
      for (const p of this.particles) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size * 1.4, p.size * 1.4);
      }
      ctx.globalAlpha = 1;

      // Floating Text
      for (const f of this.floats) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, f.life);
        ctx.fillStyle = f.color;
        ctx.font = "900 14px 'Cairo', 'JetBrains Mono', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  window.ayhamGame = new AyhamMiniGame();
})();
