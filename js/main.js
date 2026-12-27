/* =========================================================
   XỬ LÝ TRANG THÔNG TIN CHÍNH:
   - VIDEO NỀN NGÀY / ĐÊM + CÔNG TẮC SÁNG TỐI THUẦN TÚY
   - MỤC TỔNG QUAN: ĐỊNH DANH, DIỆN MẠO (ĐÃ BỎ NỀN XANH & ANIMATION DA/MẮT,
     NƠ 3D GÓC PHẢI ĐÈ LÊN TRÊN THẺ MÁI TÓC), PHONG CÁCH SHOJI & DẢI CHÂN TRỜI
   ========================================================= */
window.MainController = (function () {
  const data = window.CHARACTER_DATA;

  let activeTab = "overview";
  let activeOverviewSub = "identity";
  let activeShojiWing = "outside";

  let activePlaceId = "tinh-lan";
  let activeRelId = "ky-nien";
  let activeRelSub = "info";
  let showingTrioMatrix = false;

  let scrubbedMinutes = null;
  let appearanceCleanup = null;

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  /* ---------------------------------------------------------
     1. CÔNG TẮC SÁNG / TỐI THUẦN TÚY + VIDEO NỀN
     --------------------------------------------------------- */
  function initThemeSwitch() {
    const dayBtn = document.getElementById("theme-day-btn");
    const nightBtn = document.getElementById("theme-night-btn");
    const videoDay = document.getElementById("bg-video-day");
    const videoNight = document.getElementById("bg-video-night");

    [videoDay, videoNight].forEach((vid) => {
      if (!vid) return;
      vid.addEventListener("error", () => {
        vid.style.display = "none";
      });
    });

    function setTheme(mode) {
      document.body.setAttribute("data-theme", mode);
      const isDay = mode === "day";

      if (dayBtn && nightBtn) {
        dayBtn.classList.toggle("is-active", isDay);
        nightBtn.classList.toggle("is-active", !isDay);
        dayBtn.setAttribute("aria-pressed", String(isDay));
        nightBtn.setAttribute("aria-pressed", String(!isDay));
      }

      if (isDay && videoDay && videoDay.style.display !== "none") {
        videoDay.play().catch(() => {});
      }
      if (!isDay && videoNight && videoNight.style.display !== "none") {
        videoNight.play().catch(() => {});
      }
    }

    if (dayBtn) dayBtn.addEventListener("click", () => setTheme("day"));
    if (nightBtn) nightBtn.addEventListener("click", () => setTheme("night"));
  }

  /* ---------------------------------------------------------
     2. SỢI CHỈ ĐỎ CHẠY THEO TAB CHÍNH & SUB-TAB TỔNG QUAN
     --------------------------------------------------------- */
  function positionRedThread() {
    const thread = document.getElementById("tab-red-thread");
    const activeBtn = document.querySelector(".main-tab-btn.is-active");
    if (thread && activeBtn) {
      thread.style.width = `${activeBtn.offsetWidth}px`;
      thread.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    }

    const subThread = document.getElementById("subtab-thread");
    const activeSubBtn = document.querySelector(".subtab-btn.is-active");
    if (subThread && activeSubBtn) {
      subThread.style.width = `${activeSubBtn.offsetWidth}px`;
      subThread.style.transform = `translateX(${activeSubBtn.offsetLeft}px)`;
    }
  }

  function initMainTabs() {
    const tabBtns = document.querySelectorAll(".main-tab-btn");
    const panels = document.querySelectorAll(".main-panel");

    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        if (!target || target === activeTab) return;
        activeTab = target;

        tabBtns.forEach((b) => {
          const on = b.dataset.tab === target;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", String(on));
        });

        panels.forEach((p) => {
          const match = p.dataset.panel === target;
          p.hidden = !match;
          p.classList.toggle("is-active", match);
        });

        requestAnimationFrame(positionRedThread);
      });
    });

    window.addEventListener("resize", positionRedThread);
    requestAnimationFrame(positionRedThread);

    const mainView = document.getElementById("main-view");
    if (mainView) {
      const obs = new MutationObserver(() => {
        if (mainView.classList.contains("is-visible")) {
          setTimeout(positionRedThread, 60);
        }
      });
      obs.observe(mainView, { attributes: true, attributeFilter: ["class"] });
    }
  }

  /* ---------------------------------------------------------
     3. CHIẾC NƠ LỤA 3D BUỘC XÉO GÓC PHẢI CỦA THẺ MÁI TÓC
        (NẰM ĐÈ LÊN TRÊN MẶT THẺ & ĐỔ BÓNG XUỐNG CHỮ)
     --------------------------------------------------------- */
  function initHairBowEffect(host) {
    if (appearanceCleanup) {
      appearanceCleanup();
      appearanceCleanup = null;
    }

    const hairTile = host.querySelector(".mood-tile--hair");
    const hairCanvas = host.querySelector("#hair-ribbon-canvas");
    if (!hairCanvas) return;

    const hCtx = hairCanvas.getContext("2d");
    const size = 148;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    hairCanvas.width = Math.floor(size * dpr);
    hairCanvas.height = Math.floor(size * dpr);
    hCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let hairHover = false;
    let hairHoverBlend = 0;
    let rafId = null;

    function drawMiniSilk(pts, dark = false, biasCut = 0) {
      if (pts.length < 2) return;
      const left = [];
      const right = [];

      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[Math.min(pts.length - 1, i + 1)];
        let dx = p1.x - p0.x;
        let dy = p1.y - p0.y;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;

        const nx = -dy;
        const ny = dx;
        const hw = pts[i].w * 0.5;

        let bx = 0;
        let by = 0;
        if (i === pts.length - 1 && biasCut !== 0) {
          bx = dx * hw * biasCut;
          by = dy * hw * biasCut;
        }

        left.push({ x: pts[i].x + nx * hw + bx, y: pts[i].y + ny * hw + by });
        right.push({ x: pts[i].x - nx * hw - bx, y: pts[i].y - ny * hw - by });
      }

      hCtx.save();
      hCtx.shadowColor = "rgba(32, 4, 8, 0.28)";
      hCtx.shadowBlur = 5.5;
      hCtx.shadowOffsetX = 1.5;
      hCtx.shadowOffsetY = 3;

      hCtx.beginPath();
      hCtx.moveTo(left[0].x, left[0].y);
      for (let i = 1; i < left.length; i++) hCtx.lineTo(left[i].x, left[i].y);
      for (let i = right.length - 1; i >= 0; i--) hCtx.lineTo(right[i].x, right[i].y);
      hCtx.closePath();

      const pStart = pts[0];
      const pEnd = pts[pts.length - 1];
      const grad = hCtx.createLinearGradient(pStart.x, pStart.y, pEnd.x, pEnd.y);
      if (dark) {
        grad.addColorStop(0, "#460B11");
        grad.addColorStop(0.5, "#6E1720");
        grad.addColorStop(1, "#3F090E");
      } else {
        grad.addColorStop(0, "#591118");
        grad.addColorStop(0.38, "#8F252F");
        grad.addColorStop(0.68, "#AA3843");
        grad.addColorStop(1, "#66151D");
      }
      hCtx.fillStyle = grad;
      hCtx.fill();
      hCtx.restore();
    }

    function sampleCubic(p0, p1, p2, p3, steps, wFn) {
      const out = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        const x =
          u * u * u * p0.x +
          3 * u * u * t * p1.x +
          3 * u * t * t * p2.x +
          t * t * t * p3.x;
        const y =
          u * u * u * p0.y +
          3 * u * u * t * p1.y +
          3 * u * t * t * p2.y +
          t * t * t * p3.y;
        out.push({ x, y, w: wFn(t) });
      }
      return out;
    }

    function drawHairBow(now) {
      hCtx.clearRect(0, 0, size, size);
      const t = now * 0.001;
      hairHoverBlend += ((hairHover ? 1 : 0) - hairHoverBlend) * 0.08;
      const wind = 2.4 + hairHoverBlend * 3.0;

      const kx = 104;
      const ky = 34;

      /* 1. Dải dây buộc xéo góc trên phải */
      const strapPts = [];
      for (let i = 0; i <= 18; i++) {
        const s = i / 18;
        const x = 62 + s * 92;
        const y = -6 + s * 92;
        const pinch = 1 - 0.36 * Math.exp(-Math.pow((s - 0.45) / 0.14, 2));
        strapPts.push({ x, y, w: 9.2 * pinch });
      }
      drawMiniSilk(strapPts, false, 0);

      /* 2. Hai vòng nơ phồng mềm nổi rõ hai bên dây xéo */
      const swayLoop = Math.sin(t * 1.5) * (0.9 + hairHoverBlend * 1.2);
      const loopL = sampleCubic(
        { x: kx, y: ky },
        { x: kx - 20, y: ky - 14 - swayLoop * 0.5 },
        { x: kx - 33, y: ky + 5 + swayLoop * 0.4 },
        { x: kx, y: ky + 1.5 },
        16,
        (s) => 5.2 + 4.8 * Math.sin(s * Math.PI)
      );
      const loopR = sampleCubic(
        { x: kx, y: ky },
        { x: kx + 22, y: ky - 9 + swayLoop * 0.4 },
        { x: kx + 31, y: ky + 12 - swayLoop * 0.4 },
        { x: kx, y: ky + 1.5 },
        16,
        (s) => 5.2 + 4.8 * Math.sin(s * Math.PI)
      );
      drawMiniSilk(loopL, true, 0);
      drawMiniSilk(loopR, true, 0);

      /* 3. Hai đuôi lụa mềm đung đưa che tự nhiên lên phía trên mặt thẻ */
      const tailA = [];
      const tailB = [];
      for (let i = 0; i <= 20; i++) {
        const s = i / 20;
        const swA = Math.sin(t * 1.6 - s * 2.5) * wind * Math.pow(s, 1.35);
        const swB = Math.sin(t * 1.6 - s * 2.3 + 0.9) * wind * Math.pow(s, 1.35);

        tailA.push({
          x: kx - 3 - s * 15 - Math.sin(s * Math.PI) * 3 + swA,
          y: ky + 4 + s * 56,
          w: 5.8 + 2.8 * s
        });
        tailB.push({
          x: kx + 3 + s * 15 + Math.sin(s * Math.PI) * 3 + swB,
          y: ky + 4 + s * 48,
          w: 5.5 + 2.5 * s
        });
      }
      drawMiniSilk(tailA, false, 0.55);
      drawMiniSilk(tailB, false, -0.55);

      /* 4. Nút thắt giữa */
      drawMiniSilk([
        { x: kx - 4, y: ky - 3.5, w: 8 },
        { x: kx, y: ky, w: 9.2 },
        { x: kx + 4, y: ky + 3.5, w: 8 }
      ], false, 0);
    }

    function frame(now) {
      if (activeTab === "overview" && activeOverviewSub === "appearance") {
        drawHairBow(now);
      }
      rafId = requestAnimationFrame(frame);
    }

    function onHairEnter() { hairHover = true; }
    function onHairLeave() { hairHover = false; }

    rafId = requestAnimationFrame(frame);
    if (hairTile) {
      hairTile.addEventListener("mouseenter", onHairEnter);
      hairTile.addEventListener("mouseleave", onHairLeave);
    }

    appearanceCleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (hairTile) {
        hairTile.removeEventListener("mouseenter", onHairEnter);
        hairTile.removeEventListener("mouseleave", onHairLeave);
      }
    };
  }

  /* ---------------------------------------------------------
     4. MỤC 1 (PHẦN CHÍNH): ĐỊNH DANH · DIỆN MẠO · PHONG CÁCH
     --------------------------------------------------------- */
  function renderOverviewSubpanel(sub) {
    const host = document.getElementById("overview-subpanel-host");
    if (!host) return;

    if (appearanceCleanup) {
      appearanceCleanup();
      appearanceCleanup = null;
    }

    const ov = data.overview;

    if (sub === "identity") {
      host.innerHTML = `
        <blockquote class="identity-quote">“${ov.identity.quote}”</blockquote>
        <div class="strands-list">
          ${ov.identity.strands.map((st, idx) => `
            <div class="strand-item ${idx === 0 ? "is-open" : ""}">
              <button class="strand-trigger" type="button">
                <span class="strand-heading">${st.title}</span>
                <span class="strand-plus" aria-hidden="true"></span>
              </button>
              <div class="strand-body-wrap">
                <div class="strand-body-inner">
                  <div class="strand-copy">
                    ${st.pair ? `
                      <div class="strand-pair">
                        ${st.pair.map((p) => `
                          <div>
                            <span class="ed-item-label">${p.label}</span>
                            <p>${p.text}</p>
                          </div>
                        `).join("")}
                      </div>
                    ` : `<p>${st.text}</p>`}
                  </div>
                </div>
              </div>
            </div>
          `).join("")}
        </div>
      `;

      host.querySelectorAll(".strand-trigger").forEach((trigger) => {
        trigger.addEventListener("click", () => {
          const item = trigger.closest(".strand-item");
          if (!item) return;
          const wasOpen = item.classList.contains("is-open");
          host.querySelectorAll(".strand-item.is-open").forEach((el) => el.classList.remove("is-open"));
          if (!wasOpen) item.classList.add("is-open");
        });
      });
    } else if (sub === "appearance") {
      const eyesText = ov.appearance.eyes || "Đôi mắt màu xanh dương nhạt nằm dưới hàng mi dày. Bình thường luôn vương ý cười hòa nhã, lúc thả lỏng một mình ánh nhìn lại có nét bình thản hơi mơ màng.";
      const hairText = ov.appearance.hair || "";

      host.innerHTML = `
        <div class="mood-grid">
          <article class="mood-tile mood-tile--body">
            <div class="mood-tile-head">
              <span class="ed-item-label">Hình thể</span>
            </div>
            <div class="mood-metrics">
              <div>
                <span class="metric-num">${ov.appearance.height}</span>
                <span class="metric-cap">Chiều cao</span>
              </div>
              <div>
                <span class="metric-num">${ov.appearance.weight}</span>
                <span class="metric-cap">Cân nặng</span>
              </div>
            </div>
            <p class="ed-item-text">${ov.appearance.body}</p>
          </article>

          <article class="mood-tile mood-tile--skin">
            <div class="mood-tile-head">
              <span class="ed-item-label">Làn da và đường nét</span>
            </div>
            <p class="ed-item-text">${skinText}</p>
          </article>

          <article class="mood-tile mood-tile--eyes">
            <div class="mood-tile-head">
              <span class="ed-item-label">Đôi mắt</span>
            </div>
            <p class="ed-item-text">${eyesText}</p>
          </article>

          <article class="mood-tile mood-tile--hair">
            <canvas id="hair-ribbon-canvas" class="hair-ribbon-canvas" aria-hidden="true"></canvas>
            <div class="mood-tile-head">
              <span class="ed-item-label">Mái tóc</span>
            </div>
            <p class="ed-item-text">${hairText}</p>
          </article>
        </div>
      `;

      requestAnimationFrame(() => initHairBowEffect(host));
    } else if (sub === "style") {
      renderShojiStyle(host);
    }
  }

  function renderShojiStyle(host) {
    const styleData = data.overview.style;
    const keys = ["outside", "special", "inside"];
    if (!keys.includes(activeShojiWing)) activeShojiWing = "outside";

    const curCfg = styleData[activeShojiWing];
    const sideKeys = keys.filter((k) => k !== activeShojiWing);
    const looks = curCfg.looks || [];
    const gridClass = looks.length >= 3 ? "lookbook-grid lookbook-grid--three" : "lookbook-grid";

    host.innerHTML = `
      <div class="folio-stack">
        <div class="folio-mobile-tabs" role="tablist" aria-label="Chọn nhóm trang phục">
          ${keys.map((k) => `
            <button class="folio-mobile-tab ${k === activeShojiWing ? "is-active" : ""}" type="button" data-folio-key="${k}">
              ${styleData[k].num} · ${styleData[k].shortLabel}
            </button>
          `).join("")}
        </div>

        <div class="folio-back-sheet" aria-hidden="true"></div>

        <div class="folio-side-tabs">
          ${sideKeys.map((k) => `
            <button class="folio-side-tab" type="button" data-folio-key="${k}" aria-label="Mở phần ${styleData[k].title}">
              <span class="folio-side-num">${styleData[k].num}</span>
              <span class="folio-side-label">${styleData[k].shortLabel}</span>
              <span class="folio-side-dot" aria-hidden="true"></span>
            </button>
          `).join("")}
        </div>

        <article class="folio-front">
          <div class="shoji-head">
            <h3 class="shoji-title">${curCfg.title}</h3>
            <p class="shoji-summary">${curCfg.summary || ""}</p>
          </div>

          <div class="${gridClass}">
            ${looks.map((look) => {
              const fitClass = look.fit === "contain" ? "lookbook-photo-mat--contain" : "lookbook-photo-mat--cover";
              const hasUrl = look.sourceUrl && look.sourceUrl.trim() !== "";
              const sourceHtml = hasUrl
                ? `<a class="lookbook-source" href="${look.sourceUrl}" target="_blank" rel="noopener noreferrer">Nguồn ảnh: ${look.sourceLabel || "Pinterest"} ↗</a>`
                : `<span class="lookbook-source">Nguồn ảnh: ${look.sourceLabel || "Pinterest"}</span>`;

              return `
                <figure class="lookbook-card">
                  <div class="lookbook-photo-mat ${fitClass}">
                    <img src="${look.image}" alt="${look.alt}" loading="lazy">
                  </div>
                  <figcaption class="lookbook-caption">${look.caption}</figcaption>
                  ${sourceHtml}
                </figure>
              `;
            }).join("")}
          </div>

          <p class="lookbook-disclaimer">${styleData.disclaimer || ""}</p>
        </article>
      </div>
    `;

    const stack = host.querySelector(".folio-stack");
    host.querySelectorAll(".folio-side-tab").forEach((tab) => {
      tab.addEventListener("mouseenter", () => {
        if (stack) stack.classList.add("is-back-hover");
      });
      tab.addEventListener("mouseleave", () => {
        if (stack) stack.classList.remove("is-back-hover");
      });
    });

    host.querySelectorAll("[data-folio-key]").forEach((el) => {
      el.addEventListener("click", () => {
        const key = el.dataset.folioKey;
        if (!key || key === activeShojiWing) return;
        activeShojiWing = key;
        renderShojiStyle(host);
      });
    });
  }

  function initOverviewSubtabs() {
    const btns = document.querySelectorAll(".subtab-btn");
    const host = document.getElementById("overview-subpanel-host");
    let switchTimer = null;

    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const sub = btn.dataset.subtab;
        if (!sub || sub === activeOverviewSub) return;
        activeOverviewSub = sub;

        btns.forEach((b) => b.classList.toggle("is-active", b.dataset.subtab === sub));
        requestAnimationFrame(positionRedThread);

        if (!host) {
          renderOverviewSubpanel(sub);
          return;
        }

        clearTimeout(switchTimer);
        host.classList.add("is-switching");

        switchTimer = setTimeout(() => {
          renderOverviewSubpanel(sub);
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              host.classList.remove("is-switching");
            });
          });
        }, 170);
      });
    });

    renderOverviewSubpanel(activeOverviewSub);
    requestAnimationFrame(positionRedThread);
  }

  /* ---------------------------------------------------------
     5. MỤC 1 (PHẦN DƯỚI): DẢI ÁNH SÁNG CHÂN TRỜI 24 GIỜ KÉO MƯỢT
     --------------------------------------------------------- */
  function findSlotIndexByMinutes(mins) {
    const list = data.schedule;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (s.startMin < s.endMin) {
        if (mins >= s.startMin && mins < s.endMin) return i;
      } else {
        if (mins >= s.startMin || mins < s.endMin) return i;
      }
    }
    return 0;
  }

  function updateHorizonDisplay() {
    const now = new Date();
    const realMins = now.getHours() * 60 + now.getMinutes();
    const activeMins = scrubbedMinutes !== null ? scrubbedMinutes : realMins;
    const slotIdx = findSlotIndexByMinutes(activeMins);
    const slot = data.schedule[slotIdx];

    const h = Math.floor(activeMins / 60) % 24;
    const m = activeMins % 60;

    const labelEl = document.getElementById("horizon-label");
    const clockEl = document.getElementById("horizon-clock");
    const resetEl = document.getElementById("horizon-reset-btn");
    const orbEl = document.getElementById("horizon-orb");
    const orbCore = orbEl ? orbEl.querySelector(".horizon-orb-core") : null;
    const rangeEl = document.getElementById("horizon-range");
    const textEl = document.getElementById("horizon-text");
    const trackEl = document.getElementById("horizon-track");

    if (clockEl) clockEl.textContent = `${pad2(h)}:${pad2(m)}`;
    if (labelEl) {
      labelEl.innerHTML = scrubbedMinutes !== null
        ? "MỐC GIỜ ĐANG XEM"
        : '<i class="live-pulse"></i> GIỜ HIỆN TẠI';
    }
    if (resetEl) resetEl.hidden = scrubbedMinutes === null;
    if (rangeEl) rangeEl.textContent = slot.range;
    if (textEl) textEl.textContent = slot.text;
    if (trackEl) trackEl.setAttribute("aria-valuenow", String(activeMins));

    const pct = (activeMins / 1439) * 100;
    if (orbEl) orbEl.style.left = `${pct}%`;

    if (orbCore) {
      if (activeMins >= 330 && activeMins < 480) {
        orbCore.style.background = "#FFE0C6";
        orbCore.style.boxShadow = "0 0 16px rgba(242, 178, 140, 0.9)";
      } else if (activeMins >= 480 && activeMins < 1020) {
        orbCore.style.background = "#FFFFFF";
        orbCore.style.boxShadow = "0 0 16px rgba(180, 212, 232, 0.95)";
      } else if (activeMins >= 1020 && activeMins < 1170) {
        orbCore.style.background = "#FFD29D";
        orbCore.style.boxShadow = "0 0 18px rgba(232, 148, 96, 0.95)";
      } else {
        orbCore.style.background = "#F4E5C2";
        orbCore.style.boxShadow = "0 0 14px rgba(201, 169, 110, 0.85)";
      }
    }

    document.querySelectorAll(".milestone-btn").forEach((btn, idx) => {
      btn.classList.toggle("is-active", idx === slotIdx);
    });
  }

  function initHorizonBar() {
    const track = document.getElementById("horizon-track");
    const milestonesWrap = document.getElementById("horizon-milestones");
    const resetBtn = document.getElementById("horizon-reset-btn");
    if (!track) return;

    if (milestonesWrap) {
      milestonesWrap.innerHTML = data.schedule.map((slot, idx) => `
        <button class="milestone-btn" type="button" data-slot-idx="${idx}">${slot.shortTime}</button>
      `).join("");

      milestonesWrap.querySelectorAll(".milestone-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.slotIdx);
          scrubbedMinutes = data.schedule[idx].startMin;
          updateHorizonDisplay();
        });
      });
    }

    let isScrubbing = false;

    function scrubFromClientX(clientX) {
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      scrubbedMinutes = Math.round(ratio * 1439);
      updateHorizonDisplay();
    }

    track.addEventListener("pointerdown", (e) => {
      isScrubbing = true;
      scrubFromClientX(e.clientX);
      try { track.setPointerCapture(e.pointerId); } catch (_) {}
    });

    track.addEventListener("pointermove", (e) => {
      if (!isScrubbing) return;
      scrubFromClientX(e.clientX);
    });

    function stopScrub(e) {
      if (!isScrubbing) return;
      isScrubbing = false;
      try { track.releasePointerCapture(e.pointerId); } catch (_) {}
    }

    track.addEventListener("pointerup", stopScrub);
    track.addEventListener("pointercancel", stopScrub);

    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const now = new Date();
        const cur = scrubbedMinutes !== null ? scrubbedMinutes : now.getHours() * 60 + now.getMinutes();
        scrubbedMinutes = (cur + (e.key === "ArrowRight" ? 20 : -20) + 1440) % 1440;
        updateHorizonDisplay();
      }
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        scrubbedMinutes = null;
        updateHorizonDisplay();
      });
    }

    updateHorizonDisplay();
    setInterval(updateHorizonDisplay, 20000);
  }

  /* ---------------------------------------------------------
     6. MỤC 2, 3, 4 (GIỮ HOẠT ĐỘNG ỔN ĐỊNH ĐỂ TINH CHỈNH TỪNG MỤC)
     --------------------------------------------------------- */
  function renderBlueprintStage(placeId) {
    const stage = document.getElementById("place-blueprint-stage");
    const place = data.places.find((p) => p.id === placeId) || data.places[0];
    if (!stage || !place) return;

    stage.innerHTML = `
      <div class="stage-atmosphere stage-atmosphere--${place.id}"></div>
      <div class="blueprint-inner">
        <p class="blueprint-coord">${place.code}</p>
        <h2 class="blueprint-title">${place.name}</h2>
        <p class="blueprint-sub">${place.subtitle}</p>
        <div class="blueprint-divider"></div>
        <p class="blueprint-desc">${place.desc}</p>
      </div>
      <div class="blueprint-footer">
        <span>${place.metaA}</span>
        <span>${place.metaB}</span>
      </div>
      <span class="blueprint-watermark" aria-hidden="true" lang="zh-Hans">${place.zh}</span>
    `;
  }

  function initWorldSection() {
    const subBtns = document.querySelectorAll(".world-subtab-btn");
    const placesView = document.getElementById("world-places-view");
    const artistsView = document.getElementById("world-artists-view");

    subBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const sub = btn.dataset.worldSub;
        subBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.worldSub === sub));
        if (placesView) placesView.hidden = sub !== "places";
        if (artistsView) artistsView.hidden = sub !== "artists";
      });
    });

    const axisList = document.getElementById("places-axis-list");
    if (axisList) {
      axisList.innerHTML = data.places.map((p) => `
        <li>
          <button class="place-axis-btn ${p.id === activePlaceId ? "is-active" : ""}" type="button" data-place="${p.id}">
            <span class="place-axis-code">${p.code}</span>
            <span class="place-axis-name">${p.name}</span>
          </button>
        </li>
      `).join("");

      axisList.querySelectorAll(".place-axis-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          activePlaceId = btn.dataset.place;
          axisList.querySelectorAll(".place-axis-btn").forEach((b) => {
            b.classList.toggle("is-active", b.dataset.place === activePlaceId);
          });
          renderBlueprintStage(activePlaceId);
        });
      });

      renderBlueprintStage(activePlaceId);
    }

    const rosterGrid = document.getElementById("artists-roster-grid");
    if (rosterGrid) {
      rosterGrid.classList.add("has-focus");
      rosterGrid.innerHTML = data.artists.map((col, colIdx) => `
        <div class="roster-col">
          <div class="roster-col-head">
            <h3 class="roster-col-title">${col.group}</h3>
            <span class="roster-col-sub">${col.subtitle}</span>
          </div>
          <ul class="roster-list">
            ${col.members.map((m, mIdx) => `
              <li class="roster-item ${colIdx === 0 && mIdx === 0 ? "is-open" : ""}">
                <button class="roster-row-btn" type="button">
                  <span class="roster-name-wrap">
                    <i class="roster-dot"></i>
                    <span class="roster-name">${m.name}</span>
                  </span>
                  <span class="roster-age">${m.age}</span>
                </button>
                <p class="roster-note">${m.note}</p>
              </li>
            `).join("")}
          </ul>
        </div>
      `).join("");

      rosterGrid.querySelectorAll(".roster-row-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = btn.closest(".roster-item");
          if (!item) return;
          const wasOpen = item.classList.contains("is-open");
          rosterGrid.querySelectorAll(".roster-item.is-open").forEach((el) => el.classList.remove("is-open"));
          if (!wasOpen) {
            item.classList.add("is-open");
            rosterGrid.classList.add("has-focus");
          } else {
            rosterGrid.classList.remove("has-focus");
          }
        });
      });
    }
  }

  function updateRelationsReader() {
    const zhEl = document.getElementById("rel-zh");
    const nameEl = document.getElementById("rel-name-vi");
    const metaEl = document.getElementById("rel-meta");
    const subtabsEl = document.getElementById("rel-subtabs");
    const contentEl = document.getElementById("rel-content");
    const trioBtn = document.getElementById("trio-matrix-btn");

    const primaryPaths = document.querySelectorAll(".thread-primary");
    const secondaryPaths = document.querySelectorAll(".thread-secondary");
    const nodes = document.querySelectorAll(".constellation-node");

    if (trioBtn) trioBtn.classList.toggle("is-active", showingTrioMatrix);

    if (showingTrioMatrix) {
      nodes.forEach((n) => n.classList.remove("is-selected"));
      primaryPaths.forEach((p) => p.classList.remove("is-highlighted"));
      secondaryPaths.forEach((p) => p.classList.add("is-highlighted"));

      if (zhEl) zhEl.textContent = "关系网";
      if (nameEl) nameEl.textContent = "Liên kết nội bộ";
      if (metaEl) metaEl.textContent = "Quan hệ giữa Hứa Kỳ Niên, Lâm Tiểu Mễ cùng Hứa Duật Thâm";
      if (subtabsEl) subtabsEl.hidden = true;
      if (contentEl) {
        contentEl.innerHTML = data.relations.trio.map((t) => `
          <div class="trio-item">
            <span class="trio-pair">${t.pair}</span>
            <p>${t.text}</p>
          </div>
        `).join("");
      }
      return;
    }

    const person = data.relations[activeRelId];
    if (!person) return;

    nodes.forEach((n) => n.classList.toggle("is-selected", n.dataset.rel === activeRelId));
    primaryPaths.forEach((p) => p.classList.toggle("is-highlighted", p.dataset.target === activeRelId));
    secondaryPaths.forEach((p) => p.classList.remove("is-highlighted"));

    if (zhEl) zhEl.textContent = person.zh;
    if (nameEl) nameEl.textContent = person.name;
    if (metaEl) metaEl.textContent = person.meta;
    if (subtabsEl) subtabsEl.hidden = false;
    if (contentEl) {
      contentEl.innerHTML = `<p>${activeRelSub === "info" ? person.info : person.bond}</p>`;
    }
  }

  function initRelationsSection() {
    const nodes = document.querySelectorAll(".constellation-node");
    const subBtns = document.querySelectorAll(".rel-subtab-btn");
    const trioBtn = document.getElementById("trio-matrix-btn");

    nodes.forEach((node) => {
      node.addEventListener("click", () => {
        showingTrioMatrix = false;
        activeRelId = node.dataset.rel;
        updateRelationsReader();
      });
    });

    subBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeRelSub = btn.dataset.relSub;
        subBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.relSub === activeRelSub));
        updateRelationsReader();
      });
    });

    if (trioBtn) {
      trioBtn.addEventListener("click", () => {
        showingTrioMatrix = !showingTrioMatrix;
        updateRelationsReader();
      });
    }

    updateRelationsReader();
  }

  function getCatSilhouetteSvg(id) {
    if (id === "tranchau") {
      return `
        <svg class="cat-silhouette-svg" viewBox="0 0 100 100" aria-hidden="true">
          <path d="M34 32 L38 18 L47 27 Q54 25 60 27 L68 18 L71 32 Q77 40 73 50 Q78 65 73 78 Q60 83 45 81 Q31 79 27 65 Q23 50 32 42 Q30 36 34 32 Z M26 70 Q15 65 18 54 Q21 47 28 53" />
        </svg>
      `;
    }
    if (id === "banhbao") {
      return `
        <svg class="cat-silhouette-svg" viewBox="0 0 100 100" aria-hidden="true">
          <path d="M26 76 Q22 52 34 40 Q32 25 40 16 L48 26 Q55 24 61 26 L69 16 Q76 26 72 41 Q82 54 76 76 Q58 83 26 76 Z M76 74 Q89 68 85 52 Q82 42 74 49" />
        </svg>
      `;
    }
    return `
      <svg class="cat-silhouette-svg" viewBox="0 0 100 100" aria-hidden="true">
        <path d="M28 77 Q25 56 36 44 Q33 28 38 17 L48 28 Q54 26 61 29 L70 16 Q76 28 70 43 Q78 58 72 77 Q52 82 28 77 Z M29 73 Q14 58 21 40 Q25 32 32 41" />
      </svg>
    `;
  }

  function initHomeSection() {
    const subBtns = document.querySelectorAll(".home-subtab-btn");
    const catsView = document.getElementById("home-cats-view");
    const routineView = document.getElementById("home-routine-view");

    subBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const sub = btn.dataset.homeSub;
        subBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.homeSub === sub));
        if (catsView) catsView.hidden = sub !== "cats";
        if (routineView) routineView.hidden = sub !== "routine";
      });
    });

    const catsGrid = document.getElementById("cats-polaroid-grid");
    if (catsGrid) {
      catsGrid.innerHTML = data.home.cats.map((cat) => `
        <button class="cat-card" type="button" aria-label="Lật thẻ xem tính cách bé ${cat.name}">
          <div class="cat-card-inner">
            <div class="cat-card-front">
              <span class="washi-tape washi-tape--${cat.id}" aria-hidden="true"></span>
              <div class="cat-photo-frame cat-photo-frame--${cat.id}">
                ${getCatSilhouetteSvg(cat.id)}
                <span class="cat-coat-tag">${cat.coat}</span>
              </div>
              <div>
                <div class="cat-front-footer">
                  <strong class="cat-name">${cat.name}</strong>
                  <span class="cat-gender">${cat.gender}</span>
                </div>
                <p class="cat-flip-cue">Chạm để lật xem tính cách</p>
              </div>
            </div>

            <div class="cat-card-back">
              <span class="washi-tape washi-tape--${cat.id}" aria-hidden="true"></span>
              <div class="cat-back-head">
                <strong class="cat-name">${cat.name}</strong>
                <p class="cat-back-breed">${cat.breed} · ${cat.gender}</p>
              </div>
              <p class="cat-back-desc">${cat.desc}</p>
              <span class="cat-flip-cue">Chạm lại để úp thẻ</span>
            </div>
          </div>
        </button>
      `).join("");

      catsGrid.querySelectorAll(".cat-card").forEach((card) => {
        card.addEventListener("click", () => {
          card.classList.toggle("is-flipped");
        });
      });
    }

    const notebook = document.getElementById("notebook-spread");
    if (notebook) {
      const left = data.home.routineLeft;
      const right = data.home.routineRight;

      notebook.innerHTML = `
        <div class="notebook-page">
          <h3 class="notebook-page-title">${left.title}</h3>
          ${left.entries.map((e) => `
            <div class="notebook-entry">
              <span class="ed-item-label">${e.label}</span>
              <p class="ed-item-text">${e.text}</p>
            </div>
          `).join("")}
          <div class="dusk-postcard" aria-hidden="true">
            <div class="dusk-art"></div>
            <span class="dusk-caption">Hoàng hôn sông Hoàng Phố</span>
          </div>
        </div>
        <div class="notebook-page">
          <h3 class="notebook-page-title">${right.title}</h3>
          ${right.entries.map((e) => `
            <div class="notebook-entry">
              <span class="ed-item-label">${e.label}</span>
              <p class="ed-item-text">${e.text}</p>
            </div>
          `).join("")}
          <div class="notebook-entry">
            <span class="ed-item-label">Phố ẩm thực đêm Thượng Hải</span>
            <div class="food-stamps">
              ${right.dishes.map((dish) => `<span class="food-stamp">${dish}</span>`).join("")}
            </div>
          </div>
        </div>
      `;
    }
  }

  function init() {
    initThemeSwitch();
    initMainTabs();
    initOverviewSubtabs();
    initHorizonBar();
    initWorldSection();
    initRelationsSection();
    initHomeSection();
  }

  return { init };
})();