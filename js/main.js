/* =========================================================
   XỬ LÝ TRANG THÔNG TIN CHÍNH:
   - NỀN VIDEO NGÀY / ĐÊM + CÔNG TẮC SÁNG TỐI
   - MỤC 1 (GIỮ NGUYÊN) + TỰ DỪNG VÒNG LẶP NƠ LỤA KHI ĐỔI TAB
   - MỤC 2, 3, 4 THIẾT KẾ LẠI ĐỒNG BỘ VÀ CHUYỂN ĐỘNG MƯỢT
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
  let hairBowLoop = null;

  let placeSwapTimer = null;
  let relSwapTimer = null;
  let relSubSwapTimer = null;

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function splitMeta(raw) {
    const idx = raw.indexOf(":");
    if (idx === -1) return { label: "Thông tin", value: raw };
    return {
      label: raw.slice(0, idx).trim(),
      value: raw.slice(idx + 1).trim()
    };
  }

  /* ---------------------------------------------------------
     1. CÔNG TẮC SÁNG / TỐI + VIDEO NỀN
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
     2. SỢI CHỈ ĐỎ TRƯỢT CHO MỌI THANH TAB VÀ SUBTAB
     --------------------------------------------------------- */
  function moveThread(threadId, btnSelector) {
    const thread = document.getElementById(threadId);
    const activeBtn = document.querySelector(btnSelector);
    if (!thread || !activeBtn) return;

    const width = activeBtn.offsetWidth;
    if (width === 0) return;

    thread.style.width = `${width}px`;
    thread.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
  }

  function positionRedThread() {
    moveThread("tab-red-thread", ".main-tab-btn.is-active");
    moveThread("subtab-thread", ".subtab-btn.is-active");
    moveThread("world-subtab-thread", ".world-subtab-btn.is-active");
    moveThread("rel-subtab-thread", ".rel-subtab-btn.is-active");
    moveThread("home-subtab-thread", ".home-subtab-btn.is-active");
    moveThread("modal-subtab-thread", ".modal-subtab-btn.is-active");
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

        /* Dừng vòng lặp nơ lụa khi rời Mục 1 và chạy lại khi quay về */
        if (target === "overview") {
          if (hairBowLoop) hairBowLoop.start();
        } else {
          if (hairBowLoop) hairBowLoop.stop();
        }

        requestAnimationFrame(positionRedThread);
      });
    });

    /* Tạm dừng nơ lụa khi người dùng chuyển sang tab trình duyệt khác */
    document.addEventListener("visibilitychange", () => {
      if (!hairBowLoop) return;
      if (document.hidden) {
        hairBowLoop.stop();
      } else if (activeTab === "overview" && activeOverviewSub === "appearance") {
        hairBowLoop.start();
      }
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
     3. CHIẾC NƠ LỤA 3D TRÊN THẺ MÁI TÓC (CÓ DỪNG / CHẠY LẠI)
     --------------------------------------------------------- */
  function initHairBowEffect(host) {
    if (hairBowLoop) {
      hairBowLoop.destroy();
      hairBowLoop = null;
    }

    const hairTile = host.querySelector(".mood-tile--hair");
    const hairCanvas = host.querySelector("#hair-ribbon-canvas");
    if (!hairCanvas) return;

    const hCtx = hairCanvas.getContext("2d");
    if (!hCtx) return;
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

      const strapPts = [];
      for (let i = 0; i <= 18; i++) {
        const s = i / 18;
        const x = 62 + s * 92;
        const y = -6 + s * 92;
        const pinch = 1 - 0.36 * Math.exp(-Math.pow((s - 0.45) / 0.14, 2));
        strapPts.push({ x, y, w: 9.2 * pinch });
      }
      drawMiniSilk(strapPts, false, 0);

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

      drawMiniSilk([
        { x: kx - 4, y: ky - 3.5, w: 8 },
        { x: kx, y: ky, w: 9.2 },
        { x: kx + 4, y: ky + 3.5, w: 8 }
      ], false, 0);
    }

    function frame(now) {
      if (activeTab !== "overview" || activeOverviewSub !== "appearance" || document.hidden) {
        rafId = null;
        return;
      }
      drawHairBow(now);
      rafId = requestAnimationFrame(frame);
    }

    function start() {
      if (rafId !== null) return;
      if (activeTab !== "overview" || activeOverviewSub !== "appearance" || document.hidden) return;
      rafId = requestAnimationFrame(frame);
    }

    function stop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function onHairEnter() { hairHover = true; }
    function onHairLeave() { hairHover = false; }

    function destroy() {
      stop();
      if (hairTile) {
        hairTile.removeEventListener("mouseenter", onHairEnter);
        hairTile.removeEventListener("mouseleave", onHairLeave);
      }
    }

    if (hairTile) {
      hairTile.addEventListener("mouseenter", onHairEnter);
      hairTile.addEventListener("mouseleave", onHairLeave);
    }

    hairBowLoop = { start, stop, destroy };
    start();
  }

  /* ---------------------------------------------------------
     4. MỤC 1 (PHẦN CHÍNH): GIỮ NGUYÊN HOÀN TOÀN
     --------------------------------------------------------- */
  function renderOverviewSubpanel(sub) {
    const host = document.getElementById("overview-subpanel-host");
    if (!host) return;

    if (hairBowLoop) {
      hairBowLoop.destroy();
      hairBowLoop = null;
    }

    const ov = data.overview;

    if (sub === "identity") {
      const idData = ov.identity;
      const hasSourceUrl = idData.portraitSourceUrl && idData.portraitSourceUrl.trim() !== "";
      const sourceHtml = hasSourceUrl
        ? `<a class="identity-portrait-source" href="${idData.portraitSourceUrl}" target="_blank" rel="noopener noreferrer">Nguồn ảnh: ${idData.portraitSourceLabel || "Tensor"} ↗</a>`
        : `<span class="identity-portrait-source">Nguồn ảnh: ${idData.portraitSourceLabel || "Tensor"}</span>`;

      host.innerHTML = `
        <div class="identity-spread">
          <div class="identity-portrait-col">
            <div class="identity-portrait-stack">
              <div class="identity-portrait-mat">
                <div class="identity-portrait-frame">
                  <img src="${idData.portrait}" alt="${idData.portraitAlt || "Chân dung minh họa Yến Thừa An"}">
                </div>
              </div>
            </div>
            ${sourceHtml}
            <p class="identity-portrait-note">${idData.portraitNote || ""}</p>
          </div>

          <div class="identity-info-col">
            <blockquote class="identity-quote">“${idData.quote}”</blockquote>
            <div class="strands-list">
              ${idData.strands.map((st, idx) => `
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
          </div>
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
      const skinText = ov.appearance.skin || "";
      const eyesText = ov.appearance.eyes || "";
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
     5. MỤC 1 (PHẦN DƯỚI): DẢI ÁNH SÁNG CHÂN TRỜI 24 GIỜ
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
     6. MỤC 2: BỐI CẢNH · TINH LAN (XẤP BƯU THIẾP A2)
     --------------------------------------------------------- */
  function attachImageFallback(imgEl, frameEl) {
    if (!imgEl || !frameEl) return;
    imgEl.addEventListener("error", () => {
      frameEl.classList.add("is-img-missing");
    });
  }

  function writePlaceDossier(placeId) {
    const stage = document.getElementById("place-deck-stage");
    const list = data.places;
    const idx = Math.max(0, list.findIndex((p) => p.id === placeId));
    const place = list[idx];
    if (!stage || !place) return;

    const metaA = splitMeta(place.metaA);
    const metaB = splitMeta(place.metaB);
    const curStr = pad2(idx + 1);
    const totalStr = pad2(list.length);
    const imgSrc = place.image || `assets/images/place-${place.id}.png`;

    stage.innerHTML = `
      <figure class="spotlight-postcard">
        <div class="postcard-art-frame">
          <img src="${imgSrc}" alt="${place.name} — ${place.subtitle}">
          <div class="postcard-art-fallback" aria-hidden="true">
            <span class="fallback-zh" lang="zh-Hans">${place.zh}</span>
            <span class="fallback-note">${place.name}</span>
          </div>
        </div>
        <figcaption class="spotlight-postcard-foot">
          <span>THƯỢNG HẢI · 2027</span>
          <span class="spotlight-postcard-zh" lang="zh-Hans">${place.zh}</span>
        </figcaption>
      </figure>

      <div class="spotlight-sheet">
        <div class="spotlight-postmark" aria-hidden="true">
          <span class="spotlight-postmark-zh" lang="zh-Hans">${place.zh}</span>
          <span class="spotlight-postmark-yr">2027</span>
        </div>

        <p class="dossier-coord">${place.code}</p>
        <h3 class="dossier-title">${place.name}</h3>
        <p class="dossier-subtitle">${place.subtitle}</p>
        <div class="dossier-divider" aria-hidden="true"></div>
        <p class="dossier-desc">${place.desc}</p>

        <div class="spotlight-meta">
          <div>
            <span class="dossier-meta-label">${metaA.label}</span>
            <p class="dossier-meta-value">${metaA.value}</p>
          </div>
          <div>
            <span class="dossier-meta-label">${metaB.label}</span>
            <p class="dossier-meta-value">${metaB.value}</p>
          </div>
        </div>

        <div class="spotlight-controls">
          <span class="spotlight-count">${curStr} / ${totalStr}</span>
          <div class="dossier-pager">
            <button class="pager-btn" type="button" data-place-step="-1" aria-label="Xem tấm bưu thiếp trước" title="Tấm trước">←</button>
            <button class="pager-btn" type="button" data-place-step="1" aria-label="Xem tấm bưu thiếp tiếp theo" title="Tấm tiếp theo">→</button>
          </div>
        </div>
      </div>
    `;

    attachImageFallback(
      stage.querySelector(".postcard-art-frame img"),
      stage.querySelector(".postcard-art-frame")
    );

    stage.querySelectorAll("[data-place-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const step = Number(btn.dataset.placeStep);
        const nextIdx = (idx + step + list.length) % list.length;
        selectPlace(list[nextIdx].id, true);
      });
    });
  }

  function selectPlace(placeId, animate = true) {
    if (animate && placeId === activePlaceId) return;
    activePlaceId = placeId;

    const fanDeck = document.getElementById("places-fan-deck");
    if (fanDeck) {
      fanDeck.querySelectorAll(".fan-card").forEach((card) => {
        const on = card.dataset.place === activePlaceId;
        card.classList.toggle("is-active", on);
        card.setAttribute("aria-pressed", String(on));
        if (on && animate && window.matchMedia("(max-width: 680px)").matches) {
          card.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        }
      });
    }

    const stage = document.getElementById("place-deck-stage");
    if (!stage) return;

    if (!animate) {
      writePlaceDossier(activePlaceId);
      return;
    }

    clearTimeout(placeSwapTimer);
    stage.classList.add("is-drawing");
    placeSwapTimer = setTimeout(() => {
      writePlaceDossier(activePlaceId);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          stage.classList.remove("is-drawing");
        });
      });
    }, 165);
  }

  function initWorldSection() {
    const subBtns = document.querySelectorAll(".world-subtab-btn");
    const placesView = document.getElementById("world-places-view");
    const artistsView = document.getElementById("world-artists-view");

    subBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const sub = btn.dataset.worldSub;
        subBtns.forEach((b) => {
          const on = b.dataset.worldSub === sub;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", String(on));
        });

        if (placesView) {
          placesView.hidden = sub !== "places";
          placesView.classList.toggle("is-active", sub === "places");
        }
        if (artistsView) {
          artistsView.hidden = sub !== "artists";
          artistsView.classList.toggle("is-active", sub === "artists");
        }

        requestAnimationFrame(positionRedThread);
      });
    });

    const fanDeck = document.getElementById("places-fan-deck");
    if (fanDeck) {
      const list = data.places;
      const mid = (list.length - 1) / 2;

      fanDeck.innerHTML = list.map((p, idx) => {
        const d = idx - mid;
        const abs = Math.abs(d);
        const tilt = idx % 2 === 0 ? -1.4 : 1.4;
        const imgSrc = p.image || `assets/images/place-${p.id}.png`;
        const isActive = p.id === activePlaceId;

        return `
          <button
            class="fan-card ${isActive ? "is-active" : ""}"
            type="button"
            role="listitem"
            data-place="${p.id}"
            aria-pressed="${isActive}"
            aria-label="Rút tấm bưu thiếp ${p.name}"
            style="--d: ${d}; --abs: ${abs}; --tilt: ${tilt};"
          >
            <div class="fan-art-frame">
              <img src="${imgSrc}" alt="" loading="lazy">
              <div class="postcard-art-fallback" aria-hidden="true">
                <span class="fallback-zh" lang="zh-Hans">${p.zh}</span>
              </div>
            </div>
            <div class="fan-card-meta">
              <span class="fan-card-name">${p.name}</span>
              <span class="fan-card-num">${pad2(idx + 1)}</span>
            </div>
          </button>
        `;
      }).join("");

      fanDeck.querySelectorAll(".fan-card").forEach((card) => {
        attachImageFallback(
          card.querySelector(".fan-art-frame img"),
          card.querySelector(".fan-art-frame")
        );

        card.addEventListener("click", () => {
          selectPlace(card.dataset.place, true);
        });
      });

      selectPlace(activePlaceId, false);
    }
  }

  const rosterGrid = document.getElementById("artists-roster-grid");
    if (rosterGrid && data.artists.length >= 3) {
      const thoiDu = data.artists[0];
      const soVan = data.artists[1];
      const solo = data.artists[2];

      let vinylIdx = 0;
      let passIdx = 0;
      let vinylSwapTimer = null;

      let staffSwapTimer = null;
      const notePitches = [16, 48, 32, 8];
      const firstSoVan = soVan.members[0];

      function getAuteurEmblem(idx) {
        if (idx === 0) {
          /* Khung phim điện ảnh mảnh */
          return `
            <svg class="auteur-emblem" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="1.5"></rect>
              <path d="M7.5 5v14M16.5 5v14M3 9.5h4.5M3 14.5h4.5M16.5 9.5H21M16.5 14.5H21"></path>
            </svg>
          `;
        }
        if (idx === 1) {
          /* Ngôi sao bốn cánh tối giản */
          return `
            <svg class="auteur-emblem" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 3c.6 4.4 4.6 8.4 9 9-4.4.6-8.4 4.6-9 9-.6-4.4-4.6-8.4-9-9 4.4-.6 8.4-4.6 9-9z"></path>
            </svg>
          `;
        }
        /* Sóng âm tối giản */
        return `
          <svg class="auteur-emblem" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" aria-hidden="true">
            <path d="M4 10v4M8 7v10M12 4v16M16 7.5v9M20 10.5v3"></path>
          </svg>
        `;
      }

      const firstThoiDu = thoiDu.members[0];

      rosterGrid.innerHTML = `
        <!-- 01. THỜI DƯ: BÌA ĐĨA THAN & TRACKLIST -->
        <section class="artist-exhibit">
          <div class="exhibit-head">
            <div class="exhibit-title-group">
              <span class="exhibit-num">01 · NHÓM NHẠC NAM</span>
              <h3 class="exhibit-title">${thoiDu.group}</h3>
            </div>
            <span class="exhibit-sub">${thoiDu.subtitle}</span>
          </div>

          <div class="vinyl-showcase">
            <div id="vinyl-stage" class="vinyl-stage">
              <div class="vinyl-disc" aria-hidden="true">
                <div class="vinyl-disc-sheen"></div>
                <div class="vinyl-label">
                  <span id="vinyl-label-num" class="vinyl-label-num">01</span>
                  <span class="vinyl-label-hole"></span>
                  <span class="vinyl-label-brand">TINH LAN</span>
                </div>
              </div>

              <svg class="vinyl-tonearm" viewBox="0 0 62 112" fill="none" aria-hidden="true">
                <circle cx="48" cy="18" r="8" fill="var(--card-active-bg)" stroke="var(--hairline-strong)" stroke-width="1.4"></circle>
                <circle cx="48" cy="18" r="3" fill="var(--accent-primary)"></circle>
                <path d="M48 18 L43 72 L25 96" stroke="var(--accent-primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
                <rect x="19" y="92" width="11" height="7" rx="1.2" transform="rotate(-38 25 96)" fill="var(--ink-primary)"></rect>
              </svg>

              <div class="vinyl-sleeve">
                <div class="sleeve-top">
                  <span>TINH LAN</span>
                  <span>2027</span>
                </div>
                <div class="sleeve-center">
                  <span class="sleeve-kicker">BẢN THU ĐẦU TIÊN</span>
                  <strong class="sleeve-name">Thời<br>Dư</strong>
                </div>
                <div class="sleeve-lines" aria-hidden="true">
                  <span></span><span></span><span></span>
                </div>
              </div>
            </div>

            <div class="vinyl-tracks-pane">
              <ul class="vinyl-tracklist" role="tablist" aria-label="Thành viên nhóm Thời Dư">
                ${thoiDu.members.map((m, idx) => `
                  <li>
                    <button
                      class="vinyl-track-btn ${idx === 0 ? "is-active" : ""}"
                      type="button"
                      role="tab"
                      aria-selected="${idx === 0}"
                      data-vinyl-idx="${idx}"
                    >
                      <span class="track-left">
                        <span class="track-num">${pad2(idx + 1)}</span>
                        <span class="track-name">${m.name}</span>
                      </span>
                      <span class="track-right">
                        <span>${m.age}</span>
                        <i class="track-dot" aria-hidden="true"></i>
                      </span>
                    </button>
                  </li>
                `).join("")}
              </ul>

              <div id="vinyl-liner-note" class="vinyl-liner-note" aria-live="polite">
                <div class="liner-head">
                  <strong id="liner-name" class="liner-name">${firstThoiDu.name}</strong>
                  <span id="liner-tag" class="liner-tag">BẢN THU 01 · ${firstThoiDu.age}</span>
                </div>
                <p id="liner-desc" class="liner-desc">${firstThoiDu.note}</p>
              </div>
            </div>
          </div>
        </section>

        <!-- 02. SƠ VÃN: KHUÔNG NHẠC 5 DÒNG VÀ 4 NỐT NHẠC ĐƠN -->
        <section class="artist-exhibit">
          <div class="exhibit-head">
            <div class="exhibit-title-group">
              <span class="exhibit-num">02 · NHÓM NHẠC NỮ</span>
              <h3 class="exhibit-title">${soVan.group}</h3>
            </div>
            <span class="exhibit-sub">${soVan.subtitle}</span>
          </div>

          <div class="staff-showcase">
            <div class="staff-stage">
              <svg class="staff-clef" viewBox="0 0 40 90" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M 23 64 C 14 63, 12 52, 19 47 C 26 42, 32 49, 30 57 C 28 65, 16 68, 10 60 C 5 52, 9 40, 19 32 C 27 25, 29 14, 24 8 C 19 4, 15 11, 17 20 L 24 72 C 25 80, 19 85, 14 82 C 11 80, 12 75, 15 76"></path>
                <circle cx="15" cy="76.5" r="2.2" fill="currentColor" stroke="none"></circle>
              </svg>

              <span class="staff-barline-end" aria-hidden="true"></span>
              <div class="staff-lines" aria-hidden="true"></div>

              <div class="staff-notes-row" role="tablist" aria-label="Thành viên nhóm Sơ Vãn">
                ${soVan.members.map((m, idx) => {
                  const isActive = idx === 0;
                  const pitchY = notePitches[idx % notePitches.length];
                  return `
                    <button
                      class="staff-note-btn ${isActive ? "is-active" : ""}"
                      type="button"
                      role="tab"
                      aria-selected="${isActive}"
                      data-pass-idx="${idx}"
                      aria-label="Chọn nốt nhạc ${m.name}"
                      style="--pitch-y: ${pitchY}px;"
                    >
                      <span class="staff-note-anchor" aria-hidden="true">
                        <span class="staff-note-drop"></span>
                        <svg class="staff-note-svg" viewBox="0 0 40 60" fill="none">
                          <ellipse cx="15" cy="48" rx="8.2" ry="5.8" transform="rotate(-20 15 48)" fill="currentColor"></ellipse>
                          <line x1="22.2" y1="46" x2="22.2" y2="7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"></line>
                          <path d="M22.2 7 C24 14, 34 18, 33.2 29.5 C31.6 24, 27.2 20, 22.2 17 Z" fill="currentColor"></path>
                        </svg>
                      </span>
                      <span class="staff-note-label">
                        <span class="staff-note-num">${pad2(idx + 1)}</span>
                        <span class="staff-note-name">${m.name}</span>
                      </span>
                    </button>
                  `;
                }).join("")}
              </div>
            </div>

            <p class="staff-hint">Chạm vào từng nốt nhạc để xem thông tin thành viên</p>

            <div id="staff-note-card" class="staff-note-card" aria-live="polite">
              <div class="staff-card-head">
                <h4 id="staff-card-title" class="staff-card-title">${firstSoVan.name}</h4>
                <span id="staff-card-meta" class="staff-card-meta">NỐT 01 · ${firstSoVan.age}</span>
              </div>
              <p id="staff-card-desc" class="staff-card-desc">${firstSoVan.note}</p>
            </div>
          </div>
        </section>

        <!-- 03. NGHỆ SĨ ĐỘC LẬP: 3 BÌA HỒ SƠ KỊCH BẢN VÀ ÂM NHẠC -->
        <section class="artist-exhibit">
          <div class="exhibit-head">
            <div class="exhibit-title-group">
              <span class="exhibit-num">03 · HOẠT ĐỘNG ĐỘC LẬP</span>
              <h3 class="exhibit-title">${solo.group}</h3>
            </div>
            <span class="exhibit-sub">${solo.subtitle}</span>
          </div>

          <div class="auteur-grid">
            ${solo.members.map((m, idx) => `
              <article class="auteur-card">
                <div>
                  <div class="auteur-top">
                    <span class="auteur-code">HỒ SƠ ${pad2(idx + 1)} · 2027</span>
                    ${getAuteurEmblem(idx)}
                  </div>
                  <div style="margin-top: 14px;">
                    <h4 class="auteur-name">${m.name}</h4>
                    <span class="auteur-age">${m.age}</span>
                  </div>
                  <div class="auteur-divider" aria-hidden="true"></div>
                  <p class="auteur-note">${m.note}</p>
                </div>
                <span class="auteur-foot">TINH LAN MEDIA</span>
              </article>
            `).join("")}
          </div>
        </section>
      `;

      /* Tương tác đổi track trên đĩa than Thời Dư */
      const vinylStage = document.getElementById("vinyl-stage");
      const labelNumEl = document.getElementById("vinyl-label-num");
      const linerEl = document.getElementById("vinyl-liner-note");
      const linerNameEl = document.getElementById("liner-name");
      const linerTagEl = document.getElementById("liner-tag");
      const linerDescEl = document.getElementById("liner-desc");

      rosterGrid.querySelectorAll(".vinyl-track-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextIdx = Number(btn.dataset.vinylIdx);
          if (nextIdx === vinylIdx) return;
          vinylIdx = nextIdx;
          const member = thoiDu.members[vinylIdx];

          rosterGrid.querySelectorAll(".vinyl-track-btn").forEach((b) => {
            const on = Number(b.dataset.vinylIdx) === vinylIdx;
            b.classList.toggle("is-active", on);
            b.setAttribute("aria-selected", String(on));
          });

          clearTimeout(vinylSwapTimer);
          if (vinylStage) vinylStage.classList.add("is-changing");
          if (linerEl) linerEl.classList.add("is-switching");

          vinylSwapTimer = setTimeout(() => {
            if (labelNumEl) labelNumEl.textContent = pad2(vinylIdx + 1);
            if (linerNameEl) linerNameEl.textContent = member.name;
            if (linerTagEl) linerTagEl.textContent = `BẢN THU ${pad2(vinylIdx + 1)} · ${member.age}`;
            if (linerDescEl) linerDescEl.textContent = member.note;

            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                if (vinylStage) vinylStage.classList.remove("is-changing");
                if (linerEl) linerEl.classList.remove("is-switching");
              });
            });
          }, 190);
        });
      });

      /* Tương tác chọn nốt nhạc Sơ Vãn */
      const staffBtns = rosterGrid.querySelectorAll(".staff-note-btn");
      const staffCard = document.getElementById("staff-note-card");
      const staffTitleEl = document.getElementById("staff-card-title");
      const staffMetaEl = document.getElementById("staff-card-meta");
      const staffDescEl = document.getElementById("staff-card-desc");

      staffBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextIdx = Number(btn.dataset.passIdx);
          if (nextIdx === passIdx) return;
          passIdx = nextIdx;
          const member = soVan.members[passIdx];

          staffBtns.forEach((b) => {
            const on = Number(b.dataset.passIdx) === passIdx;
            b.classList.toggle("is-active", on);
            b.setAttribute("aria-selected", String(on));
          });

          clearTimeout(staffSwapTimer);
          if (staffCard) staffCard.classList.add("is-switching");

          staffSwapTimer = setTimeout(() => {
            if (staffTitleEl) staffTitleEl.textContent = member.name;
            if (staffMetaEl) staffMetaEl.textContent = `NỐT ${pad2(passIdx + 1)} · ${member.age}`;
            if (staffDescEl) staffDescEl.textContent = member.note;

            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                if (staffCard) staffCard.classList.remove("is-switching");
              });
            });
          }, 160);
        });
      });
    }

  /* ---------------------------------------------------------
     7. MỤC 3: VÒNG QUAN HỆ (KHUNG GỌN · ĐƯỜNG KẺ VÀNG ĐỒNG)
     --------------------------------------------------------- */
  const REL_ORDER = ["ky-nien", "tieu-me", "duat-tham"];
  let modalMode = null; // null | "person" | "trio"
  let modalSubSwapTimer = null;
  let modalCardSwapTimer = null;
  let tieuMeShift = "day";
  let shiftSwapTimer = null;

  function highlightMapThreads(targetId) {
    const hasTarget = Boolean(targetId);

    document.querySelectorAll(".rel-line").forEach((line) => {
      const on = hasTarget && line.dataset.target === targetId;
      line.classList.toggle("is-hot", on);
      line.classList.toggle("is-dim", hasTarget && !on);
    });

    document.querySelectorAll(".rel-edge-pill").forEach((pill) => {
      const on = hasTarget && pill.dataset.target === targetId;
      pill.classList.toggle("is-hot", on);
      pill.classList.toggle("is-dim", hasTarget && !on);
    });
  }

  function syncModalThreadInstant() {
    const thread = document.getElementById("modal-subtab-thread");
    const activeBtn = document.querySelector(".modal-subtab-btn.is-active");
    if (!thread || !activeBtn || activeBtn.offsetWidth === 0) return;

    const prevTransition = thread.style.transition;
    thread.style.transition = "none";
    thread.style.width = `${activeBtn.offsetWidth}px`;
    thread.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    void thread.offsetWidth;
    thread.style.transition = prevTransition || "";
  }

  function renderModalPerson(relId, enterDir = 0) {
    const contentHost = document.getElementById("rel-modal-content");
    const dialog = document.getElementById("rel-modal-dialog");
    const person = data.relations[relId];
    if (!contentHost || !dialog || !person) return;

    dialog.classList.remove("is-trio");
    const idx = REL_ORDER.indexOf(relId);
    const hasAltShift = relId === "tieu-me" && Boolean(person.nightImage);
    const isNightShift = hasAltShift && tieuMeShift === "night";

    const hasUrl = person.sourceUrl && person.sourceUrl.trim() !== "";
    const sourceHtml = hasUrl
      ? `<a class="idcard-source" href="${person.sourceUrl}" target="_blank" rel="noopener noreferrer">Nguồn ảnh: ${person.sourceLabel || "Tensor"} ↗</a>`
      : `<span class="idcard-source">Nguồn ảnh: ${person.sourceLabel || "Tensor"}</span>`;

    const curBadge = isNightShift ? person.nightBadge : person.badge;
    const curSeal = isNightShift ? person.nightSeal : (person.seal || person.zh);
    const curMeta = isNightShift ? person.nightMeta : person.meta;

    const photoHtml = hasAltShift
      ? `
        <button id="tieu-me-stack-btn" class="idcard-photo-stack" type="button" aria-label="Chạm để tráo giữa ảnh ban ngày và ảnh bartender ca đêm">
          <div class="idcard-stacked-mat ${isNightShift ? "is-back" : "is-front"}" data-shift-layer="day">
            <div class="idcard-portrait-frame">
              <img src="${person.image}" alt="Chân dung ban ngày ${person.name}" style="object-position: ${person.cardPos || "50% 28%"};">
              <span class="rel-avatar-fallback" aria-hidden="true" lang="zh-Hans">${person.zh.charAt(0)}</span>
            </div>
          </div>
          <div class="idcard-stacked-mat ${isNightShift ? "is-front" : "is-back"}" data-shift-layer="night">
            <div class="idcard-portrait-frame">
              <img src="${person.nightImage}" alt="Chân dung bartender ca đêm ${person.name}" style="object-position: ${person.nightCardPos || "50% 22%"};">
              <span class="rel-avatar-fallback" aria-hidden="true" lang="zh-Hans">${person.nightSeal || "寄夜"}</span>
            </div>
          </div>
        </button>
        <button id="tieu-me-cue-btn" class="idcard-swap-cue" type="button">
          ${isNightShift ? "↻ Chạm ảnh để về ban ngày" : "↻ Chạm ảnh để xem ca đêm"}
        </button>
      `
      : `
        <div class="idcard-portrait-mat">
          <div class="idcard-portrait-frame">
            <img src="${person.image}" alt="Chân dung minh họa ${person.name}" style="object-position: ${person.cardPos || "50% 22%"};">
            <span class="rel-avatar-fallback" aria-hidden="true" lang="zh-Hans">${person.zh.charAt(0)}</span>
          </div>
        </div>
      `;

    const enterClass = enterDir > 0 ? "is-enter-right" : enterDir < 0 ? "is-enter-left" : "";

    contentHost.innerHTML = `
      <div id="idcard-sheet" class="idcard-sheet ${enterClass}" data-rel-card="${relId}">
        <span id="idcard-watermark" class="idcard-watermark" aria-hidden="true" lang="zh-Hans">${curSeal}</span>

        <div class="idcard-photo-col">
          ${photoHtml}
          ${sourceHtml}
          <p class="idcard-source-note">${person.sourceNote || ""}</p>
        </div>

        <div class="idcard-info-col">
          <div>
            <span id="idcard-badge" class="idcard-badge">${curBadge || ""}</span>
            <div class="idcard-name-row">
              <h3 id="modal-name-vi" class="idcard-name">${person.name}</h3>
              <span class="idcard-zh" lang="zh-Hans">${person.zh}</span>
            </div>
            <p id="idcard-meta" class="idcard-meta">${curMeta}</p>

            <div class="idcard-specs">
              <div>
                <span class="idcard-spec-label">Nơi ở</span>
                <p class="idcard-spec-value">${person.residence || ""}</p>
              </div>
              <div>
                <span class="idcard-spec-label">Mạng xã hội</span>
                <p class="idcard-spec-value">${person.social || ""}</p>
              </div>
            </div>

            <div class="idcard-tabs" role="tablist" aria-label="Chi tiết nhân vật">
              <button class="modal-subtab-btn ${activeRelSub === "info" ? "is-active" : ""}" type="button" role="tab" aria-selected="${activeRelSub === "info"}" data-modal-sub="info">Thông tin</button>
              <button class="modal-subtab-btn ${activeRelSub === "bond" ? "is-active" : ""}" type="button" role="tab" aria-selected="${activeRelSub === "bond"}" data-modal-sub="bond">Mối liên kết</button>
              <span id="modal-subtab-thread" class="subtab-thread" aria-hidden="true"></span>
            </div>

            <p id="idcard-copy" class="idcard-copy">${activeRelSub === "info" ? person.info : person.bond}</p>
          </div>

          <div class="idcard-foot">
            <span class="idcard-count">${pad2(idx + 1)} / ${pad2(REL_ORDER.length)}</span>
            <div class="idcard-nav-btns">
              <button class="pager-btn" type="button" data-card-step="-1" aria-label="Xem thẻ trước" title="Thẻ trước">←</button>
              <button class="pager-btn" type="button" data-card-step="1" aria-label="Xem thẻ tiếp theo" title="Thẻ tiếp theo">→</button>
            </div>
          </div>
        </div>
      </div>
    `;

    contentHost.querySelectorAll(".idcard-portrait-frame").forEach((frame) => {
      const img = frame.querySelector("img");
      if (img) {
        img.addEventListener("error", () => frame.classList.add("is-img-missing"));
      }
    });

    /* Tráo chồng 2 tấm ảnh thẻ Ban ngày / Bartender ca đêm của Tiểu Mễ */
    if (hasAltShift) {
      const stackBtn = document.getElementById("tieu-me-stack-btn");
      const cueBtn = document.getElementById("tieu-me-cue-btn");
      const badgeEl = document.getElementById("idcard-badge");
      const sealEl = document.getElementById("idcard-watermark");
      const metaEl = document.getElementById("idcard-meta");
      let isShuffling = false;

      function toggleShift() {
        if (!stackBtn || isShuffling) return;
        isShuffling = true;
        tieuMeShift = tieuMeShift === "day" ? "night" : "day";
        const toNight = tieuMeShift === "night";

        stackBtn.classList.add("is-shuffling");
        if (badgeEl) badgeEl.style.opacity = "0";
        if (metaEl) metaEl.style.opacity = "0";
        if (sealEl) sealEl.style.opacity = "0";

        clearTimeout(shiftSwapTimer);
        shiftSwapTimer = setTimeout(() => {
          const dayMat = stackBtn.querySelector('[data-shift-layer="day"]');
          const nightMat = stackBtn.querySelector('[data-shift-layer="night"]');

          if (dayMat) {
            dayMat.classList.toggle("is-front", !toNight);
            dayMat.classList.toggle("is-back", toNight);
          }
          if (nightMat) {
            nightMat.classList.toggle("is-front", toNight);
            nightMat.classList.toggle("is-back", !toNight);
          }

          if (badgeEl) badgeEl.textContent = toNight ? person.nightBadge : person.badge;
          if (sealEl) sealEl.textContent = toNight ? person.nightSeal : (person.seal || person.zh);
          if (metaEl) metaEl.textContent = toNight ? person.nightMeta : person.meta;
          if (cueBtn) {
            cueBtn.textContent = toNight
              ? "↻ Chạm ảnh để về ban ngày"
              : "↻ Chạm ảnh để xem ca đêm";
          }

          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              stackBtn.classList.remove("is-shuffling");
              if (badgeEl) badgeEl.style.opacity = "";
              if (metaEl) metaEl.style.opacity = "";
              if (sealEl) sealEl.style.opacity = "";
              setTimeout(() => { isShuffling = false; }, 220);
            });
          });
        }, 190);
      }

      if (stackBtn) stackBtn.addEventListener("click", toggleShift);
      if (cueBtn) cueBtn.addEventListener("click", toggleShift);
    }

    const subBtns = contentHost.querySelectorAll(".modal-subtab-btn");
    const copyEl = document.getElementById("idcard-copy");

    subBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextSub = btn.dataset.modalSub;
        if (nextSub === activeRelSub) return;
        activeRelSub = nextSub;

        subBtns.forEach((b) => {
          const on = b.dataset.modalSub === activeRelSub;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", String(on));
        });
        requestAnimationFrame(() => moveThread("modal-subtab-thread", ".modal-subtab-btn.is-active"));

        if (!copyEl) return;
        clearTimeout(modalSubSwapTimer);
        copyEl.classList.add("is-switching");
        modalSubSwapTimer = setTimeout(() => {
          copyEl.textContent = activeRelSub === "info" ? person.info : person.bond;
          requestAnimationFrame(() => {
            requestAnimationFrame(() => copyEl.classList.remove("is-switching"));
          });
        }, 140);
      });
    });

    contentHost.querySelectorAll("[data-card-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const step = Number(btn.dataset.cardStep);
        const nextIdx = (idx + step + REL_ORDER.length) % REL_ORDER.length;
        switchModalPerson(REL_ORDER[nextIdx], step);
      });
    });

    /* Căn sẵn vạch đỏ ngay trước khi thẻ mới lướt vào */
    syncModalThreadInstant();

    if (enterDir !== 0) {
      const newSheet = document.getElementById("idcard-sheet");
      if (newSheet) {
        void newSheet.offsetWidth;
        requestAnimationFrame(() => {
          newSheet.classList.remove("is-enter-left", "is-enter-right");
        });
      }
    }
  }

  function switchModalPerson(nextId, dir = 1) {
    const sheet = document.getElementById("idcard-sheet");
    activeRelId = nextId;
    highlightMapThreads(activeRelId);

    if (!sheet) {
      renderModalPerson(nextId, dir);
      return;
    }

    clearTimeout(modalCardSwapTimer);
    sheet.classList.remove("is-exit-left", "is-exit-right", "is-enter-left", "is-enter-right");
    sheet.classList.add(dir >= 0 ? "is-exit-left" : "is-exit-right");

    modalCardSwapTimer = setTimeout(() => {
      renderModalPerson(nextId, dir);
    }, 175);
  }

  function renderModalTrio() {
    const contentHost = document.getElementById("rel-modal-content");
    const dialog = document.getElementById("rel-modal-dialog");
    if (!contentHost || !dialog) return;

    dialog.classList.add("is-trio");
    contentHost.innerHTML = `
      <div class="trio-sheet">
        <div class="trio-sheet-head">
          <span class="trio-sheet-zh" lang="zh-Hans">关系网</span>
          <h3 id="modal-name-vi" class="trio-sheet-title">Liên kết giữa ba người</h3>
          <p class="trio-sheet-sub">Quan hệ chéo giữa Hứa Kỳ Niên, Lâm Tiểu Mễ cùng Hứa Duật Thâm</p>
        </div>
        <div class="trio-list">
          ${data.relations.trio.map((t) => `
            <div class="trio-item">
              <span class="trio-pair">${t.pair}</span>
              <p class="trio-text">${t.text}</p>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function openRelModal(mode, relId = null) {
    const modal = document.getElementById("rel-modal");
    if (!modal) return;

    modalMode = mode;
    showingTrioMatrix = mode === "trio";

    if (mode === "trio") {
      highlightMapThreads(null);
      renderModalTrio();
    } else {
      activeRelId = relId || activeRelId || "ky-nien";
      activeRelSub = "info";
      highlightMapThreads(activeRelId);
      renderModalPerson(activeRelId, 0);
    }

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    /* Đợi 1 khung hình để modal có kích thước thật rồi căn chính xác vạch đỏ */
    requestAnimationFrame(() => {
      if (mode === "person") syncModalThreadInstant();
      requestAnimationFrame(() => {
        modal.classList.add("is-open");
      });
    });
  }

  function closeRelModal() {
    const modal = document.getElementById("rel-modal");
    if (!modal || modal.hidden) return;

    clearTimeout(modalCardSwapTimer);
    clearTimeout(modalSubSwapTimer);
    clearTimeout(shiftSwapTimer);

    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    modalMode = null;
    showingTrioMatrix = false;
    highlightMapThreads(null);

    setTimeout(() => {
      if (!modal.classList.contains("is-open")) {
        modal.hidden = true;
      }
    }, 260);
  }

  function initRelationsSection() {
    const nodeBtns = document.querySelectorAll(".rel-node--person");
    const trioBtn = document.getElementById("trio-matrix-btn");
    const modal = document.getElementById("rel-modal");
    const closeBtn = document.getElementById("rel-modal-close");

    /* Tải sẵn ảnh ngầm để chuyển thẻ không bị chớp trắng */
    REL_ORDER.forEach((id) => {
      const p = data.relations[id];
      if (!p) return;
      if (p.image) { const i = new Image(); i.src = p.image; }
      if (p.nightImage) { const i = new Image(); i.src = p.nightImage; }
    });

    document.querySelectorAll(".rel-avatar").forEach((wrap) => {
      const img = wrap.querySelector("img");
      if (!img) return;
      img.addEventListener("error", () => wrap.classList.add("is-img-missing"));
    });

    nodeBtns.forEach((btn) => {
      const relId = btn.dataset.rel;
      btn.addEventListener("mouseenter", () => {
        if (!modalMode) highlightMapThreads(relId);
      });
      btn.addEventListener("mouseleave", () => {
        if (!modalMode) highlightMapThreads(null);
      });
      btn.addEventListener("click", () => openRelModal("person", relId));
    });

    if (trioBtn) {
      trioBtn.addEventListener("click", () => openRelModal("trio"));
    }

    if (closeBtn) closeBtn.addEventListener("click", closeRelModal);

    if (modal) {
      modal.addEventListener("click", (e) => {
        if (e.target && e.target.dataset && e.target.dataset.closeModal === "true") {
          closeRelModal();
        }
      });
    }

    document.addEventListener("keydown", (e) => {
      if (!modalMode) return;
      if (e.key === "Escape") {
        closeRelModal();
      } else if (modalMode === "person" && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        const dir = e.key === "ArrowRight" ? 1 : -1;
        const curIdx = REL_ORDER.indexOf(activeRelId);
        const nextIdx = (curIdx + dir + REL_ORDER.length) % REL_ORDER.length;
        switchModalPerson(REL_ORDER[nextIdx], dir);
      }
    });
  }

  /* ---------------------------------------------------------
     8. MỤC 4: LÂM XUYÊN ĐÌNH (THIẾT KẾ MỚI)
     --------------------------------------------------------- */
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
        subBtns.forEach((b) => {
          const on = b.dataset.homeSub === sub;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", String(on));
        });

        if (catsView) {
          catsView.hidden = sub !== "cats";
          catsView.classList.toggle("is-active", sub === "cats");
        }
        if (routineView) {
          routineView.hidden = sub !== "routine";
          routineView.classList.toggle("is-active", sub === "routine");
        }

        requestAnimationFrame(positionRedThread);
      });
    });

    const catsGrid = document.getElementById("cats-polaroid-grid");
    if (catsGrid) {
      catsGrid.innerHTML = data.home.cats.map((cat) => `
        <button class="cat-card" type="button" aria-label="Lật thẻ xem tính cách bé ${cat.name}" aria-pressed="false">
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
          const flipped = card.classList.toggle("is-flipped");
          card.setAttribute("aria-pressed", String(flipped));
        });
      });
    }

    const notebook = document.getElementById("notebook-spread");
    if (notebook) {
      const left = data.home.routineLeft;
      const right = data.home.routineRight;

      notebook.innerHTML = `
        <section class="journal-page">
          <span class="journal-kicker">01 · SINH HOẠT</span>
          <h3 class="journal-page-title">${left.title}</h3>
          ${left.entries.map((e) => `
            <div class="journal-entry">
              <span class="ed-item-label">${e.label}</span>
              <p class="ed-item-text">${e.text}</p>
            </div>
          `).join("")}
          <div class="dusk-postcard" aria-hidden="true">
            <div class="dusk-art"></div>
            <span class="dusk-caption">Hoàng hôn sông Hoàng Phố</span>
          </div>
        </section>

        <section class="journal-page">
          <span class="journal-kicker">02 · ẨM THỰC</span>
          <h3 class="journal-page-title">${right.title}</h3>
          ${right.entries.map((e) => `
            <div class="journal-entry">
              <span class="ed-item-label">${e.label}</span>
              <p class="ed-item-text">${e.text}</p>
            </div>
          `).join("")}
          <div class="journal-entry">
            <span class="ed-item-label">Phố ẩm thực đêm Thượng Hải</span>
            <div class="food-stamps">
              ${right.dishes.map((dish) => `<span class="food-stamp">${dish}</span>`).join("")}
            </div>
          </div>
        </section>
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
    requestAnimationFrame(positionRedThread);
  }

  return { init };
})();