/* ==========================================================================
   APP.JS — Đọc CONFIG từ content.js, dựng trang, tuyết rơi lấp lánh,
            pháo giấy lễ hội, nhấn đúp mọi khoảng trống & âm thanh Giáng Sinh
   ========================================================================== */
(function () {
  "use strict";

  const prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* --------------------------------------------------------------------------
     Hàm tiện ích tạo phần tử DOM an toàn
     -------------------------------------------------------------------------- */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function createSectionOrnament() {
    const orn = el("div", "section-ornament", "✦");
    orn.setAttribute("aria-hidden", "true");
    return orn;
  }

  function createSvgPlaceholderIcon(type) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "26");
    svg.setAttribute("height", "26");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "#8E2933");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    if (type === "video") {
      const rect = document.createElementNS(svgNS, "rect");
      rect.setAttribute("x", "3");
      rect.setAttribute("y", "5");
      rect.setAttribute("width", "14");
      rect.setAttribute("height", "14");
      rect.setAttribute("rx", "3");
      const poly = document.createElementNS(svgNS, "polygon");
      poly.setAttribute("points", "17 10 22 7 22 17 17 14");
      svg.appendChild(rect);
      svg.appendChild(poly);
    } else {
      const path = document.createElementNS(svgNS, "path");
      path.setAttribute(
        "d",
        "M4 8a2 2 0 0 1 2-2h2l1.4-1.6A1.5 1.5 0 0 1 10.5 4h3a1.5 1.5 0 0 1 1.1.4L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z"
      );
      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", "13");
      circle.setAttribute("r", "3.2");
      svg.appendChild(path);
      svg.appendChild(circle);
    }

    return svg;
  }

  function createPlaceholderCard(title, hint, iconType) {
    const card = el("div", "placeholder-card");
    const iconWrap = el("div", "placeholder-icon");
    iconWrap.appendChild(createSvgPlaceholderIcon(iconType || "photo"));
    const titleEl = el("p", "placeholder-title", title || "Ảnh sắp được thêm");
    card.appendChild(iconWrap);
    card.appendChild(titleEl);
    if (hint) {
      card.appendChild(el("p", "placeholder-hint", hint));
    }
    return card;
  }

  function createHeroDeco(svgMarkup, className) {
    const wrap = el("div", "hero-deco " + className);
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = svgMarkup;
    return wrap;
  }

  function smoothScrollTo(targetEl) {
    if (!targetEl) return;
    targetEl.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  /* --------------------------------------------------------------------------
     Thông báo nhỏ dịu nhẹ (Magic Toast)
     -------------------------------------------------------------------------- */
  const magicToast = (function createToast() {
    let timer = null;
    function show(message, duration) {
      const node = document.getElementById("magic-toast");
      if (!node || !message) return;
      node.textContent = message;
      node.hidden = false;
      requestAnimationFrame(function () {
        node.classList.add("is-shown");
      });
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        node.classList.remove("is-shown");
        setTimeout(function () {
          if (!node.classList.contains("is-shown")) node.hidden = true;
        }, 300);
      }, duration || 3200);
    }
    return { show: show };
  })();

  /* --------------------------------------------------------------------------
     Hệ thống âm thanh Giáng Sinh cao cấp (Web Audio API thuần)
     - Chuông pha lê / Celesta 4 hòa âm tự nhiên + tiếng búa chạm nhẹ + echo ngân
     - Chuông xe tuần lộc (Sleigh bells shimmer)
     - Tiếng cười "Ho! Ho! Ho!" trầm ấm của Ông Già Noel (Formant Synthesis
       hoặc file assets/audio/santa-laugh.mp3 nếu có)
     -------------------------------------------------------------------------- */
  const festiveAudio = (function createFestiveAudio() {
    let ctx = null;
    let noiseBuffer = null;
    let bgAudio = null;
    let fadeTimer = null;
    let enabled = false;
    let pausedByVideo = false;
    const TARGET_BG_VOLUME = 0.26;

    function getBgAudio() {
      if (!bgAudio) {
        bgAudio = new Audio("assets/audio/bg-music.mp3");
        bgAudio.loop = true;
        bgAudio.preload = "auto";
        bgAudio.volume = 0;
        // Dự phòng cho trình duyệt di động nếu thuộc tính loop không tự phát lại
        bgAudio.addEventListener("ended", function () {
          if (enabled && !pausedByVideo) {
            bgAudio.currentTime = 0;
            bgAudio.play().catch(function () {});
          }
        });
      }
      return bgAudio;
    }

    function fadeBgVolume(toVolume, durationMs, onDone) {
      const audio = getBgAudio();
      if (fadeTimer) {
        clearInterval(fadeTimer);
        fadeTimer = null;
      }
      const fromVolume = audio.volume;
      const steps = Math.max(1, Math.round((durationMs || 600) / 30));
      let step = 0;
      fadeTimer = setInterval(function () {
        step += 1;
        const ratio = Math.min(1, step / steps);
        audio.volume = Math.max(0, Math.min(1, fromVolume + (toVolume - fromVolume) * ratio));
        if (ratio >= 1) {
          clearInterval(fadeTimer);
          fadeTimer = null;
          if (typeof onDone === "function") onDone();
        }
      }, 30);
    }

    function startBgMusic() {
      if (!enabled || pausedByVideo) return;
      const audio = getBgAudio();
      audio.volume = 0.01;
      const p = audio.play();
      if (p && typeof p.then === "function") {
        p.then(function () {
          fadeBgVolume(TARGET_BG_VOLUME, 1100);
        }).catch(function () {});
      } else {
        fadeBgVolume(TARGET_BG_VOLUME, 1100);
      }
    }

    function stopBgMusic(immediate) {
      if (!bgAudio) return;
      if (immediate) {
        if (fadeTimer) {
          clearInterval(fadeTimer);
          fadeTimer = null;
        }
        bgAudio.pause();
        bgAudio.volume = 0;
        return;
      }
      fadeBgVolume(0, 420, function () {
        if (bgAudio && (!enabled || pausedByVideo)) {
          bgAudio.pause();
        }
      });
    }

    function ensureContext() {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(function () {});
      }
      if (!noiseBuffer && ctx) {
        const len = Math.floor(ctx.sampleRate * 0.5);
        noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i += 1) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      return ctx;
    }

    // Tổng hợp tiếng chuông pha lê / celesta thật với 4 hòa âm + tiếng chạm búa + ngân nhẹ
    function playCrystalBell(freq, durationSec, volume, delaySec) {
      const audioCtx = ensureContext();
      if (!audioCtx || !freq) return;
      const start = audioCtx.currentTime + (delaySec || 0);

      const master = audioCtx.createGain();
      master.gain.setValueAtTime(1, start);
      master.connect(audioCtx.destination);

      // Tạo echo ngân nhẹ 130ms cho cảm giác không gian phòng ấm áp
      const delay = audioCtx.createDelay();
      delay.delayTime.setValueAtTime(0.13, start);
      const echoGain = audioCtx.createGain();
      echoGain.gain.setValueAtTime(0.24, start);
      master.connect(delay);
      delay.connect(echoGain);
      echoGain.connect(audioCtx.destination);

      // 4 hòa âm tự nhiên của chuông kim loại / celesta
      const partials = [
        { ratio: 1.0, amp: 1.0, decay: durationSec },
        { ratio: 2.0, amp: 0.34, decay: durationSec * 0.65 },
        { ratio: 2.756, amp: 0.16, decay: durationSec * 0.42 },
        { ratio: 4.07, amp: 0.08, decay: durationSec * 0.28 },
      ];

      partials.forEach(function (p) {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * p.ratio, start);

        const peak = Math.max(0.0002, volume * p.amp);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(peak, start + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, start + p.decay);

        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + p.decay + 0.04);
      });

      // Tiếng búa chạm kim loại siêu nhẹ (12ms) giúp tiếng chuông nghe "thật" hẳn
      if (noiseBuffer) {
        const hit = audioCtx.createBufferSource();
        hit.buffer = noiseBuffer;
        const bp = audioCtx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(Math.min(7000, freq * 3.5), start);
        bp.Q.setValueAtTime(3.2, start);
        const ng = audioCtx.createGain();
        ng.gain.setValueAtTime(volume * 0.35, start);
        ng.gain.exponentialRampToValueAtTime(0.0001, start + 0.025);
        hit.connect(bp);
        bp.connect(ng);
        ng.connect(audioCtx.destination);
        hit.start(start);
        hit.stop(start + 0.03);
      }
    }

    // Nốt đệm trầm ấm cho hộp nhạc
    function playWarmBass(freq, durationSec, volume, delaySec) {
      const audioCtx = ensureContext();
      if (!audioCtx || !freq) return;
      const start = audioCtx.currentTime + (delaySec || 0);
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(volume, start + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + durationSec + 0.05);
    }

    // Tiếng chuông xe tuần lộc leng keng (Sleigh bells shimmer)
    function playSleighBells(delaySec, force) {
      if (pausedByVideo) return;
      if (!enabled && !force) return;
      const audioCtx = ensureContext();
      if (!audioCtx || !noiseBuffer) return;

      const base = audioCtx.currentTime + (delaySec || 0);
      [0, 0.09, 0.19, 0.31].forEach(function (offset, idx) {
        const t = base + offset;
        const src = audioCtx.createBufferSource();
        src.buffer = noiseBuffer;

        const filter = audioCtx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(5800 + idx * 450, t);
        filter.Q.setValueAtTime(4.5, t);

        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.055, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

        src.connect(filter);
        filter.connect(g);
        g.connect(audioCtx.destination);
        src.start(t);
        src.stop(t + 0.18);

        playCrystalBell(2637 + idx * 240, 0.22, 0.018, (delaySec || 0) + offset);
      });
    }

    // Tổng hợp tiếng cười "Ho! Ho! Ho!" trầm ấm của Ông Già Noel (Formant Synthesis)
    function playSynthesizedSantaLaugh() {
      const audioCtx = ensureContext();
      if (!audioCtx) return;

      // 3 nhịp "Hô — Hô — Hô!" với cao độ nam trầm giảm dần vui vẻ
      const syllables = [
        { offset: 0.0, f0Start: 146, f0End: 108, dur: 0.27, vol: 0.24 },
        { offset: 0.34, f0Start: 138, f0End: 98, dur: 0.29, vol: 0.26 },
        { offset: 0.7, f0Start: 130, f0End: 84, dur: 0.38, vol: 0.28 },
      ];

      // 3 tần số formant đặc trưng của nguyên âm "Ô" giọng nam trầm
      const formants = [
        { freq: 450, Q: 4.2, gain: 1.0 },
        { freq: 860, Q: 5.0, gain: 0.72 },
        { freq: 2350, Q: 6.5, gain: 0.24 },
      ];

      syllables.forEach(function (syl) {
        const t0 = audioCtx.currentTime + syl.offset;

        // 1. Tiếng hơi bật chữ "H" ở đầu mỗi nhịp cười
        if (noiseBuffer) {
          const breath = audioCtx.createBufferSource();
          breath.buffer = noiseBuffer;
          const hFilter = audioCtx.createBiquadFilter();
          hFilter.type = "bandpass";
          hFilter.frequency.setValueAtTime(920, t0);
          hFilter.Q.setValueAtTime(1.8, t0);
          const hGain = audioCtx.createGain();
          hGain.gain.setValueAtTime(0.0001, t0);
          hGain.gain.linearRampToValueAtTime(0.085, t0 + 0.025);
          hGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
          breath.connect(hFilter);
          hFilter.connect(hGain);
          hGain.connect(audioCtx.destination);
          breath.start(t0);
          breath.stop(t0 + 0.1);
        }

        // 2. Dây thanh quản (sawtooth trầm + rung nhẹ vibrato) đi qua 3 bộ lọc formant
        const voiceOsc = audioCtx.createOscillator();
        voiceOsc.type = "sawtooth";
        voiceOsc.frequency.setValueAtTime(syl.f0Start, t0 + 0.03);
        voiceOsc.frequency.exponentialRampToValueAtTime(syl.f0End, t0 + syl.dur);

        const vibrato = audioCtx.createOscillator();
        const vibGain = audioCtx.createGain();
        vibrato.frequency.setValueAtTime(5.5, t0);
        vibGain.gain.setValueAtTime(3.2, t0);
        vibrato.connect(vibGain);
        vibGain.connect(voiceOsc.frequency);

        const env = audioCtx.createGain();
        env.gain.setValueAtTime(0.0001, t0 + 0.02);
        env.gain.linearRampToValueAtTime(syl.vol, t0 + 0.075);
        env.gain.setValueAtTime(syl.vol * 0.85, t0 + syl.dur * 0.65);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + syl.dur + 0.05);

        // Lọc thông thấp nhẹ cho âm giọng ấm, không bị rè
        const warmth = audioCtx.createBiquadFilter();
        warmth.type = "lowpass";
        warmth.frequency.setValueAtTime(2800, t0);

        formants.forEach(function (f) {
          const bp = audioCtx.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.setValueAtTime(f.freq, t0);
          bp.Q.setValueAtTime(f.Q, t0);
          const fg = audioCtx.createGain();
          fg.gain.setValueAtTime(f.gain, t0);
          voiceOsc.connect(bp);
          bp.connect(fg);
          fg.connect(warmth);
        });

        warmth.connect(env);
        env.connect(audioCtx.destination);

        voiceOsc.start(t0 + 0.02);
        vibrato.start(t0 + 0.02);
        voiceOsc.stop(t0 + syl.dur + 0.07);
        vibrato.stop(t0 + syl.dur + 0.07);
      });

      // Kèm tiếng chuông xe tuần lộc leng keng ngay sau tiếng cười
      playSleighBells(0.18, true);
    }

    // Tiếng chuông pha lê trong trẻo khi bấm ảnh / nút
    function playSparkle() {
      if (!enabled || pausedByVideo) return;
      playCrystalBell(1318.51, 0.55, 0.038, 0);
      playCrystalBell(1567.98, 0.62, 0.032, 0.055);
      playCrystalBell(2093.0, 0.72, 0.024, 0.11);
    }

    // Chuỗi chuông phép thuật chạy lên khi cuộn thư mở ra kiểu Harry Potter
    function playMagicUnroll() {
      if (pausedByVideo) return;
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
      notes.forEach(function (f, i) {
        playCrystalBell(f, 0.72, 0.032, i * 0.09);
      });
    }

    // Nhạc Riser kịch tính 2.35s khi mở hộp quà (ưu tiên assets/audio/gift-riser.mp3, fallback Cinematic Riser Web Audio)
    function playSynthesizedRiser() {
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const dur = 2.32;

      // 1. Sub-bass & harmonic swell tăng dần đều, ấm áp không gắt
      const swellOsc = audioCtx.createOscillator();
      swellOsc.type = "sawtooth";
      swellOsc.frequency.setValueAtTime(65.41, now);
      swellOsc.frequency.exponentialRampToValueAtTime(146.83, now + dur);

      const swellFilter = audioCtx.createBiquadFilter();
      swellFilter.type = "lowpass";
      swellFilter.frequency.setValueAtTime(160, now);
      swellFilter.frequency.exponentialRampToValueAtTime(1400, now + dur);
      swellFilter.Q.setValueAtTime(2.2, now);

      const swellGain = audioCtx.createGain();
      swellGain.gain.setValueAtTime(0.001, now);
      swellGain.gain.exponentialRampToValueAtTime(0.085, now + dur * 0.92);
      swellGain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.08);

      swellOsc.connect(swellFilter);
      swellFilter.connect(swellGain);
      swellGain.connect(audioCtx.destination);
      swellOsc.start(now);
      swellOsc.stop(now + dur + 0.1);

      // 2. Luồng gió ánh sáng (Air Whoosh Riser) quét tần số tăng kịch tính
      if (noiseBuffer) {
        const whoosh = audioCtx.createBufferSource();
        whoosh.buffer = noiseBuffer;
        whoosh.loop = true;

        const bp = audioCtx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(320, now);
        bp.frequency.exponentialRampToValueAtTime(4800, now + dur);
        bp.Q.setValueAtTime(2.8, now);

        const wg = audioCtx.createGain();
        wg.gain.setValueAtTime(0.001, now);
        wg.gain.exponentialRampToValueAtTime(0.07, now + dur * 0.94);
        wg.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.06);

        whoosh.connect(bp);
        bp.connect(wg);
        wg.connect(audioCtx.destination);
        whoosh.start(now);
        whoosh.stop(now + dur + 0.08);
      }

      // 3. Chuỗi chuông pha lê tăng tốc về cao trào
      const steps = [
        [523.25, 0.2], [587.33, 0.62], [659.25, 0.98],
        [783.99, 1.3], [880.0, 1.56], [987.77, 1.78],
        [1046.5, 1.96], [1174.66, 2.12], [1318.5, 2.24],
      ];
      steps.forEach(function (pair, i) {
        playCrystalBell(pair[0], 0.36, 0.018 + i * 0.003, pair[1]);
      });
    }

    // Khởi tạo sẵn gift-riser.mp3 (đã cắt đoạn im lặng & chuẩn hóa âm lượng) để phát tức thì không trễ
    let preloadedRiser = null;
    function getRiserAudio() {
      if (!preloadedRiser) {
        preloadedRiser = new Audio("assets/audio/gift-riser.mp3");
        preloadedRiser.preload = "auto";
        preloadedRiser.volume = 0.88;
      }
      return preloadedRiser;
    }

    function playGiftTension() {
      if (pausedByVideo) return;
      if (enabled && bgAudio && !bgAudio.paused) {
        fadeBgVolume(0.06, 200);
      }
      try {
        const riserAudio = getRiserAudio();
        riserAudio.currentTime = 0;
        riserAudio.volume = 0.88;
        let fellBack = false;
        const fallback = function () {
          if (fellBack) return;
          fellBack = true;
          playSynthesizedRiser();
        };
        riserAudio.addEventListener("error", fallback, { once: true });
        const p = riserAudio.play();
        if (p && typeof p.catch === "function") {
          p.catch(fallback);
        }
      } catch (err) {
        playSynthesizedRiser();
      }
    }

    // Chùm chuông lễ hội tưng bừng khi cuộn tới Ngày tròn 5 tháng
    function playCelebrationFanfare(force) {
      if (pausedByVideo) return;
      if (!enabled && !force) return;
      const fanfare = [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0];
      fanfare.forEach(function (f, i) {
        playCrystalBell(f, 0.85, 0.042, i * 0.075);
      });
      playSleighBells(0.12, force);
    }

    // Phát tiếng cười Ông Già Noel thật (assets/audio/santa-laugh.mp3) với âm lượng cân bằng dịu tai
    let currentSantaAudio = null;

    function playSantaMagic(force) {
      if (pausedByVideo) return;
      if (!enabled && !force) return;
      try {
        if (currentSantaAudio) {
          currentSantaAudio.pause();
          currentSantaAudio.currentTime = 0;
        }
        const audio = new Audio("assets/audio/santa-laugh.mp3");
        audio.volume = 0.36;
        currentSantaAudio = audio;
        let fellBack = false;
        const fallback = function () {
          if (fellBack) return;
          fellBack = true;
          playSynthesizedSantaLaugh();
        };
        if (enabled && bgAudio && !bgAudio.paused) {
          fadeBgVolume(0.12, 180);
          const restoreBg = function () {
            if (enabled && !pausedByVideo) {
              fadeBgVolume(TARGET_BG_VOLUME, 700);
            }
          };
          audio.addEventListener("ended", restoreBg, { once: true });
          audio.addEventListener("error", restoreBg, { once: true });
        }
        audio.addEventListener("error", fallback, { once: true });
        const p = audio.play();
        if (p && typeof p.catch === "function") {
          p.catch(fallback);
        }
      } catch (err) {
        playSynthesizedSantaLaugh();
      }
    }

    // Phát tiếng cười / bi bô thật của bé Haha (assets/audio/haha-laugh.mp3)
    let currentHahaAudio = null;

    function playHahaLaugh(src, onStateChange) {
      if (pausedByVideo) return;
      const notify = function (isPlaying) {
        if (typeof onStateChange === "function") onStateChange(isPlaying);
      };

      if (currentHahaAudio && !currentHahaAudio.paused) {
        currentHahaAudio.pause();
        currentHahaAudio.currentTime = 0;
        notify(false);
        if (enabled && bgAudio && !bgAudio.paused) {
          fadeBgVolume(TARGET_BG_VOLUME, 500);
        }
        return;
      }

      const audioSrc = src || "assets/audio/haha-laugh.mp3";
      try {
        const audio = new Audio(audioSrc);
        audio.volume = 0.85;
        currentHahaAudio = audio;
        let endedOrFailed = false;

        const finish = function (isError) {
          if (endedOrFailed) return;
          endedOrFailed = true;
          notify(false);
          if (enabled && bgAudio && !bgAudio.paused) {
            fadeBgVolume(TARGET_BG_VOLUME, 600);
          }
          if (isError) {
            playCelebrationFanfare(true);
            magicToast.show(
              "Bố mẹ sắp thêm file tiếng cười của Haha (assets/audio/haha-laugh.mp3) nhé! ♥",
              3400
            );
          }
        };

        if (enabled && bgAudio && !bgAudio.paused) {
          fadeBgVolume(0.08, 180);
        }
        notify(true);
        audio.addEventListener("ended", function () {
          finish(false);
        }, { once: true });
        audio.addEventListener("error", function () {
          finish(true);
        }, { once: true });

        const p = audio.play();
        if (p && typeof p.catch === "function") {
          p.catch(function () {
            finish(true);
          });
        }
      } catch (err) {
        notify(false);
        playCelebrationFanfare(true);
      }
    }

    function syncButton() {
      const btn = document.getElementById("sound-toggle");
      if (!btn) return;
      btn.classList.toggle("is-playing", enabled);
      btn.setAttribute("aria-pressed", enabled ? "true" : "false");
      btn.setAttribute(
        "aria-label",
        enabled ? "Tắt âm thanh Giáng Sinh" : "Bật âm thanh Giáng Sinh"
      );
      const label = btn.querySelector(".sound-toggle-label");
      if (label) {
        label.textContent = enabled ? "Đang bật" : "Âm thanh";
      }
    }

    function toggle() {
      enabled = !enabled;
      syncButton();
      if (enabled) {
        ensureContext();
        playSleighBells(0, true);
        if (!pausedByVideo) {
          startBgMusic();
        }
        magicToast.show("Đã bật nhạc nền Giáng Sinh dịu nhẹ ✦", 2400);
      } else {
        stopBgMusic(false);
      }
    }

    function enableIfNeeded() {
      if (enabled) return;
      enabled = true;
      syncButton();
      ensureContext();
      if (!pausedByVideo) {
        startBgMusic();
      }
    }

    function pauseForVideo() {
      pausedByVideo = true;
      stopBgMusic(true);
    }

    function resumeAfterVideo() {
      pausedByVideo = false;
      if (enabled) {
        startBgMusic();
      }
    }

    function init() {
      const btn = document.getElementById("sound-toggle");
      if (!btn) return;
      btn.addEventListener("click", toggle);
      syncButton();
    }

    return {
      init: init,
      enableIfNeeded: enableIfNeeded,
      playSparkle: playSparkle,
      playMagicUnroll: playMagicUnroll,
      playGiftTension: playGiftTension,
      playSleighBells: playSleighBells,
      playCelebrationFanfare: playCelebrationFanfare,
      playSantaMagic: playSantaMagic,
      playHahaLaugh: playHahaLaugh,
      pauseForVideo: pauseForVideo,
      resumeAfterVideo: resumeAfterVideo,
    };
  })();

  /* --------------------------------------------------------------------------
     Hiệu ứng tuyết & sao vàng lấp lánh trên Canvas
     -------------------------------------------------------------------------- */
  const snowField = (function createSnowField() {
    let canvas = null;
    let ctx = null;
    let width = 0;
    let height = 0;
    let flakes = [];
    let extraFlakes = [];
    let flurryUntil = 0;
    let rafId = null;

    function resize() {
      if (!canvas) return;
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function makeFlake(randomY, isSparkleBoost) {
      const isGold = isSparkleBoost ? Math.random() < 0.62 : Math.random() < 0.36;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -12 - Math.random() * 60,
        r: isSparkleBoost ? 2.2 + Math.random() * 3.4 : 1.5 + Math.random() * 2.7,
        speedY: isSparkleBoost ? 1.1 + Math.random() * 1.4 : 0.28 + Math.random() * 0.56,
        drift: (Math.random() - 0.5) * (isSparkleBoost ? 0.9 : 0.35),
        phase: Math.random() * Math.PI * 2,
        alpha: isSparkleBoost ? 0.65 + Math.random() * 0.35 : isGold ? 0.28 + Math.random() * 0.32 : 0.44 + Math.random() * 0.42,
        isGold: isGold,
        isStar: isSparkleBoost && Math.random() < 0.45,
        life: isSparkleBoost ? 1 : 999,
      };
    }

    function drawStar(x, y, r, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * r * 1.9, Math.sin(a) * r * 1.9);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.55, Math.sin(a + Math.PI / 4) * r * 0.55);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function draw() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      const now = Date.now();
      const boost = now < flurryUntil ? 2.1 : 1;

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.phase += 0.014 * boost;
        f.y += f.speedY * boost;
        f.x += f.drift + Math.sin(f.phase) * 0.35;

        if (f.y > height + 12) {
          flakes[i] = makeFlake(false, false);
          continue;
        }
        if (f.x < -12) f.x = width + 10;
        if (f.x > width + 12) f.x = -10;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = f.isGold
          ? "rgba(218, 178, 96, " + f.alpha.toFixed(2) + ")"
          : "rgba(255, 253, 249, " + f.alpha.toFixed(2) + ")";
        ctx.fill();
      }

      // Tuyết lấp lánh tăng cường khi mừng Ngày tròn 5 tháng / Phép màu Giáng Sinh
      for (let j = extraFlakes.length - 1; j >= 0; j -= 1) {
        const s = extraFlakes[j];
        s.phase += 0.04;
        s.y += s.speedY;
        s.x += s.drift + Math.sin(s.phase) * 0.9;
        const twinkle = 0.55 + 0.45 * Math.sin(s.phase * 2.5);
        const alpha = Math.max(0, s.alpha * twinkle);
        const color = s.isGold
          ? "rgba(235, 198, 112, " + alpha.toFixed(2) + ")"
          : "rgba(255, 253, 249, " + alpha.toFixed(2) + ")";

        if (s.isStar) {
          drawStar(s.x, s.y, s.r, color);
        } else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        }

        if (s.y > height + 20) {
          extraFlakes.splice(j, 1);
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    function flurry(durationMs, burstCount) {
      if (prefersReducedMotion || !width) return;
      flurryUntil = Math.max(flurryUntil, Date.now() + (durationMs || 3200));
      const add = burstCount || 36;
      for (let i = 0; i < add; i += 1) {
        extraFlakes.push(makeFlake(false, true));
      }
    }

    function init() {
      if (prefersReducedMotion) return;
      canvas = document.getElementById("snow-canvas");
      if (!canvas) return;
      ctx = canvas.getContext("2d");
      if (!ctx) return;

      resize();
      const count = width < 640 ? 24 : 36;
      flakes = [];
      for (let i = 0; i < count; i += 1) {
        flakes.push(makeFlake(true, false));
      }

      window.addEventListener("resize", resize, { passive: true });
      if (!rafId) draw();
    }

    return { init: init, flurry: flurry };
  })();

  /* --------------------------------------------------------------------------
     Pháo giấy lễ hội 3D (Festive Confetti Cannons) trên Canvas riêng
     -------------------------------------------------------------------------- */
  const confettiField = (function createConfettiField() {
    let canvas = null;
    let ctx = null;
    let width = 0;
    let height = 0;
    let pieces = [];
    let rafId = null;

    const palette = [
      "#DFBA70", // Vàng champagne
      "#C69B4B", // Vàng đồng ép kim
      "#8E2933", // Đỏ rượu vang
      "#B83B47", // Đỏ tầm gửi
      "#1E4635", // Xanh thông rừng
      "#FFFDF9", // Trắng tuyết
      "#F3D6D8", // Hồng ánh kim
    ];

    function resize() {
      if (!canvas) return;
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnCannon(originX, originY, angleDeg, spreadDeg, count) {
      for (let i = 0; i < count; i += 1) {
        const angle =
          ((angleDeg + (Math.random() - 0.5) * spreadDeg) * Math.PI) / 180;
        const speed = 7.2 + Math.random() * 10.2;
        const isRibbon = Math.random() < 0.62;
        const sizeScale = 0.6 + Math.random() * 1.15;
        pieces.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          w: (isRibbon ? 5 + Math.random() * 5 : 6 + Math.random() * 5) * sizeScale,
          h: (isRibbon ? 10 + Math.random() * 9 : 6 + Math.random() * 5) * sizeScale,
          color: palette[Math.floor(Math.random() * palette.length)],
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.26,
          tilt: Math.random() * Math.PI * 2,
          vTilt: 0.08 + Math.random() * 0.14,
          gravity: 0.19 + Math.random() * 0.09,
          drag: 0.985,
          alpha: 1,
          shape: isRibbon ? "rect" : "star",
        });
      }
    }

    function tick() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      for (let i = pieces.length - 1; i >= 0; i -= 1) {
        const p = pieces[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        p.tilt += p.vTilt;

        if (p.y > height * 0.82) {
          p.alpha -= 0.025;
        }

        if (p.y > height + 30 || p.alpha <= 0.02) {
          pieces.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.tilt));
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;

        if (p.shape === "star") {
          ctx.beginPath();
          const r = p.w * 0.65;
          for (let k = 0; k < 4; k += 1) {
            const a = (k * Math.PI) / 2;
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            ctx.lineTo(
              Math.cos(a + Math.PI / 4) * r * 0.38,
              Math.sin(a + Math.PI / 4) * r * 0.38
            );
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }

      if (pieces.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
        ctx.clearRect(0, 0, width, height);
      }
    }

    function launchGrandCelebration() {
      if (prefersReducedMotion) return;
      if (!canvas) init();
      if (!ctx) return;
      resize();

      // Đợt 1: bắn từ 2 góc dưới trái & phải
      spawnCannon(width * 0.06, height * 0.92, -66, 34, 48);
      spawnCannon(width * 0.94, height * 0.92, -114, 34, 48);

      // Đợt 2 sau 320ms: bắn thêm từ giữa thấp cho hiệu ứng rực rỡ, tưng bừng
      setTimeout(function () {
        spawnCannon(width * 0.25, height * 0.96, -78, 38, 30);
        spawnCannon(width * 0.75, height * 0.96, -102, 38, 30);
        if (!rafId) tick();
      }, 320);

      if (!rafId) tick();
    }

    function launchAt(x, y, count) {
      if (prefersReducedMotion) return;
      if (!canvas) init();
      if (!ctx) return;
      resize();
      spawnCannon(x, y, -90, 140, count || 28);
      if (!rafId) tick();
    }

    function init() {
      if (prefersReducedMotion) return;
      canvas = document.getElementById("confetti-canvas");
      if (!canvas) return;
      ctx = canvas.getContext("2d");
      if (!ctx) return;
      resize();
      window.addEventListener("resize", resize, { passive: true });
    }

    return {
      init: init,
      launchGrandCelebration: launchGrandCelebration,
      launchAt: launchAt,
    };
  })();

  /* --------------------------------------------------------------------------
     Hiệu ứng tóe tuyết pha lê (click) & trái tim tuyết (double-click)
     -------------------------------------------------------------------------- */
  function spawnSnowBurst(x, y, count) {
    if (prefersReducedMotion) return;
    const layer = document.getElementById("fx-layer");
    if (!layer) return;

    const glyphs = ["❄", "✦", "✧", "·", "❅"];
    const colors = ["#DFBA70", "#C69B4B", "#FFFFFF", "#E8D5A8", "#8E2933"];
    const total = count || 16;

    for (let i = 0; i < total; i += 1) {
      const p = document.createElement("span");
      p.className = "fx-particle";
      p.textContent = glyphs[i % glyphs.length];
      p.style.color = colors[i % colors.length];
      // Kích thước đa dạng to nhỏ sinh động (9px - 26px)
      const sizeTier = i % 3 === 0 ? 18 + Math.random() * 9 : 9 + Math.random() * 10;
      p.style.fontSize = sizeTier.toFixed(0) + "px";
      p.style.opacity = "0";
      p.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) scale(0.3)";
      layer.appendChild(p);

      const angle = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.45;
      const dist = 36 + Math.random() * 62;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 14;
      const rot = (Math.random() - 0.5) * 180;
      const startTime = performance.now();
      const duration = 700 + Math.random() * 260;

      (function animate(now) {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 3);
        const curX = x + dx * ease;
        const curY = y + dy * ease + 20 * t * t;
        const opacity = 1 - t;
        const scale = 0.72 + 0.48 * (1 - t);
        p.style.transform =
          "translate3d(" +
          curX.toFixed(1) +
          "px," +
          curY.toFixed(1) +
          "px,0) rotate(" +
          (rot * ease).toFixed(1) +
          "deg) scale(" +
          scale.toFixed(2) +
          ")";
        p.style.opacity = opacity.toFixed(2);

        if (t < 1) {
          requestAnimationFrame(animate);
        } else {
          p.remove();
        }
      })(startTime);
    }
  }

  function spawnLoveBurst(x, y) {
    if (prefersReducedMotion) return;
    const layer = document.getElementById("fx-layer");
    if (!layer) return;

    const glyphs = ["♥", "❄", "✦", "♥", "✧"];
    const colors = ["#8E2933", "#C69B4B", "#DFBA70", "#B93F4A", "#FFFFFF"];

    for (let i = 0; i < 12; i += 1) {
      const p = document.createElement("span");
      p.className = "fx-heart";
      p.textContent = glyphs[i % glyphs.length];
      p.style.color = colors[i % colors.length];
      layer.appendChild(p);

      const dx = (Math.random() - 0.5) * 96;
      const dy = -(64 + Math.random() * 82);
      const startTime = performance.now();
      const duration = 920 + Math.random() * 340;

      (function animate(now) {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 2);
        const curX = x + dx * ease;
        const curY = y + dy * ease;
        p.style.transform =
          "translate3d(" +
          curX.toFixed(1) +
          "px," +
          curY.toFixed(1) +
          "px,0) scale(" +
          (0.85 + 0.42 * Math.sin(t * Math.PI)).toFixed(2) +
          ")";
        p.style.opacity = (1 - t).toFixed(2);

        if (t < 1) {
          requestAnimationFrame(animate);
        } else {
          p.remove();
        }
      })(startTime);
    }
  }

  function spawnSparkleHeartBurst(x, y) {
    if (prefersReducedMotion) return;
    const layer = document.getElementById("fx-layer");
    if (!layer) return;

    // SVG trái tim đỏ mọng có vệt sáng hồng phấn & 4 ngôi sao vàng cam lấp lánh (theo mẫu heart-with-sparks)
    const heartSvg =
      '<svg viewBox="0 0 120 112" width="100%" height="100%" fill="none" aria-hidden="true">' +
      '<path d="M60 98 C56 96 14 70 14 40 C14 23 27 12 42 12 C51 12 57 17 60 25 C63 17 69 12 78 12 C93 12 106 23 106 40 C106 70 64 96 60 98 Z" fill="#E53935"/>' +
      '<path d="M78 12 C93 12 106 23 106 40 C106 70 64 96 60 98 C58 97 38 84 26 68 C44 78 68 75 81 55 C90 41 85 21 74 13 C75.3 12.4 76.6 12 78 12 Z" fill="#C92A2A"/>' +
      '<path d="M25 46 C23 33 30 22 41 21 C47 20.5 51 24.5 49 28.5 C47.5 31.5 42 29.5 37 31.5 C31 34 28 41 27.5 46.5 C27.2 49 25.3 48.5 25 46 Z" fill="#F8A5A5"/>' +
      '<path d="M14 14 L15.8 18.2 L20 20 L15.8 21.8 L14 26 L12.2 21.8 L8 20 L12.2 18.2 Z" fill="#F59F00"/>' +
      '<path d="M104 8 L106.2 13.8 L112 16 L106.2 18.2 L104 24 L101.8 18.2 L96 16 L101.8 13.8 Z" fill="#F59F00"/>' +
      '<path d="M111 26 L112.4 29.6 L116 31 L112.4 32.4 L111 36 L109.6 32.4 L106 31 L109.6 29.6 Z" fill="#F59F00"/>' +
      '<path d="M22 92 L23.6 96.4 L28 98 L23.6 99.6 L22 104 L20.4 99.6 L16 98 L20.4 96.4 Z" fill="#F59F00"/>' +
      "</svg>";

    for (let i = 0; i < 9; i += 1) {
      const node = document.createElement("span");
      node.className = "fx-sparkle-heart";
      // Đa dạng kích thước trái tim từ bé xinh (18px) đến to nổi bật (52px)
      const size = i % 3 === 0 ? 38 + Math.random() * 15 : 18 + Math.random() * 18;
      node.style.width = size.toFixed(0) + "px";
      node.style.height = (size * 0.94).toFixed(0) + "px";
      node.style.opacity = "0";
      node.style.transform =
        "translate3d(" +
        (x - size / 2).toFixed(1) +
        "px," +
        (y - size / 2).toFixed(1) +
        "px,0) scale(0.35)";
      node.innerHTML = heartSvg;
      layer.appendChild(node);

      const dx = (Math.random() - 0.5) * 140;
      const dy = -(75 + Math.random() * 115);
      const rot = (Math.random() - 0.5) * 36;
      const startTime = performance.now() + i * 35;
      const duration = 980 + Math.random() * 420;

      (function animate(now) {
        if (now < startTime) {
          requestAnimationFrame(animate);
          return;
        }
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 2.4);
        const sway = Math.sin(t * Math.PI * 2.2) * 10;
        const curX = x - size / 2 + dx * ease + sway;
        const curY = y - size / 2 + dy * ease;
        const scale = t < 0.25 ? 0.4 + (t / 0.25) * 0.75 : 1.15 - (t - 0.25) * 0.35;
        const opacity = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;

        node.style.transform =
          "translate3d(" +
          curX.toFixed(1) +
          "px," +
          curY.toFixed(1) +
          "px,0) rotate(" +
          (rot * ease).toFixed(1) +
          "deg) scale(" +
          scale.toFixed(2) +
          ")";
        node.style.opacity = opacity.toFixed(2);

        if (t < 1) {
          requestAnimationFrame(animate);
        } else {
          node.remove();
        }
      })(performance.now());
    }
  }

  /* --------------------------------------------------------------------------
     Bộ Sticker tròn cắt mặt bé Haha đa biểu cảm từ ảnh thật của bé
     -------------------------------------------------------------------------- */
  const hahaStickers = (function createHahaStickers() {
    let urls = [];
    let cursor = 0;

    function buildFromConfig() {
      if (typeof CONFIG === "undefined" || !CONFIG) return;
      const sources = [];
      if (CONFIG.months && Array.isArray(CONFIG.months)) {
        CONFIG.months.forEach(function (m) {
          const folder = m.folder || "";
          (m.photos || []).forEach(function (p) {
            const file = typeof p === "string" ? p : p && p.file;
            if (file) {
              const u = folder + String(file).trim();
              if (sources.indexOf(u) === -1) sources.push(u);
            }
          });
        });
      }
      if (CONFIG.baby && CONFIG.baby.coverPhoto) {
        sources.push(CONFIG.baby.coverPhoto);
      }

      sources.forEach(function (src) {
        const img = new Image();
        img.decoding = "async";
        img.onload = function () {
          try {
            const w = img.naturalWidth || img.width;
            const h = img.naturalHeight || img.height;
            // Cắt cận trung tâm hơi lệch trên (22%) lấy trọn khuôn mặt biểu cảm của Haha
            const side = Math.min(w, h) * 0.78;
            const sx = (w - side) / 2;
            const sy = Math.max(0, (h - side) * 0.22);
            const canvas = document.createElement("canvas");
            canvas.width = 160;
            canvas.height = 160;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, sx, sy, side, side, 0, 0, 160, 160);
            urls.push(canvas.toDataURL("image/jpeg", 0.88));
          } catch (e) {
            urls.push(src);
          }
        };
        img.src = src;
      });
    }

    function spawnBurst(x, y, count) {
      if (prefersReducedMotion || !urls.length) return;
      const layer = document.getElementById("fx-layer");
      if (!layer) return;

      const total = count || 4;
      for (let i = 0; i < total; i += 1) {
        const src = urls[(cursor + i) % urls.length];
        const node = document.createElement("span");
        node.className = "fx-haha-sticker";
        // Kích thước sticker đa dạng từ nhỏ xinh (40px) đến to nổi bật (68px)
        const size = i === 0 ? 58 + Math.random() * 12 : 38 + Math.random() * 20;
        node.style.width = size.toFixed(0) + "px";
        node.style.height = size.toFixed(0) + "px";
        node.style.opacity = "0";
        node.style.transform =
          "translate3d(" +
          (x - size / 2).toFixed(1) +
          "px," +
          (y - size / 2).toFixed(1) +
          "px,0) scale(0.3)";

        const im = document.createElement("img");
        im.src = src;
        im.alt = "";
        node.appendChild(im);
        layer.appendChild(node);

        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
        const dist = 95 + Math.random() * 95;
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist - 20;
        const rot = (Math.random() - 0.5) * 34;
        const startTime = performance.now() + i * 55;
        const duration = 1150 + Math.random() * 380;

        (function animate(now) {
          if (now < startTime) {
            requestAnimationFrame(animate);
            return;
          }
          const t = Math.min(1, (now - startTime) / duration);
          const ease = 1 - Math.pow(1 - t, 2.5);
          const curX = x - size / 2 + dx * ease;
          const curY = y - size / 2 + dy * ease + 26 * t * t;
          const scale = t < 0.22 ? 0.35 + (t / 0.22) * 0.8 : 1.15 - (t - 0.22) * 0.25;
          const opacity = t > 0.74 ? Math.max(0, 1 - (t - 0.74) / 0.26) : 1;

          node.style.transform =
            "translate3d(" +
            curX.toFixed(1) +
            "px," +
            curY.toFixed(1) +
            "px,0) rotate(" +
            (rot * ease).toFixed(1) +
            "deg) scale(" +
            scale.toFixed(2) +
            ")";
          node.style.opacity = opacity.toFixed(2);

          if (t < 1) {
            requestAnimationFrame(animate);
          } else {
            node.remove();
          }
        })(performance.now());
      }
      cursor = (cursor + total) % urls.length;
    }

    return { init: buildFromConfig, spawnBurst: spawnBurst };
  })();

  /* --------------------------------------------------------------------------
     Sân khấu điện ảnh mở Hộp quà bí mật ngày 11.12 (tối màn hình -> rung 2.4s -> bung nổ!)
     -------------------------------------------------------------------------- */
  function playGiftCinemaReveal(onRevealComplete) {
    const overlay = document.getElementById("gift-cinema");
    const caption = document.getElementById("gift-cinema-caption");
    if (!overlay || prefersReducedMotion) {
      if (typeof onRevealComplete === "function") onRevealComplete();
      return;
    }

    overlay.hidden = false;
    overlay.classList.remove("is-active", "is-shaking", "is-bursting", "is-fading-out");
    if (caption) caption.textContent = "Món quà đặc biệt sắp mở ra...";
    document.body.classList.add("no-scroll");

    requestAnimationFrame(function () {
      overlay.classList.add("is-active", "is-shaking");
    });

    festiveAudio.playGiftTension();

    // Các tia sáng vàng rò rỉ ra từ hộp quà lúc đang rung mạnh dần
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    setTimeout(function () {
      spawnSnowBurst(cx, cy - 10, 10);
      if (caption) caption.textContent = "Chuẩn bị nhé... ✦";
    }, 950);
    setTimeout(function () {
      spawnSnowBurst(cx, cy - 14, 16);
      if (caption) caption.textContent = "3... 2... 1...!";
    }, 1750);

    // Đúng 2.35s: BÙM! Bung nắp hộp quà + pháo giấy + sticker Haha + tiếng cười Ông Già Noel!
    setTimeout(function () {
      overlay.classList.remove("is-shaking");
      overlay.classList.add("is-bursting");
      if (caption) caption.textContent = "✦ Chúc mừng Haha tròn 5 tháng tuổi! ✦";

      spawnSnowBurst(cx, cy, 34);
      spawnSparkleHeartBurst(cx, cy);
      hahaStickers.spawnBurst(cx, cy, 5);
      confettiField.launchGrandCelebration();
      snowField.flurry(5000, 64);
      festiveAudio.playCelebrationFanfare(true);
      festiveAudio.playSantaMagic(true);

      if (typeof onRevealComplete === "function") onRevealComplete();
    }, 2350);

    // Tan mượt sân khấu tối trở về trang chính đã sổ bộ ảnh đặc biệt
    setTimeout(function () {
      overlay.classList.add("is-fading-out");
      document.body.classList.remove("no-scroll");
      setTimeout(function () {
        overlay.hidden = true;
        overlay.classList.remove("is-active", "is-bursting", "is-fading-out");
      }, 460);
    }, 3450);
  }

  let openLetterEnvelopeFn = null;

  function triggerChristmasMagic(x, y) {
    const cx = typeof x === "number" ? x : window.innerWidth / 2;
    const cy = typeof y === "number" ? y : window.innerHeight / 3;
    spawnSnowBurst(cx, cy, 24);
    confettiField.launchAt(cx, cy, 28);
    snowField.flurry(3500, 38);
    // Phát ngay tiếng cười "Ho! Ho! Ho!" của Ông Già Noel khi người dùng chủ động kích hoạt
    festiveAudio.playSantaMagic(true);
    magicToast.show("Ho Ho Ho! Chúc Haha mùa Giáng Sinh đầu tiên thật ấm áp ✦", 3600);
  }

  function triggerFiveMonthsCelebration(forceSound) {
    snowField.flurry(4800, 56);
    confettiField.launchGrandCelebration();
    festiveAudio.playCelebrationFanfare(Boolean(forceSound));
    magicToast.show("✦ Chúc mừng Haha tròn 5 tháng tuổi · 11.12.2026 ✦", 4200);
  }

  function getEventCoords(event, fallbackEl) {
    if (event && typeof event.clientX === "number" && (event.clientX || event.clientY)) {
      return { x: event.clientX, y: event.clientY };
    }
    if (fallbackEl && typeof fallbackEl.getBoundingClientRect === "function") {
      const r = fallbackEl.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  }

  /* --------------------------------------------------------------------------
     Màn chào sân: Video tuyết rơi Giáng Sinh chuyển mượt sang trang web
     -------------------------------------------------------------------------- */
  function initSnowIntro() {
    const overlay = document.getElementById("snow-intro");
    const video = document.getElementById("intro-video");
    if (!overlay) return;

    if (prefersReducedMotion || !video) {
      overlay.hidden = true;
      return;
    }

    let clearing = false;
    let finished = false;
    let fallbackTimer = null;

    function startClear() {
      if (clearing || finished) return;
      clearing = true;
      overlay.classList.add("is-clearing");
      setTimeout(function () {
        if (finished) return;
        finished = true;
        try {
          video.pause();
        } catch (e) {}
        overlay.classList.add("is-done");
        overlay.hidden = true;
      }, 1680);
    }

    // Rút ngắn thời lượng rõ xuống 0.95s rồi kéo dài pha mờ blur tan mượt 1.65s sang trang web
    video.addEventListener("timeupdate", function () {
      if (!clearing && video.currentTime >= 0.95) {
        startClear();
      }
    });

    video.addEventListener("ended", startClear);
    video.addEventListener("error", startClear);

    // Chạm màn hình bất kỳ lúc nào để lướt vào trang ngay
    overlay.addEventListener("click", startClear);

    // Dự phòng an toàn nếu trình duyệt không hỗ trợ autoplay
    fallbackTimer = setTimeout(startClear, 1800);

    video.muted = true;
    const p = video.play();
    if (p && typeof p.catch === "function") {
      p.catch(function () {
        clearTimeout(fallbackTimer);
        setTimeout(startClear, 900);
      });
    }
  }

  /* --------------------------------------------------------------------------
     Nhấn đúp vào bất kỳ khoảng không gian nào trên trang (trừ ảnh, nút, video)
     Hỗ trợ cả chuột (dblclick) lẫn chạm đúp trên điện thoại (double-tap)
     -------------------------------------------------------------------------- */
  function initGlobalDoubleClickMagic() {
    const excludedSelector =
      "img, button, a, video, input, textarea, select, .polaroid-card, .hero-photo-box, .closing-photo-wrap, .lightbox, .sound-toggle, .puzzle-board, .puzzle-tile, .gift-cinema, .comment-box, .carousel-controls, .chapter-contribute, .snow-intro";

    let lastTriggerAt = 0;
    let lastClickTime = 0;
    let lastClickX = 0;
    let lastClickY = 0;

    function isExcluded(target) {
      return !target || typeof target.closest !== "function" || Boolean(target.closest(excludedSelector));
    }

    function handleMagicTrigger(target, x, y) {
      if (isExcluded(target)) return;
      const now = Date.now();
      if (now - lastTriggerAt < 550) return;
      lastTriggerAt = now;
      triggerChristmasMagic(x, y);
    }

    // 1. Bắt sự kiện dblclick chuẩn trên máy tính
    document.addEventListener("dblclick", function (event) {
      handleMagicTrigger(event.target, event.clientX, event.clientY);
    });

    // 2. Bắt 2 cú nhấn/chạm liên tiếp trong 420ms (nhạy cả chuột di nhẹ & màn hình cảm ứng)
    document.addEventListener("click", function (event) {
      if (isExcluded(event.target)) {
        lastClickTime = 0;
        return;
      }
      const now = Date.now();
      const dt = now - lastClickTime;
      const dist = Math.hypot(event.clientX - lastClickX, event.clientY - lastClickY);

      if (dt > 40 && dt < 420 && dist < 48) {
        lastClickTime = 0;
        handleMagicTrigger(event.target, event.clientX, event.clientY);
      } else {
        lastClickTime = now;
        lastClickX = event.clientX;
        lastClickY = event.clientY;
      }
    });
  }

  /* --------------------------------------------------------------------------
     Thanh tiến trình cuộn trang ánh vàng
     -------------------------------------------------------------------------- */
  function initScrollProgress() {
    const bar = document.getElementById("scroll-progress-bar");
    if (!bar) return;

    let ticking = false;
    function update() {
      ticking = false;
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.max(0, Math.min(100, (scrollTop / maxScroll) * 100));
      bar.style.width = pct.toFixed(2) + "%";
    }

    window.addEventListener(
      "scroll",
      function () {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  /* --------------------------------------------------------------------------
     Cập nhật thẻ meta từ CONFIG.meta
     -------------------------------------------------------------------------- */
  function applyMeta(meta) {
    if (!meta) return;
    if (meta.pageTitle) document.title = meta.pageTitle;

    const map = [
      ['meta[property="og:title"]', meta.ogTitle],
      ['meta[property="og:description"]', meta.ogDescription],
      ['meta[property="og:image"]', meta.ogImage],
    ];
    map.forEach(function (pair) {
      const tag = document.querySelector(pair[0]);
      if (tag && pair[1]) tag.setAttribute("content", pair[1]);
    });
  }

  /* --------------------------------------------------------------------------
     Hộp xem ảnh lớn (Lightbox) — kèm ô thoại vui của bé Haha ở góc dưới trái
     -------------------------------------------------------------------------- */
  const lightbox = (function createLightbox() {
    const root = document.getElementById("lightbox");
    const imgEl = document.getElementById("lightbox-img");
    const captionEl = document.getElementById("lightbox-caption");
    const counterEl = document.getElementById("lightbox-counter");
    const speechBox = document.getElementById("lightbox-speech");
    const speechText = document.getElementById("lightbox-speech-text");
    const closeBtn = document.getElementById("lightbox-close");
    const prevBtn = document.getElementById("lightbox-prev");
    const nextBtn = document.getElementById("lightbox-next");
    const stage = document.getElementById("lightbox-stage");

    // Kho câu thoại tự giới thiệu & nói vui không giới hạn của bé Haha
    const hahaQuotes = [
      "“Chào ông bà ạ, con là Haha đây! Hôm nay con ngoan lắm luôn!”",
      "“Cô chú nhìn hai cái má bánh bao của con có cưng hông nè~”",
      "“Bức này con đang tạo dáng mẫu nhí cho bố mẹ chụp đó ạ!”",
      "“Hehe, ai đang ngắm ảnh con mà cười tủm tỉm thế kia?”",
      "“Con là Phạm Nhật Duy, tên ở nhà là Haha — chuyên phát năng lượng tích cực!”",
      "“Ông bà ơi, con lớn thêm một xíu rồi nè, sắp biết nói chuyện rồi đó!”",
      "“Mùa Giáng Sinh đầu tiên của con ấm áp nhất trên đời luôn ạ!”",
      "“Tấm này con đang hóng chuyện cả nhà mình đó, ai gọi con đấy?”",
      "“Con xin gửi một nụ cười tít mắt tới tất cả mọi người nhé!”",
      "“Bố mẹ bảo nhìn ảnh này của con là hết mệt liền luôn đó ạ!”",
      "“Chào cả nhà! Con ăn ngoan, ngủ ngoan để mau lớn đi chơi Tết nha!”",
      "“Ui, máy ảnh đâu rồi, để con cười thêm một cái thật tươi nào!”",
      "“Ông già Noel ơi, năm nay con ngoan lắm, tặng con thêm thật nhiều cái thơm nha!”",
      "“Ai lướt qua tấm này nhớ gửi cho con một cái thơm má nhé ạ!”",
      "“Con đang suy nghĩ xem lát nữa nên cười hay nên bi bô gọi bố mẹ đây~”",
      "“Cảm ơn ông bà và cô chú đã lưu giữ thật nhiều kỷ niệm đẹp cho Haha!”",
    ];
    let lastQuoteIdx = -1;

    let items = [];
    let currentIndex = 0;
    let lastTrigger = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let touchEndX = 0;
    let touchEndY = 0;

    function pickQuote(item) {
      if (item && item.speech) return item.speech;
      let idx = Math.floor(Math.random() * hahaQuotes.length);
      if (idx === lastQuoteIdx) idx = (idx + 1) % hahaQuotes.length;
      lastQuoteIdx = idx;
      return hahaQuotes[idx];
    }

    function updateView() {
      if (!items.length) return;
      const item = items[currentIndex];
      imgEl.src = item.src;
      imgEl.alt = item.caption || "Ảnh kỷ niệm của Haha";
      captionEl.textContent = item.caption || "";
      counterEl.textContent =
        items.length > 1 ? currentIndex + 1 + " / " + items.length : "";

      if (speechBox && speechText) {
        speechText.textContent = pickQuote(item);
        speechBox.hidden = false;
        // Reset animation nhẹ mỗi khi chuyển ảnh
        speechBox.style.animation = "none";
        void speechBox.offsetWidth;
        speechBox.style.animation = "";
      }

      const hideNav = items.length <= 1;
      prevBtn.hidden = hideNav;
      nextBtn.hidden = hideNav;
    }

    function open(galleryItems, startIndex, triggerEl) {
      if (!galleryItems || !galleryItems.length) return;
      items = galleryItems;
      currentIndex = Math.max(0, Math.min(startIndex || 0, items.length - 1));
      lastTrigger = triggerEl || document.activeElement;

      updateView();
      root.hidden = false;
      document.body.classList.add("no-scroll");
      closeBtn.focus();
    }

    function close() {
      if (root.hidden) return;
      root.hidden = true;
      document.body.classList.remove("no-scroll");
      imgEl.removeAttribute("src");
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
      }
    }

    function step(delta) {
      if (items.length <= 1) return;
      currentIndex = (currentIndex + delta + items.length) % items.length;
      updateView();
      festiveAudio.playSparkle();
    }

    imgEl.addEventListener("dblclick", function (event) {
      const pos = getEventCoords(event, imgEl);
      spawnSparkleHeartBurst(pos.x, pos.y);
      hahaStickers.spawnBurst(pos.x, pos.y, 3);
      festiveAudio.playSparkle();
      magicToast.show("Gửi một nụ hôn Giáng Sinh tới Haha! ♥", 2200);
    });

    closeBtn.addEventListener("click", close);
    prevBtn.addEventListener("click", function () {
      step(-1);
    });
    nextBtn.addEventListener("click", function () {
      step(1);
    });

    root.addEventListener("click", function (event) {
      if (
        event.target === root ||
        event.target.classList.contains("lightbox-dialog") ||
        event.target === stage ||
        event.target.hasAttribute("data-lightbox-close")
      ) {
        close();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (root.hidden) return;
      if (event.key === "Escape") close();
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    });

    stage.addEventListener(
      "touchstart",
      function (event) {
        if (event.changedTouches && event.changedTouches.length) {
          touchStartX = event.changedTouches[0].clientX;
          touchStartY = event.changedTouches[0].clientY;
        }
      },
      { passive: true }
    );

    stage.addEventListener(
      "touchend",
      function (event) {
        if (event.changedTouches && event.changedTouches.length) {
          touchEndX = event.changedTouches[0].clientX;
          touchEndY = event.changedTouches[0].clientY;
          const diffX = touchEndX - touchStartX;
          const diffY = touchEndY - touchStartY;

          if (diffY > 70 && Math.abs(diffY) > Math.abs(diffX)) {
            close();
            return;
          }
          if (Math.abs(diffX) > 45 && Math.abs(diffX) > Math.abs(diffY)) {
            step(diffX < 0 ? 1 : -1);
          }
        }
      },
      { passive: true }
    );

    return { open: open, close: close };
  })();

  function computeDaysTogether(birthDateStr) {
    if (!birthDateStr) return null;
    const parts = String(birthDateStr).trim().split(/[\/.-]/);
    if (parts.length !== 3) return null;
    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const year = parseInt(parts[2], 10);
    if (!day || !month || !year) return null;
    const birth = new Date(year, month - 1, day);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.floor((today.getTime() - birth.getTime()) / 86400000);
    return diff >= 0 ? diff : null;
  }

  /* --------------------------------------------------------------------------
     1. Dựng Bìa thư (Hero)
     -------------------------------------------------------------------------- */
  function renderHero(baby) {
    const container = document.getElementById("hero");
    if (!container || !baby) return;

    const lights = el("div", "hero-lights");
    lights.setAttribute("aria-hidden", "true");
    lights.innerHTML =
      '<svg viewBox="0 0 1200 86" preserveAspectRatio="none" fill="none">' +
      '<path d="M0 12 Q 150 62, 300 24 T 600 28 T 900 24 T 1200 14" stroke="#C69B4B" stroke-opacity="0.55" stroke-width="1.5"/>' +
      '<circle class="hero-bulb" cx="110" cy="36" r="5" fill="#F2D184"/>' +
      '<circle class="hero-bulb" cx="245" cy="32" r="4.2" fill="#FFF3D1"/>' +
      '<circle class="hero-bulb" cx="415" cy="44" r="5.2" fill="#E6BC63"/>' +
      '<circle class="hero-bulb" cx="590" cy="30" r="4.6" fill="#FFF3D1"/>' +
      '<circle class="hero-bulb" cx="765" cy="46" r="5" fill="#F2D184"/>' +
      '<circle class="hero-bulb" cx="935" cy="26" r="4.4" fill="#FFF3D1"/>' +
      '<circle class="hero-bulb" cx="1090" cy="32" r="5" fill="#E6BC63"/>' +
      "</svg>";
    container.appendChild(lights);

    const magicStar = createHeroDeco(
      '<svg viewBox="0 0 64 64" fill="none"><path d="M32 6l5.2 18.8L56 30l-18.8 5.2L32 54l-5.2-18.8L8 30l18.8-5.2L32 6Z" fill="#DFBA70" stroke="#C69B4B" stroke-width="1.2"/></svg>',
      "hero-deco-star-right"
    );
    magicStar.setAttribute("title", "Bấm để nhận phép màu Giáng Sinh");
    magicStar.addEventListener("click", function (event) {
      const pos = getEventCoords(event, magicStar);
      triggerChristmasMagic(pos.x, pos.y);
    });
    container.appendChild(magicStar);

    const inner = el("div", "hero-inner");

    inner.appendChild(
      el("p", "hero-kicker hero-fade", "✦ Mùa Giáng Sinh đầu tiên của con ✦")
    );
    inner.appendChild(el("h1", "hero-name hero-fade", baby.nickname));

    if (baby.fullName) {
      const fullLine = baby.birthDate
        ? baby.fullName + " · Sinh ngày " + baby.birthDate
        : baby.fullName;
      inner.appendChild(
        el("p", "hero-fullname hero-fade hero-fade-delay-1", fullLine)
      );
    }

    if (baby.milestoneLine) {
      inner.appendChild(
        el("p", "hero-milestone hero-fade hero-fade-delay-1", baby.milestoneLine)
      );
    }

    const daysTogether = computeDaysTogether(baby.birthDate);
    if (daysTogether !== null) {
      inner.appendChild(
        el(
          "div",
          "hero-day-counter hero-fade hero-fade-delay-1",
          "✦ " + daysTogether + " ngày ngập tràn tiếng cười bên cả nhà ✦"
        )
      );
    }

    const frame = el("div", "hero-photo-frame hero-fade hero-fade-delay-2");
    const photoBox = el("div", "hero-photo-box");

    if (baby.coverPhoto) {
      const img = document.createElement("img");
      img.src = baby.coverPhoto;
      img.alt = baby.coverCaption || "Ảnh bìa của " + baby.nickname;
      img.width = 800;
      img.height = 1000;
      img.decoding = "async";
      img.addEventListener("error", function () {
        photoBox.innerHTML = "";
        photoBox.appendChild(
          createPlaceholderCard(
            "Ảnh sắp được thêm",
            "Ảnh bìa đẹp nhất của " + baby.nickname + " sẽ xuất hiện tại đây."
          )
        );
      });
      img.style.cursor = "pointer";
      img.addEventListener("click", function (event) {
        const pos = getEventCoords(event, img);
        spawnSnowBurst(pos.x, pos.y, 16);
        festiveAudio.playSparkle();
        lightbox.open(
          [{ src: baby.coverPhoto, caption: baby.coverCaption || baby.nickname }],
          0,
          img
        );
      });
      photoBox.appendChild(img);
    } else {
      photoBox.appendChild(
        createPlaceholderCard(
          "Ảnh sắp được thêm",
          "Ảnh bìa đẹp nhất của " + baby.nickname + " sẽ xuất hiện tại đây."
        )
      );
    }

    frame.appendChild(photoBox);
    if (baby.coverCaption) {
      frame.appendChild(el("p", "hero-photo-caption", baby.coverCaption));
    }
    inner.appendChild(frame);

    // Nút nhỏ xinh "Nghe tiếng Haha cười"
    const laughBtn = el("button", "hero-laugh-btn hero-fade hero-fade-delay-3");
    laughBtn.type = "button";
    const waves = el("span", "hero-laugh-waves");
    waves.setAttribute("aria-hidden", "true");
    waves.appendChild(el("i", ""));
    waves.appendChild(el("i", ""));
    waves.appendChild(el("i", ""));
    const laughLabel = el(
      "span",
      "",
      baby.laughButtonText || "Nghe tiếng Haha cười"
    );
    laughBtn.appendChild(waves);
    laughBtn.appendChild(laughLabel);

    laughBtn.addEventListener("click", function (event) {
      const pos = getEventCoords(event, laughBtn);
      spawnSparkleHeartBurst(pos.x, pos.y);
      hahaStickers.spawnBurst(pos.x, pos.y, 3);
      festiveAudio.playHahaLaugh(baby.laughAudio, function (isPlaying) {
        laughBtn.classList.toggle("is-playing", isPlaying);
        laughLabel.textContent = isPlaying
          ? "Đang phát tiếng Haha..."
          : baby.laughButtonText || "Nghe tiếng Haha cười";
      });
    });
    inner.appendChild(laughBtn);

    container.appendChild(inner);
  }

  /* --------------------------------------------------------------------------
     2. Dựng Lá thư — Phong bì đóng kín, bấm "Mở lá thư" mới lật mở 3D
     -------------------------------------------------------------------------- */
  function renderLetter(letter) {
    const section = document.getElementById("letter");
    if (!section || !letter) return;

    const wrap = el("div", "container");
    const stage = el("div", "letter-stage reveal");

    // Phong bì đóng kín ban đầu
    const envelope = el("div", "letter-envelope");
    envelope.setAttribute("role", "button");
    envelope.setAttribute("tabindex", "0");
    envelope.setAttribute("aria-label", "Chạm để mở lá thư gửi Haha");
    envelope.appendChild(el("div", "letter-envelope-flap"));
    envelope.appendChild(el("div", "envelope-seal", "11.12"));
    envelope.appendChild(
      el("p", "envelope-title", letter.greeting || "Gửi Haha thương yêu")
    );
    envelope.appendChild(el("span", "envelope-cta", "✦ Chạm để mở lá thư ✦"));

    // Nội dung tờ thư (chỉ lật ra sau khi mở phong bì) + luồng ánh sáng phép thuật
    const card = el("article", "letter-card");
    card.hidden = true;
    const magicBeam = el("div", "letter-magic-beam");
    magicBeam.setAttribute("aria-hidden", "true");
    card.appendChild(magicBeam);

    const stamp = el("button", "letter-stamp", "11.12");
    stamp.type = "button";
    stamp.setAttribute("aria-label", "Con dấu sáp 11.12 — bấm để gọi phép màu Giáng Sinh");
    stamp.setAttribute("title", "Bấm để gọi Ông Già Noel");
    stamp.addEventListener("click", function (event) {
      const pos = getEventCoords(event, stamp);
      triggerChristmasMagic(pos.x, pos.y);
    });
    card.appendChild(stamp);

    if (letter.greeting) {
      const greetEl = el("p", "letter-greeting ink-line", letter.greeting);
      greetEl.style.setProperty("--ink-delay", "0.22s");
      card.appendChild(greetEl);
    }

    const body = el("div", "letter-body");
    let inkStep = 0;
    (letter.paragraphs || []).forEach(function (para) {
      const pEl = el("p", "");
      // Tách từng câu/vế ngắn để mực phép thuật thấm hiện dần nối tiếp nhau cực nhanh
      const chunks = String(para).match(/[^,.!?…]+[,.!?…]*\s*/g) || [para];
      chunks.forEach(function (chunk) {
        const span = el("span", "ink-line", chunk);
        const delaySec = 0.34 + inkStep * 0.14;
        span.style.setProperty("--ink-delay", delaySec.toFixed(2) + "s");
        inkStep += 1;
        pEl.appendChild(span);
      });
      body.appendChild(pEl);
    });
    card.appendChild(body);

    const sig = el("div", "letter-signature");
    const sigBaseDelay = 0.42 + inkStep * 0.14;
    if (letter.signature) {
      const sigName = el("p", "letter-signature-name ink-line", letter.signature);
      sigName.style.setProperty("--ink-delay", sigBaseDelay.toFixed(2) + "s");
      sig.appendChild(sigName);
    }
    if (letter.dateLine) {
      const sigDate = el("p", "letter-signature-date ink-line", letter.dateLine);
      sigDate.style.setProperty("--ink-delay", (sigBaseDelay + 0.14).toFixed(2) + "s");
      sig.appendChild(sigDate);
    }
    card.appendChild(sig);

    let isOpened = false;
    function openLetter(fromHero) {
      if (isOpened) return;
      isOpened = true;
      festiveAudio.enableIfNeeded();
      festiveAudio.playMagicUnroll();
      const pos = getEventCoords(null, envelope);
      spawnSnowBurst(pos.x, pos.y, 24);

      if (prefersReducedMotion) {
        envelope.hidden = true;
        card.hidden = false;
        card.classList.add("is-unfolded");
        return;
      }

      envelope.classList.add("is-opening");
      setTimeout(function () {
        envelope.hidden = true;
        card.hidden = false;
        card.classList.add("is-unfolded");
        // Phun dải bụi sao vàng lấp lánh chạy dọc theo luồng ánh sáng cuộn mở lá thư
        [0, 260, 560, 880].forEach(function (delayMs, idx) {
          setTimeout(function () {
            const cRect = card.getBoundingClientRect();
            const px = cRect.left + cRect.width * (0.25 + (idx % 2) * 0.5);
            const py = cRect.top + cRect.height * (0.14 + idx * 0.24);
            spawnSnowBurst(px, py, 14);
          }, delayMs);
        });
      }, 380);
    }

    openLetterEnvelopeFn = openLetter;

    envelope.addEventListener("click", function () {
      openLetter(false);
    });
    envelope.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openLetter(false);
      }
    });

    stage.appendChild(envelope);
    stage.appendChild(card);
    wrap.appendChild(stage);
    section.appendChild(wrap);
  }

  /* --------------------------------------------------------------------------
     3. Dựng Dòng thời gian 0–5 tháng (dữ liệu từ CONFIG.months)
     -------------------------------------------------------------------------- */
  function renderTimeline(timeline, months) {
    const section = document.getElementById("timeline");
    const chapterList = Array.isArray(months)
      ? months
      : timeline && Array.isArray(timeline.chapters)
      ? timeline.chapters
      : [];
    if (!section || !timeline) return;

    const wrap = el("div", "container");
    const header = el("div", "section-header reveal");
    header.appendChild(createSectionOrnament());
    const heading = el("h2", "section-title", timeline.title);
    heading.id = "timeline-heading";
    header.appendChild(heading);
    if (timeline.subtitle) {
      header.appendChild(el("p", "section-subtitle", timeline.subtitle));
    }
    wrap.appendChild(header);

    const list = el("div", "timeline-list");
    const emptyText = timeline.emptyPhotoText || "Ảnh sắp được thêm";
    const emptyHint = timeline.emptyPhotoHint || "";

    chapterList.forEach(function (chapter, chapterIndex) {
      const isSpecial = Boolean(chapter.isSpecial || chapter.id === "month-5");
      const article = el(
        "article",
        "chapter reveal" + (isSpecial ? " chapter-special" : "")
      );
      article.dataset.theme = chapter.theme || "peach";
      article.id = chapter.id || "";

      const dotLabel =
        chapter.monthNumber !== undefined && chapter.monthNumber !== null
          ? String(chapter.monthNumber)
          : String(chapterIndex + 1);
      article.appendChild(el("span", "chapter-dot", dotLabel));
      if (chapter.badge) {
        article.appendChild(el("span", "chapter-badge", chapter.badge));
      }
      article.appendChild(el("h3", "chapter-title", chapter.title));
      if (chapter.caption) {
        article.appendChild(el("p", "chapter-caption", chapter.caption));
      }

      let specialPhotosContainer = null;

      if (isSpecial) {
        const giftWrap = el("div", "gift-box-wrap");
        const giftBtn = el("button", "gift-box-btn");
        giftBtn.type = "button";
        giftBtn.setAttribute("aria-expanded", "false");

        const giftVisual = el("div", "gift-visual");
        giftVisual.setAttribute("aria-hidden", "true");
        giftVisual.appendChild(el("div", "gift-bow"));
        giftVisual.appendChild(el("div", "gift-lid"));
        giftVisual.appendChild(el("div", "gift-body"));
        giftBtn.appendChild(giftVisual);

        const giftLabel = el(
          "span",
          "gift-label",
          "Chạm để mở hộp quà bí mật ngày 11.12 ✦"
        );
        giftBtn.appendChild(giftLabel);

        const secretNote = el("div", "gift-secret-note");
        secretNote.hidden = true;
        secretNote.innerHTML =
          "<strong>Món quà đặc biệt ngày 11.12.2026:</strong> Chúc Haha của cả nhà tròn 5 tháng thật ngoan, hay cười, hay ăn chóng lớn và tận hưởng mùa Giáng Sinh đầu tiên thật ấm áp trong vòng tay ông bà, bố mẹ nhé! ♥";

        specialPhotosContainer = el("div", "special-photos-reveal");
        specialPhotosContainer.hidden = true;

        giftBtn.addEventListener("click", function (event) {
          const pos = getEventCoords(event, giftBtn);
          const alreadyOpened = giftWrap.classList.contains("is-opened");
          if (!alreadyOpened) {
            playGiftCinemaReveal(function () {
              giftWrap.classList.add("is-opened");
              giftBtn.setAttribute("aria-expanded", "true");
              secretNote.hidden = false;
              if (specialPhotosContainer) {
                specialPhotosContainer.hidden = false;
                specialPhotosContainer.classList.add("is-unlocked");
              }
              giftLabel.textContent = "✦ Hộp quà đã mở — chạm lại để tung pháo giấy ✦";
              magicToast.show("Ho Ho Ho! Chúc mừng Haha tròn 5 tháng tuổi! ✦", 3600);
            });
          } else {
            spawnSnowBurst(pos.x, pos.y, 24);
            hahaStickers.spawnBurst(pos.x, pos.y, 4);
            triggerFiveMonthsCelebration(false);
            festiveAudio.playSantaMagic(true);
          }
        });

        giftWrap.appendChild(giftBtn);
        giftWrap.appendChild(secretNote);
        article.appendChild(giftWrap);
      }

      const rawPhotos = Array.isArray(chapter.photos) ? chapter.photos : [];
      const basePhotos = rawPhotos
        .map(function (item) {
          if (typeof item === "string" && item.trim()) {
            return {
              src: (chapter.folder || "") + item.trim(),
              caption: "",
              speech: "",
            };
          }
          if (item && typeof item === "object" && item.file) {
            return {
              src: (chapter.folder || "") + String(item.file).trim(),
              caption: item.caption ? String(item.caption).trim() : "",
              speech: item.speech ? String(item.speech).trim() : "",
            };
          }
          return null;
        })
        .filter(Boolean);

      // Đọc thêm ảnh gia đình đã góp cho chương này (lưu trong localStorage)
      const chapterStorageKey = "haha_5m_photos_" + (chapter.id || chapterIndex);
      let contributedPhotos = [];
      try {
        const saved = localStorage.getItem(chapterStorageKey);
        if (saved) contributedPhotos = JSON.parse(saved) || [];
      } catch (e) {}

      let allPhotos = basePhotos.concat(contributedPhotos);
      const photoTarget = specialPhotosContainer || article;

      const carouselWrap = el("div", "chapter-carousel");
      const track = el("div", "polaroid-track");
      const prevBtn = el("button", "carousel-arrow carousel-arrow-prev", "‹");
      prevBtn.type = "button";
      prevBtn.setAttribute("aria-label", "Xem ảnh trước");
      const nextBtn = el("button", "carousel-arrow carousel-arrow-next", "›");
      nextBtn.type = "button";
      nextBtn.setAttribute("aria-label", "Xem ảnh kế tiếp");

      carouselWrap.appendChild(prevBtn);
      carouselWrap.appendChild(track);
      carouselWrap.appendChild(nextBtn);
      photoTarget.appendChild(carouselWrap);

      function updateCarouselArrows() {
        const total = allPhotos.length;
        const hideArrows = total <= 1;
        prevBtn.hidden = hideArrows;
        nextBtn.hidden = hideArrows;
        track.classList.toggle("is-single", hideArrows);
      }

      function renderChapterPhotos(scrollToEnd) {
        track.innerHTML = "";
        if (allPhotos.length === 0) {
          track.appendChild(createPlaceholderCard(emptyText, emptyHint, "photo"));
          prevBtn.hidden = true;
          nextBtn.hidden = true;
          return;
        }

        allPhotos.forEach(function (photo, index) {
          const btn = el("button", "polaroid-card");
          btn.type = "button";
          btn.setAttribute(
            "aria-label",
            "Xem lớn: " + (photo.caption || chapter.title)
          );

          const imgWrap = el("div", "polaroid-img-wrap");
          const img = document.createElement("img");
          img.src = photo.src;
          img.alt = photo.caption || chapter.title;
          img.loading = "lazy";
          img.decoding = "async";
          img.width = 800;
          img.height = 600;

          img.addEventListener("error", function () {
            imgWrap.innerHTML = "";
            imgWrap.appendChild(createPlaceholderCard(emptyText, "", "photo"));
            btn.disabled = true;
            btn.style.cursor = "default";
          });

          imgWrap.appendChild(img);
          btn.appendChild(imgWrap);
          if (photo.caption) {
            btn.appendChild(el("span", "polaroid-caption", photo.caption));
          }

          btn.addEventListener("click", function (event) {
            const pos = getEventCoords(event, btn);
            spawnSnowBurst(pos.x, pos.y, 16);
            festiveAudio.playSparkle();
            lightbox.open(allPhotos, index, btn);
          });

          track.appendChild(btn);
        });

        updateCarouselArrows();
        if (scrollToEnd) {
          requestAnimationFrame(function () {
            track.scrollTo({ left: track.scrollWidth, behavior: "smooth" });
          });
        }
      }

      function scrollCarousel(dir) {
        const firstCard = track.querySelector(".polaroid-card");
        const stepWidth = firstCard ? firstCard.offsetWidth + 18 : 280;
        track.scrollBy({
          left: dir * stepWidth,
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      }

      prevBtn.addEventListener("click", function () {
        scrollCarousel(-1);
      });
      nextBtn.addEventListener("click", function () {
        scrollCarousel(1);
      });

      renderChapterPhotos(false);

      // Nút "+ Góp thêm ảnh kỷ niệm" ở cuối mỗi chương tháng
      const contributeWrap = el("div", "chapter-contribute");
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/*";
      fileInput.multiple = true;
      fileInput.hidden = true;

      const contributeBtn = el("button", "contribute-btn", "+ Góp ảnh");
      contributeBtn.type = "button";
      contributeBtn.setAttribute("aria-label", "Góp thêm ảnh vào mục này");
      contributeBtn.addEventListener("click", function () {
        fileInput.click();
      });

      function compressUploadedImage(file, done) {
        const reader = new FileReader();
        reader.onload = function (ev) {
          const tempImg = new Image();
          tempImg.onload = function () {
            try {
              const maxSide = 840;
              let w = tempImg.naturalWidth || tempImg.width;
              let h = tempImg.naturalHeight || tempImg.height;
              if (w > maxSide || h > maxSide) {
                if (w >= h) {
                  h = Math.round((h * maxSide) / w);
                  w = maxSide;
                } else {
                  w = Math.round((w * maxSide) / h);
                  h = maxSide;
                }
              }
              const canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d");
              ctx.drawImage(tempImg, 0, 0, w, h);
              done(canvas.toDataURL("image/jpeg", 0.78));
            } catch (err) {
              done(ev.target.result);
            }
          };
          tempImg.onerror = function () {
            done(null);
          };
          tempImg.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      }

      fileInput.addEventListener("change", function () {
        const files = Array.prototype.slice.call(fileInput.files || []).slice(0, 6);
        if (!files.length) return;
        let processed = 0;
        let added = 0;

        files.forEach(function (file) {
          compressUploadedImage(file, function (dataUrl) {
            processed += 1;
            if (dataUrl) {
              const newItem = {
                src: dataUrl,
                caption: "Ảnh gia đình vừa góp ♥",
                speech: "“Cảm ơn cả nhà đã góp thêm ảnh đẹp cho Haha nha!” ♥",
              };
              contributedPhotos.push(newItem);
              allPhotos = basePhotos.concat(contributedPhotos);
              added += 1;
            }
            if (processed === files.length && added > 0) {
              try {
                localStorage.setItem(
                  chapterStorageKey,
                  JSON.stringify(contributedPhotos)
                );
              } catch (e) {
                magicToast.show("Đã thêm ảnh (bộ nhớ trình duyệt gần đầy).", 3000);
              }
              renderChapterPhotos(true);
              const pos = getEventCoords(null, contributeBtn);
              spawnSnowBurst(pos.x, pos.y, 18);
              confettiField.launchAt(pos.x, pos.y, 20);
              festiveAudio.playSparkle();
              magicToast.show(
                "Đã góp thêm " + added + " ảnh vào " + (chapter.badge || "chương này") + "! ♥",
                3000
              );
            }
          });
        });
        fileInput.value = "";
      });

      contributeWrap.appendChild(fileInput);
      contributeWrap.appendChild(contributeBtn);
      photoTarget.appendChild(contributeWrap);

      if (specialPhotosContainer) {
        article.appendChild(specialPhotosContainer);
      }

      list.appendChild(article);
    });

    wrap.appendChild(list);
    section.appendChild(wrap);
  }

  /* --------------------------------------------------------------------------
     4. Dựng Khoảnh khắc chuyển động (Video)
     -------------------------------------------------------------------------- */
  function renderVideos(videosConfig) {
    const section = document.getElementById("videos");
    if (!section || !videosConfig) return;

    const wrap = el("div", "container");
    const header = el("div", "section-header reveal");
    header.appendChild(createSectionOrnament());
    const heading = el("h2", "section-title", videosConfig.title);
    heading.id = "videos-heading";
    header.appendChild(heading);
    if (videosConfig.subtitle) {
      header.appendChild(el("p", "section-subtitle", videosConfig.subtitle));
    }
    wrap.appendChild(header);

    const items = Array.isArray(videosConfig.items)
      ? videosConfig.items.slice(0, 3)
      : [];

    if (items.length === 0) {
      const box = el("div", "reveal");
      box.appendChild(
        createPlaceholderCard(
          videosConfig.emptyText || "Video sắp được thêm",
          videosConfig.emptyHint || "",
          "video"
        )
      );
      wrap.appendChild(box);
    } else {
      const grid = el("div", "video-grid");
      items.forEach(function (item) {
        if (!item || !item.file) return;
        const card = el("article", "video-card reveal");
        const stage = el("div", "video-stage");

        const video = document.createElement("video");
        video.src = (videosConfig.folder || "") + item.file;
        video.preload = "none";
        video.controls = true;
        video.playsInline = true;
        if (item.poster) video.poster = item.poster;

        const playBtn = el("button", "video-play-btn");
        playBtn.type = "button";
        playBtn.setAttribute(
          "aria-label",
          "Phát video: " + (item.caption || "Khoảnh khắc của Haha")
        );
        const playCircle = el("span", "video-play-circle");
        playCircle.innerHTML =
          '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>';
        playBtn.appendChild(playCircle);

        function pauseOtherVideos() {
          const allVideos = grid.querySelectorAll("video");
          allVideos.forEach(function (other) {
            if (other !== video && !other.paused) {
              other.pause();
            }
          });
        }

        function checkResumeMusic() {
          const allVideos = grid.querySelectorAll("video");
          let anyPlaying = false;
          allVideos.forEach(function (v) {
            if (!v.paused && !v.ended) anyPlaying = true;
          });
          if (!anyPlaying) festiveAudio.resumeAfterVideo();
        }

        playBtn.addEventListener("click", function (event) {
          const pos = getEventCoords(event, playBtn);
          spawnSnowBurst(pos.x, pos.y, 12);
          pauseOtherVideos();
          festiveAudio.pauseForVideo();
          playBtn.hidden = true;
          video.muted = false;
          const playPromise = video.play();
          if (playPromise && typeof playPromise.catch === "function") {
            playPromise.catch(function () {
              playBtn.hidden = false;
              checkResumeMusic();
            });
          }
        });

        video.addEventListener("play", function () {
          pauseOtherVideos();
          festiveAudio.pauseForVideo();
          playBtn.hidden = true;
          video.muted = false;
        });

        video.addEventListener("pause", checkResumeMusic);

        video.addEventListener("ended", function () {
          playBtn.hidden = false;
          checkResumeMusic();
        });

        video.addEventListener("error", function () {
          stage.innerHTML = "";
          stage.appendChild(
            createPlaceholderCard(
              videosConfig.emptyText || "Video sắp được thêm",
              "",
              "video"
            )
          );
        });

        stage.appendChild(video);
        stage.appendChild(playBtn);
        card.appendChild(stage);

        if (item.caption) {
          card.appendChild(el("p", "video-caption", item.caption));
        }
        grid.appendChild(card);
      });
      wrap.appendChild(grid);
    }

    section.appendChild(wrap);
  }

  /* --------------------------------------------------------------------------
     5. Dựng Năm điều bố mẹ yêu ở con
     -------------------------------------------------------------------------- */
  function createLoveSvg(iconName) {
    const icons = {
      smile:
        '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4 4 0 0 0 7 0"/><circle cx="9.5" cy="10" r="0.8" fill="currentColor"/><circle cx="14.5" cy="10" r="0.8" fill="currentColor"/></svg>',
      eye:
        '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.8"/></svg>',
      chat:
        '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-11.2 6.5L4 19l1.2-4.2A7.5 7.5 0 1 1 20 11.5Z"/><path d="M9 11.5h.01M12 11.5h.01M15 11.5h.01"/></svg>',
      moon:
        '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z"/></svg>',
      heart:
        '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-9-9.2C2 7.6 4.4 5 7.4 5c1.8 0 3.4 1 4.6 2.5C13.2 6 14.8 5 16.6 5 19.6 5 22 7.6 21 10.8 19.5 15.4 12 20 12 20Z"/></svg>',
    };
    const fallbackOrder = ["smile", "eye", "chat", "moon", "heart"];
    const markup = icons[iconName] || icons[fallbackOrder[0]];
    const wrap = el("div", "love-icon");
    wrap.innerHTML = markup;
    return wrap;
  }

  function renderFiveLoves(loves) {
    const section = document.getElementById("five-loves");
    if (!section || !loves) return;

    const wrap = el("div", "container");
    const header = el("div", "section-header reveal");
    header.appendChild(createSectionOrnament());
    const heading = el("h2", "section-title", loves.title);
    heading.id = "loves-heading";
    header.appendChild(heading);
    wrap.appendChild(header);

    const fallbackIcons = ["smile", "eye", "chat", "moon", "heart"];
    const grid = el("div", "loves-grid");
    (loves.items || []).slice(0, 5).forEach(function (item, index) {
      const card = el("article", "love-card reveal");
      card.appendChild(
        el("span", "love-step-num", "✦ 0" + (index + 1))
      );
      card.appendChild(createLoveSvg(item.icon || fallbackIcons[index]));

      const textWrap = el("div", "love-text");
      textWrap.appendChild(el("h3", "love-title", item.title));
      if (item.description) {
        textWrap.appendChild(el("p", "love-desc", item.description));
      }
      card.appendChild(textWrap);
      grid.appendChild(card);
    });

    wrap.appendChild(grid);
    section.appendChild(wrap);
  }

  /* --------------------------------------------------------------------------
     6. Dựng Lời chúc của gia đình & nút mở Zalo
     -------------------------------------------------------------------------- */
  function renderWishes(wishes) {
    const section = document.getElementById("wishes");
    if (!section || !wishes) return;

    const wrap = el("div", "container");

    // 1. Mục Gửi nụ hôn cho Haha (dùng trực tiếp ảnh khung Giáng Sinh kiss-frame.jpg)
    const cta = el("div", "wishes-cta reveal");
    cta.appendChild(
      el(
        "p",
        "wishes-cta-text",
        "Ông bà và cả nhà gửi tặng Haha một cái thơm thật kêu nhé!"
      )
    );

    const kissBtn = el("button", "btn btn-kiss", "♥ Thơm má Haha một cái");
    kissBtn.type = "button";
    const kissReply = el("p", "kiss-reply", "");
    const kissCounter = el("p", "kiss-counter", "");

    const replies = [
      "“Haha cảm ơn ông bà nhiều lắm ạ!” ♥",
      "“Con cười tít mắt rồi này, thơm thêm cái nữa đi ạ!” ✦",
      "“Chụt chụt! Haha yêu cả nhà mình nhất trên đời!” ♥",
      "“Má con tròn tròn, ông bà thơm êm quá đi ạ!” ✦",
      "“Haha chúc ông bà và cả nhà mùa Giáng Sinh thật ấm áp!” ♥",
    ];
    const kissTiers = [
      "ngọt ngào",
      "siêu ngọt ngào",
      "siuuuu ngọt ngào",
      "cưng xỉu up xỉu down",
      "chấn động độ dễ thương",
      "mãi keo mãi mận",
      "đỉnh nóc kịch trần",
      "ngọt hơn trà sữa full topping",
      "vượt mức pickleball đáng yêu",
      "tan chảy cả mùa đông",
      "huyền thoại trăm nụ hôn",
    ];
    const shuffledBeyondMax = {};

    function getKissTierPhrase(count) {
      const tier = Math.floor(Math.max(0, count - 1) / 3);
      if (tier < kissTiers.length) {
        return kissTiers[tier];
      }
      if (!shuffledBeyondMax[tier]) {
        const prev = shuffledBeyondMax[tier - 1] || kissTiers[kissTiers.length - 1];
        const pool = kissTiers.filter(function (item) {
          return item !== prev;
        });
        shuffledBeyondMax[tier] =
          pool[Math.floor(Math.random() * pool.length)];
      }
      return shuffledBeyondMax[tier];
    }

    function renderKissCounter(count, flash) {
      const phrase = getKissTierPhrase(count);
      const cls = flash ? "kiss-count-badge is-flashing" : "kiss-count-badge";
      kissCounter.innerHTML =
        "<span>Cả nhà vừa gửi</span>" +
        '<span class="' + cls + '">' + count + " cái thơm</span>" +
        '<span class="kiss-tier-text">' + phrase + " tới Haha</span>";
    }

    let kissCount = 0;
    try {
      kissCount = parseInt(localStorage.getItem("haha_5m_kisses") || "0", 10) || 0;
    } catch (e) {}

    if (kissCount > 0) {
      renderKissCounter(kissCount, false);
    }

    kissBtn.addEventListener("click", function (event) {
      kissCount += 1;
      try {
        localStorage.setItem("haha_5m_kisses", String(kissCount));
      } catch (e) {}
      const pos = getEventCoords(event, kissBtn);
      spawnSparkleHeartBurst(pos.x, pos.y);
      hahaStickers.spawnBurst(pos.x, pos.y, 3);
      spawnSnowBurst(pos.x, pos.y, 16);
      confettiField.launchAt(pos.x, pos.y, 14);
      festiveAudio.playSparkle();
      kissReply.textContent = replies[(kissCount - 1) % replies.length];
      renderKissCounter(kissCount, true);

      if (kissCount >= 4 && (kissCount - 1) % 3 === 0) {
        confettiField.launchAt(pos.x, pos.y, 30);
        hahaStickers.spawnBurst(pos.x, pos.y, 4);
        magicToast.show(
          "✦ Mốc " + kissCount + " cái thơm — " + getKissTierPhrase(kissCount) + "! ♥",
          3000
        );
      }
    });

    cta.appendChild(kissBtn);
    cta.appendChild(kissReply);
    cta.appendChild(kissCounter);
    wrap.appendChild(cta);

    // 2. Tiêu đề & Danh sách lời chúc của ông bà, bố mẹ (đặt sau mục gửi nụ hôn)
    const header = el("div", "section-header reveal");
    header.appendChild(createSectionOrnament());
    const heading = el("h2", "section-title", wishes.title);
    heading.id = "wishes-heading";
    header.appendChild(heading);
    if (wishes.subtitle) {
      header.appendChild(el("p", "section-subtitle", wishes.subtitle));
    }
    wrap.appendChild(header);

    const list = el("div", "wishes-list");
    (wishes.items || []).forEach(function (item) {
      const card = el("article", "wish-card reveal");
      card.appendChild(el("p", "wish-message", "“" + item.message + "”"));
      card.appendChild(el("p", "wish-author", "— " + item.author));
      list.appendChild(card);
    });
    wrap.appendChild(list);

    // 3. Khung bình luận gọn kiểu trang phim để mọi người gõ lời nhắn gửi trực tiếp cho Haha
    const commentBox = el("div", "comment-box reveal");
    const cHeader = el("div", "comment-box-header");
    cHeader.appendChild(el("h3", "comment-box-title", "Viết lời nhắn gửi Haha"));
    const cCount = el("span", "comment-box-count", "0 lời nhắn");
    cHeader.appendChild(cCount);
    commentBox.appendChild(cHeader);

    const form = el("form", "comment-form");
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.className = "comment-input";
    nameInput.placeholder = "Tên của bạn (ví dụ: Cô Lan, Chú Minh, Ông nội...)";
    nameInput.maxLength = 50;
    nameInput.setAttribute("aria-label", "Tên người gửi lời nhắn");

    const msgInput = document.createElement("textarea");
    msgInput.className = "comment-textarea";
    msgInput.placeholder = "Gõ lời chúc ấm áp gửi tới bé Haha...";
    msgInput.maxLength = 300;
    msgInput.required = true;
    msgInput.setAttribute("aria-label", "Nội dung lời nhắn gửi Haha");

    const formFooter = el("div", "comment-form-footer");
    const commentApiUrl = String(wishes.commentApiUrl || "").trim();
    const noteEl = el(
      "span",
      "comment-note",
      commentApiUrl
        ? "Đồng bộ lời nhắn của cả nhà ✦"
        : "Lời nhắn hiện ngay bên dưới ✦"
    );
    formFooter.appendChild(noteEl);
    const submitBtn = el("button", "comment-submit-btn", "Gửi lời chúc");
    submitBtn.type = "submit";
    formFooter.appendChild(submitBtn);

    form.appendChild(nameInput);
    form.appendChild(msgInput);
    form.appendChild(formFooter);
    commentBox.appendChild(form);

    const feed = el("div", "comment-feed");
    commentBox.appendChild(feed);

    const STORAGE_KEY = "haha_5m_family_comments";
    let comments = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) comments = JSON.parse(raw) || [];
    } catch (e) {}

    function formatNowTime() {
      const d = new Date();
      const pad = function (n) {
        return String(n).padStart(2, "0");
      };
      return (
        pad(d.getHours()) +
        ":" +
        pad(d.getMinutes()) +
        " · " +
        pad(d.getDate()) +
        "/" +
        pad(d.getMonth() + 1)
      );
    }

    function renderCommentFeed() {
      feed.innerHTML = "";
      cCount.textContent = comments.length + " lời nhắn";
      if (!comments.length) {
        feed.appendChild(
          el("p", "comment-empty", "Hãy là người đầu tiên viết lời nhắn yêu thương cho Haha nhé ♥")
        );
        return;
      }
      comments.forEach(function (c) {
        const item = el("div", "comment-item");
        const initial = String(c.author || "H").trim().charAt(0).toUpperCase() || "H";
        item.appendChild(el("div", "comment-avatar", initial));
        const content = el("div", "comment-content");
        const meta = el("div", "comment-meta");
        meta.appendChild(el("span", "comment-author", c.author || "Người thân của Haha"));
        meta.appendChild(el("span", "comment-time", c.time || "Vừa xong"));
        content.appendChild(meta);
        content.appendChild(el("p", "comment-text", c.text));
        item.appendChild(content);
        feed.appendChild(item);
      });
    }

    // Tự tải bình luận chung của cả nhà từ Google Sheets nếu đã cấu hình commentApiUrl
    if (commentApiUrl && typeof fetch === "function") {
      fetch(commentApiUrl)
        .then(function (res) {
          return res.json();
        })
        .then(function (data) {
          if (Array.isArray(data)) {
            comments = data.slice(0, 80);
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(comments));
            } catch (e) {}
            renderCommentFeed();
          }
        })
        .catch(function () {});
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const text = msgInput.value.trim();
      if (!text) return;
      const author = nameInput.value.trim() || "Người thân của Haha";
      const entry = {
        author: author,
        text: text,
        time: formatNowTime(),
      };
      comments.unshift(entry);
      if (comments.length > 80) comments = comments.slice(0, 80);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(comments));
      } catch (e) {}
      msgInput.value = "";
      renderCommentFeed();

      // Đồng bộ lời nhắn lên Google Sheets (text/plain tránh lỗi CORS preflight)
      if (commentApiUrl && typeof fetch === "function") {
        fetch(commentApiUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(entry),
        }).catch(function () {});
      }

      const pos = getEventCoords(null, submitBtn);
      spawnSparkleHeartBurst(pos.x, pos.y);
      spawnSnowBurst(pos.x, pos.y, 12);
      festiveAudio.playSparkle();
      magicToast.show("Đã gửi lời nhắn yêu thương tới Haha! ♥", 2800);
    });

    renderCommentFeed();
    wrap.appendChild(commentBox);
    section.appendChild(wrap);
  }

  /* --------------------------------------------------------------------------
     6.5. Dựng Mini-game Ghép mảnh kỷ niệm 3x3
          - Cắt ảnh vuông 1:1 chuẩn chủ thể bằng Canvas (không bao giờ méo hình)
          - Đổi ảnh khác từ album của Haha mỗi lần chơi lại
     -------------------------------------------------------------------------- */
  function collectPuzzleImages(puzzleConfig) {
    const urls = [];
    function add(u) {
      if (u && typeof u === "string" && urls.indexOf(u) === -1) {
        urls.push(u);
      }
    }
    if (puzzleConfig && puzzleConfig.image) add(puzzleConfig.image);
    if (puzzleConfig && Array.isArray(puzzleConfig.images)) {
      puzzleConfig.images.forEach(add);
    }
    if (typeof CONFIG !== "undefined" && CONFIG) {
      if (CONFIG.months && Array.isArray(CONFIG.months)) {
        CONFIG.months.forEach(function (m) {
          const folder = m.folder || "";
          (m.photos || []).forEach(function (p) {
            const file = typeof p === "string" ? p : p && p.file;
            if (file) add(folder + String(file).trim());
          });
        });
      }
      if (CONFIG.baby && CONFIG.baby.coverPhoto) add(CONFIG.baby.coverPhoto);
    }
    return urls.length ? urls : ["assets/photos/ngay tron 5 thang/02.jpg"];
  }

  function cropImageToSquare(src, callback) {
    const img = new Image();
    img.decoding = "async";
    img.onload = function () {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const side = Math.min(w, h);
        // Ưu tiên lấy phần trung tâm hơi dịch lên trên (26%) để luôn giữ trọn gương mặt bé
        const sx = (w - side) / 2;
        const sy = h > w ? (h - side) * 0.26 : (h - side) / 2;
        const canvas = document.createElement("canvas");
        const outSize = 660;
        canvas.width = outSize;
        canvas.height = outSize;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);
        callback(canvas.toDataURL("image/jpeg", 0.9));
      } catch (err) {
        callback(src);
      }
    };
    img.onerror = function () {
      callback(src);
    };
    img.src = src;
  }

  function renderPuzzle(puzzleConfig) {
    const section = document.getElementById("puzzle");
    if (!section) return;

    const cfg = puzzleConfig || {
      title: "Ghép mảnh kỷ niệm của Haha",
      subtitle:
        "Chạm hoặc vuốt các mảnh ảnh để xếp thành bức hình hoàn chỉnh và mở khóa bất ngờ nhé!",
      image: "assets/photos/ngay tron 5 thang/02.jpg",
      secretBadge: "✦ Chứng nhận kỷ niệm · 11.12.2026 ✦",
      secretTitle: "Hoàng tử nhỏ Haha tròn 5 tháng tuổi",
      secretMessage:
        "Cảm ơn ông bà và cả nhà đã kiên nhẫn ghép trọn khoảnh khắc đáng yêu này. Chúc gia đình mình một mùa Giáng Sinh an lành, ấm áp và thật nhiều tiếng cười bên Haha!",
    };

    const imagePool = collectPuzzleImages(cfg);
    let currentImageIndex = 0;
    const croppedCache = {};

    const wrap = el("div", "container");
    const header = el("div", "section-header reveal");
    header.appendChild(createSectionOrnament());
    const heading = el("h2", "section-title", cfg.title);
    heading.id = "puzzle-heading";
    header.appendChild(heading);
    if (cfg.subtitle) {
      header.appendChild(el("p", "section-subtitle", cfg.subtitle));
    }
    wrap.appendChild(header);

    const shell = el("div", "puzzle-shell reveal");

    const statusBar = el("div", "puzzle-status");
    const hintText = el("span", "", "Gợi ý: chạm mảnh cạnh ô trống");
    const movesText = el("span", "puzzle-moves", "0 bước");
    statusBar.appendChild(hintText);
    statusBar.appendChild(movesText);
    shell.appendChild(statusBar);

    const board = el("div", "puzzle-board");
    const completeImg = document.createElement("img");
    completeImg.className = "puzzle-complete-img";
    completeImg.alt = "Ảnh hoàn chỉnh của Haha";
    const shimmer = el("div", "puzzle-shimmer");
    board.appendChild(completeImg);
    board.appendChild(shimmer);

    const tileEls = [];
    const tileInners = [];
    for (let piece = 0; piece < 9; piece += 1) {
      const tile = el(
        "div",
        "puzzle-tile" + (piece === 8 ? " puzzle-tile-missing" : "")
      );
      const inner = el("div", "puzzle-tile-inner");
      const r = Math.floor(piece / 3);
      const c = piece % 3;
      inner.style.backgroundPosition = c * 50 + "% " + r * 50 + "%";
      if (piece < 8) {
        inner.appendChild(el("span", "puzzle-tile-num", String(piece + 1)));
      }
      tile.appendChild(inner);
      tile.dataset.piece = String(piece);
      board.appendChild(tile);
      tileEls.push(tile);
      tileInners.push(inner);
    }

    function applySquareImage(src) {
      if (croppedCache[src]) {
        completeImg.src = croppedCache[src];
        tileInners.forEach(function (inner) {
          inner.style.backgroundImage = 'url("' + croppedCache[src] + '")';
        });
        return;
      }
      cropImageToSquare(src, function (squareUrl) {
        croppedCache[src] = squareUrl;
        completeImg.src = squareUrl;
        tileInners.forEach(function (inner) {
          inner.style.backgroundImage = 'url("' + squareUrl + '")';
        });
      });
    }

    shell.appendChild(board);

    const actions = el("div", "puzzle-actions");
    const shuffleBtn = el("button", "puzzle-btn", "↻ Xáo lại");
    shuffleBtn.type = "button";
    const nextPhotoBtn = el("button", "puzzle-btn", "🖼 Đổi ảnh khác");
    nextPhotoBtn.type = "button";
    const solveBtn = el("button", "puzzle-btn puzzle-btn-magic", "✦ Xếp giúp con");
    solveBtn.type = "button";
    actions.appendChild(shuffleBtn);
    if (imagePool.length > 1) {
      actions.appendChild(nextPhotoBtn);
    }
    actions.appendChild(solveBtn);
    shell.appendChild(actions);

    const reward = el("div", "puzzle-reward");
    reward.hidden = true;
    reward.appendChild(el("span", "puzzle-reward-badge", cfg.secretBadge));
    reward.appendChild(el("h3", "puzzle-reward-title", cfg.secretTitle));
    reward.appendChild(el("p", "puzzle-reward-msg", cfg.secretMessage));

    const downloadBtn = el(
      "button",
      "puzzle-download-btn",
      "✦ Lưu thiệp Chứng nhận về máy"
    );
    downloadBtn.type = "button";

    function downloadCertificateCard() {
      const currentSrc = croppedCache[imagePool[currentImageIndex]] || imagePool[currentImageIndex];
      const img = new Image();
      img.onload = function () {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 1080;
          canvas.height = 1350;
          const ctx = canvas.getContext("2d");

          // Nền giấy kem Giáng Sinh ấm áp
          const bgGrad = ctx.createLinearGradient(0, 0, 0, 1350);
          bgGrad.addColorStop(0, "#FAF4E8");
          bgGrad.addColorStop(1, "#F3E5D0");
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, 1080, 1350);

          // Khung viền kép ép kim vàng champagne
          ctx.strokeStyle = "#C69B4B";
          ctx.lineWidth = 4;
          ctx.strokeRect(42, 42, 996, 1266);
          ctx.strokeStyle = "rgba(198, 155, 75, 0.45)";
          ctx.lineWidth = 2;
          ctx.strokeRect(60, 60, 960, 1230);

          // Tiêu đề trên cùng
          ctx.textAlign = "center";
          ctx.fillStyle = "#8E2933";
          ctx.font = "600 28px 'Be Vietnam Pro', sans-serif";
          ctx.fillText(cfg.secretBadge || "✦ CHỨNG NHẬN KỶ NIỆM · 11.12.2026 ✦", 540, 136);

          ctx.fillStyle = "#1E4635";
          ctx.font = "700 54px 'Playfair Display', Georgia, serif";
          ctx.fillText("Bé Phạm Nhật Duy (Haha)", 540, 212);

          // Ảnh vuông bo góc chính giữa
          const imgSize = 580;
          const imgX = (1080 - imgSize) / 2;
          const imgY = 264;
          ctx.save();
          ctx.shadowColor = "rgba(43, 31, 26, 0.2)";
          ctx.shadowBlur = 32;
          ctx.shadowOffsetY = 14;
          ctx.fillStyle = "#FFFDF9";
          ctx.fillRect(imgX - 18, imgY - 18, imgSize + 36, imgSize + 36);
          ctx.restore();

          ctx.strokeStyle = "#C69B4B";
          ctx.lineWidth = 3;
          ctx.strokeRect(imgX - 18, imgY - 18, imgSize + 36, imgSize + 36);
          ctx.drawImage(img, imgX, imgY, imgSize, imgSize);

          // Tiêu đề chứng nhận & lời chúc
          ctx.fillStyle = "#8E2933";
          ctx.font = "italic 700 44px 'Playfair Display', Georgia, serif";
          ctx.fillText(cfg.secretTitle || "Hoàng tử nhỏ Haha tròn 5 tháng tuổi", 540, 948);

          // Chia dòng lời chúc gọn gàng
          ctx.fillStyle = "#3E2F28";
          ctx.font = "400 30px 'Be Vietnam Pro', sans-serif";
          const words = String(cfg.secretMessage || "").split(/\s+/);
          const lines = [];
          let line = "";
          words.forEach(function (w) {
            const test = line ? line + " " + w : w;
            if (ctx.measureText(test).width > 820 && line) {
              lines.push(line);
              line = w;
            } else {
              line = test;
            }
          });
          if (line) lines.push(line);
          lines.slice(0, 5).forEach(function (ln, idx) {
            ctx.fillText(ln, 540, 1020 + idx * 46);
          });

          ctx.fillStyle = "#1E4635";
          ctx.font = "italic 600 28px 'Playfair Display', Georgia, serif";
          ctx.fillText("✦ Mùa Giáng Sinh đầu tiên của Haha · 11.12.2026 ✦", 540, 1246);

          const link = document.createElement("a");
          link.download = "chung-nhan-haha-5-thang.png";
          link.href = canvas.toDataURL("image/png");
          link.click();
          festiveAudio.playSparkle();
          magicToast.show("Đã lưu tấm thiệp Chứng nhận về máy! ✦", 2800);
        } catch (err) {
          magicToast.show("Không thể tạo ảnh thiệp trên trình duyệt này.", 2600);
        }
      };
      img.src = currentSrc;
    }

    downloadBtn.addEventListener("click", downloadCertificateCard);
    reward.appendChild(downloadBtn);
    shell.appendChild(reward);

    wrap.appendChild(shell);
    section.appendChild(wrap);

    let posOfPiece = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    let history = [];
    let moves = 0;
    let solved = false;
    let autoSolving = false;
    let autoTimer = null;

    function getNeighbors(pos) {
      const r = Math.floor(pos / 3);
      const c = pos % 3;
      const list = [];
      if (r > 0) list.push(pos - 3);
      if (r < 2) list.push(pos + 3);
      if (c > 0) list.push(pos - 1);
      if (c < 2) list.push(pos + 1);
      return list;
    }

    function isComplete() {
      for (let i = 0; i < 9; i += 1) {
        if (posOfPiece[i] !== i) return false;
      }
      return true;
    }

    function renderPositions() {
      const emptyPos = posOfPiece[8];
      const movable = getNeighbors(emptyPos);
      for (let piece = 0; piece < 9; piece += 1) {
        const pos = posOfPiece[piece];
        const r = Math.floor(pos / 3);
        const c = pos % 3;
        tileEls[piece].style.transform =
          "translate3d(" + c * 100 + "%, " + r * 100 + "%, 0)";
        tileEls[piece].classList.toggle(
          "is-movable",
          !solved && piece !== 8 && movable.indexOf(pos) !== -1
        );
      }
      movesText.textContent = solved ? "Hoàn thành! ✦" : moves + " bước";
    }

    function celebrateSolved() {
      solved = true;
      autoSolving = false;
      board.classList.add("is-solved");
      hintText.textContent = "Tuyệt vời! Bức hình đã liền lại hoàn chỉnh ✦";
      solveBtn.hidden = true;
      shuffleBtn.textContent = "↻ Chơi lại với ảnh mới";
      renderPositions();

      const rect = board.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      spawnSnowBurst(cx, cy, 26);
      confettiField.launchGrandCelebration();
      snowField.flurry(4600, 58);
      festiveAudio.playCelebrationFanfare(true);
      setTimeout(function () {
        festiveAudio.playSantaMagic(true);
      }, 420);

      setTimeout(function () {
        reward.hidden = false;
      }, 520);
      magicToast.show("✦ Chúc mừng! Bạn đã mở khóa Chứng nhận kỷ niệm của Haha! ✦", 4200);
    }

    function movePieceAtPos(targetPos, recordHistory, isUserMove) {
      const emptyPos = posOfPiece[8];
      const neighbors = getNeighbors(emptyPos);
      if (neighbors.indexOf(targetPos) === -1) return false;

      let targetPiece = -1;
      for (let i = 0; i < 8; i += 1) {
        if (posOfPiece[i] === targetPos) {
          targetPiece = i;
          break;
        }
      }
      if (targetPiece === -1) return false;

      if (recordHistory) {
        if (history.length > 0 && history[history.length - 1] === targetPos) {
          history.pop();
        } else {
          history.push(emptyPos);
        }
      }

      posOfPiece[targetPiece] = emptyPos;
      posOfPiece[8] = targetPos;

      if (isUserMove) {
        moves += 1;
        festiveAudio.playSparkle();
      }

      renderPositions();

      if (isUserMove && isComplete()) {
        celebrateSolved();
      }
      return true;
    }

    function shuffleBoard(advancePhoto) {
      if (autoTimer) {
        clearTimeout(autoTimer);
        autoTimer = null;
      }
      if (advancePhoto && imagePool.length > 1) {
        currentImageIndex = (currentImageIndex + 1) % imagePool.length;
      }
      applySquareImage(imagePool[currentImageIndex]);

      autoSolving = false;
      solved = false;
      moves = 0;
      posOfPiece = [0, 1, 2, 3, 4, 5, 6, 7, 8];
      history = [];
      board.classList.remove("is-solved");
      reward.hidden = true;
      solveBtn.hidden = false;
      shuffleBtn.textContent = "↻ Xáo lại";
      hintText.textContent = "Gợi ý: chạm hoặc vuốt mảnh cạnh ô trống";

      let prevEmpty = -1;
      for (let step = 0; step < 7; step += 1) {
        const emptyPos = posOfPiece[8];
        const choices = getNeighbors(emptyPos).filter(function (p) {
          return p !== prevEmpty;
        });
        const pick = choices[Math.floor(Math.random() * choices.length)];
        prevEmpty = emptyPos;
        movePieceAtPos(pick, true, false);
      }

      if (isComplete()) {
        movePieceAtPos(7, true, false);
      }
      renderPositions();
    }

    function runMagicAutoSolve() {
      if (solved || autoSolving) return;
      autoSolving = true;
      hintText.textContent = "Đang dùng phép màu xếp lại bức ảnh...";
      solveBtn.hidden = true;

      if (history.length > 14) {
        posOfPiece = [0, 1, 2, 3, 4, 5, 6, 7, 8];
        history = [];
        renderPositions();
        celebrateSolved();
        return;
      }

      function nextStep() {
        if (!autoSolving || history.length === 0 || isComplete()) {
          posOfPiece = [0, 1, 2, 3, 4, 5, 6, 7, 8];
          renderPositions();
          celebrateSolved();
          return;
        }
        const prevEmpty = history.pop();
        movePieceAtPos(prevEmpty, false, false);
        festiveAudio.playSparkle();
        autoTimer = setTimeout(nextStep, 210);
      }

      nextStep();
    }

    tileEls.forEach(function (tile) {
      tile.addEventListener("click", function () {
        if (solved || autoSolving) return;
        const piece = parseInt(tile.dataset.piece, 10);
        if (piece === 8) return;
        movePieceAtPos(posOfPiece[piece], true, true);
      });
    });

    let swipeStartX = 0;
    let swipeStartY = 0;
    let swipePiece = -1;

    board.addEventListener(
      "touchstart",
      function (event) {
        if (solved || autoSolving || !event.changedTouches.length) return;
        const touch = event.changedTouches[0];
        swipeStartX = touch.clientX;
        swipeStartY = touch.clientY;
        const tEl = event.target.closest(".puzzle-tile");
        swipePiece = tEl ? parseInt(tEl.dataset.piece, 10) : -1;
      },
      { passive: true }
    );

    board.addEventListener(
      "touchend",
      function (event) {
        if (solved || autoSolving || swipePiece < 0 || swipePiece === 8) return;
        if (!event.changedTouches.length) return;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - swipeStartX;
        const dy = touch.clientY - swipeStartY;
        if (Math.hypot(dx, dy) < 22) return;

        const curPos = posOfPiece[swipePiece];
        const emptyPos = posOfPiece[8];
        const dr = Math.floor(emptyPos / 3) - Math.floor(curPos / 3);
        const dc = (emptyPos % 3) - (curPos % 3);

        const matchHorizontal = Math.abs(dx) > Math.abs(dy) && dr === 0 && Math.sign(dx) === dc;
        const matchVertical = Math.abs(dy) >= Math.abs(dx) && dc === 0 && Math.sign(dy) === dr;

        if (matchHorizontal || matchVertical) {
          movePieceAtPos(curPos, true, true);
        }
        swipePiece = -1;
      },
      { passive: true }
    );

    shuffleBtn.addEventListener("click", function () {
      // Nếu vừa chơi xong thì bấm "Chơi lại với ảnh mới" sẽ tự đổi ảnh khác
      shuffleBoard(solved);
    });
    nextPhotoBtn.addEventListener("click", function () {
      shuffleBoard(true);
    });
    solveBtn.addEventListener("click", runMagicAutoSolve);

    shuffleBoard(false);
  }

  /* --------------------------------------------------------------------------
     7. Dựng Kết trang — Đêm Giáng Sinh & rừng thông phủ tuyết
     -------------------------------------------------------------------------- */
  function renderClosing(closing) {
    const footer = document.getElementById("closing");
    if (!footer || !closing) return;

    const wrap = el("div", "container");
    const card = el("div", "closing-card reveal");

    const photoWrap = el("div", "closing-photo-wrap");
    if (closing.familyPhoto) {
      const img = document.createElement("img");
      img.src = closing.familyPhoto;
      img.alt = closing.familyPhotoAlt || "Ảnh gia đình";
      img.loading = "lazy";
      img.decoding = "async";
      img.width = 800;
      img.height = 600;
      img.addEventListener("error", function () {
        photoWrap.innerHTML = "";
        photoWrap.appendChild(
          createPlaceholderCard(
            "Ảnh sắp được thêm",
            "Bức ảnh gia đình ấm áp sẽ được đặt tại đây."
          )
        );
      });
      img.style.cursor = "pointer";
      img.addEventListener("click", function (event) {
        const pos = getEventCoords(event, img);
        spawnSnowBurst(pos.x, pos.y, 16);
        festiveAudio.playSparkle();
        lightbox.open(
          [
            {
              src: closing.familyPhoto,
              caption: closing.familyPhotoAlt || closing.title,
            },
          ],
          0,
          img
        );
      });
      photoWrap.appendChild(img);
    } else {
      photoWrap.appendChild(
        createPlaceholderCard(
          "Ảnh sắp được thêm",
          "Bức ảnh gia đình ấm áp sẽ được đặt tại đây."
        )
      );
    }
    card.appendChild(photoWrap);

    card.appendChild(
      el("h2", "closing-title", closing.title || "Hẹn con ở tháng thứ 6")
    );
    if (closing.note) {
      card.appendChild(el("p", "closing-note", closing.note));
    }

    // Bộ đếm ngược thời gian tịnh tiến (Ngày · Giờ · Phút · Giây) — tái sử dụng qua CONFIG.closing.countdown
    if (closing.countdown && closing.countdown.targetDate) {
      const cdCfg = closing.countdown;
      const targetMs = new Date(cdCfg.targetDate).getTime();
      if (!isNaN(targetMs)) {
        const cdBox = el("div", "countdown-box");
        if (cdCfg.label) {
          cdBox.appendChild(el("p", "countdown-label", cdCfg.label));
        }
        if (cdCfg.targetTitle) {
          cdBox.appendChild(el("p", "countdown-target", cdCfg.targetTitle));
        }

        const cdGrid = el("div", "countdown-grid");
        const units = [
          { key: "days", name: "Ngày" },
          { key: "hours", name: "Giờ" },
          { key: "mins", name: "Phút" },
          { key: "secs", name: "Giây" },
        ];
        const numNodes = {};
        units.forEach(function (u) {
          const box = el("div", "countdown-unit");
          const num = el("span", "countdown-num", "00");
          box.appendChild(num);
          box.appendChild(el("span", "countdown-name", u.name));
          cdGrid.appendChild(box);
          numNodes[u.key] = num;
        });
        cdBox.appendChild(cdGrid);

        const reachedEl = el(
          "p",
          "countdown-reached",
          cdCfg.reachedText || "✦ Chào mừng Haha đã chạm tới cột mốc mới! ✦"
        );
        reachedEl.hidden = true;
        cdBox.appendChild(reachedEl);

        function updateCountdown() {
          const diff = targetMs - Date.now();
          if (diff <= 0) {
            cdGrid.hidden = true;
            reachedEl.hidden = false;
            return;
          }
          const totalSecs = Math.floor(diff / 1000);
          const days = Math.floor(totalSecs / 86400);
          const hours = Math.floor((totalSecs % 86400) / 3600);
          const mins = Math.floor((totalSecs % 3600) / 60);
          const secs = totalSecs % 60;
          const pad2 = function (n) {
            return String(n).padStart(2, "0");
          };
          numNodes.days.textContent = String(days);
          numNodes.hours.textContent = pad2(hours);
          numNodes.mins.textContent = pad2(mins);
          numNodes.secs.textContent = pad2(secs);
        }

        updateCountdown();
        setInterval(updateCountdown, 1000);
        card.appendChild(cdBox);
      }
    }

    const topBtn = el(
      "button",
      "btn btn-soft",
      closing.backToTopText || "Lên đầu trang"
    );
    topBtn.type = "button";
    topBtn.addEventListener("click", function (event) {
      const pos = getEventCoords(event, topBtn);
      spawnSnowBurst(pos.x, pos.y, 14);
      festiveAudio.playSparkle();
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    });
    card.appendChild(topBtn);

    wrap.appendChild(card);
    footer.appendChild(wrap);

    // Dải bóng rừng thông phủ tuyết nghệ thuật ở chân trang
    const forest = el("div", "closing-forest");
    forest.setAttribute("aria-hidden", "true");
    forest.innerHTML =
      '<svg viewBox="0 0 1200 76" preserveAspectRatio="none" fill="none">' +
      '<path d="M0 76 L0 56 L22 26 L44 56 L58 34 L82 64 L112 18 L142 62 L170 40 L196 66 L236 22 L268 62 L308 34 L344 68 L392 14 L430 62 L470 38 L508 66 L554 24 L592 64 L640 36 L682 66 L730 16 L770 62 L812 34 L852 66 L902 22 L940 62 L984 36 L1026 66 L1074 18 L1114 62 L1152 34 L1200 60 L1200 76 Z" fill="#0B1913"/>' +
      '<path d="M112 18 L120 30 L104 30 Z M392 14 L402 28 L382 28 Z M730 16 L740 30 L720 30 Z M1074 18 L1084 32 L1064 32 Z" fill="#FAF5EC" fill-opacity="0.45"/>' +
      "</svg>";
    footer.appendChild(forest);
  }

  /* --------------------------------------------------------------------------
     Hiệu ứng hiện dần + Đại tiệc tuyết & pháo giấy khi cuộn tới Ngày tròn 5 tháng
     -------------------------------------------------------------------------- */
  function initReveal() {
    const elements = document.querySelectorAll(".reveal");
    if (!elements.length) return;

    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
      elements.forEach(function (node) {
        node.classList.add("is-visible");
      });
      return;
    }

    let celebratedSpecial = false;

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            if (
              !celebratedSpecial &&
              entry.target.classList.contains("chapter-special")
            ) {
              celebratedSpecial = true;
              triggerFiveMonthsCelebration(false);
            }
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -24px 0px" }
    );

    elements.forEach(function (node) {
      observer.observe(node);
    });
  }

  /* --------------------------------------------------------------------------
     Khởi chạy trang
     -------------------------------------------------------------------------- */
  function init() {
    if (typeof CONFIG === "undefined") {
      console.error("Không tìm thấy CONFIG từ content.js");
      return;
    }

    applyMeta(CONFIG.meta);
    renderHero(CONFIG.baby);
    renderLetter(CONFIG.letter);
    renderTimeline(CONFIG.timeline, CONFIG.months);
    renderVideos(CONFIG.videos);
    renderFiveLoves(CONFIG.loves || CONFIG.fiveLoves);
    renderPuzzle(CONFIG.puzzle);
    renderWishes(CONFIG.wishes);
    renderClosing(CONFIG.closing);
    initReveal();
    initScrollProgress();
    initSnowIntro();
    snowField.init();
    confettiField.init();
    hahaStickers.init();
    festiveAudio.init();
    initGlobalDoubleClickMagic();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
