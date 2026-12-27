/* =========================================================
   CẢNH 3D TRANG BÌA (THREE.JS):
   - ZOOM CHẬM RÃI HƯỚNG VÀO CHỮ "YẾN THỪA AN" (KHÔNG QUÁ GẦN)
   - VỪA ZOOM VỪA LÀM MỜ ĐỒNG BỘ MƯỢT MÀ SANG TRANG CHÍNH
   ========================================================= */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export const CoverController = (function () {
  const coverView = document.getElementById("cover-view");
  const threeContainer = document.getElementById("three-container");
  const mainView = document.getElementById("main-view");
  const retieBtn = document.getElementById("retie-btn");

  let scene, camera, renderer, dirLight;
  let scriptGroup, penGroup, ribbonGroup;
  let raycaster, pointerNDC;
  let interactTargets = [];

  let wholeRibbonGeo, ribbonMesh, ribbonMat;
  let knotMesh, knotMat;

  let mode = "idle";
  let isHovering = false;
  let hoverBlend = 0;

  let untieProgress = 0;
  let targetDragU = 0;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragBaseU = 0;
  let hasDraggedFar = false;

  let finishStartU = 0;
  let finishStartTime = 0;
  let finishDuration = 1450;
  let zoomDelay = 460;
  let zoomDuration = 1150;
  let openingTriggered = false;

  let mouseX = 0;
  let mouseY = 0;
  let smoothMouseX = 0;
  let smoothMouseY = 0;
  let rafId = null;

  const PAPER_W = 2.6;
  const PAPER_H = 3.6;
  const PAPER_TOP_Y = 0.104;
  const BAND_Z = 0.52;
  const KNOT_X = -0.1;
  const RIBBON_SEGMENTS = 200;

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeInOutSine(t) {
    return -(Math.cos(Math.PI * t) - 1) / 2;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  /* ---------------------------------------------------------
     1. TẠO CHẤT LIỆU MẶT BÀN XÁM THAN LÌ & VẢI LỤA
     --------------------------------------------------------- */
  function createCharcoalDeskTexture() {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 1024;
    const g = c.getContext("2d");

    g.fillStyle = "#292D33";
    g.fillRect(0, 0, 1024, 1024);

    const img = g.getImageData(0, 0, 1024, 1024);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 14;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    g.putImageData(img, 0, 0);

    g.strokeStyle = "rgba(255, 255, 255, 0.014)";
    for (let i = 0; i < 45; i++) {
      g.lineWidth = 1 + Math.random() * 2;
      g.beginPath();
      const y = Math.random() * 1024;
      g.moveTo(0, y);
      g.bezierCurveTo(340, y - 20, 680, y + 20, 1024, y + (Math.random() - 0.5) * 30);
      g.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createSilkWeaveTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d");

    g.fillStyle = "#7D1E26";
    g.fillRect(0, 0, 256, 256);

    for (let x = 0; x < 256; x += 3) {
      g.fillStyle = Math.random() > 0.5 ? "rgba(255, 218, 222, 0.07)" : "rgba(35, 4, 8, 0.08)";
      g.fillRect(x, 0, 1.5, 256);
    }

    const edgeGrad = g.createLinearGradient(0, 0, 256, 0);
    edgeGrad.addColorStop(0, "rgba(34, 3, 7, 0.42)");
    edgeGrad.addColorStop(0.14, "rgba(0, 0, 0, 0)");
    edgeGrad.addColorStop(0.5, "rgba(255, 228, 232, 0.12)");
    edgeGrad.addColorStop(0.86, "rgba(0, 0, 0, 0)");
    edgeGrad.addColorStop(1, "rgba(34, 3, 7, 0.42)");
    g.fillStyle = edgeGrad;
    g.fillRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* ---------------------------------------------------------
     2. TRANG TRÍ BÌA KỊCH BẢN
     --------------------------------------------------------- */
  function setTracking(g, value) {
    if ("letterSpacing" in g) {
      g.letterSpacing = value;
    }
  }

  function drawFourPointStar(g, cx, cy, outerR, innerR) {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const ang = (i * Math.PI) / 4 - Math.PI / 2;
      const x = cx + Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
  }

  function drawDiamond(g, cx, cy, rx, ry) {
    g.beginPath();
    g.moveTo(cx, cy - ry);
    g.lineTo(cx + rx, cy);
    g.lineTo(cx, cy + ry);
    g.lineTo(cx - rx, cy);
    g.closePath();
  }

  function drawCornerPlate(g, x, y, sx, sy, foilStroke, inkStroke, redFill) {
    g.strokeStyle = foilStroke;
    g.lineWidth = 4.2;
    g.beginPath();
    g.moveTo(x, y + sy * 88);
    g.lineTo(x, y);
    g.lineTo(x + sx * 88, y);
    g.stroke();

    g.strokeStyle = inkStroke;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + sx * 18, y + sy * 62);
    g.lineTo(x + sx * 18, y + sy * 18);
    g.lineTo(x + sx * 62, y + sy * 18);
    g.stroke();

    g.strokeStyle = foilStroke;
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(x + sx * 36, y + sy * 18);
    g.lineTo(x + sx * 36, y + sy * 36);
    g.lineTo(x + sx * 18, y + sy * 36);
    g.stroke();

    g.fillStyle = redFill;
    drawDiamond(g, x + sx * 27, y + sy * 27, 5, 5);
    g.fill();
  }

  function traceArchPath(g, left, right, topY, botY, archH) {
    const mid = (left + right) / 2;
    g.beginPath();
    g.moveTo(left, botY);
    g.lineTo(left, topY + archH);
    g.quadraticCurveTo(left, topY, mid, topY);
    g.quadraticCurveTo(right, topY, right, topY + archH);
    g.lineTo(right, botY);
    g.closePath();
  }

  function createScriptCoverTextures() {
    const w = 1560;
    const h = 2160;

    function renderPass(pass) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");

      const isColor = pass === "color";
      const isMetal = pass === "metal";
      const isRough = pass === "rough";
      const isBump = pass === "bump";

      const fLeft = 148;
      const fRight = w - 92;
      const fTop = 86;
      const fBot = h - 86;
      const centerX = (fLeft + fRight) / 2;

      if (isColor) {
        const paperGrad = g.createLinearGradient(0, 0, w, h);
        paperGrad.addColorStop(0, "#F8F5EE");
        paperGrad.addColorStop(0.55, "#F4F0E7");
        paperGrad.addColorStop(1, "#ECE7DC");
        g.fillStyle = paperGrad;
        g.fillRect(0, 0, w, h);

        g.fillStyle = "#EDE8DD";
        g.fillRect(fLeft + 18, fTop + 18, fRight - fLeft - 36, fBot - fTop - 36);

        traceArchPath(g, fLeft + 88, fRight - 88, 255, fBot - 155, 290);
        g.fillStyle = "#F5F1E9";
        g.fill();

        g.fillStyle = "rgba(25, 28, 33, 0.017)";
        for (let i = 0; i < 6500; i++) {
          g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
        }
      } else if (isMetal) {
        g.fillStyle = "#000000";
        g.fillRect(0, 0, w, h);
      } else if (isRough) {
        g.fillStyle = "#E4E4E4";
        g.fillRect(0, 0, w, h);
      } else if (isBump) {
        g.fillStyle = "#888888";
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#767676";
        g.fillRect(fLeft + 18, fTop + 18, fRight - fLeft - 36, fBot - fTop - 36);
      }

      const inkDark = isColor ? "#14161A" : isMetal ? "#000000" : isRough ? "#C8C8C8" : "#686868";
      const inkLine = isColor ? "rgba(32, 36, 44, 0.42)" : isMetal ? "#000000" : isRough ? "#CCCCCC" : "#626262";
      const inkSoft = isColor ? "rgba(32, 36, 44, 0.24)" : isMetal ? "#000000" : isRough ? "#D6D6D6" : "#6A6A6A";
      const goldFoil = isColor ? "#AD843A" : isMetal ? "#E5E5E5" : isRough ? "#3A3A3A" : "#A2A2A2";
      const goldMid = isColor ? "#BA954E" : isMetal ? "#C8C8C8" : isRough ? "#4E4E4E" : "#969696";
      const redAccent = isColor ? "#7D1E26" : isMetal ? "#000000" : isRough ? "#888888" : "#646464";

      g.strokeStyle = isColor ? "rgba(25, 28, 33, 0.24)" : isBump ? "#565656" : "transparent";
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(106, 68);
      g.lineTo(106, h - 68);
      g.stroke();

      g.strokeStyle = goldFoil;
      g.lineWidth = 2.8;
      [408, 1752].forEach((py) => {
        g.beginPath();
        g.arc(57, py, 20, 0, Math.PI * 2);
        g.stroke();
      });

      g.strokeStyle = inkLine;
      g.lineWidth = 4;
      g.strokeRect(fLeft, fTop, fRight - fLeft, fBot - fTop);

      g.strokeStyle = goldMid;
      g.lineWidth = 2.8;
      g.strokeRect(fLeft + 18, fTop + 18, fRight - fLeft - 36, fBot - fTop - 36);

      drawCornerPlate(g, fLeft, fTop, 1, 1, goldFoil, inkLine, redAccent);
      drawCornerPlate(g, fRight, fTop, -1, 1, goldFoil, inkLine, redAccent);
      drawCornerPlate(g, fLeft, fBot, 1, -1, goldFoil, inkLine, redAccent);
      drawCornerPlate(g, fRight, fBot, -1, -1, goldFoil, inkLine, redAccent);

      const padL = fLeft + 106;
      const padR = fRight - 106;

      if (isColor) {
        g.textBaseline = "alphabetic";
        g.fillStyle = "#20232A";
        g.font = '600 32px "Be Vietnam Pro", sans-serif';
        g.textAlign = "left";
        setTracking(g, "4.5px");
        g.fillText("星澜 · TINH LAN MEDIA", padL, 166);

        g.fillStyle = "#3E424A";
        g.font = '500 30px "Be Vietnam Pro", sans-serif';
        g.textAlign = "right";
        setTracking(g, "4px");
        g.fillText("NO. 1010", padR, 166);
      }

      g.strokeStyle = inkLine;
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(fLeft + 52, 202);
      g.lineTo(fRight - 52, 202);
      g.stroke();

      g.strokeStyle = goldFoil;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(fLeft + 52, 214);
      g.lineTo(fRight - 52, 214);
      g.stroke();

      g.strokeStyle = inkSoft;
      g.lineWidth = 3.4;
      traceArchPath(g, fLeft + 88, fRight - 88, 255, fBot - 155, 290);
      g.stroke();

      g.strokeStyle = goldMid;
      g.lineWidth = 2.4;
      traceArchPath(g, fLeft + 104, fRight - 104, 272, fBot - 170, 275);
      g.stroke();

      const crestY = 415;

      g.strokeStyle = inkLine;
      g.lineWidth = 3;
      drawDiamond(g, centerX, crestY, 82, 82);
      g.stroke();

      g.strokeStyle = goldFoil;
      g.lineWidth = 3.2;
      g.beginPath();
      g.arc(centerX, crestY, 56, 0, Math.PI * 2);
      g.stroke();

      g.strokeStyle = goldMid;
      g.lineWidth = 2.4;
      [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach((ang) => {
        g.beginPath();
        g.moveTo(centerX + Math.cos(ang) * 24, crestY + Math.sin(ang) * 24);
        g.lineTo(centerX + Math.cos(ang) * 54, crestY + Math.sin(ang) * 54);
        g.stroke();
      });

      g.fillStyle = goldFoil;
      drawFourPointStar(g, centerX, crestY, 44, 11);
      g.fill();

      g.fillStyle = redAccent;
      g.beginPath();
      g.arc(centerX, crestY, 7.5, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = inkLine;
      g.lineWidth = 2.8;
      g.beginPath();
      g.moveTo(centerX - 245, crestY);
      g.lineTo(centerX - 102, crestY);
      g.moveTo(centerX + 102, crestY);
      g.lineTo(centerX + 245, crestY);
      g.stroke();

      g.fillStyle = goldFoil;
      drawDiamond(g, centerX - 260, crestY, 7, 7);
      g.fill();
      drawDiamond(g, centerX + 260, crestY, 7, 7);
      g.fill();

      g.strokeStyle = inkLine;
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(centerX, 214);
      g.lineTo(centerX, 255);
      g.moveTo(centerX, 505);
      g.lineTo(centerX, 560);
      g.stroke();

      const medY = 785;

      g.strokeStyle = inkSoft;
      g.lineWidth = 3.2;
      [
        [-Math.PI * 0.38, -Math.PI * 0.1],
        [Math.PI * 0.1, Math.PI * 0.38],
        [Math.PI * 0.62, Math.PI * 0.9],
        [Math.PI * 1.1, Math.PI * 1.38]
      ].forEach(([a0, a1]) => {
        g.beginPath();
        g.arc(centerX, medY, 375, a0, a1);
        g.stroke();
      });

      g.strokeStyle = goldMid;
      g.lineWidth = 2.5;
      [
        [-Math.PI * 0.88, -Math.PI * 0.62],
        [Math.PI * 0.12, Math.PI * 0.38]
      ].forEach(([a0, a1]) => {
        g.beginPath();
        g.arc(centerX, medY, 332, a0, a1);
        g.stroke();
      });

      g.strokeStyle = goldFoil;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(centerX - 425, medY);
      g.lineTo(centerX - 350, medY);
      g.moveTo(centerX + 350, medY);
      g.lineTo(centerX + 425, medY);
      g.stroke();

      if (isColor) {
        g.textAlign = "center";
        g.fillStyle = "#434750";
        g.font = '600 26px "Be Vietnam Pro", sans-serif';
        setTracking(g, "6px");
        g.fillText("HỒ SƠ NHÂN VẬT · THƯỢNG HẢI", centerX, 616);

        g.fillStyle = inkDark;
        g.font = '600 156px "Cormorant Garamond", Georgia, serif';
        setTracking(g, "3px");
        g.fillText("Yến Thừa An", centerX, 778);

        g.fillStyle = "#2A2E36";
        g.font = '500 74px "Noto Serif SC", serif';
        setTracking(g, "22px");
        g.fillText("晏承安", centerX + 11, 916);

        g.fillStyle = "#4C5058";
        g.font = '500 25px "Be Vietnam Pro", sans-serif';
        setTracking(g, "7.5px");
        g.fillText("YÀN CHÉNG'ĀN", centerX, 996);
      }

      g.strokeStyle = goldFoil;
      g.lineWidth = 2.8;
      g.beginPath();
      g.moveTo(centerX - 165, 826);
      g.lineTo(centerX - 24, 826);
      g.moveTo(centerX + 24, 826);
      g.lineTo(centerX + 165, 826);
      g.stroke();

      g.fillStyle = redAccent;
      drawDiamond(g, centerX, 826, 8, 8);
      g.fill();

      g.strokeStyle = inkLine;
      g.lineWidth = 2.8;
      g.beginPath();
      g.moveTo(centerX - 235, 892);
      g.lineTo(centerX - 165, 892);
      g.moveTo(centerX + 165, 892);
      g.lineTo(centerX + 235, 892);
      g.stroke();

      g.strokeStyle = inkLine;
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(centerX, 1088);
      g.lineTo(centerX, 1345);
      g.stroke();

      g.fillStyle = redAccent;
      drawDiamond(g, centerX, 1060, 8.5, 11);
      g.fill();

      const waveY = 1710;

      [-1, 1].forEach((dir) => {
        g.strokeStyle = inkLine;
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(centerX + dir * 135, waveY);
        g.bezierCurveTo(
          centerX + dir * 245,
          waveY - 56,
          centerX + dir * 360,
          waveY + 56,
          centerX + dir * 485,
          waveY - 6
        );
        g.stroke();

        g.strokeStyle = goldFoil;
        g.lineWidth = 2.8;
        g.beginPath();
        g.moveTo(centerX + dir * 155, waveY + 28);
        g.bezierCurveTo(
          centerX + dir * 265,
          waveY - 22,
          centerX + dir * 370,
          waveY + 74,
          centerX + dir * 475,
          waveY + 22
        );
        g.stroke();

        g.strokeStyle = inkSoft;
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(centerX + dir * 195, waveY + 54);
        g.bezierCurveTo(
          centerX + dir * 285,
          waveY + 14,
          centerX + dir * 375,
          waveY + 86,
          centerX + dir * 455,
          waveY + 46
        );
        g.stroke();

        g.fillStyle = goldFoil;
        drawFourPointStar(g, centerX + dir * 510, waveY + 6, 12, 3.4);
        g.fill();
      });

      const lowBadgeY = 1835;

      g.strokeStyle = inkLine;
      g.lineWidth = 2.8;
      g.beginPath();
      g.moveTo(centerX - 180, lowBadgeY);
      g.lineTo(centerX - 52, lowBadgeY);
      g.moveTo(centerX + 52, lowBadgeY);
      g.lineTo(centerX + 180, lowBadgeY);
      g.stroke();

      g.strokeStyle = goldFoil;
      g.lineWidth = 3;
      drawDiamond(g, centerX, lowBadgeY, 36, 36);
      g.stroke();

      g.fillStyle = goldFoil;
      drawFourPointStar(g, centerX, lowBadgeY, 22, 6);
      g.fill();

      g.fillStyle = redAccent;
      g.beginPath();
      g.arc(centerX, lowBadgeY, 5.5, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = goldFoil;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(fLeft + 52, h - 224);
      g.lineTo(fRight - 52, h - 224);
      g.stroke();

      g.strokeStyle = inkLine;
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(fLeft + 52, h - 212);
      g.lineTo(fRight - 52, h - 212);
      g.stroke();

      if (isColor) {
        g.fillStyle = "#2E323A";
        g.font = '600 27px "Be Vietnam Pro", sans-serif';
        g.textAlign = "left";
        setTracking(g, "2.5px");
        g.fillText("Tầng 20 · Trung tâm Phù Quang", padL, h - 142);

        g.textAlign = "right";
        setTracking(g, "4px");
        g.fillText("2027", padR, h - 142);
      }

      g.fillStyle = goldFoil;
      drawFourPointStar(g, centerX + 185, h - 151, 11, 3);
      g.fill();

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
      return tex;
    }

    return {
      map: renderPass("color"),
      metalnessMap: renderPass("metal"),
      roughnessMap: renderPass("rough"),
      bumpMap: renderPass("bump")
    };
  }

  /* ---------------------------------------------------------
     3. DỰNG TẬP KỊCH BẢN & BÚT MÁY NẮP VÀNG
     --------------------------------------------------------- */
  function buildScriptDossier() {
    scriptGroup = new THREE.Group();
    scriptGroup.position.set(-0.34, 0, 0);
    scriptGroup.rotation.y = 0.052;

    const backSheetMat1 = new THREE.MeshStandardMaterial({
      color: 0xE5E0D6,
      roughness: 0.92,
      metalness: 0.0
    });
    const backSheetMat2 = new THREE.MeshStandardMaterial({
      color: 0xDBD5C9,
      roughness: 0.94,
      metalness: 0.0
    });

    const sheet2 = new THREE.Mesh(
      new THREE.BoxGeometry(PAPER_W, 0.032, PAPER_H),
      backSheetMat2
    );
    sheet2.position.set(0.03, 0.025, 0.035);
    sheet2.rotation.y = -0.025;
    sheet2.castShadow = true;
    sheet2.receiveShadow = true;
    scriptGroup.add(sheet2);

    const sheet1 = new THREE.Mesh(
      new THREE.BoxGeometry(PAPER_W, 0.032, PAPER_H),
      backSheetMat1
    );
    sheet1.position.set(0.015, 0.057, 0.016);
    sheet1.rotation.y = 0.012;
    sheet1.castShadow = true;
    sheet1.receiveShadow = true;
    scriptGroup.add(sheet1);

    const coverTextures = createScriptCoverTextures();
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0xECE7DC,
      roughness: 0.9,
      metalness: 0.0
    });
    const topFaceMat = new THREE.MeshStandardMaterial({
      map: coverTextures.map,
      metalnessMap: coverTextures.metalnessMap,
      roughnessMap: coverTextures.roughnessMap,
      bumpMap: coverTextures.bumpMap,
      bumpScale: 0.0028,
      metalness: 1.0,
      roughness: 1.0,
      envMapIntensity: 0.78
    });

    const coverMesh = new THREE.Mesh(
      new THREE.BoxGeometry(PAPER_W, 0.028, PAPER_H),
      [edgeMat, edgeMat, topFaceMat, edgeMat, edgeMat, edgeMat]
    );
    coverMesh.position.set(0, 0.09, 0);
    coverMesh.castShadow = true;
    coverMesh.receiveShadow = true;
    scriptGroup.add(coverMesh);

    const bradMat = new THREE.MeshStandardMaterial({
      color: 0xC9A96E,
      metalness: 0.85,
      roughness: 0.25
    });
    const bradGeo = new THREE.SphereGeometry(0.022, 16, 12);
    [-1.12, 1.12].forEach((zPos) => {
      const brad = new THREE.Mesh(bradGeo, bradMat);
      brad.scale.set(1, 0.35, 1);
      brad.position.set(-PAPER_W / 2 + 0.095, PAPER_TOP_Y + 0.002, zPos);
      brad.castShadow = true;
      scriptGroup.add(brad);
    });

    scene.add(scriptGroup);
    interactTargets.push(coverMesh);
  }

  function buildFountainPen() {
    penGroup = new THREE.Group();
    penGroup.position.set(1.56, 0.088, 0.45);
    penGroup.rotation.y = -0.13;

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xC9A96E,
      metalness: 0.9,
      roughness: 0.22
    });

    const lacquerMat = new THREE.MeshPhysicalMaterial({
      color: 0x15181E,
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1
    });

    const capPts = [
      new THREE.Vector2(0.001, -1.16),
      new THREE.Vector2(0.044, -1.13),
      new THREE.Vector2(0.072, -1.04),
      new THREE.Vector2(0.086, -0.84),
      new THREE.Vector2(0.091, -0.45),
      new THREE.Vector2(0.091, -0.04),
      new THREE.Vector2(0.001, -0.04)
    ];
    const capGeo = new THREE.LatheGeometry(capPts, 36);
    capGeo.rotateX(Math.PI / 2);
    const capMesh = new THREE.Mesh(capGeo, goldMat);
    capMesh.castShadow = true;
    capMesh.receiveShadow = true;
    penGroup.add(capMesh);

    const capBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.094, 0.094, 0.045, 32),
      goldMat
    );
    capBand.rotation.x = Math.PI / 2;
    capBand.position.z = -0.06;
    capBand.castShadow = true;
    penGroup.add(capBand);

    const clipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.068, -1.06),
      new THREE.Vector3(0, 0.118, -0.97),
      new THREE.Vector3(0, 0.114, -0.62),
      new THREE.Vector3(0, 0.105, -0.28)
    ]);
    const clipGeo = new THREE.TubeGeometry(clipCurve, 20, 0.013, 10, false);
    const clipMesh = new THREE.Mesh(clipGeo, goldMat);
    clipMesh.castShadow = true;
    penGroup.add(clipMesh);

    const clipBall = new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 12), goldMat);
    clipBall.position.set(0, 0.103, -0.27);
    clipBall.castShadow = true;
    penGroup.add(clipBall);

    const barrelPts = [
      new THREE.Vector2(0.001, -0.08),
      new THREE.Vector2(0.083, -0.08),
      new THREE.Vector2(0.082, 0.35),
      new THREE.Vector2(0.075, 0.8),
      new THREE.Vector2(0.063, 1.08),
      new THREE.Vector2(0.044, 1.19),
      new THREE.Vector2(0.001, 1.22)
    ];
    const barrelGeo = new THREE.LatheGeometry(barrelPts, 36);
    barrelGeo.rotateX(Math.PI / 2);
    const barrelMesh = new THREE.Mesh(barrelGeo, lacquerMat);
    barrelMesh.castShadow = true;
    barrelMesh.receiveShadow = true;
    penGroup.add(barrelMesh);

    const endRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.053, 0.026, 28),
      goldMat
    );
    endRing.rotation.x = Math.PI / 2;
    endRing.position.z = 1.12;
    endRing.castShadow = true;
    penGroup.add(endRing);

    scene.add(penGroup);
  }

  /* ---------------------------------------------------------
     4. MỘT DẢI LỤA 3D DUY NHẤT
     --------------------------------------------------------- */
  function createArchedRibbonGeometry(segmentCount) {
    const vertCount = segmentCount * 3;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = [];

    for (let i = 0; i < segmentCount; i++) {
      const v = i / (segmentCount - 1);
      uvs[i * 6 + 0] = 0.0;
      uvs[i * 6 + 1] = v;
      uvs[i * 6 + 2] = 0.5;
      uvs[i * 6 + 3] = v;
      uvs[i * 6 + 4] = 1.0;
      uvs[i * 6 + 5] = v;

      if (i < segmentCount - 1) {
        const l0 = i * 3 + 0;
        const c0 = i * 3 + 1;
        const r0 = i * 3 + 2;
        const l1 = (i + 1) * 3 + 0;
        const c1 = (i + 1) * 3 + 1;
        const r1 = (i + 1) * 3 + 2;
        indices.push(l0, c0, l1, c0, c1, l1);
        indices.push(c0, r0, c1, r0, r1, c1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  const _tan = new THREE.Vector3();
  const _norm = new THREE.Vector3();

  function updateArchedRibbonMesh(geo, samples) {
    const pos = geo.attributes.position;
    const count = samples.length;

    for (let i = 0; i < count; i++) {
      const prev = samples[Math.max(0, i - 1)].pos;
      const next = samples[Math.min(count - 1, i + 1)].pos;
      _tan.subVectors(next, prev);
      if (_tan.lengthSq() < 1e-9) _tan.set(1, 0, 0);
      else _tan.normalize();

      const cur = samples[i];
      const side = cur.side;
      _norm.crossVectors(side, _tan);
      if (_norm.lengthSq() < 1e-7) _norm.set(0, 1, 0);
      else _norm.normalize();

      const hw = cur.w * 0.5;
      const crown = 0.0045;
      const edgeDip = -0.0025;

      let biasL = 0;
      let biasR = 0;
      if (i === 0) {
        biasL = hw * 0.55;
        biasR = -hw * 0.55;
      } else if (i === count - 1) {
        biasL = -hw * 0.55;
        biasR = hw * 0.55;
      }

      const px = cur.pos.x;
      const py = cur.pos.y;
      const pz = cur.pos.z;

      pos.setXYZ(
        i * 3 + 0,
        px + side.x * hw + _norm.x * edgeDip + _tan.x * biasL,
        py + side.y * hw + _norm.y * edgeDip + _tan.y * biasL,
        pz + side.z * hw + _norm.z * edgeDip + _tan.z * biasL
      );
      pos.setXYZ(
        i * 3 + 1,
        px + _norm.x * crown,
        py + _norm.y * crown,
        pz + _norm.z * crown
      );
      pos.setXYZ(
        i * 3 + 2,
        px - side.x * hw + _norm.x * edgeDip + _tan.x * biasR,
        py - side.y * hw + _norm.y * edgeDip + _tan.y * biasR,
        pz - side.z * hw + _norm.z * edgeDip + _tan.z * biasR
      );
    }

    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  function resamplePolyline(nodes, targetCount) {
    const n = nodes.length;
    if (n < 2) return nodes;

    const cum = new Float32Array(n);
    cum[0] = 0;
    for (let i = 1; i < n; i++) {
      cum[i] = cum[i - 1] + nodes[i].pos.distanceTo(nodes[i - 1].pos);
    }

    const totalLen = cum[n - 1] || 1;
    const out = [];
    let seg = 0;

    for (let i = 0; i < targetCount; i++) {
      const dist = (i / (targetCount - 1)) * totalLen;
      while (seg < n - 2 && cum[seg + 1] < dist) {
        seg++;
      }
      const segLen = cum[seg + 1] - cum[seg] || 1e-6;
      const t = Math.max(0, Math.min(1, (dist - cum[seg]) / segLen));

      const a = nodes[seg];
      const b = nodes[seg + 1];

      const pos = new THREE.Vector3().lerpVectors(a.pos, b.pos, t);
      const side = new THREE.Vector3().lerpVectors(a.side, b.side, t).normalize();
      const w = THREE.MathUtils.lerp(a.w, b.w, t);
      out.push({ pos, side, w });
    }

    return out;
  }

  function buildSilkRibbon3D() {
    ribbonGroup = new THREE.Group();
    scriptGroup.add(ribbonGroup);

    const silkTex = createSilkWeaveTexture();
    ribbonMat = new THREE.MeshPhysicalMaterial({
      map: silkTex,
      color: 0x8F232C,
      roughness: 0.4,
      metalness: 0.04,
      sheen: 1.0,
      sheenRoughness: 0.26,
      sheenColor: new THREE.Color(0xE0757F),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 1
    });

    knotMat = ribbonMat.clone();

    wholeRibbonGeo = createArchedRibbonGeometry(RIBBON_SEGMENTS);
    ribbonMesh = new THREE.Mesh(wholeRibbonGeo, ribbonMat);
    ribbonMesh.castShadow = true;
    ribbonMesh.receiveShadow = true;
    ribbonGroup.add(ribbonMesh);
    interactTargets.push(ribbonMesh);

    const knotGeo = new THREE.TorusGeometry(0.044, 0.017, 16, 30);
    knotMesh = new THREE.Mesh(knotGeo, knotMat);
    knotMesh.scale.set(0.84, 0.44, 1.28);
    knotMesh.position.set(KNOT_X, PAPER_TOP_Y + 0.032, BAND_Z);
    knotMesh.rotation.set(Math.PI / 2, 0.14, 0.16);
    knotMesh.castShadow = true;
    knotMesh.receiveShadow = true;
    ribbonGroup.add(knotMesh);
    interactTargets.push(knotMesh);
  }

  function penClearanceLift(localX, pullFactor) {
    return smoothstep(0.65, 1.65, localX) * (0.21 * smoothstep(0.04, 0.3, pullFactor));
  }

  function evalPhysicalRail(r, ctxState) {
    const { unloopL, unloopR, pullTravel, u, timeSec } = ctxState;

    const yTop = PAPER_TOP_Y + 0.009;
    const yBot = 0.004;
    const xR = 1.356;
    const xL = -1.338;
    const cornerR = 0.024;
    const zSide = new THREE.Vector3(0, 0, 1);

    if (r < 1.05) {
      const t = r / 1.05;
      const flutterL = Math.sin(timeSec * 1.5 - 2.9) * ctxState.breeze * 2.0 * (1 - unloopL);
      const startPt = new THREE.Vector3(
        THREE.MathUtils.lerp(KNOT_X - 0.22 + flutterL, KNOT_X - 0.45, unloopL),
        yTop + 0.015 + Math.sin(unloopL * Math.PI) * 0.02,
        THREE.MathUtils.lerp(BAND_Z + 0.72, BAND_Z + 0.04, unloopL)
      );
      const midPt = new THREE.Vector3(
        THREE.MathUtils.lerp(KNOT_X - 0.11, KNOT_X - 0.22, unloopL),
        yTop + 0.016,
        THREE.MathUtils.lerp(BAND_Z + 0.38, BAND_Z + 0.02, unloopL)
      );
      const endPt = new THREE.Vector3(KNOT_X, yTop + 0.01, BAND_Z);

      const p = new THREE.CatmullRomCurve3([startPt, midPt, endPt]).getPoint(t);
      const side = new THREE.Vector3(1 - unloopL * 0.85, 0, 0.22 + unloopL * 0.78).normalize();
      side.lerp(zSide, t * t).normalize();
      return { pos: p, side, w: 0.102 };
    }

    if (r < 2.46) {
      const t = (r - 1.05) / 1.41;
      const x = THREE.MathUtils.lerp(KNOT_X, xR - cornerR, t);
      const arch = Math.pow(1 - t, 1.8) * 0.009;
      const y = yTop + arch - 0.002 * t;
      return {
        pos: new THREE.Vector3(x, y, BAND_Z),
        side: zSide.clone(),
        w: 0.106 * (1 - 0.3 * Math.pow(1 - t, 4) * (1 - unloopL))
      };
    }

    if (r < 2.7) {
      const t = (r - 2.46) / 0.24;
      let x, y;
      if (t < 0.28) {
        const ang = (t / 0.28) * (Math.PI * 0.5);
        x = (xR - cornerR) + cornerR * Math.sin(ang);
        y = (yTop - 0.002) - cornerR * (1 - Math.cos(ang));
      } else if (t < 0.72) {
        const f = (t - 0.28) / 0.44;
        x = xR;
        y = THREE.MathUtils.lerp(yTop - 0.002 - cornerR, yBot + cornerR, f);
      } else {
        const ang = ((t - 0.72) / 0.28) * (Math.PI * 0.5);
        x = (xR - cornerR) + cornerR * Math.cos(ang);
        y = yBot + cornerR * (1 - Math.sin(ang));
      }
      return { pos: new THREE.Vector3(x, y, BAND_Z), side: zSide.clone(), w: 0.106 };
    }

    if (r < 5.32) {
      const t = (r - 2.7) / 2.62;
      const x = THREE.MathUtils.lerp(xR - cornerR, xL + cornerR, t);
      return { pos: new THREE.Vector3(x, yBot, BAND_Z), side: zSide.clone(), w: 0.106 };
    }

    if (r < 5.56) {
      const t = (r - 5.32) / 0.24;
      let x, y;
      if (t < 0.28) {
        const ang = (t / 0.28) * (Math.PI * 0.5);
        x = (xL + cornerR) - cornerR * Math.sin(ang);
        y = yBot + cornerR * (1 - Math.cos(ang));
      } else if (t < 0.72) {
        const f = (t - 0.28) / 0.44;
        x = xL;
        y = THREE.MathUtils.lerp(yBot + cornerR, yTop - 0.002 - cornerR, f);
      } else {
        const ang = ((t - 0.72) / 0.28) * (Math.PI * 0.5);
        x = (xL + cornerR) - cornerR * Math.cos(ang);
        y = (yTop - 0.002) - cornerR * (1 - Math.sin(ang));
      }
      return { pos: new THREE.Vector3(x, y, BAND_Z), side: zSide.clone(), w: 0.106 };
    }

    if (r < 6.78) {
      const t = (r - 5.56) / 1.22;
      const x = THREE.MathUtils.lerp(xL + cornerR, KNOT_X, t);
      const arch = Math.pow(t, 1.8) * 0.011;
      const waveAmt = smoothstep(0.16, 0.58, u);
      const zWave = Math.sin(r * 2.4 - timeSec * 2.2 - pullTravel * 4) * 0.075 * waveAmt * smoothstep(0.02, 0.25, t);
      const y = yTop + arch - 0.002 * (1 - t) + 0.012 * waveAmt * t;
      return {
        pos: new THREE.Vector3(x, y, BAND_Z + zWave),
        side: zSide.clone(),
        w: 0.106 * (1 - 0.3 * Math.pow(t, 4) * (1 - unloopR))
      };
    }

    const d = r - 6.78;
    const flutterR = Math.sin(timeSec * 1.5 - 2.4) * ctxState.breeze * 1.9 * (1 - unloopR);

    const zRest = BAND_Z + Math.min(0.64, d * 0.62);
    const xRest = KNOT_X + Math.sin(Math.min(1, d) * Math.PI * 0.7) * 0.13 + d * 0.13 + flutterR * Math.min(1, d);

    const xPull = KNOT_X + d * 0.94;
    const zPull = BAND_Z + Math.sin(d * 2.2 - timeSec * 2.4 - pullTravel * 4) * 0.085 * smoothstep(0, 0.6, d);

    const x = THREE.MathUtils.lerp(xRest, xPull, unloopR);
    const z = THREE.MathUtils.lerp(zRest, zPull, unloopR);
    const liftOverBand = smoothstep(0.05, 0.55, d) * (0.028 * unloopR);
    const y = yTop + 0.012 + liftOverBand + penClearanceLift(x, u);

    const twist = Math.sin(d * 2.5 + pullTravel * 3) * 0.14 * smoothstep(0.2, 0.8, d);
    const sideRest = new THREE.Vector3(-0.92, 0, 0.28).normalize();
    const sidePull = new THREE.Vector3(-Math.cos(d * 2.2) * 0.14, twist, 1).normalize();
    const blendSide = sideRest.clone().lerp(sidePull, unloopR);
    blendSide.lerp(zSide, Math.max(0, 1 - d * 2.5)).normalize();

    return {
      pos: new THREE.Vector3(x, y, z),
      side: blendSide,
      w: 0.104
    };
  }

  function updateSilkRibbonAnimation(timeSec, u) {
    const breeze = (0.014 + hoverBlend * 0.018) * (1 - u * 0.18);

    const unloopR = easeOutCubic(Math.min(1, u / 0.3));
    const unloopL = easeOutCubic(Math.min(1, Math.max(0, u - 0.03) / 0.31));
    const loopAmpR = 1 - unloopR;
    const loopAmpL = 1 - unloopL;

    const pullTravel = easeInOutCubic(Math.max(0, (u - 0.16) / 0.84));
    const rStart = pullTravel * 7.8;
    const rEnd = 7.6 + (1 - loopAmpR) * 0.92 + (1 - loopAmpL) * 0.85 + pullTravel * 6.5;

    const fadeOut = 1 - Math.max(0, (u - 0.88) / 0.12);
    ribbonMat.opacity = fadeOut;
    ribbonMesh.castShadow = fadeOut > 0.72;
    ribbonMesh.visible = fadeOut > 0.01;

    if (!ribbonMesh.visible) return;

    const ctxState = { unloopL, unloopR, pullTravel, u, timeSec, breeze };
    const rawNodes = [];
    const totalSamples = 110;

    function pushRailRange(fromR, toR, steps) {
      if (toR <= fromR + 1e-4) return;
      for (let i = 0; i <= steps; i++) {
        const r = THREE.MathUtils.lerp(fromR, toR, i / steps);
        rawNodes.push(evalPhysicalRail(r, ctxState));
      }
    }

    const zSide = new THREE.Vector3(0, 0, 1);

    if (rStart < 1.05) {
      pushRailRange(rStart, 1.05, 16);

      if (loopAmpL > 0.008) {
        const loopSteps = 28;
        for (let i = 0; i <= loopSteps; i++) {
          const s = i / loopSteps;
          const theta = s * Math.PI;
          const wave = Math.sin(timeSec * 1.45) * breeze * 1.3 * Math.sin(theta);
          const lx = KNOT_X - Math.pow(Math.sin(theta), 0.9) * (0.52 * loopAmpL + wave);
          const ly = PAPER_TOP_Y + 0.02 + Math.sin(theta * 0.86) * 0.165 * loopAmpL;
          const lz = BAND_Z - Math.sin(theta * 2) * 0.08 * loopAmpL + (s - 0.5) * 0.024;
          const lw = Math.max(0.052, 0.07 + 0.036 * Math.sin(theta));
          rawNodes.push({
            pos: new THREE.Vector3(lx, ly, lz),
            side: zSide.clone(),
            w: lw
          });
        }
      }
    }

    const wrapStart = Math.max(rStart, 1.05);
    const wrapEnd = Math.min(rEnd, 6.78);
    if (wrapEnd > wrapStart) {
      const wrapSteps = Math.max(12, Math.round(((wrapEnd - wrapStart) / 5.73) * totalSamples));
      pushRailRange(wrapStart, wrapEnd, wrapSteps);
    }

    if (loopAmpR > 0.008 && rStart < 6.78 && rEnd >= 6.78) {
      const loopSteps = 28;
      for (let i = 0; i <= loopSteps; i++) {
        const s = i / loopSteps;
        const theta = s * Math.PI;
        const wave = Math.sin(timeSec * 1.45) * breeze * 1.3 * Math.sin(theta);
        const rx = KNOT_X + Math.pow(Math.sin(theta), 0.9) * (0.46 * loopAmpR - wave * 0.8);
        const ry = PAPER_TOP_Y + 0.024 + Math.sin(theta * 0.86) * 0.15 * loopAmpR;
        const rz = BAND_Z - Math.sin(theta * 2) * 0.07 * loopAmpR - (s - 0.5) * 0.026;
        const rw = Math.max(0.052, 0.07 + 0.034 * Math.sin(theta));
        rawNodes.push({
          pos: new THREE.Vector3(rx, ry, rz),
          side: zSide.clone(),
          w: rw
        });
      }
    }

    const tailStart = Math.max(rStart, 6.78);
    if (rEnd > tailStart) {
      pushRailRange(tailStart, rEnd, 36);
    }

    const uniformSamples = resamplePolyline(rawNodes, RIBBON_SEGMENTS);
    updateArchedRibbonMesh(wholeRibbonGeo, uniformSamples);

    const knotLife = Math.max(0, 1 - unloopL * 1.35);
    knotMat.opacity = knotLife;
    knotMesh.castShadow = knotLife > 0.78;
    knotMesh.visible = knotLife > 0.02;
    const knotShrink = 0.35 + 0.65 * knotLife;
    knotMesh.position.set(KNOT_X + unloopR * 0.05, PAPER_TOP_Y + 0.032, BAND_Z);
    knotMesh.scale.set(0.84 * knotShrink, 0.44 * knotShrink, 1.28 * knotShrink);
  }

  /* ---------------------------------------------------------
     5. KHỞI TẠO CẢNH THREE.JS & VÒNG LẶP 60FPS
     --------------------------------------------------------- */
  function initThreeScene() {
    if (!threeContainer) return;

    const width = window.innerWidth;
    const height = window.innerHeight;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1D2025);

    camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 60);
    camera.position.set(0, 8.35, 3.05);
    camera.lookAt(0, 0.05, 0.08);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    threeContainer.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.38;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xFFFDF8, 0x16191D, 0.6);
    scene.add(hemiLight);

    dirLight = new THREE.DirectionalLight(0xFFF7EC, 1.58);
    dirLight.position.set(-5.2, 8.8, -3.1);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 20;
    dirLight.shadow.camera.left = -4.2;
    dirLight.shadow.camera.right = 4.2;
    dirLight.shadow.camera.top = 4.2;
    dirLight.shadow.camera.bottom = -4.2;
    dirLight.shadow.bias = -0.0004;
    dirLight.shadow.normalBias = 0.015;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0x9DBBD2, 0.36);
    fillLight.position.set(5.5, 4.5, 4.5);
    scene.add(fillLight);

    const deskMat = new THREE.MeshStandardMaterial({
      map: createCharcoalDeskTexture(),
      roughness: 0.89,
      metalness: 0.04
    });
    const deskMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 30), deskMat);
    deskMesh.rotation.x = -Math.PI / 2;
    deskMesh.receiveShadow = true;
    scene.add(deskMesh);

    buildScriptDossier();
    buildFountainPen();
    buildSilkRibbon3D();

    raycaster = new THREE.Raycaster();
    pointerNDC = new THREE.Vector2(-99, -99);

    adjustCameraForScreen(width, height);
  }

  function adjustCameraForScreen(w, h) {
    if (!camera) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function handleResize() {
    if (!renderer || !camera) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    adjustCameraForScreen(w, h);
    renderer.setSize(w, h);
  }

  function checkHoverIntersection() {
    if (!raycaster || !camera || mode === "finishing" || mode === "opened") return;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(interactTargets, false);
    const hitNow = hits.length > 0;

    if (hitNow !== isHovering || mode === "dragging") {
      isHovering = hitNow;
      if (threeContainer) {
        if (mode === "dragging") {
          threeContainer.style.cursor = "grabbing";
        } else {
          threeContainer.style.cursor = isHovering ? "grab" : "default";
        }
      }
      if (coverView) {
        coverView.classList.toggle("is-hovering", isHovering && mode !== "finishing");
      }
    }
  }

  function startFinishUntie() {
    if (mode === "finishing" || mode === "opened") return;
    mode = "finishing";
    finishStartU = untieProgress;
    finishStartTime = performance.now();
    finishDuration = Math.max(760, (1 - finishStartU) * 1480);
    /* Nếu bấm chạm từ đầu thì chờ dây tuột xong (~0.45s) mới zoom; còn đã kéo dở rồi thì zoom từ từ ngay */
    zoomDelay = finishStartU < 0.44 ? 460 : 60;
    zoomDuration = 1150;

    if (threeContainer) threeContainer.style.cursor = "default";
    if (coverView) {
      coverView.classList.remove("is-dragging", "is-hovering");
    }
  }

  function triggerMainPageReveal() {
    if (openingTriggered || !coverView || !mainView) return;
    openingTriggered = true;

    /* Kích hoạt làm mờ & chuyển cảnh song song ngay khi camera đang zoom chậm vào chữ Yến Thừa An */
    coverView.classList.add("is-untying");
    coverView.setAttribute("aria-hidden", "true");

    setTimeout(() => {
      mainView.classList.add("is-visible");
      mainView.setAttribute("aria-hidden", "false");
    }, 340);

    setTimeout(() => {
      mode = "opened";
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }, 1150);
  }

  function animate(now) {
    if (!renderer || !scene || !camera) return;

    const timeSec = now * 0.001;
    hoverBlend += ((isHovering || mode === "dragging" ? 1 : 0) - hoverBlend) * 0.08;

    const parallaxFactor = mode === "dragging" ? 0.25 : 1;
    smoothMouseX += (mouseX * parallaxFactor - smoothMouseX) * 0.055;
    smoothMouseY += (mouseY * parallaxFactor - smoothMouseY) * 0.055;

    let camEase = 0;

    if (mode === "dragging") {
      untieProgress += (targetDragU - untieProgress) * 0.28;
      if (untieProgress >= 0.96) {
        startFinishUntie();
      }
    } else if (mode === "springBack") {
      untieProgress += (0 - untieProgress) * 0.14;
      if (untieProgress < 0.004) {
        untieProgress = 0;
        mode = "idle";
      }
    } else if (mode === "finishing") {
      const elapsedRibbon = Math.min(1, (now - finishStartTime) / finishDuration);
      untieProgress = finishStartU + (1 - finishStartU) * easeInOutCubic(elapsedRibbon);

      const zoomElapsed = Math.max(0, Math.min(1, (now - finishStartTime - zoomDelay) / zoomDuration));
      camEase = easeInOutSine(zoomElapsed);

      /* Vừa bắt đầu zoom một nhịp nhẹ là làm mờ song song luôn */
      if (zoomElapsed >= 0.14 && !openingTriggered) {
        triggerMainPageReveal();
      }
    }

    const u = Math.min(1, Math.max(0, untieProgress));

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const vTan = 0.2867;
    const distForWidth = (4.2 * 0.5) / (vTan * aspect);
    const aspectScale = Math.max(1, distForWidth / 8.89);

    /* Zoom từ từ lại gần chữ "Yến Thừa An" ở mức vừa phải (vẫn thoáng toàn cụm chữ và huy hiệu) */
    const baseY = 8.35 * aspectScale - camEase * 2.75 * aspectScale;
    const baseZ = 3.05 * aspectScale - camEase * 1.55 * aspectScale;
    camera.position.set(
      smoothMouseX * 0.45 * (1 - camEase) - camEase * 0.29,
      baseY,
      baseZ + smoothMouseY * 0.34 * (1 - camEase) - camEase * 0.44
    );
    camera.lookAt(
      smoothMouseX * 0.08 * (1 - camEase) - camEase * 0.29,
      0.08,
      0.08 * (1 - camEase) - camEase * 0.44
    );

    if (scriptGroup) {
      scriptGroup.rotation.y = 0.052 * (1 - camEase * 0.72);
    }

    updateSilkRibbonAnimation(timeSec, u);

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animate);
  }

  function retieRibbon() {
    if (mode !== "opened" || !coverView || !mainView) return;

    mainView.classList.remove("is-visible");
    mainView.setAttribute("aria-hidden", "true");

    setTimeout(() => {
      mode = "idle";
      untieProgress = 0;
      targetDragU = 0;
      openingTriggered = false;
      isHovering = false;
      hoverBlend = 0;

      coverView.classList.remove("is-untying", "is-dragging", "is-hovering");
      coverView.setAttribute("aria-hidden", "false");

      if (!rafId) {
        rafId = requestAnimationFrame(animate);
      }
    }, 360);
  }

  async function init() {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    initThreeScene();
    if (coverView) coverView.classList.add("is-ready");

    rafId = requestAnimationFrame(animate);
    window.addEventListener("resize", handleResize);

    if (threeContainer) {
      threeContainer.addEventListener("pointerdown", (e) => {
        if (mode !== "idle" && mode !== "springBack") return;

        const w = window.innerWidth;
        const h = window.innerHeight;
        pointerNDC.set((e.clientX / w) * 2 - 1, -(e.clientY / h) * 2 + 1);
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(interactTargets, false);

        if (hits.length > 0) {
          mode = "dragging";
          dragStartX = e.clientX;
          dragStartY = e.clientY;
          dragBaseU = untieProgress;
          targetDragU = untieProgress;
          hasDraggedFar = false;

          threeContainer.style.cursor = "grabbing";
          if (coverView) coverView.classList.add("is-dragging");
          try {
            threeContainer.setPointerCapture(e.pointerId);
          } catch (_) {}
        }
      });

      threeContainer.addEventListener("pointermove", (e) => {
        const w = window.innerWidth;
        const h = window.innerHeight;

        if (e.pointerType === "mouse") {
          mouseX = (e.clientX / w) * 2 - 1;
          mouseY = (e.clientY / h) * 2 - 1;
        }
        pointerNDC.set((e.clientX / w) * 2 - 1, -(e.clientY / h) * 2 + 1);

        if (mode === "dragging") {
          const dx = e.clientX - dragStartX;
          const dy = e.clientY - dragStartY;
          if (Math.hypot(dx, dy) > 8) {
            hasDraggedFar = true;
          }

          const pullPixels = dx * 0.9 + dy * 0.22;
          const dragSpan = Math.min(360, Math.max(150, w * 0.34));
          targetDragU = Math.min(1, Math.max(0, dragBaseU + pullPixels / dragSpan));
          return;
        }

        checkHoverIntersection();
      });

      function finishPointerDrag(e) {
        if (mode !== "dragging") return;
        try {
          threeContainer.releasePointerCapture(e.pointerId);
        } catch (_) {}

        if (coverView) coverView.classList.remove("is-dragging");

        if (!hasDraggedFar) {
          startFinishUntie();
        } else if (targetDragU >= 0.44) {
          startFinishUntie();
        } else {
          mode = "springBack";
        }
      }

      threeContainer.addEventListener("pointerup", finishPointerDrag);
      threeContainer.addEventListener("pointercancel", finishPointerDrag);

      threeContainer.addEventListener("pointerleave", () => {
        if (mode === "dragging") return;
        mouseX = 0;
        mouseY = 0;
        pointerNDC.set(-99, -99);
        isHovering = false;
        if (threeContainer) threeContainer.style.cursor = "default";
        if (coverView) coverView.classList.remove("is-hovering");
      });

      threeContainer.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          startFinishUntie();
        }
      });
    }

    if (retieBtn) {
      retieBtn.addEventListener("click", retieRibbon);
    }
  }

  return { init };
})();