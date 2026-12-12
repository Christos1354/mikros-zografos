/* =====================================================================
   🪄 Μεταμόρφωση: οι γραμμές του παιδιού ταξιδεύουν ΑΡΓΑ, μία-μία,
   και γίνονται μια ζωγραφιά. Σε κάθε βήμα:
     1) λάμπει η γραμμή που θα φύγει,
     2) ταξιδεύει και αλλάζει σχήμα,
     3) ένα μολυβάκι την ξαναζωγραφίζει δείχνοντας ΑΠΟ ΠΟΥ ξεκινάμε.
   Αν χρειάζονται περισσότερες γραμμές, «γεννιούνται» από τις δικές του.
   Στο τέλος: «Ζωγράφισέ τη κι εσύ» με αριθμημένο οδηγό.
   ===================================================================== */
(function () {
  const K = MZ.magic.kit;
  const { W, H, TAU, clamp, mix, darken, lighten, rgba, resample, centroid, dist } = K;
  const CX = 700, CY = 505, SC = 400, M = 64;
  const SPEEDS = { slow: 3600, normal: 2000, fast: 950 };
  const SPEED_LABEL = { slow: "🐢 Αργά", normal: "🚶 Κανονικά", fast: "🐇 Γρήγορα" };
  let run = null, guide = null, speed = "slow", paper = null;

  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const toCanvas = (p) => p.map(([x, y]) => ({ x: CX + x * SC, y: CY + y * SC }));
  const shift = (pts, dx, dy) => pts.map((q) => ({ x: q.x + dx, y: q.y + dy }));

  /* ---------- πηγές: οι γραμμές του παιδιού ---------- */
  function sources() {
    const out = [];
    for (const it of K.state.items) {
      if (it.kind === "env") continue;
      let pts;
      if (it.kind === "dot") {
        pts = [];
        for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU; pts.push({ x: it.c.x + Math.cos(a) * 10, y: it.c.y + Math.sin(a) * 10 }); }
      } else if (it.kind === "closed") pts = it.pts.concat([it.pts[0]]);
      else pts = it.pts;
      out.push({ pts: resample(pts, M, false), col: K.C(it), w: clamp(it.size, 5, 24) });
    }
    if (!out.length) {
      // δεν υπάρχουν γραμμές: φτιάχνουμε μερικές «μουτζουρίτσες»
      for (let k = 0; k < 4; k++) {
        const pts = [], x0 = 250 + k * 300, y0 = 200 + (k % 2) * 500;
        for (let i = 0; i < 30; i++) pts.push({ x: x0 + i * 7, y: y0 + Math.sin(i / 3 + k) * 40 });
        out.push({ pts: resample(pts, M, false), col: K.pal()[k % K.pal().length], w: 12 });
      }
    }
    out.forEach((s) => (s.c = centroid(s.pts)));
    return out;
  }

  function relCost(a, b) {
    const ca = centroid(a), cb = centroid(b);
    let s = 0;
    for (let i = 0; i < a.length; i += 4) s += Math.hypot(a[i].x - ca.x - (b[i].x - cb.x), a[i].y - ca.y - (b[i].y - cb.y));
    return s;
  }

  function build(drawing) {
    const src = sources();
    const used = src.map(() => false);
    const anims = [];
    drawing.strokes.forEach((st, i) => {
      const raw = toCanvas(st.p);
      const to = resample(raw, M, false);
      const tc = centroid(to);
      let best = -1, bd = Infinity;
      src.forEach((s, j) => { if (!used[j]) { const d = dist(s.c, tc); if (d < bd) { bd = d; best = j; } } });
      let from, col, w, clone = false, parent = -1;
      if (best >= 0) {
        used[best] = true;
        from = src[best].pts; col = src[best].col; w = src[best].w;
      } else {
        let bj = 0; bd = Infinity;
        anims.forEach((a, j) => { const d = dist(a.tc, tc); if (d < bd) { bd = d; bj = j; } });
        parent = bj; clone = true;
        from = anims[bj].to; col = anims[bj].lineCol; w = anims[bj].w2;
      }
      const rev = from.slice().reverse();
      if (relCost(rev, to) < relCost(from, to)) from = rev;
      const lineCol = st.line || (st.fill ? darken(st.fill, 0.45) : "#3a2f55");
      anims.push({ label: st.n, from, to, fc: centroid(from), tc, col, lineCol, w, w2: st.w || 7, fill: st.fill, clone, parent, src: best });
    });
    const unused = src.filter((_, j) => !used[j]);
    return { drawing, anims, unused, time: 0, last: 0, paused: false, done: false, landed: {}, slot: -1 };
  }

  /* ---------- ζωγραφική ---------- */
  function strokePts(ctx, pts, col, w, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = col; ctx.lineWidth = w;
    K.tracePath(pts, false);
    ctx.stroke();
    ctx.restore();
  }
  function fillPts(ctx, pts, col, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    K.tracePath(pts, true);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  }
  function badge(ctx, q, n, col) {
    ctx.save();
    ctx.beginPath(); ctx.arc(q.x, q.y, 13, 0, TAU);
    ctx.fillStyle = col || "#7b5cff"; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = "#fff"; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "bold 14px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(n), q.x, q.y + 1);
    ctx.restore();
  }
  function arrow(ctx, pts, col) {
    if (pts.length < 3) return;
    const a = pts[0], b = pts[2];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.save();
    ctx.translate(a.x, a.y); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(10, -8); ctx.lineTo(10, 8); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(a.x, a.y, 8, 0, TAU); ctx.fillStyle = "#2f9e44"; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
  }
  function pencil(ctx, q) {
    ctx.save();
    ctx.font = "38px system-ui, 'Apple Color Emoji', sans-serif";
    ctx.textAlign = "left"; ctx.textBaseline = "bottom";
    ctx.fillText("✏️", q.x - 6, q.y + 8);
    ctx.restore();
  }
  function paperBg(ctx) {
    if (!paper) {
      paper = document.createElement("canvas");
      paper.width = W; paper.height = H;
      const x = paper.getContext("2d");
      x.fillStyle = "#fffaf2"; x.fillRect(0, 0, W, H);
      x.fillStyle = "#f6ead8";
      for (let yy = 30; yy < H; yy += 60) for (let xx = (yy / 60) % 2 ? 30 : 60; xx < W; xx += 60) { x.beginPath(); x.arc(xx, yy, 4, 0, TAU); x.fill(); }
    }
    ctx.drawImage(paper, 0, 0);
  }

  function caption(i) {
    const a = run.anims[i], N = run.anims.length;
    MZ.magic.showHint(`✏️ Γραμμή ${i + 1} από ${N} · ${a.label}` + (a.clone ? " — μια νέα γραμμή γεννιέται από τη δική σου ✨" : ""), 600000);
  }

  function draw(ctx, t) {
    if (!run) return;
    const dt = run.last ? Math.min(100, t - run.last) : 0;
    run.last = t;
    if (!run.paused) run.time += dt;
    const D = SPEEDS[speed], N = run.anims.length, T = run.time;
    const cur = Math.min(N, Math.floor(T / D)), u = (T % D) / D;
    paperBg(ctx);

    // γραμμές που δεν χρειάστηκαν: σβήνουν απαλά
    const fade = 1 - clamp(T / 1800, 0, 1);
    if (fade > 0) for (const s of run.unused) strokePts(ctx, s.pts, s.col, s.w, fade);

    // γραμμές που περιμένουν τη σειρά τους (στη θέση τους, με ένα μικρό «κούνημα»)
    for (let i = cur + 1; i < N; i++) {
      const a = run.anims[i];
      if (a.clone) continue;
      const wig = Math.sin(t / 300 + i) * 1.5;
      strokePts(ctx, shift(a.from, 0, wig), a.col, a.w, 0.9);
    }

    // έτοιμες γραμμές (με το γέμισμά τους)
    for (let i = 0; i < Math.min(cur, N); i++) {
      const a = run.anims[i];
      if (a.fill) fillPts(ctx, a.to, a.fill, clamp((T - (i + 1) * D) / (D * 0.35), 0, 1));
      strokePts(ctx, a.to, a.lineCol, a.w2, 1);
    }

    if (cur < N) {
      const a = run.anims[cur];
      if (run.slot !== cur) { run.slot = cur; caption(cur); }
      if (u < 0.14) {
        // 1) λάμψη
        const pulse = 0.5 + 0.5 * Math.sin(u * 60);
        if (a.clone) strokePts(ctx, a.from, "#ffe066", a.w + 16, 0.6 * pulse);
        strokePts(ctx, a.from, rgba("#ffe066", 1), a.w + 12, 0.5 * pulse);
        strokePts(ctx, a.from, a.col, a.w, 1);
      } else if (u < 0.72) {
        // 2) ταξίδι + αλλαγή σχήματος
        const v = (u - 0.14) / 0.58, e = easeIO(v), sh = easeIO(clamp((v - 0.2) / 0.8, 0, 1));
        const dx = a.tc.x - a.fc.x, dy = a.tc.y - a.fc.y, dl = Math.hypot(dx, dy) || 1;
        const bump = Math.sin(Math.PI * e) * Math.min(120, dl * 0.25);
        const ox = a.fc.x + dx * e + (-dy / dl) * bump, oy = a.fc.y + dy * e + (dx / dl) * bump;
        const pts = a.from.map((q, k) => {
          const r = a.to[k];
          return { x: ox + (q.x - a.fc.x) * (1 - sh) + (r.x - a.tc.x) * sh, y: oy + (q.y - a.fc.y) * (1 - sh) + (r.y - a.tc.y) * sh };
        });
        // ίχνος: από πού ήρθε
        ctx.save(); ctx.setLineDash([4, 10]); ctx.strokeStyle = "rgba(123,92,255,.35)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(a.fc.x, a.fc.y);
        ctx.quadraticCurveTo(a.fc.x + dx / 2 + (-dy / dl) * Math.min(120, dl * 0.25) * 2, a.fc.y + dy / 2 + (dx / dl) * Math.min(120, dl * 0.25) * 2, ox, oy);
        ctx.stroke(); ctx.restore();
        strokePts(ctx, pts, mix(a.col, a.lineCol, sh), a.w + (a.w2 - a.w) * sh, 1);
      } else {
        // 3) το μολυβάκι την ξαναζωγραφίζει: από πού ξεκινάμε και προς τα πού πάμε
        if (!run.landed[cur]) { run.landed[cur] = true; K.burst(a.tc.x, a.tc.y, a.fill || a.lineCol); MZ.pling(1); }
        const k = easeIO(clamp((u - 0.72) / 0.26, 0, 1));
        strokePts(ctx, a.to, a.lineCol, a.w2, 0.25);
        const n = Math.max(2, Math.ceil(a.to.length * k));
        const part = a.to.slice(0, n);
        strokePts(ctx, part, a.lineCol, a.w2, 1);
        arrow(ctx, a.to, a.lineCol);
        pencil(ctx, part[part.length - 1]);
      }
      badge(ctx, a.to[0], cur + 1);
    } else if (!run.done) {
      run.done = true;
      MZ.pling(6);
      K.burst(CX, CY, "#ffd43b");
      MZ.magic.showHint(`🎉 Έγινε ${run.drawing.emoji} ${run.drawing.name}! Πάτα «✏️ Ζωγράφισέ τη κι εσύ» για να τη φτιάξεις μόνος σου.`, 600000);
      MZ.$("#mTrace").hidden = false;
      MZ.$("#mSave").hidden = false;
      MZ.$("#mPause").hidden = true;
    }
  }

  /* ---------- οδηγός για να τη ζωγραφίσει το παιδί ---------- */
  function drawGuide(ctx, t) {
    if (!guide) return;
    guide.forEach((a, i) => {
      ctx.save();
      ctx.setLineDash([10, 9]);
      strokePts(ctx, a.to, a.lineCol, Math.max(4, a.w2 * 0.7), 0.35);
      ctx.restore();
    });
    guide.forEach((a, i) => { arrow(ctx, a.to, rgba(a.lineCol, 0.6)); badge(ctx, { x: a.to[0].x + 14, y: a.to[0].y - 14 }, i + 1, "rgba(123,92,255,.8)"); });
  }

  /* ---------- κουμπιά ---------- */
  function showBars(morphing) {
    MZ.$("#morphBar").hidden = !morphing;
    MZ.$("#magicBar").hidden = morphing;
    MZ.$(".topbar").style.visibility = morphing ? "hidden" : "";
  }
  function start(d) {
    run = build(d);
    MZ.$("#tplPicker").hidden = true;
    MZ.$("#mTrace").hidden = true;
    MZ.$("#mSave").hidden = true;
    MZ.$("#mPause").hidden = false;
    MZ.$("#mPause").textContent = "⏸ Παύση";
    MZ.$("#mSpeed").textContent = SPEED_LABEL[speed];
    showBars(true);
    MZ.pling(3);
  }
  function stop(msg) {
    run = null;
    showBars(false);
    MZ.magic.showHint(msg || "Οι γραμμές σου είναι πάλι εδώ! ✏️", 3000);
  }
  function openPicker() {
    if (run) return;
    const grid = MZ.$("#tplGrid");
    if (!grid.children.length) {
      const sur = document.createElement("button");
      sur.className = "tpl tpl--surprise";
      sur.innerHTML = "<span>🎲</span>Έκπληξη!";
      sur.addEventListener("click", () => start(MZ.drawings[Math.floor(Math.random() * MZ.drawings.length)]));
      grid.appendChild(sur);
      for (const d of MZ.drawings) {
        const b = document.createElement("button");
        b.className = "tpl";
        b.innerHTML = "<span>" + d.emoji + "</span>" + d.name;
        b.addEventListener("click", () => start(d));
        grid.appendChild(b);
      }
    }
    MZ.$("#tplPicker").hidden = false;
  }

  function init() {
    MZ.$("#btnMorph").addEventListener("click", openPicker);
    MZ.$("#tplClose").addEventListener("click", () => (MZ.$("#tplPicker").hidden = true));
    MZ.$$("#tplPicker [data-speed]").forEach((b) =>
      b.addEventListener("click", () => {
        speed = b.dataset.speed;
        MZ.$$("#tplPicker [data-speed]").forEach((c) => c.classList.toggle("is-on", c === b));
      })
    );
    MZ.$("#mPause").addEventListener("click", (e) => {
      if (!run) return;
      run.paused = !run.paused;
      e.currentTarget.textContent = run.paused ? "▶ Συνέχεια" : "⏸ Παύση";
    });
    MZ.$("#mReplay").addEventListener("click", () => run && start(run.drawing));
    MZ.$("#mSpeed").addEventListener("click", (e) => {
      const order = ["slow", "normal", "fast"];
      const old = SPEEDS[speed];
      speed = order[(order.indexOf(speed) + 1) % 3];
      if (run) run.time = (run.time / old) * SPEEDS[speed];
      e.currentTarget.textContent = SPEED_LABEL[speed];
      MZ.$$("#tplPicker [data-speed]").forEach((c) => c.classList.toggle("is-on", c.dataset.speed === speed));
    });
    MZ.$("#mBack").addEventListener("click", () => stop());
    MZ.$("#mSave").addEventListener("click", () => run && MZ.gallery.add(MZ.magic.canvas(), "🪄 " + run.drawing.name));
    MZ.$("#mTrace").addEventListener("click", () => {
      if (!run) return;
      guide = run.anims;
      K.state.items = [];
      MZ.magic.setTheme("pencil", true);
      MZ.$("#btnGuideOff").hidden = false;
      stop("✏️ Καθαρό χαρτί! Ζωγράφισε πάνω στις διακεκομμένες γραμμές — ξεκίνα από το 1, στην πράσινη τελεία, και πήγαινε όπως δείχνει το βελάκι.");
      MZ.magic.showHint("✏️ Ζωγράφισε πάνω στις διακεκομμένες γραμμές — ξεκίνα από το 1, στην πράσινη τελεία, και πήγαινε όπως δείχνει το βελάκι.", 9000);
    });
    MZ.$("#btnGuideOff").addEventListener("click", (e) => { guide = null; e.currentTarget.hidden = true; });
  }

  MZ.morph = {
    init,
    reset() {
      run = null;
      guide = null;
      showBars(false);
      MZ.$("#btnGuideOff").hidden = true;
      MZ.$("#tplPicker").hidden = true;
    },
    active: () => !!run,
    draw,
    drawGuide,
    _start: (key) => start(MZ.drawings.find((d) => d.key === key) || MZ.drawings[0]),
    _run: () => run,
  };
})();
