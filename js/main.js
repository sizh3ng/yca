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
    const mobileItems = document.querySelectorAll(".paper-menu-item");
    const panels = document.querySelectorAll(".main-panel");
    const menuBtn = document.getElementById("mobile-menu-btn");
    const paperMenu = document.getElementById("mobile-paper-menu");
    const topbar = document.querySelector(".floating-topbar");

    function setMobileMenuOpen(open) {
      if (!menuBtn || !paperMenu) return;
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Đóng danh mục trang" : "Mở danh mục trang");
      paperMenu.classList.toggle("is-open", open);
      paperMenu.setAttribute("aria-hidden", String(!open));
    }

    let tabSwapTimer = null;

    function activateTab(target) {
      if (!target || target === activeTab) return;
      const visiblePanel = Array.from(panels).find((p) => !p.hidden);
      const nextPanel = document.querySelector(`.main-panel[data-panel="${target}"]`);
      activeTab = target;

      /* Sợi chỉ đỏ trên topbar trượt ngay lập tức cho nhạy tay */
      tabBtns.forEach((b) => {
        const on = b.dataset.tab === target;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", String(on));
      });

      mobileItems.forEach((m) => {
        m.classList.toggle("is-active", m.dataset.mobileTab === target);
      });

      requestAnimationFrame(positionRedThread);

      /* Dừng vòng lặp nơ lụa khi rời Mục 1 và chạy lại khi quay về */
      if (target === "overview") {
        if (hairBowLoop) hairBowLoop.start();
      } else {
        if (hairBowLoop) hairBowLoop.stop();
      }

      clearTimeout(tabSwapTimer);
      panels.forEach((p) => {
        p.classList.remove("is-leaving", "is-entering");
        if (p !== visiblePanel && p !== nextPanel) {
          p.hidden = true;
          p.classList.remove("is-active");
        }
      });

      if (visiblePanel) {
        visiblePanel.classList.add("is-leaving");
      }

      tabSwapTimer = setTimeout(() => {
        panels.forEach((p) => {
          const match = p.dataset.panel === target;
          p.classList.remove("is-leaving");
          p.hidden = !match;
          p.classList.toggle("is-active", match);
        });

        /* Kéo về đầu trang để không bị cụt tiêu đề dưới topbar */
        if (window.scrollY > 24) {
          window.scrollTo(0, 0);
        }

        if (nextPanel) {
          nextPanel.classList.add("is-entering");
          void nextPanel.offsetWidth;
          requestAnimationFrame(() => {
            nextPanel.classList.remove("is-entering");
          });
        }

        requestAnimationFrame(positionRedThread);
      }, 135);
    }

    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => activateTab(btn.dataset.tab));
    });

    mobileItems.forEach((item) => {
      item.addEventListener("click", () => {
        activateTab(item.dataset.mobileTab);
        setMobileMenuOpen(false);
      });
    });

    if (menuBtn && paperMenu) {
      menuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = paperMenu.classList.contains("is-open");
        setMobileMenuOpen(!isOpen);
      });

      document.addEventListener("click", (e) => {
        if (!paperMenu.classList.contains("is-open")) return;
        if (topbar && !topbar.contains(e.target)) {
          setMobileMenuOpen(false);
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && paperMenu.classList.contains("is-open")) {
          setMobileMenuOpen(false);
        }
      });
    }

    /* Tạm dừng nơ lụa khi chuyển sang tab trình duyệt khác */
    document.addEventListener("visibilitychange", () => {
      if (!hairBowLoop) return;
      if (document.hidden) {
        hairBowLoop.stop();
      } else if (activeTab === "overview" && activeOverviewSub === "appearance") {
        hairBowLoop.start();
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 900) setMobileMenuOpen(false);
      positionRedThread();
    });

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
  /* ---------------------------------------------------------
     8. MỤC 4: LÂM XUYÊN ĐÌNH (THẺ MÈO MÀU NƯỚC + HÓA ĐƠN PHỐ ĐÊM)
     --------------------------------------------------------- */
  function initHomeSection() {
    const subBtns = document.querySelectorAll(".home-subtab-btn");
    const catsView = document.getElementById("home-cats-view");
    const routineView = document.getElementById("home-routine-view");

    /* Tải trước ảnh 3 bé mèo và cặp ảnh sông Hoàng Phố */
    data.home.cats.forEach((c) => {
      if (c.image) { const img = new Image(); img.src = c.image; }
    });
    (data.home.gallery || []).forEach((g) => {
      if (g.image) { const img = new Image(); img.src = g.image; }
    });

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

    /* --- 4A: 3 thẻ lật Polaroid cho 3 bé mèo --- */
    const catsGrid = document.getElementById("cats-polaroid-grid");
    if (catsGrid) {
      catsGrid.innerHTML = data.home.cats.map((cat, idx) => `
        <button class="cat-card" type="button" aria-label="Lật thẻ xem tính cách bé ${cat.name}" aria-pressed="false">
          <div class="cat-card-inner">
            <div class="cat-card-front">
              <span class="washi-tape washi-tape--${cat.id}" aria-hidden="true"></span>
              ${cat.bubble ? `<span class="cat-meow-bubble" aria-hidden="true">${cat.bubble}</span>` : ""}

              <div class="cat-photo-frame cat-photo-frame--${cat.id}">
                <img src="${cat.image}" alt="Tranh màu nước bé mèo ${cat.name}" loading="lazy">
                <div class="cat-photo-fallback" aria-hidden="true">
                  <strong>${cat.name}</strong>
                  <span>${cat.coat}</span>
                </div>
              </div>

              <div class="cat-front-info">
                <div class="cat-name-row">
                  <strong class="cat-name">${cat.name}</strong>
                  <span class="cat-coat-tag">${cat.coat}</span>
                </div>
                <span class="cat-gender">${cat.gender}</span>
                <p class="cat-flip-cue">Chạm để lật xem tính cách</p>
              </div>
            </div>

            <div class="cat-card-back">
              <div>
                <div class="cat-back-head">
                  <span class="cat-back-num" aria-hidden="true">${pad2(idx + 1)}</span>
                  <strong class="cat-name">${cat.name}</strong>
                  <p class="cat-back-breed">${cat.breed}</p>
                  <span class="cat-back-gender">${cat.gender}</span>
                </div>
                <p class="cat-back-desc">${cat.desc}</p>
              </div>
              <div class="cat-back-foot">
                <span>Chạm lại để úp thẻ</span>
                <span class="cat-back-coat">${cat.coat}</span>
              </div>
            </div>
          </div>
        </button>
      `).join("");

      catsGrid.querySelectorAll(".cat-photo-frame").forEach((frame) => {
        const img = frame.querySelector("img");
        if (img) img.addEventListener("error", () => frame.classList.add("is-img-missing"));
      });

      catsGrid.querySelectorAll(".cat-card").forEach((card) => {
        card.addEventListener("click", () => {
          const flipped = card.classList.toggle("is-flipped");
          card.setAttribute("aria-pressed", String(flipped));
        });
      });
    }

    /* --- 4B: Cuốn nhật ký 3 trang bằng nhau, lật trang 3D & crossfade ảnh --- */
    const notebook = document.getElementById("notebook-spread");
    if (notebook) {
      const left = data.home.routineLeft;
      const right = data.home.routineRight;
      const gallery = data.home.gallery || [];
      const stampedDishes = new Set(right.defaultStamped || []);

      const TOTAL_PAGES = 3;
      let curPageIdx = 0;
      let activePhotoIdx = 0;
      let isTurning = false;

      const entryByIdx = (i) => left.entries[i] || { label: "", text: "" };

      function buildPageInner(pageIdx) {
        /* Trang 01: Gộp Nếp sống hằng ngày + Khẩu vị và ly nước quen */
        if (pageIdx === 0) {
          const e0 = entryByIdx(0);
          const e2 = entryByIdx(2);
          const e3 = entryByIdx(3);
          return `
            <div class="diary-page-head">
              <span class="diary-running-title">Lâm Xuyên Đình · Nhật ký</span>
              <span class="diary-page-tag">TRANG 01</span>
            </div>
            <div class="diary-page-body">
              <h3 class="diary-heading">Nếp sống và Khẩu vị</h3>

              <div class="diary-entry">
                <span class="ed-item-label">${e0.label}</span>
                <p class="ed-item-text">${e0.text}</p>
              </div>

              <div class="diary-mini-grid">
                <div class="diary-entry">
                  <span class="ed-item-label">${e2.label}</span>
                  <p class="ed-item-text">${e2.text}</p>
                </div>
                <div class="diary-entry">
                  <span class="ed-item-label">${e3.label}</span>
                  <p class="ed-item-text">${e3.text}</p>
                </div>
                <div class="diary-entry">
                  <span class="ed-item-label">Nguyên tắc bữa chính</span>
                  <p class="ed-item-text">${right.principle}</p>
                </div>
                <div class="diary-entry">
                  <span class="ed-item-label">Đồ uống ưa thích</span>
                  <p class="ed-item-text">${right.drink}</p>
                </div>
              </div>

              <p class="diary-whisper">“Ăn vặt ngoài đường lúc nào cũng giữ giấy ăn sạch sẽ rồi mới đi tiếp.”</p>
            </div>
            <div class="diary-page-foot">
              <span>Chạm vào trang để lật tiếp</span>
              <span>01 / ${pad2(TOTAL_PAGES)}</span>
            </div>
          `;
        }

        /* Trang 02: Cuộn ảnh bên sông (2 ảnh nằm sẵn chồng nhau để crossfade êm) */
        if (pageIdx === 1) {
          const e1 = entryByIdx(1);
          const curPhoto = gallery[activePhotoIdx] || { caption: "" };
          const hasTwo = gallery.length >= 2;
          return `
            <div class="diary-page-head">
              <span class="diary-running-title">Lâm Xuyên Đình · Nhật ký</span>
              <span class="diary-page-tag">TRANG 02</span>
            </div>
            <div class="diary-page-body">
              <h3 class="diary-heading">Cuộn ảnh bên sông</h3>
              <p class="diary-lead">${e1.text}</p>
              <div class="diary-photo-box">
                <div class="diary-photo-mat" data-diary-photo-toggle="true" role="button" tabindex="0" aria-label="Đổi ảnh sông Hoàng Phố">
                  <div class="diary-photo-frame">
                    ${gallery.map((g, i) => `
                      <img
                        src="${g.image}"
                        alt="${g.alt}"
                        data-photo-layer="${i}"
                        class="${i === activePhotoIdx ? "is-shown" : ""}"
                      >
                    `).join("")}
                  </div>
                  <div class="diary-photo-cap">
                    <span data-photo-caption="true">${curPhoto.caption}</span>
                    <span data-photo-counter="true">${pad2(activePhotoIdx + 1)} / ${pad2(gallery.length || 1)}</span>
                  </div>
                </div>
                ${hasTwo ? `
                  <div class="diary-photo-switch" role="group" aria-label="Chọn ảnh phong cảnh">
                    <button class="diary-photo-pill ${activePhotoIdx === 0 ? "is-active" : ""}" type="button" data-photo-select="0">Hoàng hôn</button>
                    <button class="diary-photo-pill ${activePhotoIdx === 1 ? "is-active" : ""}" type="button" data-photo-select="1">Bình minh</button>
                  </div>
                ` : ""}
                <p class="diary-photo-note">${data.home.galleryNote || ""}</p>
              </div>
            </div>
            <div class="diary-page-foot">
              <span>Chạm vào trang để lật tiếp</span>
              <span>02 / ${pad2(TOTAL_PAGES)}</span>
            </div>
          `;
        }

        /* Trang 03: Trải dọc 1 cột 10 món ăn đêm */
        return `
          <div class="diary-page-head">
            <span class="diary-running-title">Lâm Xuyên Đình · Nhật ký</span>
            <span class="diary-page-tag">TRANG 03</span>
          </div>
          <div class="diary-page-body">
            <div>
              <h3 class="diary-heading diary-heading--compact">${right.title}</h3>
              <p class="diary-lead" style="margin-top: 3px; font-size: 0.74rem; color: var(--ink-muted);">Chạm vào từng món để đánh dấu nhỏ</p>
            </div>
            <div class="diary-dishes-list">
              ${right.dishes.map((dish, idx) => {
                const stamped = stampedDishes.has(dish);
                return `
                  <button class="diary-dish-btn ${stamped ? "is-stamped" : ""}" type="button" data-dish-name="${dish}" aria-pressed="${stamped}">
                    <span class="diary-dish-left">
                      <span class="diary-dish-num">${pad2(idx + 1)}</span>
                      <span class="diary-dish-name">${dish}</span>
                    </span>
                    <span class="diary-dish-star" aria-hidden="true">★</span>
                  </button>
                `;
              }).join("")}
            </div>
            <p class="diary-dishes-count">Đã đánh dấu <strong id="diary-dish-count">${stampedDishes.size}</strong> / ${right.dishes.length} món</p>
          </div>
          <div class="diary-page-foot">
            <span>Trang cuối · Bấm quay lại để xem từ đầu</span>
            <span>03 / ${pad2(TOTAL_PAGES)}</span>
          </div>
        `;
      }

      notebook.className = "diary-shell";
      notebook.innerHTML = `
        <div class="diary-book-wrap">
          <span class="diary-ribbon" aria-hidden="true"></span>
          <div id="diary-stage" class="diary-stage">
            <article id="diary-active-page" class="diary-page" aria-live="polite"></article>
          </div>
        </div>
        <div class="diary-controls">
          <button id="diary-prev-btn" class="diary-nav-btn" type="button">← Trang trước</button>
          <div id="diary-dots" class="diary-dots" role="tablist" aria-label="Chọn trang nhật ký">
            ${Array.from({ length: TOTAL_PAGES }, (_, i) => `
              <button class="diary-dot ${i === 0 ? "is-active" : ""}" type="button" data-page-dot="${i}" aria-label="Mở trang ${i + 1}"></button>
            `).join("")}
          </div>
          <button id="diary-next-btn" class="diary-nav-btn" type="button">Trang sau →</button>
        </div>
      `;

      const stageEl = document.getElementById("diary-stage");
      const activePageEl = document.getElementById("diary-active-page");
      const prevBtn = document.getElementById("diary-prev-btn");
      const nextBtn = document.getElementById("diary-next-btn");
      const dotBtns = notebook.querySelectorAll(".diary-dot");

      function syncDiaryControls() {
        if (prevBtn) prevBtn.disabled = curPageIdx === 0;
        if (nextBtn) {
          nextBtn.disabled = false;
          nextBtn.textContent = curPageIdx === TOTAL_PAGES - 1 ? "Về trang 01 ↺" : "Trang sau →";
        }
        dotBtns.forEach((d) => {
          d.classList.toggle("is-active", Number(d.dataset.pageDot) === curPageIdx);
        });
      }

      function applyPhotoIndex(pageEl, nextIdx) {
        if (gallery.length < 2 || nextIdx === activePhotoIdx) return;
        activePhotoIdx = nextIdx;

        pageEl.querySelectorAll("[data-photo-layer]").forEach((img) => {
          img.classList.toggle("is-shown", Number(img.dataset.photoLayer) === activePhotoIdx);
        });

        const capEl = pageEl.querySelector("[data-photo-caption]");
        const cntEl = pageEl.querySelector("[data-photo-counter]");
        if (capEl && gallery[activePhotoIdx]) capEl.textContent = gallery[activePhotoIdx].caption;
        if (cntEl) cntEl.textContent = `${pad2(activePhotoIdx + 1)} / ${pad2(gallery.length)}`;

        pageEl.querySelectorAll("[data-photo-select]").forEach((pill) => {
          pill.classList.toggle("is-active", Number(pill.dataset.photoSelect) === activePhotoIdx);
        });
      }

      function bindPageInteractions(pageEl) {
        const photoMat = pageEl.querySelector("[data-diary-photo-toggle]");
        if (photoMat) {
          photoMat.addEventListener("click", (e) => {
            e.stopPropagation();
            applyPhotoIndex(pageEl, (activePhotoIdx + 1) % Math.max(1, gallery.length));
          });
        }

        pageEl.querySelectorAll("[data-photo-select]").forEach((pill) => {
          pill.addEventListener("click", (e) => {
            e.stopPropagation();
            applyPhotoIndex(pageEl, Number(pill.dataset.photoSelect));
          });
        });

        pageEl.querySelectorAll(".diary-dish-btn").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const dish = btn.dataset.dishName;
            if (!dish) return;
            if (stampedDishes.has(dish)) {
              stampedDishes.delete(dish);
              btn.classList.remove("is-stamped");
              btn.setAttribute("aria-pressed", "false");
            } else {
              stampedDishes.add(dish);
              btn.classList.add("is-stamped");
              btn.setAttribute("aria-pressed", "true");
            }
            const cnt = pageEl.querySelector("#diary-dish-count");
            if (cnt) cnt.textContent = String(stampedDishes.size);
          });
        });
      }

      function goToPage(nextIdx) {
        if (isTurning || nextIdx === curPageIdx) return;
        const forward = nextIdx > curPageIdx || (curPageIdx === TOTAL_PAGES - 1 && nextIdx === 0);
        const targetIdx = (nextIdx + TOTAL_PAGES) % TOTAL_PAGES;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        if (reduced || !stageEl || !activePageEl) {
          curPageIdx = targetIdx;
          activePageEl.innerHTML = buildPageInner(curPageIdx);
          bindPageInteractions(activePageEl);
          syncDiaryControls();
          return;
        }

        isTurning = true;

        if (forward) {
          const leaf = document.createElement("div");
          leaf.className = "diary-page diary-turning-leaf";
          leaf.setAttribute("aria-hidden", "true");
          leaf.innerHTML = activePageEl.innerHTML;
          stageEl.appendChild(leaf);

          curPageIdx = targetIdx;
          activePageEl.innerHTML = buildPageInner(curPageIdx);
          activePageEl.classList.add("is-uncovering");
          bindPageInteractions(activePageEl);
          syncDiaryControls();

          void leaf.offsetWidth;
          void activePageEl.offsetWidth;
          requestAnimationFrame(() => {
            leaf.classList.add("is-flip-out");
            activePageEl.classList.remove("is-uncovering");
          });

          setTimeout(() => {
            leaf.remove();
            isTurning = false;
          }, 620);
        } else {
          const leaf = document.createElement("div");
          leaf.className = "diary-page diary-turning-leaf is-flip-start";
          leaf.setAttribute("aria-hidden", "true");
          leaf.innerHTML = buildPageInner(targetIdx);
          stageEl.appendChild(leaf);

          void leaf.offsetWidth;
          requestAnimationFrame(() => {
            leaf.classList.remove("is-flip-start");
            leaf.classList.add("is-flip-in");
          });

          setTimeout(() => {
            curPageIdx = targetIdx;
            activePageEl.innerHTML = buildPageInner(curPageIdx);
            bindPageInteractions(activePageEl);
            syncDiaryControls();
            leaf.remove();
            isTurning = false;
          }, 600);
        }
      }

      activePageEl.innerHTML = buildPageInner(0);
      bindPageInteractions(activePageEl);
      syncDiaryControls();

      activePageEl.addEventListener("click", () => {
        goToPage((curPageIdx + 1) % TOTAL_PAGES);
      });

      if (prevBtn) prevBtn.addEventListener("click", () => goToPage(curPageIdx - 1));
      if (nextBtn) nextBtn.addEventListener("click", () => goToPage((curPageIdx + 1) % TOTAL_PAGES));
      dotBtns.forEach((d) => {
        d.addEventListener("click", () => goToPage(Number(d.dataset.pageDot)));
      });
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