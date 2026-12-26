(() => {
  const cases = window.KGL_COMPARE_CASES || [];
  if (!cases.length) return;

  const gridWrap = document.getElementById("compare-5-grid");
  const overlayWrap = document.getElementById("compare-overlay-wrap");
  const overlayCanvas = document.getElementById("compare-overlay-canvas");
  const overlayBoard = document.getElementById("compare-overlay-board");
  const scenBtns = document.querySelectorAll(".demo-case-btn");
  const viewBtns = document.querySelectorAll(".view-mode-btn");
  const btnPlay = document.getElementById("demo-play-btn");
  const btnReplay = document.getElementById("demo-replay-btn");
  const scrubber = document.getElementById("demo-scrubber");
  const timeLabel = document.getElementById("demo-time-label");
  const sceneBadge = document.getElementById("demo-scene-badge");

  if (!gridWrap || !overlayCanvas) return;

  // Build 5 synchronized panel cards once
  const panelRefs = [];
  for (let i = 0; i < 5; i++) {
    const isOurs = i === 4;
    const card = document.createElement("div");
    card.className = "cmp-card" + (isOurs ? " is-ours" : "");
    card.innerHTML = `
      <div class="cmp-card-head">
        <span class="cmp-model-name"><span class="cmp-dot"></span><span class="cmp-title-txt"></span></span>
        <span class="cmp-ade-pill"></span>
      </div>
      <div class="cmp-canvas-box"><canvas class="cmp-canvas"></canvas></div>
      <div class="cmp-card-foot">
        <div class="cmp-de-row"><span>DE(t)</span><strong class="cmp-de-val">0.00 m</strong></div>
        <div class="cmp-bar-track"><div class="cmp-bar-fill"></div></div>
      </div>
    `;
    gridWrap.appendChild(card);
    panelRefs.push({
      card,
      dot: card.querySelector(".cmp-dot"),
      title: card.querySelector(".cmp-title-txt"),
      adePill: card.querySelector(".cmp-ade-pill"),
      canvas: card.querySelector(".cmp-canvas"),
      ctx: card.querySelector(".cmp-canvas").getContext("2d"),
      deVal: card.querySelector(".cmp-de-val"),
      barFill: card.querySelector(".cmp-bar-fill"),
    });
  }

  const T_DRIVE = 6.0;   // 6.0 s real prediction horizon
  const T_HOLD = 1.6;    // brief pause at 6.0 s before looping
  const T_CYCLE = T_DRIVE + T_HOLD;
  const SPEED = 1.0;     // 1.0x real-time playback

  let caseIdx = 1;       // Start on Urban Left Turn (dramatic, crystal-clear contrast!)
  let viewMode = "split"; // "split" (5-panel) or "overlay"
  let simTime = 0.0;
  let playing = true;
  let lastTs = null;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function makeMapper(bounds, w, h, pad = 10) {
    const bw = bounds.maxX - bounds.minX;
    const bh = bounds.maxY - bounds.minY;
    const scale = Math.min((w - 2 * pad) / bw, (h - 2 * pad) / bh);
    const ox = (w - bw * scale) * 0.5 - bounds.minX * scale;
    const oy = (h + bh * scale) * 0.5 + bounds.minY * scale;
    return { scale, toX: (x) => ox + x * scale, toY: (y) => oy - y * scale };
  }

  function tracePoly(ctx, pts, map) {
    ctx.beginPath();
    ctx.moveTo(map.toX(pts[0][0]), map.toY(pts[0][1]));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(map.toX(pts[i][0]), map.toY(pts[i][1]));
    ctx.closePath();
  }

  function drawLine(ctx, pts, map, color, width, dash = [], alpha = 1, glow = null, glowBlur = 0) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash(dash);
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = glowBlur;
    }
    ctx.beginPath();
    ctx.moveTo(map.toX(pts[0][0]), map.toY(pts[0][1]));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(map.toX(pts[i][0]), map.toY(pts[i][1]));
    ctx.stroke();
    ctx.restore();
  }

  // Interpolate polyline [[x,y], ...] at continuous frame index f in [0, pts.length-1]
  function interpPath(pts, f) {
    const cl = clamp(f, 0, pts.length - 1);
    const i0 = Math.floor(cl);
    const i1 = Math.min(pts.length - 1, i0 + 1);
    const rem = cl - i0;
    const x = pts[i0][0] + (pts[i1][0] - pts[i0][0]) * rem;
    const y = pts[i0][1] + (pts[i1][1] - pts[i0][1]) * rem;
    // Compute smooth heading from neighboring points
    const pa = pts[Math.max(0, i0 === i1 ? i0 - 1 : i0)];
    const pb = pts[Math.min(pts.length - 1, i0 === i1 ? i1 : i1)];
    const dx = pb[0] - pa[0], dy = pb[1] - pa[1];
    const ang = Math.hypot(dx, dy) > 0.08 ? Math.atan2(dy, dx) : 0;
    const sub = pts.slice(0, i0 + 1);
    if (rem > 1e-4) sub.push([x, y]);
    return { x, y, ang, sub };
  }

  // Interpolate surrounding agent track [[fi, x, y, yaw], ...] at continuous frame f (0..12)
  function interpAgent(tr, f) {
    if (!tr || !tr.length) return null;
    if (f < tr[0][0] - 0.01 || f > tr[tr.length - 1][0] + 0.01) return null;
    for (let i = 0; i < tr.length - 1; i++) {
      const a = tr[i], b = tr[i + 1];
      if (f >= a[0] && f <= b[0]) {
        const span = Math.max(1e-5, b[0] - a[0]);
        const r = (f - a[0]) / span;
        const x = a[1] + (b[1] - a[1]) * r;
        const y = a[2] + (b[2] - a[2]) * r;
        // Shortest-angle yaw interpolation
        let dyaw = b[3] - a[3];
        while (dyaw > Math.PI) dyaw -= 2 * Math.PI;
        while (dyaw < -Math.PI) dyaw += 2 * Math.PI;
        return { x, y, yaw: a[3] + dyaw * r };
      }
    }
    const last = tr[tr.length - 1];
    return { x: last[1], y: last[2], yaw: last[3] };
  }

  function drawCar(ctx, cx, cy, ang, lenPx, widPx, fill, stroke, glow = null, headlight = false) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-ang);
    if (headlight) {
      const g = ctx.createLinearGradient(lenPx * 0.4, 0, lenPx * 3.0, 0);
      g.addColorStop(0, "rgba(94, 234, 212, 0.25)");
      g.addColorStop(1, "rgba(94, 234, 212, 0.0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(lenPx * 0.4, -widPx * 0.35);
      ctx.lineTo(lenPx * 3.0, -widPx * 1.25);
      ctx.lineTo(lenPx * 3.0, widPx * 1.25);
      ctx.lineTo(lenPx * 0.4, widPx * 0.35);
      ctx.closePath();
      ctx.fill();
    }
    const r = Math.max(2.0, widPx * 0.28);
    ctx.beginPath();
    ctx.roundRect(-lenPx * 0.5, -widPx * 0.5, lenPx, widPx, r);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = glow ? 1.6 : 1.05;
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 10;
    }
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Cabin dark glass
    ctx.fillStyle = "rgba(10, 15, 28, 0.72)";
    ctx.beginPath();
    ctx.roundRect(-lenPx * 0.2, -widPx * 0.32, lenPx * 0.44, widPx * 0.64, 1.5);
    ctx.fill();
    ctx.restore();
  }

  function drawMapAndTraffic(ctx, c, map, w, h, frameF) {
    // Obsidian background
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, "#101829");
    bg.addColorStop(1, "#060911");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Real HD map polygons
    const hd = c.hd || {};
    (hd.drivable || []).forEach((poly) => {
      tracePoly(ctx, poly, map);
      ctx.fillStyle = "#172234";
      ctx.fill();
      ctx.strokeStyle = "rgba(100, 130, 170, 0.38)";
      ctx.lineWidth = 1.0;
      ctx.stroke();
    });
    (hd.holes || []).forEach((poly) => {
      tracePoly(ctx, poly, map);
      ctx.fillStyle = "#0a101d";
      ctx.fill();
      ctx.strokeStyle = "rgba(100, 130, 170, 0.26)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    });
    (hd.crosswalk || []).forEach((poly) => {
      tracePoly(ctx, poly, map);
      ctx.fillStyle = "rgba(148, 163, 184, 0.13)";
      ctx.fill();
    });
    (hd.stopline || []).forEach((poly) => {
      tracePoly(ctx, poly, map);
      ctx.fillStyle = "rgba(203, 213, 225, 0.16)";
      ctx.fill();
    });
    (hd.road_div || []).forEach((ln) => drawLine(ctx, ln, map, "rgba(245, 158, 11, 0.42)", 1.15));
    (hd.lane_div || []).forEach((ln) => drawLine(ctx, ln, map, "rgba(203, 213, 225, 0.26)", 0.95, [4, 4]));

    // ALL surrounding agents moving along their REAL ground-truth trajectories!
    (c.nbr_tracks || []).forEach((ag) => {
      const st = interpAgent(ag.tr, frameF);
      if (!st) return;
      const px = map.toX(st.x), py = map.toY(st.y);
      if (ag.type === 2 || ag.len < 1.3) {
        // Pedestrian (soft luminous violet dot)
        ctx.save();
        ctx.fillStyle = "#c084fc";
        ctx.shadowColor = "rgba(192, 132, 252, 0.6)";
        ctx.shadowBlur = 5;
        ctx.beginPath(); ctx.arc(px, py, 2.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        // Moving surrounding vehicle
        const lp = Math.max(9.5, Math.min(ag.len, 7.5) * map.scale);
        const wp = Math.max(4.6, Math.min(ag.wid, 2.4) * map.scale);
        drawCar(ctx, px, py, st.yaw, lp, wp, "rgba(148, 163, 184, 0.28)", "rgba(203, 213, 225, 0.58)");
      }
    });

    // Ego 2 s history tail
    if (c.hist && c.hist.length >= 2) {
      drawLine(ctx, c.hist, map, "rgba(148, 163, 184, 0.55)", 1.6);
    }
  }

  function renderSplitPanel(ref, c, m, frameF, maxDeScale) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = ref.canvas.getBoundingClientRect();
    const w = Math.max(160, Math.round(rect.width));
    const h = Math.max(170, Math.round(rect.height));
    if (ref.canvas.width !== w * dpr || ref.canvas.height !== h * dpr) {
      ref.canvas.width = w * dpr;
      ref.canvas.height = h * dpr;
    }
    const ctx = ref.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const map = makeMapper(c.bounds, w, h, 8);
    drawMapAndTraffic(ctx, c, map, w, h, frameF);

    const gtFull = [[0, 0], ...c.gt];
    const predFull = [[0, 0], ...m.xy];
    const gtNow = interpPath(gtFull, frameF);
    const prNow = interpPath(predFull, frameF);

    // Full faint GT dashed guide + active GT progress
    drawLine(ctx, gtFull, map, "rgba(248, 250, 252, 0.30)", 1.35, [4, 4]);
    drawLine(ctx, gtNow.sub, map, "rgba(248, 250, 252, 0.88)", 1.7, [4, 3]);

    // Model predicted trajectory trail (glowing)
    drawLine(
      ctx,
      prNow.sub,
      map,
      m.color,
      m.ours ? 3.2 : 2.5,
      [],
      0.98,
      m.ours ? "rgba(45, 212, 191, 0.78)" : null,
      m.ours ? 12 : 0
    );

    // Live error tether between predicted ego and real GT position at current t
    const curDe = Math.hypot(prNow.x - gtNow.x, prNow.y - gtNow.y);
    if (curDe > 0.35 && frameF > 0.2) {
      drawLine(ctx, [[prNow.x, prNow.y], [gtNow.x, gtNow.y]], map, "rgba(248, 113, 113, 0.72)", 1.15, [2, 2]);
    }

    // Real GT ghost marker (hollow white ring)
    ctx.save();
    ctx.strokeStyle = "#ffffff";
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(map.toX(gtNow.x), map.toY(gtNow.y), 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Moving Ego Vehicle following THIS model's predicted trajectory!
    const lp = Math.max(11.5, 4.5 * map.scale);
    const wp = Math.max(5.5, 1.9 * map.scale);
    drawCar(
      ctx,
      map.toX(prNow.x),
      map.toY(prNow.y),
      prNow.ang,
      lp,
      wp,
      m.ours ? "#ccfbf1" : "#f8fafc",
      m.color,
      m.ours ? "rgba(45, 212, 191, 0.85)" : m.color,
      m.ours
    );

    // Update bottom live DE(t) meter
    ref.deVal.textContent = `${curDe.toFixed(2)} m`;
    ref.deVal.style.color = m.ours ? "#5eead4" : curDe > 3.5 ? "#fca5a5" : "#e2e8f0";
    ref.barFill.style.width = `${clamp((curDe / maxDeScale) * 100, 1.5, 100).toFixed(1)}%`;
    ref.barFill.style.background = m.color;
  }

  function renderOverlay(c, frameF, maxDeScale) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = overlayCanvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(340, Math.round(rect.height));
    if (overlayCanvas.width !== w * dpr || overlayCanvas.height !== h * dpr) {
      overlayCanvas.width = w * dpr;
      overlayCanvas.height = h * dpr;
    }
    const ctx = overlayCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const map = makeMapper(c.bounds, w, h, 18);
    drawMapAndTraffic(ctx, c, map, w, h, frameF);

    const gtFull = [[0, 0], ...c.gt];
    const gtNow = interpPath(gtFull, frameF);
    drawLine(ctx, gtFull, map, "rgba(248, 250, 252, 0.35)", 1.9, [6, 5]);
    drawLine(ctx, gtNow.sub, map, "rgba(248, 250, 252, 0.95)", 2.2, [6, 4]);

    let boardHtml = "";
    const lp = Math.max(14, 4.5 * map.scale);
    const wp = Math.max(6.8, 1.9 * map.scale);

    c.models.forEach((m) => {
      const predFull = [[0, 0], ...m.xy];
      const prNow = interpPath(predFull, frameF);
      const curDe = Math.hypot(prNow.x - gtNow.x, prNow.y - gtNow.y);

      drawLine(
        ctx,
        prNow.sub,
        map,
        m.color,
        m.ours ? 4.0 : 2.3,
        [],
        m.ours ? 1.0 : 0.82,
        m.ours ? "rgba(45, 212, 191, 0.85)" : null,
        m.ours ? 16 : 0
      );
      drawCar(
        ctx,
        map.toX(prNow.x),
        map.toY(prNow.y),
        prNow.ang,
        lp,
        wp,
        m.ours ? "#ccfbf1" : "#e2e8f0",
        m.color,
        m.ours ? "rgba(45, 212, 191, 0.85)" : null,
        m.ours
      );

      const pct = clamp((curDe / maxDeScale) * 100, 1.5, 100).toFixed(1);
      boardHtml += `
        <div class="ov-row ${m.ours ? "is-ours" : ""}">
          <div class="ov-head">
            <span class="ov-name"><span class="cmp-dot" style="background:${m.color}"></span>${m.name}${m.ours ? " (Ours)" : ""}</span>
            <span class="ov-metrics">DE(t): <strong>${curDe.toFixed(2)} m</strong> &middot; ADE@1: <strong>${m.ade.toFixed(2)} m</strong></span>
          </div>
          <div class="cmp-bar-track"><div class="cmp-bar-fill" style="width:${pct}%;background:${m.color}"></div></div>
        </div>
      `;
    });

    // Luminous GT dot
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(map.toX(gtNow.x), map.toY(gtNow.y), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    overlayBoard.innerHTML = boardHtml;
  }

  function renderAll() {
    const c = cases[caseIdx];
    const tShown = clamp(simTime, 0, T_DRIVE);
    const frameF = (tShown / T_DRIVE) * 12.0; // 0.0 -> 12.0 (2 Hz, 13 frames)
    const maxDeScale = Math.max(8, ...c.models.map((m) => m.fde));

    timeLabel.textContent = `t = +${tShown.toFixed(1)} s / 6.0 s`;
    if (scrubber) scrubber.value = String(Math.round((tShown / T_DRIVE) * 1000));

    if (viewMode === "split") {
      c.models.forEach((m, i) => renderSplitPanel(panelRefs[i], c, m, frameF, maxDeScale));
    } else {
      renderOverlay(c, frameF, maxDeScale);
    }
  }

  function applyCaseMeta() {
    const c = cases[caseIdx];
    scenBtns.forEach((b, i) => b.classList.toggle("active", i === caseIdx));
    if (sceneBadge) sceneBadge.textContent = `${c.label} · ${c.scene} · Real Moving Traffic (${(c.nbr_tracks || []).length} agents)`;
    c.models.forEach((m, i) => {
      const ref = panelRefs[i];
      ref.dot.style.background = m.color;
      ref.title.textContent = m.ours ? `${m.name} (Ours)` : m.name;
      ref.adePill.textContent = `ADE@1: ${m.ade.toFixed(2)} m`;
    });
  }

  function setViewMode(mode) {
    viewMode = mode;
    viewBtns.forEach((b) => b.classList.toggle("active", b.dataset.view === mode));
    gridWrap.style.display = mode === "split" ? "grid" : "none";
    overlayWrap.style.display = mode === "overlay" ? "grid" : "none";
    renderAll();
  }

  function tick(ts) {
    if (lastTs === null) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (playing) {
      simTime += dt * SPEED;
      if (simTime > T_CYCLE) simTime = 0;
    }
    renderAll();
    requestAnimationFrame(tick);
  }

  scenBtns.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      caseIdx = idx;
      simTime = 0;
      applyCaseMeta();
      renderAll();
    });
  });

  viewBtns.forEach((btn) => {
    btn.addEventListener("click", () => setViewMode(btn.dataset.view));
  });

  if (btnPlay) {
    btnPlay.addEventListener("click", () => {
      playing = !playing;
      btnPlay.innerHTML = playing
        ? '<i class="fas fa-pause"></i><span>Pause</span>'
        : '<i class="fas fa-play"></i><span>Play</span>';
    });
  }
  if (btnReplay) {
    btnReplay.addEventListener("click", () => {
      simTime = 0;
      playing = true;
      if (btnPlay) btnPlay.innerHTML = '<i class="fas fa-pause"></i><span>Pause</span>';
      renderAll();
    });
  }
  if (scrubber) {
    scrubber.addEventListener("input", () => {
      playing = false;
      if (btnPlay) btnPlay.innerHTML = '<i class="fas fa-play"></i><span>Play</span>';
      simTime = (Number(scrubber.value) / 1000) * T_DRIVE;
      renderAll();
    });
  }

  applyCaseMeta();
  setViewMode("split");
  requestAnimationFrame(tick);
})();
