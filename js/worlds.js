/* =====================================================================
   Κι άλλοι κόσμοι για τη Μαγική ζωγραφιά.
   Κάθε κόσμος λέει τι γίνεται μια ΓΡΑΜΜΗ (line), ένα ΚΛΕΙΣΤΟ σχήμα
   (closed) και μια ΤΕΛΕΙΑ (dot). Οι γραμμές είναι τα πιο συχνά —
   γι' αυτό έχουν τη μεγαλύτερη ποικιλία (φίδια, τρένα, δρόμοι…).
   ===================================================================== */
(function () {
  const K = MZ.magic.kit;
  const { W, H, TAU, INK, clamp, mix, lighten, darken, rgba, hsl, rng, easeBack, sampleAlong, C, C2 } = K;
  const { circle, ellipse, poly, eye, face, starPath, heart, flowerSmall, leaf, cloud, butterfly, smallFish, sparkle, body, tracePath } = K;
  const X = () => K.ctx();

  /* ---------------- βοηθητικά ---------------- */
  const revealN = (len, p, extra) => Math.max(2, Math.ceil(len * clamp(p * 1.25 + (extra || 0.12), 0, 1)));
  function normalOffset(sm, d) {
    return sm.map((q) => ({ x: q.x - Math.sin(q.a) * d, y: q.y + Math.cos(q.a) * d, a: q.a }));
  }
  function strokeLine(pts, col, w, cap, dash, offset) {
    const ctx = X();
    if (pts.length < 2) return;
    ctx.save();
    ctx.lineCap = cap || "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = col; ctx.lineWidth = w;
    if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = offset || 0; }
    tracePath(pts, false);
    ctx.stroke();
    ctx.restore();
  }
  /* Σημείο στη θέση s (σε pixels) πάνω σε δείγματα με βήμα step. */
  function pointAt(sm, step, s) {
    const f = clamp(s / step, 0, sm.length - 1);
    const i = Math.floor(f), k = f - i;
    const a = sm[i], b = sm[Math.min(i + 1, sm.length - 1)];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, a: Math.atan2(b.y - a.y, b.x - a.x) || a.a };
  }
  const pingpong = (v, L) => { const m = v % (2 * L); return m > L ? 2 * L - m : m; };
  function rrect(x, y, w, h, r) {
    const ctx = X();
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function clipTo(pts, fn) {
    const ctx = X();
    ctx.save(); tracePath(pts, true); ctx.clip(); fn(); ctx.restore();
  }
  function scaledPts(pts, c, k) { return pts.map((q) => ({ x: c.x + (q.x - c.x) * k, y: c.y + (q.y - c.y) * k })); }

  /* ---------------- σωλήνας (φίδια, δράκοι, δεινόσαυροι, πλοκάμια) ---------------- */
  function tube(it, pts, p, t, o) {
    const ctx = X();
    const w = o.w, step = Math.max(3, w * 0.2);
    const sm = sampleAlong(pts, step);
    const n = revealN(sm.length, p);
    const out = [];
    for (let i = 0; i < n; i++) {
      const q = sm[i], k = i / Math.max(1, sm.length - 1);
      const off = o.slither ? Math.sin(t / 320 - i * 0.16 + it.seed * 9) * w * 0.25 * p : 0;
      let r = w / 2;
      if (o.taper === "tail") r *= 0.3 + 0.7 * Math.min(1, k * 2.2);
      if (o.taper === "rev") r *= 1 - 0.75 * k;
      out.push({ x: q.x - Math.sin(q.a) * off, y: q.y + Math.cos(q.a) * off, a: q.a, r });
    }
    for (const q of out) circle(q.x, q.y, q.r + 3, darken(o.col, 0.45));
    const band = Math.max(2, Math.round((w * 0.9) / step));
    for (let i = 0; i < out.length; i++) {
      const q = out[i];
      let c = o.col;
      if (o.pattern === 0 && Math.floor(i / band) % 2) c = o.col2;
      if (o.pattern === 3) c = hsl((i * 6 + it.seed * 360) % 360, 85, 62);
      circle(q.x, q.y, q.r, c);
    }
    for (let i = 0; i < out.length; i++) {
      const q = out[i];
      circle(q.x - Math.sin(q.a) * q.r * 0.35, q.y + Math.cos(q.a) * q.r * 0.35, q.r * 0.35, rgba("#ffffff", 0.18));
      if (o.pattern === 1 && i % (band + 2) === 0 && i > 2) {
        const sd = (i / (band + 2)) % 2 ? 1 : -1;
        circle(q.x + Math.sin(q.a) * q.r * 0.35 * sd, q.y - Math.cos(q.a) * q.r * 0.35 * sd, q.r * 0.38, o.col2);
      }
      if (o.pattern === 2 && i % band === 0 && i > 1) {
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a);
        poly([{ x: -q.r * 0.7, y: 0 }, { x: 0, y: -q.r * 0.6 }, { x: q.r * 0.7, y: 0 }, { x: 0, y: q.r * 0.6 }], o.col2);
        ctx.restore();
      }
    }
    return out;
  }
  function snakeHead(q, r, col, t, seed, o) {
    const ctx = X();
    o = o || {};
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(q.a);
    if (!o.noTongue && ((t / 1000 + seed * 7) % 1.8) < 0.55) {
      ctx.strokeStyle = "#e03131"; ctx.lineWidth = Math.max(2, r * 0.14); ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(r * 1.3, 0); ctx.lineTo(r * 2.2, 0); ctx.lineTo(r * 2.6, -r * 0.35);
      ctx.moveTo(r * 2.2, 0); ctx.lineTo(r * 2.6, r * 0.35);
      ctx.stroke();
    }
    if (o.horns) {
      poly([{ x: -r * 0.2, y: -r * 0.6 }, { x: -r * 1.0, y: -r * 1.3 }, { x: r * 0.2, y: -r * 0.75 }], "#fff3bf", darken(col, 0.45), 2);
      poly([{ x: -r * 0.2, y: r * 0.6 }, { x: -r * 1.0, y: r * 1.3 }, { x: r * 0.2, y: r * 0.75 }], "#fff3bf", darken(col, 0.45), 2);
    }
    ellipse(r * 0.4, 0, r * 1.4, r * 1.05, 0, col, darken(col, 0.45), 3);
    circle(r * 1.45, -r * 0.25, r * 0.08, INK);
    circle(r * 1.45, r * 0.25, r * 0.08, INK);
    if (o.fire && ((t / 1000 + seed * 3) % 2.6) < 0.9) {
      const k = ((t / 1000 + seed * 3) % 2.6) / 0.9;
      const fl = r * (2 + 3 * k);
      const g = ctx.createLinearGradient(r * 1.6, 0, r * 1.6 + fl, 0);
      g.addColorStop(0, "#fff3bf"); g.addColorStop(0.4, "#ffa94d"); g.addColorStop(1, "rgba(240,62,62,0)");
      ctx.beginPath();
      ctx.moveTo(r * 1.6, -r * 0.3);
      ctx.quadraticCurveTo(r * 1.6 + fl * 0.6, -r * 1.1 * k - r * 0.3, r * 1.6 + fl, 0);
      ctx.quadraticCurveTo(r * 1.6 + fl * 0.6, r * 1.1 * k + r * 0.3, r * 1.6, r * 0.3);
      ctx.fillStyle = g; ctx.fill();
    }
    ctx.restore();
    const ca = Math.cos(q.a), sa = Math.sin(q.a);
    for (const sd of [-1, 1]) {
      const lx = r * 0.55, ly = sd * r * 0.55;
      eye(q.x + ca * lx - sa * ly, q.y + sa * lx + ca * ly, r * 0.38, t, seed);
    }
  }

  /* ================= ΓΡΑΜΜΕΣ ================= */
  const LINES = {
    snake(it, pts, p, t) {
      const w = clamp(it.size * 1.8, 18, 46);
      const pat = Math.floor(it.seed * 4);
      const out = tube(it, pts, p, t, { w, col: C(it), col2: C2(it), pattern: pat, slither: true, taper: "tail" });
      const h = out[out.length - 1];
      snakeHead(h, w * 0.55, C(it), t, it.seed);
    },
    dragon(it, pts, p, t) {
      const ctx = X();
      const w = clamp(it.size * 1.9, 20, 48), col = C(it), col2 = C2(it);
      const out = tube(it, pts, p, t, { w, col, col2, pattern: 1, slither: true, taper: "tail" });
      // πτερύγια στη ράχη
      for (let i = 3; i < out.length - 3; i += 4) {
        const q = out[i], nx = Math.sin(q.a), ny = -Math.cos(q.a);
        poly([{ x: q.x + nx * q.r * 0.6 - Math.cos(q.a) * q.r * 0.5, y: q.y + ny * q.r * 0.6 - Math.sin(q.a) * q.r * 0.5 },
          { x: q.x + nx * q.r * 1.7, y: q.y + ny * q.r * 1.7 },
          { x: q.x + nx * q.r * 0.6 + Math.cos(q.a) * q.r * 0.5, y: q.y + ny * q.r * 0.6 + Math.sin(q.a) * q.r * 0.5 }], col2, darken(col2, 0.4), 2);
      }
      // φτερά νυχτερίδας
      if (p > 0.5 && out.length > 8) {
        const q = out[Math.floor(out.length * 0.55)], flap = 0.35 + 0.65 * Math.abs(Math.sin(t / 260 + it.seed * 5));
        for (const sd of [-1, 1]) {
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a); ctx.scale(1, sd * flap);
          const s = w * 1.6;
          ctx.beginPath();
          ctx.moveTo(-s * 0.3, 0); ctx.lineTo(-s * 0.6, -s * 1.1); ctx.lineTo(s * 0.5, -s * 1.2);
          ctx.quadraticCurveTo(s * 0.3, -s * 0.7, s * 0.45, -s * 0.5);
          ctx.quadraticCurveTo(s * 0.1, -s * 0.5, s * 0.2, -s * 0.2);
          ctx.closePath();
          ctx.fillStyle = rgba(lighten(col2, 0.2), 0.9); ctx.fill(); ctx.strokeStyle = darken(col2, 0.4); ctx.lineWidth = 3; ctx.stroke();
          ctx.restore();
        }
      }
      snakeHead(out[out.length - 1], w * 0.6, col, t, it.seed, { horns: true, fire: true, noTongue: true });
    },
    dino(it, pts, p, t) {
      const w = clamp(it.size * 1.9, 20, 48), col = C(it), col2 = C2(it);
      const ctx = X();
      const sm0 = sampleAlong(pts, Math.max(3, w * 0.2));
      const nTot = revealN(sm0.length, p);
      // πόδια (πριν από το σώμα)
      if (p > 0.6 && nTot > 10) {
        for (const f of [0.3, 0.42, 0.62, 0.74]) {
          const q = sm0[Math.floor(nTot * f)];
          const lift = Math.max(0, Math.sin(t / 220 + f * 12)) * 6;
          ctx.fillStyle = darken(col, 0.15); ctx.strokeStyle = darken(col, 0.45); ctx.lineWidth = 3;
          rrect(q.x - w * 0.18, q.y, w * 0.36, w * 0.9 - lift, w * 0.12);
          ctx.fill(); ctx.stroke();
        }
      }
      const out = tube(it, pts, p, t, { w, col, col2, pattern: 1, slither: false, taper: "tail" });
      for (let i = 4; i < out.length - 4; i += 5) {
        const q = out[i], nx = Math.sin(q.a), ny = -Math.cos(q.a), s = q.r * 1.1;
        poly([{ x: q.x + nx * q.r * 0.5 - Math.cos(q.a) * s * 0.6, y: q.y + ny * q.r * 0.5 - Math.sin(q.a) * s * 0.6 },
          { x: q.x + nx * (q.r + s), y: q.y + ny * (q.r + s) },
          { x: q.x + nx * q.r * 0.5 + Math.cos(q.a) * s * 0.6, y: q.y + ny * q.r * 0.5 + Math.sin(q.a) * s * 0.6 }], "#ff922b", "#d9480f", 2);
      }
      snakeHead(out[out.length - 1], w * 0.62, col, t, it.seed, { noTongue: true });
    },
    tentacle(it, pts, p, t) {
      const w = clamp(it.size * 2, 22, 50), col = C(it);
      const out = tube(it, pts, p, t, { w, col, col2: col, pattern: -1, slither: true, taper: "rev" });
      for (let i = 2; i < out.length; i += 3) {
        const q = out[i];
        circle(q.x + Math.sin(q.a) * q.r * 0.45, q.y - Math.cos(q.a) * q.r * 0.45, q.r * 0.3, lighten(col, 0.55), darken(col, 0.2), 1.5);
      }
    },
    train(it, pts, p, t) {
      const ctx = X();
      const step = 6, sm = sampleAlong(pts, step), n = revealN(sm.length, p);
      const vis = sm.slice(0, n);
      for (let i = 0; i < vis.length; i += 3) {
        const q = vis[i], nx = -Math.sin(q.a), ny = Math.cos(q.a);
        ctx.strokeStyle = "#a0522d"; ctx.lineWidth = 6; ctx.lineCap = "butt";
        ctx.beginPath(); ctx.moveTo(q.x - nx * 17, q.y - ny * 17); ctx.lineTo(q.x + nx * 17, q.y + ny * 17); ctx.stroke();
      }
      strokeLine(normalOffset(vis, -10), "#868e96", 4);
      strokeLine(normalOffset(vis, 10), "#868e96", 4);
      if (p < 1) return;
      const L = (sm.length - 1) * step;
      const cars = clamp(Math.floor(L / 55), 1, 5);
      const s = pingpong(t * 0.07 + it.seed * 5000, L);
      const prev = pingpong(t * 0.07 + it.seed * 5000 - 1, L);
      const dir = s >= prev ? 1 : -1;
      const pal = K.pal();
      for (let k = cars - 1; k >= 0; k--) {
        const q = pointAt(sm, step, clamp(s - dir * k * 50, 0, L));
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.a + (dir < 0 ? Math.PI : 0));
        const col = k === 0 ? C(it) : pal[(it.ci + k + 1) % pal.length];
        circle(-12, 13, 6, INK); circle(12, 13, 6, INK);
        ctx.fillStyle = col; ctx.strokeStyle = darken(col, 0.45); ctx.lineWidth = 3;
        rrect(-22, -14, 44, 26, 6); ctx.fill(); ctx.stroke();
        if (k === 0) {
          ctx.fillStyle = darken(col, 0.2); rrect(-22, -26, 18, 14, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#495057"; ctx.fillRect(8, -26, 8, 13);
          circle(22, 0, 5, "#ffe066");
        } else {
          ctx.fillStyle = "#fff3bf"; ctx.fillRect(-14, -8, 10, 8); ctx.fillRect(4, -8, 10, 8);
        }
        ctx.restore();
        if (k === 0) {
          for (let j = 0; j < 3; j++) {
            const f = (t / 1400 + j / 3) % 1;
            circle(q.x + Math.sin(f * 5) * 6, q.y - 30 - f * 60, 6 + f * 14, `rgba(240,240,245,${0.8 * (1 - f)})`);
          }
        }
      }
    },
    road(it, pts, p, t) {
      const ctx = X();
      const step = 6, sm = sampleAlong(pts, step), n = revealN(sm.length, p), vis = sm.slice(0, n);
      strokeLine(vis, "#adb5bd", 58);
      strokeLine(vis, "#495057", 50);
      strokeLine(vis, "#fff", 4, "butt", [18, 16]);
      if (p < 1) return;
      const L = (sm.length - 1) * step;
      const s = pingpong(t * 0.09 + it.seed * 4000, L), prev = pingpong(t * 0.09 + it.seed * 4000 - 1, L);
      const dir = s >= prev ? 1 : -1;
      const q = pointAt(sm, step, s), col = C(it);
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(q.a + (dir < 0 ? Math.PI : 0));
      ctx.translate(0, dir * 11 * (dir < 0 ? -1 : 1));
      circle(-14, -12, 6, INK); circle(14, -12, 6, INK); circle(-14, 12, 6, INK); circle(14, 12, 6, INK);
      ctx.fillStyle = col; ctx.strokeStyle = darken(col, 0.45); ctx.lineWidth = 3;
      rrect(-26, -13, 52, 26, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d0ebff"; rrect(-6, -10, 18, 20, 4); ctx.fill();
      circle(26, -7, 3, "#ffe066"); circle(26, 7, 3, "#ffe066");
      ctx.restore();
    },
    river(it, pts, p, t) {
      const ctx = X();
      const step = 6, sm = sampleAlong(pts, step), n = revealN(sm.length, p), vis = sm.slice(0, n);
      strokeLine(vis, "#1c7ed6", 62);
      strokeLine(vis, "#4dabf7", 52);
      strokeLine(normalOffset(vis, -9), "rgba(255,255,255,.55)", 3, "round", [10, 26], -t / 25);
      strokeLine(normalOffset(vis, 12), "rgba(255,255,255,.45)", 3, "round", [6, 30], -t / 30);
      if (p < 1) return;
      const L = (sm.length - 1) * step;
      const q = pointAt(sm, step, (t * 0.04 + it.seed * 3000) % L);
      ctx.save();
      ctx.translate(q.x, q.y + Math.sin(t / 300) * 2);
      ctx.rotate(Math.sin(t / 600) * 0.08);
      poly([{ x: -24, y: -4 }, { x: 24, y: -4 }, { x: 16, y: 10 }, { x: -16, y: 10 }], C(it), darken(C(it), 0.45), 3);
      poly([{ x: -2, y: -6 }, { x: -2, y: -38 }, { x: 18, y: -8 }], "#fff", "#868e96", 2);
      ctx.restore();
    },
    lights(it, pts, p, t) {
      const ctx = X();
      const sm = sampleAlong(pts, 6), n = revealN(sm.length, p), vis = sm.slice(0, n);
      strokeLine(vis, "#2b8a3e", 4);
      const cols = ["#ff6b6b", "#ffd43b", "#51cf66", "#4dabf7", "#f783ac", "#ff922b"];
      for (let i = 3, j = 0; i < vis.length; i += 6, j++) {
        const q = vis[i], col = cols[(j + it.ci) % cols.length];
        const on = Math.sin(t / 280 + j * 1.1) > -0.3;
        const bx = q.x + Math.sin(q.a) * -10, by = q.y + Math.cos(q.a) * 10;
        if (on) {
          const g = ctx.createRadialGradient(bx, by, 0, bx, by, 34);
          g.addColorStop(0, rgba(col, 0.6)); g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g; ctx.fillRect(bx - 34, by - 34, 68, 68);
        }
        ctx.save(); ctx.translate(bx, by); ctx.rotate(q.a);
        ctx.fillStyle = "#495057"; ctx.fillRect(-5, -14, 10, 7);
        ellipse(0, 0, 8, 11, 0, on ? lighten(col, 0.15) : darken(col, 0.35), darken(col, 0.45), 2);
        if (on) circle(-3, -3, 2.5, "rgba(255,255,255,.85)");
        ctx.restore();
      }
    },
    bunting(it, pts, p, t) {
      const ctx = X();
      const sm = sampleAlong(pts, 6), n = revealN(sm.length, p), vis = sm.slice(0, n);
      strokeLine(vis, "#495057", 3);
      const pal = K.pal();
      for (let i = 0, j = 0; i + 6 < vis.length; i += 8, j++) {
        const a = vis[i], b = vis[i + 6];
        const fl = Math.sin(t / 250 + j) * 6;
        const tip = { x: (a.x + b.x) / 2 + fl, y: Math.max(a.y, b.y) + 40 };
        poly([a, b, tip], pal[(it.ci + j) % pal.length], darken(pal[(it.ci + j) % pal.length], 0.4), 2);
        circle((a.x + b.x) / 2 + fl * 0.3, (a.y + b.y) / 2 + 13, 3.5, "rgba(255,255,255,.8)");
      }
    },
    beads(it, pts, p, t, gold) {
      const sm = sampleAlong(pts, 4), n = revealN(sm.length, p), vis = sm.slice(0, n);
      strokeLine(vis, gold ? "#f59f00" : "#868e96", 2);
      const pal = K.pal();
      let i = 0, j = 0;
      while (i < vis.length) {
        const big = j % 3 === 0, r = (big ? 13 : 8) * (gold ? 1 : 1);
        const q = vis[i];
        const col = gold ? (big ? hsl((j * 50 + it.seed * 300) % 360, 80, 58) : "#fcc419") : pal[(it.ci + j) % pal.length];
        const pulse = 1 + 0.08 * Math.sin(t / 300 + j);
        circle(q.x, q.y, r * pulse, col, darken(col, 0.4), 2);
        circle(q.x - r * 0.35, q.y - r * 0.35, r * 0.28, "rgba(255,255,255,.75)");
        i += Math.ceil((r * 2 + 2) / 4);
        j++;
      }
    },
    rainbow(it, pts, p, t) {
      const sm = sampleAlong(pts, 6), n = revealN(sm.length, p), vis = sm.slice(0, n);
      const cols = ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#9775fa"];
      const bw = clamp(it.size * 0.9, 7, 16);
      cols.forEach((c, b) => strokeLine(normalOffset(vis, (b - 2.5) * bw), c, bw + 1));
      if (p > 0.7) {
        const e = vis[vis.length - 1], s0 = vis[0], k = easeBack((p - 0.7) / 0.3) * 40;
        cloud(e.x - k * 0.5, e.y, k); cloud(s0.x - k * 0.5, s0.y, k);
      }
    },
    ants(it, pts, p, t) {
      const ctx = X();
      const step = 6, sm = sampleAlong(pts, step), n = revealN(sm.length, p), vis = sm.slice(0, n);
      strokeLine(vis, "rgba(140,100,60,.35)", 10, "round", [2, 12]);
      if (p < 1) return;
      const L = (sm.length - 1) * step, count = clamp(Math.floor(L / 42), 1, 30);
      for (let i = 0; i < count; i++) {
        const q = pointAt(sm, step, (t * 0.035 + i * (L / count)) % L);
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a);
        ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineCap = "round";
        const wig = Math.sin(t / 60 + i) * 3;
        ctx.beginPath();
        for (const lx of [-4, 1, 6]) { ctx.moveTo(lx, 0); ctx.lineTo(lx + wig, -8); ctx.moveTo(lx, 0); ctx.lineTo(lx - wig, 8); }
        ctx.moveTo(12, -2); ctx.lineTo(18, -7); ctx.moveTo(12, 2); ctx.lineTo(18, 7);
        ctx.stroke();
        circle(-8, 0, 5.5, "#5c3d2e"); circle(1, 0, 4, "#5c3d2e"); circle(9, 0, 4.5, "#5c3d2e");
        if (i % 3 === 0) circle(14, 0, 5, ["#ffd43b", "#69db7c", "#ff8787"][i % 3 === 0 ? (i / 3) % 3 : 0]);
        ctx.restore();
      }
    },
    ducks(it, pts, p, t) {
      const ctx = X();
      const step = 6, sm = sampleAlong(pts, step), n = revealN(sm.length, p), vis = sm.slice(0, n);
      strokeLine(vis, "rgba(116,192,252,.45)", 40);
      strokeLine(normalOffset(vis, 8), "rgba(255,255,255,.6)", 2, "round", [8, 22], -t / 40);
      if (p < 1) return;
      const L = (sm.length - 1) * step, kids = clamp(Math.floor(L / 60), 1, 5);
      const head = (t * 0.035 + it.seed * 2000) % (L + kids * 46);
      for (let k = kids; k >= 0; k--) {
        const s = head - k * 46;
        if (s < 0 || s > L) continue;
        const q = pointAt(sm, step, s), big = k === 0, sc = big ? 1.4 : 0.85;
        const flip = Math.cos(q.a) < 0 ? -1 : 1;
        ctx.save(); ctx.translate(q.x, q.y - 4 + Math.sin(t / 200 + k) * 2); ctx.scale(flip * sc, sc);
        ellipse(0, 0, 18, 11, 0, big ? "#fff" : "#ffe066", "#e67700", 2);
        circle(12, -12, 8, big ? "#fff" : "#ffe066", "#e67700", 2);
        poly([{ x: 18, y: -13 }, { x: 27, y: -10 }, { x: 18, y: -8 }], "#ff922b");
        circle(14, -14, 1.8, INK);
        ctx.restore();
      }
    },
    music(it, pts, p, t) {
      const ctx = X();
      const sm = sampleAlong(pts, 6), n = revealN(sm.length, p), vis = sm.slice(0, n);
      for (let l = -2; l <= 2; l++) strokeLine(normalOffset(vis, l * 9), "rgba(58,47,85,.55)", 2);
      const R = rng(Math.floor(it.seed * 1e6)), pal = K.pal();
      for (let i = 6, j = 0; i < vis.length; i += 12, j++) {
        const q = vis[i], lvl = Math.floor(R() * 9) - 4;
        const b = Math.sin(t / 250 + j) * 3;
        const x = q.x - Math.sin(q.a) * lvl * 4.5, y = q.y + Math.cos(q.a) * lvl * 4.5 + b;
        const col = pal[(it.ci + j) % pal.length];
        ellipse(x, y, 8, 6, -0.4, col, darken(col, 0.5), 2);
        ctx.strokeStyle = darken(col, 0.5); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x + 7, y - 2); ctx.lineTo(x + 7, y - 32);
        if (j % 2) ctx.quadraticCurveTo(x + 18, y - 26, x + 15, y - 16);
        ctx.stroke();
      }
    },
    lightning(it, pts, p, t) {
      const sm = sampleAlong(pts, 26), n = revealN(sm.length, p);
      const R = rng(Math.floor(it.seed * 1e6));
      const zig = sm.slice(0, n).map((q, i) => ({ x: q.x - Math.sin(q.a) * (i % 2 ? 1 : -1) * (10 + R() * 10), y: q.y + Math.cos(q.a) * (i % 2 ? 1 : -1) * (10 + R() * 10) }));
      const flash = Math.sin(t / 90 + it.seed * 20) > 0.7 ? 1 : 0.65;
      const ctx = X();
      ctx.save(); ctx.globalAlpha = flash;
      ctx.beginPath(); zig.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.lineJoin = "miter"; ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(255,230,100,.35)"; ctx.lineWidth = 26; ctx.stroke();
      ctx.strokeStyle = "#ffd43b"; ctx.lineWidth = 10; ctx.stroke();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    },
    hearts(it, pts, p, t) {
      const sm = sampleAlong(pts, 38), n = revealN(sm.length, p);
      const cols = ["#ff6b9d", "#ff8787", "#f06595", "#ffa8a8", "#e64980"];
      for (let i = 0; i < n; i++) {
        const q = sm[i], s = (12 + (i % 3) * 4) * (1 + 0.12 * Math.sin(t / 220 + i));
        heart(q.x, q.y, s, cols[(i + it.ci) % cols.length]);
      }
    },
    footprints(it, pts, p, t) {
      const ctx = X();
      const sm = sampleAlong(pts, 30), n = revealN(sm.length, p);
      const walk = Math.floor(t / 260) % (n + 6);
      const paw = it.seed > 0.5;
      for (let i = 0; i < n; i++) {
        const q = sm[i], sd = i % 2 ? 1 : -1;
        const x = q.x - Math.sin(q.a) * sd * 11, y = q.y + Math.cos(q.a) * sd * 11;
        const a = i <= walk ? (i > walk - 4 ? 1 : 0.4) : 0.15;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(q.a + Math.PI / 2);
        const col = it.fixed || "#5c3d2e";
        if (paw) {
          ellipse(0, 3, 8, 7, 0, col);
          for (let k = -1.5; k <= 1.5; k++) circle(k * 5, -7 - (Math.abs(k) < 1 ? 2 : 0), 3, col);
        } else {
          ellipse(0, 2, 7, 11, 0, col);
          for (let k = 0; k < 5; k++) circle(-6 + k * 3, -11 + Math.abs(k - 1) * 0.6, 2.2 - k * 0.2, col);
        }
        ctx.restore();
      }
    },
    candycane(it, pts, p, t) {
      const sm = sampleAlong(pts, 6), n = revealN(sm.length, p), vis = sm.slice(0, n);
      const w = clamp(it.size * 1.6, 16, 34);
      strokeLine(vis, "#c92a2a", w + 6);
      strokeLine(vis, "#fff", w);
      strokeLine(vis, C(it) === "#fff" ? "#f03e3e" : "#f03e3e", w, "butt", [w * 0.6, w * 0.6], -t / 60);
      strokeLine(normalOffset(vis, -w * 0.25), "rgba(255,255,255,.5)", w * 0.15);
    },
    scarf(it, pts, p, t) {
      const ctx = X();
      const sm = sampleAlong(pts, 6), n = revealN(sm.length, p), vis = sm.slice(0, n);
      const w = clamp(it.size * 1.8, 20, 40), col = C(it), col2 = C2(it);
      strokeLine(vis, darken(col, 0.35), w + 5);
      strokeLine(vis, col, w);
      strokeLine(vis, col2, w, "butt", [w * 0.45, w * 0.9]);
      if (p > 0.8) {
        const e = vis[vis.length - 1];
        ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = "round";
        for (let k = -2; k <= 2; k++) {
          const ox = -Math.sin(e.a) * k * (w / 5), oy = Math.cos(e.a) * k * (w / 5);
          const sw = Math.sin(t / 300 + k) * 3;
          ctx.beginPath(); ctx.moveTo(e.x + ox, e.y + oy); ctx.lineTo(e.x + ox + Math.cos(e.a) * 18 + sw, e.y + oy + Math.sin(e.a) * 18); ctx.stroke();
        }
      }
    },
    spaghetti(it, pts, p, t) {
      const sm = sampleAlong(pts, 6), n = revealN(sm.length, p), vis = sm.slice(0, n);
      for (let k = 0; k < 3; k++) {
        const wav = vis.map((q, i) => ({ x: q.x - Math.sin(q.a) * Math.sin(i * 0.5 + k * 2 + t / 400) * 7, y: q.y + Math.cos(q.a) * Math.sin(i * 0.5 + k * 2 + t / 400) * 7 }));
        strokeLine(wav, "#e8a317", 8);
        strokeLine(wav, "#ffe066", 5);
      }
      for (let i = 10; i < vis.length; i += 22) {
        circle(vis[i].x, vis[i].y, 13, "#8d4925", "#5c2e14", 2);
        circle(vis[i].x - 4, vis[i].y - 4, 3, "rgba(255,255,255,.4)");
        circle(vis[i].x + 10, vis[i].y + 8, 7, "rgba(224,49,49,.8)");
      }
    },
    grapes(it, pts, p, t) {
      const sm = sampleAlong(pts, 6), n = revealN(sm.length, p), vis = sm.slice(0, n);
      strokeLine(vis, "#8d5a3b", clamp(it.size * 0.6, 5, 12));
      for (let i = 6; i < vis.length; i += 9) leaf(vis[i].x, vis[i].y, 30, vis[i].a + (i % 2 ? 1 : -1), "#69db7c");
      const col = it.fixed || "#9c36b5";
      for (let i = 12, j = 0; i < vis.length; i += 18, j++) {
        const q = vis[i], sw = Math.sin(t / 700 + j) * 3;
        for (let r = 0; r < 4; r++) for (let c = 0; c <= 3 - r; c++) {
          const x = q.x + sw + (c - (3 - r) / 2) * 11, y = q.y + 14 + r * 10;
          circle(x, y, 6.5, j % 2 ? col : "#69db7c", darken(j % 2 ? col : "#69db7c", 0.4), 1.5);
          circle(x - 2, y - 2, 1.6, "rgba(255,255,255,.7)");
        }
      }
    },
    butterflyTrail(it, pts, p, t) {
      const sm = sampleAlong(pts, 6), n = revealN(sm.length, p), vis = sm.slice(0, n);
      strokeLine(vis, "rgba(120,100,200,.35)", 3, "round", [4, 10]);
      if (p < 1) return;
      const L = (sm.length - 1) * 6, pal = K.pal();
      for (let k = 0; k < 3; k++) {
        const q = pointAt(sm, 6, pingpong(t * 0.05 + k * L * 0.33 + it.seed * 999, L));
        butterfly(q.x, q.y - 6, 22, t, it.seed + k, pal[(it.ci + k) % pal.length], pal[(it.ci + k + 2) % pal.length]);
      }
    },
    robotArm(it, pts, p, t) {
      const ctx = X();
      const sm = sampleAlong(pts, 44), n = revealN(sm.length, p);
      const segs = sm.slice(0, n);
      strokeLine(segs, "#495057", 26, "round");
      strokeLine(segs, "#adb5bd", 18, "round");
      segs.forEach((q, i) => { circle(q.x, q.y, 13, i % 2 ? "#ffd43b" : "#4dabf7", "#343a40", 3); circle(q.x, q.y, 4, "#343a40"); });
      if (p > 0.8 && segs.length > 1) {
        const e = segs[segs.length - 1], open = 0.3 + 0.35 * Math.abs(Math.sin(t / 500));
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.a);
        ctx.strokeStyle = "#343a40"; ctx.lineWidth = 7; ctx.lineCap = "round";
        for (const sd of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(open * sd) * 26, Math.sin(open * sd) * 26);
          ctx.lineTo(Math.cos(open * sd) * 26 + 12, Math.sin(open * sd) * 26 - sd * 8); ctx.stroke();
        }
        ctx.restore();
      }
    },
    sparkleTrail(it, pts, p, t) {
      const sm = sampleAlong(pts, 14), n = revealN(sm.length, p);
      for (let i = 0; i < n; i++) {
        const q = sm[i], k = 0.5 + 0.5 * Math.sin(t / 200 + i * 0.8);
        sparkle(q.x, q.y, (6 + (i % 3) * 4) * k + 2, hsl((i * 25 + it.seed * 360) % 360, 90, 70));
      }
    },
    plain(it, pts, p, t) {
      strokeLine(pts, C(it), it.size);
    },
  };

  /* ================= ΚΛΕΙΣΤΑ ΣΧΗΜΑΤΑ ================= */
  const CLOSED = {
    balloon(it, pts, p, t, hot) {
      const ctx = X(), b = it.box, c = it.c, col = C(it), pp = easeBack(p);
      const dy = Math.sin(t / 700 + it.seed * 9) * 8 * p;
      ctx.save(); ctx.translate(0, dy);
      if (p > 0) {
        const by = b.y + b.h;
        if (hot) {
          ctx.strokeStyle = "#8d5a3b"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(c.x - b.w * 0.25, by - 4); ctx.lineTo(c.x - 14, by + 40 * pp); ctx.moveTo(c.x + b.w * 0.25, by - 4); ctx.lineTo(c.x + 14, by + 40 * pp); ctx.stroke();
          ctx.fillStyle = "#c0703a"; ctx.strokeStyle = "#5c3d2e"; ctx.lineWidth = 3;
          rrect(c.x - 16, by + 38 * pp, 32, 24 * pp, 4); ctx.fill(); ctx.stroke();
        } else {
          ctx.strokeStyle = "#868e96"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(c.x, by + 6);
          for (let k = 1; k <= 8; k++) ctx.lineTo(c.x + Math.sin(k * 1.3 + t / 400) * 8, by + 6 + k * 14 * pp);
          ctx.stroke();
          poly([{ x: c.x - 7, y: by + 8 }, { x: c.x + 7, y: by + 8 }, { x: c.x, y: by - 2 }], darken(col, 0.2));
        }
      }
      body(pts, col, b, 4);
      if (hot && p > 0) clipTo(pts, () => {
        for (let k = 1; k < 6; k += 2) { ctx.fillStyle = rgba(C2(it), 0.8); ctx.fillRect(b.x + (b.w * k) / 6, b.y, b.w / 6, b.h); }
      });
      if (p > 0) ellipse(b.x + b.w * 0.32, b.y + b.h * 0.28, b.w * 0.09 * pp, b.h * 0.16 * pp, -0.5, "rgba(255,255,255,.6)");
      ctx.restore();
    },
    ornament(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, col = C(it), pp = easeBack(p);
      const sw = Math.sin(t / 900 + it.seed * 6) * 0.05;
      ctx.save(); ctx.translate(c.x, b.y); ctx.rotate(sw); ctx.translate(-c.x, -b.y);
      if (p > 0) {
        ctx.strokeStyle = "#868e96"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(c.x, b.y - 18 * pp, 8 * pp, 0, TAU); ctx.stroke();
        ctx.fillStyle = "#fcc419"; ctx.strokeStyle = "#e67700";
        rrect(c.x - b.w * 0.12, b.y - 12 * pp, b.w * 0.24, 16 * pp, 3); ctx.fill(); ctx.stroke();
      }
      tracePath(pts, true);
      const g = ctx.createRadialGradient(b.x + b.w * 0.35, b.y + b.h * 0.3, 2, c.x, c.y, Math.max(b.w, b.h) * 0.7);
      g.addColorStop(0, lighten(col, 0.6)); g.addColorStop(0.5, col); g.addColorStop(1, darken(col, 0.35));
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = darken(col, 0.45); ctx.stroke();
      if (p > 0) clipTo(pts, () => {
        ctx.strokeStyle = rgba("#ffffff", 0.75); ctx.lineWidth = 5;
        for (const f of [0.4, 0.6]) { ctx.beginPath(); ctx.moveTo(b.x, b.y + b.h * f); ctx.quadraticCurveTo(c.x, b.y + b.h * f + 14, b.x + b.w, b.y + b.h * f); ctx.stroke(); }
        for (let k = 0; k < 5; k++) sparkle(b.x + b.w * (0.15 + k * 0.18), b.y + b.h * 0.5 + 4, 5 * pp, "#fff9db");
      });
      ctx.restore();
    },
    snowman(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p);
      body(pts, "#f8f9fa", b, 4);
      if (p <= 0) return;
      const hr = Math.min(b.w, b.h) * 0.33 * pp, hy = b.y - hr * 0.8;
      for (const sd of [-1, 1]) {
        ctx.strokeStyle = "#8d5a3b"; ctx.lineWidth = 5; ctx.lineCap = "round";
        const x0 = c.x + sd * b.w * 0.45, y0 = c.y - b.h * 0.1;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + sd * 50 * pp, y0 - 30 * pp + Math.sin(t / 400) * 4 * sd); ctx.stroke();
      }
      circle(c.x, hy, hr, "#f8f9fa", "#adb5bd", 4);
      face(c.x, hy - hr * 0.05, hr * 1.6, t, it.seed, { noCheeks: false });
      poly([{ x: c.x, y: hy + hr * 0.12 }, { x: c.x + hr * 0.7, y: hy + hr * 0.25 }, { x: c.x, y: hy + hr * 0.32 }], "#ff922b");
      ctx.fillStyle = "#343a40";
      ctx.fillRect(c.x - hr * 0.95, hy - hr * 0.85, hr * 1.9, hr * 0.18);
      ctx.fillRect(c.x - hr * 0.6, hy - hr * 1.6, hr * 1.2, hr * 0.8);
      ctx.fillStyle = "#e03131"; ctx.fillRect(c.x - hr * 0.6, hy - hr * 0.98, hr * 1.2, hr * 0.15);
      for (let k = 0; k < 3; k++) circle(c.x, c.y - b.h * 0.2 + k * b.h * 0.2, Math.max(3, b.w * 0.04) * pp, "#343a40");
    },
    donut(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p);
      body(pts, "#d9a066", b, 4);
      if (p <= 0) return;
      const icing = scaledPts(pts, c, 0.86);
      tracePath(icing, true); ctx.fillStyle = C(it); ctx.fill();
      clipTo(icing, () => {
        const R = rng(Math.floor(it.seed * 1e6));
        for (let k = 0; k < 26; k++) {
          ctx.save(); ctx.translate(b.x + R() * b.w, b.y + R() * b.h); ctx.rotate(R() * TAU);
          ctx.fillStyle = ["#fff", "#ffd43b", "#4dabf7", "#69db7c", "#ff6b6b"][k % 5]; ctx.fillRect(-5 * pp, -1.5, 10 * pp, 3); ctx.restore();
        }
      });
      const hole = scaledPts(pts, c, 0.28 * pp);
      tracePath(hole, true); ctx.fillStyle = "#fff8ee"; ctx.fill(); ctx.strokeStyle = "#b07a45"; ctx.lineWidth = 3; ctx.stroke();
    },
    cake(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), col = C(it);
      body(pts, lighten(col, 0.5), b, 4);
      if (p <= 0) return;
      clipTo(pts, () => {
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(b.x, b.y);
        for (let x = b.x; x <= b.x + b.w + 20; x += 20) ctx.quadraticCurveTo(x + 10, b.y + b.h * 0.25 * pp + 12, x + 20, b.y + b.h * 0.12);
        ctx.lineTo(b.x + b.w + 20, b.y - 10); ctx.lineTo(b.x, b.y - 10); ctx.fill();
        ctx.fillStyle = rgba(col, 0.6); ctx.fillRect(b.x, b.y + b.h * 0.6, b.w, b.h * 0.08);
      });
      const n = clamp(Math.round(b.w / 45), 1, 6);
      for (let k = 0; k < n; k++) {
        const x = b.x + ((k + 0.5) * b.w) / n, h = 34 * pp, y = K.topAt(pts, x, b);
        ctx.fillStyle = ["#74c0fc", "#ffa8a8", "#b2f2bb"][k % 3]; ctx.fillRect(x - 4, y - h, 8, h);
        const fl = 1 + 0.2 * Math.sin(t / 80 + k);
        ellipse(x, y - h - 8, 5 * fl, 9 * fl, 0, "#ffd43b"); ellipse(x, y - h - 6, 2.5, 5, 0, "#ff922b");
      }
    },
    pizza(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p);
      body(pts, "#e8a65d", b, 4);
      if (p <= 0) return;
      tracePath(scaledPts(pts, c, 0.86), true); ctx.fillStyle = "#e03131"; ctx.fill();
      tracePath(scaledPts(pts, c, 0.8), true); ctx.fillStyle = "#ffe066"; ctx.fill();
      clipTo(scaledPts(pts, c, 0.8), () => {
        const R = rng(Math.floor(it.seed * 1e6)), s = Math.min(b.w, b.h);
        for (let k = 0; k < 7; k++) circle(b.x + (0.15 + R() * 0.7) * b.w, b.y + (0.15 + R() * 0.7) * b.h, s * 0.08 * pp, "#c92a2a", "#862e2e", 2);
        for (let k = 0; k < 5; k++) circle(b.x + R() * b.w, b.y + R() * b.h, s * 0.03 * pp + 2, null, "#212529", 4);
        for (let k = 0; k < 6; k++) leaf(b.x + R() * b.w, b.y + R() * b.h, 14 * pp, R() * TAU, "#40c057");
      });
    },
    fruit(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), s = Math.min(b.w, b.h);
      const kind = Math.floor(it.seed * 4);
      if (kind === 2) {
        body(pts, "#2f9e44", b, 4);
        tracePath(scaledPts(pts, c, 0.86), true); ctx.fillStyle = "#b2f2bb"; ctx.fill();
        tracePath(scaledPts(pts, c, 0.8), true); ctx.fillStyle = "#ff6b6b"; ctx.fill();
        if (p > 0) clipTo(scaledPts(pts, c, 0.8), () => {
          const R = rng(Math.floor(it.seed * 1e6));
          for (let k = 0; k < 10; k++) ellipse(b.x + (0.2 + R() * 0.6) * b.w, b.y + (0.2 + R() * 0.6) * b.h, 3 * pp, 6 * pp, R(), "#212529");
        });
        return;
      }
      const col = kind === 0 ? "#f03e3e" : kind === 1 ? "#ff922b" : "#ffd43b";
      body(pts, col, b, 4);
      if (p <= 0) return;
      if (kind === 1) clipTo(pts, () => { const R = rng(9); for (let k = 0; k < 30; k++) circle(b.x + R() * b.w, b.y + R() * b.h, 2, rgba("#d9480f", 0.5)); });
      ellipse(b.x + b.w * 0.3, b.y + b.h * 0.3, s * 0.08 * pp, s * 0.14 * pp, -0.5, "rgba(255,255,255,.55)");
      const ty = K.topAt(pts, c.x, b);
      ctx.strokeStyle = "#5c3d2e"; ctx.lineWidth = 5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(c.x, ty + 4); ctx.quadraticCurveTo(c.x + 2, ty - 14 * pp, c.x + 8, ty - 22 * pp); ctx.stroke();
      leaf(c.x + 4, ty - 12 * pp, s * 0.3 * pp, -0.5 + Math.sin(t / 900) * 0.1, "#51cf66");
      if (it.seed > 0.5) face(c.x, c.y + b.h * 0.05, s * 0.6 * pp, t, it.seed);
    },
    beetle(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), s = Math.min(b.w, b.h), col = C(it);
      if (p > 0) {
        ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = "round";
        for (let k = -1; k <= 1; k++) for (const sd of [-1, 1]) {
          const y = c.y + k * b.h * 0.25, wig = Math.sin(t / 120 + k + sd) * 5;
          ctx.beginPath(); ctx.moveTo(c.x + sd * b.w * 0.4, y); ctx.lineTo(c.x + sd * (b.w * 0.5 + 22 * pp), y + 10 + wig); ctx.stroke();
        }
        const hy = b.y - s * 0.12;
        circle(c.x, hy, s * 0.22 * pp, INK);
        ctx.beginPath(); ctx.moveTo(c.x - 6, hy - s * 0.15); ctx.quadraticCurveTo(c.x - s * 0.2, hy - s * 0.4 * pp, c.x - s * 0.28, hy - s * 0.38 * pp);
        ctx.moveTo(c.x + 6, hy - s * 0.15); ctx.quadraticCurveTo(c.x + s * 0.2, hy - s * 0.4 * pp, c.x + s * 0.28, hy - s * 0.38 * pp); ctx.stroke();
        circle(c.x - s * 0.08, hy - s * 0.04, s * 0.05 * pp, "#fff"); circle(c.x + s * 0.08, hy - s * 0.04, s * 0.05 * pp, "#fff");
      }
      body(pts, col, b, 4);
      if (p <= 0) return;
      clipTo(pts, () => {
        ctx.strokeStyle = INK; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(c.x, b.y); ctx.lineTo(c.x, b.y + b.h); ctx.stroke();
        const R = rng(Math.floor(it.seed * 1e6));
        for (let k = 0; k < 7; k++) circle(b.x + (0.15 + R() * 0.7) * b.w, b.y + (0.2 + R() * 0.7) * b.h, s * 0.08 * pp, INK);
      });
    },
    nest(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), s = Math.min(b.w, b.h);
      body(pts, "#a9714b", b, 4);
      if (p <= 0) return;
      clipTo(pts, () => {
        ctx.strokeStyle = "#e9c46a"; ctx.lineWidth = 3;
        const R = rng(5);
        for (let k = 0; k < 40; k++) { const x = b.x + R() * b.w, y = b.y + R() * b.h; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30 * (R() - 0.5), y + 10 * (R() - 0.5)); ctx.stroke(); }
      });
      const n = clamp(Math.round(b.w / 60), 1, 4);
      for (let k = 0; k < n; k++) {
        const x = b.x + ((k + 0.5) * b.w) / n, y = c.y - b.h * 0.15, wob = Math.sin(t / 150 + k * 2) * (k === 0 ? 0.25 : 0.05);
        ctx.save(); ctx.translate(x, y); ctx.rotate(wob);
        ellipse(0, 0, s * 0.13 * pp, s * 0.17 * pp, 0, "#fff8f0", "#ced4da", 2);
        if (k === 0 && Math.sin(t / 1500) > 0.3) {
          circle(0, -s * 0.12, s * 0.09, "#ffe066", "#e67700", 2);
          circle(-s * 0.03, -s * 0.13, 2, INK); circle(s * 0.03, -s * 0.13, 2, INK);
          poly([{ x: -3, y: -s * 0.1 }, { x: 3, y: -s * 0.1 }, { x: 0, y: -s * 0.07 }], "#ff922b");
        }
        ctx.restore();
      }
    },
    pond(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), s = Math.min(b.w, b.h);
      body(pts, "#74c0fc", b, 4);
      if (p <= 0) return;
      clipTo(pts, () => {
        for (let k = 0; k < 3; k++) {
          const r = (((t / 1500 + k / 3) % 1) * s * 0.5);
          ellipse(c.x, c.y, r * 1.4, r * 0.6, 0, null, `rgba(255,255,255,${0.6 * (1 - r / (s * 0.5))})`, 2);
        }
      });
      circle(b.x + b.w * 0.25, c.y + b.h * 0.15, s * 0.12 * pp, "#51cf66", "#2b8a3e", 2);
      flowerSmall(b.x + b.w * 0.25, c.y + b.h * 0.12, 5 * pp, "#ff8fab");
      const fx = b.x + b.w * 0.7, fy = c.y - b.h * 0.1 - Math.abs(Math.sin(t / 600)) * 10;
      ellipse(fx, fy, s * 0.12 * pp, s * 0.09 * pp, 0, "#69db7c", "#2b8a3e", 2);
      eye(fx - s * 0.05, fy - s * 0.08, s * 0.035 * pp + 1, t, it.seed); eye(fx + s * 0.05, fy - s * 0.08, s * 0.035 * pp + 1, t, it.seed);
    },
    drum(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), col = C(it);
      body(pts, col, b, 4);
      if (p <= 0) return;
      const beat = Math.max(0, Math.sin(t / 180)) * 4;
      clipTo(pts, () => {
        ellipse(c.x, b.y + b.h * 0.18, b.w * 0.55, b.h * 0.22 + beat, 0, "#fff8e6", darken(col, 0.4), 3);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.beginPath();
        for (let k = 0; k <= 8; k++) { const x = b.x + (b.w * k) / 8; ctx.lineTo(x, b.y + b.h * (k % 2 ? 0.9 : 0.45)); }
        ctx.stroke();
      });
      ctx.strokeStyle = "#8d5a3b"; ctx.lineWidth = 7; ctx.lineCap = "round";
      for (const sd of [-1, 1]) {
        const a = -Math.PI / 2 + sd * (0.6 + 0.3 * Math.sin(t / 180 + (sd > 0 ? Math.PI : 0)));
        ctx.beginPath(); ctx.moveTo(c.x + sd * b.w * 0.2, b.y + b.h * 0.15);
        ctx.lineTo(c.x + sd * b.w * 0.2 + Math.cos(a) * 60 * pp, b.y + b.h * 0.15 + Math.sin(a) * 60 * pp); ctx.stroke();
      }
    },
    raincloud(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), s = Math.min(b.w, b.h);
      if (p > 0) {
        for (let k = 0; k < 8; k++) {
          const f = (t / 900 + k * 0.37 + it.seed) % 1, x = b.x + b.w * (0.1 + 0.8 * ((k * 0.618) % 1));
          ellipse(x, b.y + b.h + f * 140 * pp, 3, 7, 0, `rgba(77,171,247,${1 - f})`);
        }
      }
      const g = (pts.length);
      for (let i = 0; i < g; i += 8) circle(pts[i].x, pts[i].y, s * 0.16 * pp, "#e9ecef");
      body(pts, "#e9ecef", b, 0.1);
      if (p > 0) face(c.x, c.y, s * 0.6 * pp, t, it.seed);
      if (p > 0 && Math.sin(t / 700 + it.seed * 7) > 0.96) LINES.lightning({ seed: it.seed }, [{ x: c.x, y: b.y + b.h }, { x: c.x + 20, y: b.y + b.h + 120 }], 1, t);
    },
    gem(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), col = C(it);
      body(pts, col, b, 4);
      if (p <= 0) return;
      clipTo(pts, () => {
        const n = 12;
        for (let k = 0; k < n; k++) {
          const a = pts[Math.floor((k * pts.length) / n)], bb = pts[Math.floor(((k + 1) * pts.length) / n) % pts.length];
          poly([c, a, bb], k % 2 ? rgba("#ffffff", 0.3) : rgba(darken(col, 0.3), 0.3));
        }
      });
      const k = 0.5 + 0.5 * Math.sin(t / 300 + it.seed * 9);
      sparkle(b.x + b.w * 0.3, b.y + b.h * 0.3, 14 * k * pp, "#fff");
    },
    heartFace(it, pts, p, t) {
      const b = it.box, c = it.c, pp = easeBack(p), s = Math.min(b.w, b.h);
      body(pts, C(it), b, 4);
      if (p <= 0) return;
      face(c.x, c.y, s * 0.7 * pp, t, it.seed);
      for (let k = 0; k < 3; k++) {
        const f = (t / 2500 + k / 3) % 1;
        heart(c.x + (k - 1) * s * 0.4, b.y - f * 90, 10 * pp, `rgba(255,107,157,${1 - f})`);
      }
    },
    egg(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), s = Math.min(b.w, b.h), col = C(it);
      const wob = Math.sin(t / 120) * (Math.sin(t / 1300 + it.seed * 5) > 0.6 ? 0.06 : 0);
      ctx.save(); ctx.translate(c.x, b.y + b.h); ctx.rotate(wob); ctx.translate(-c.x, -(b.y + b.h));
      body(pts, lighten(col, 0.55), b, 4);
      if (p > 0) {
        clipTo(pts, () => { const R = rng(Math.floor(it.seed * 1e6)); for (let k = 0; k < 14; k++) circle(b.x + R() * b.w, b.y + R() * b.h, s * (0.03 + R() * 0.04) * pp, rgba(col, 0.7)); });
        ctx.strokeStyle = darken(col, 0.4); ctx.lineWidth = 3; ctx.beginPath();
        for (let k = 0; k <= 8; k++) ctx.lineTo(b.x + b.w * 0.15 + (b.w * 0.7 * k) / 8, c.y - b.h * 0.05 + (k % 2 ? -1 : 1) * s * 0.07);
        ctx.stroke();
        if (Math.sin(t / 1700 + it.seed * 3) > 0.2) {
          const hy = c.y - b.h * 0.2;
          circle(c.x, hy, s * 0.2 * pp, C2(it), darken(C2(it), 0.4), 3);
          eye(c.x - s * 0.07, hy - s * 0.02, s * 0.05 * pp + 1, t, it.seed); eye(c.x + s * 0.07, hy - s * 0.02, s * 0.05 * pp + 1, t, it.seed);
        }
      }
      ctx.restore();
    },
    octopus(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), s = Math.min(b.w, b.h), col = C(it);
      if (p > 0) {
        for (let k = 0; k < 8; k++) {
          const x0 = b.x + b.w * (0.12 + (k * 0.76) / 7), y0 = c.y + b.h * 0.25;
          const pts2 = [];
          for (let j = 0; j <= 10; j++) {
            const f = j / 10;
            pts2.push({ x: x0 + Math.sin(t / 400 + k + f * 4) * 14 * f + (k - 3.5) * f * 8, y: y0 + f * s * 0.75 * pp });
          }
          ctx.lineCap = "round";
          for (let j = 1; j < pts2.length; j++) {
            ctx.strokeStyle = darken(col, 0.1); ctx.lineWidth = Math.max(3, s * 0.1 * (1 - j / 12));
            ctx.beginPath(); ctx.moveTo(pts2[j - 1].x, pts2[j - 1].y); ctx.lineTo(pts2[j].x, pts2[j].y); ctx.stroke();
          }
        }
      }
      body(pts, col, b, 4);
      if (p > 0) face(c.x, c.y, s * 0.7 * pp, t, it.seed);
    },
    butterflyWings(it, pts, p, t) {
      const ctx = X(), b = it.box, pp = easeBack(p), col = C(it), col2 = C2(it);
      const ax = b.x + b.w + 6;
      const flap = 0.35 + 0.65 * Math.abs(Math.sin(t / 220 + it.seed * 9));
      for (const sd of [1, -1]) {
        ctx.save(); ctx.translate(ax, 0); ctx.scale(sd > 0 ? (p > 0 ? flap : 1) : -flap * pp, 1); ctx.translate(-ax, 0);
        body(pts, sd > 0 ? col : col, b, 4);
        clipTo(pts, () => { circle(b.x + b.w * 0.5, b.y + b.h * 0.45, Math.min(b.w, b.h) * 0.22, col2, "#fff", 4); });
        ctx.restore();
      }
      if (p > 0) {
        ellipse(ax, b.y + b.h * 0.5, 8, b.h * 0.45 * pp, 0, INK);
        ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ax, b.y + 8); ctx.quadraticCurveTo(ax - 16, b.y - 30 * pp, ax - 24, b.y - 34 * pp);
        ctx.moveTo(ax, b.y + 8); ctx.quadraticCurveTo(ax + 16, b.y - 30 * pp, ax + 24, b.y - 34 * pp); ctx.stroke();
      }
    },
    robot(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), s = Math.min(b.w, b.h), col = C(it);
      if (p > 0) {
        ctx.strokeStyle = "#495057"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(c.x, b.y); ctx.lineTo(c.x, b.y - 36 * pp); ctx.stroke();
        circle(c.x, b.y - 36 * pp, 8 * pp, Math.sin(t / 200) > 0 ? "#ff6b6b" : "#ffe066", "#495057", 3);
        for (const sd of [-1, 1]) {
          ctx.lineWidth = 9; ctx.strokeStyle = "#868e96";
          const a = Math.sin(t / 300 + sd) * 0.4;
          ctx.beginPath(); ctx.moveTo(c.x + sd * b.w * 0.48, c.y); ctx.lineTo(c.x + sd * (b.w * 0.48 + 40 * pp), c.y + 30 * Math.sin(a)); ctx.stroke();
        }
      }
      tracePath(pts, true);
      const g = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
      g.addColorStop(0, lighten(col, 0.4)); g.addColorStop(0.5, col); g.addColorStop(1, darken(col, 0.2));
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = darken(col, 0.45); ctx.stroke();
      if (p <= 0) return;
      const ey = c.y - b.h * 0.12, er = s * 0.12 * pp;
      for (const sd of [-1, 1]) {
        ctx.fillStyle = "#fff"; ctx.fillRect(c.x + sd * s * 0.2 - er, ey - er, er * 2, er * 2);
        const on = Math.sin(t / 900 + it.seed * 5) > -0.9;
        ctx.fillStyle = on ? "#339af0" : "#fff"; ctx.fillRect(c.x + sd * s * 0.2 - er * 0.45, ey - er * 0.45, er * 0.9, er * 0.9);
      }
      ctx.fillStyle = "#343a40"; ctx.fillRect(c.x - s * 0.22, c.y + b.h * 0.12, s * 0.44 * pp, s * 0.1);
      ctx.fillStyle = "#ffe066";
      for (let k = 0; k < 4; k++) if (Math.sin(t / 150 + k) > 0) ctx.fillRect(c.x - s * 0.2 + k * s * 0.11, c.y + b.h * 0.14, s * 0.06, s * 0.06);
    },
    car(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), s = Math.min(b.w, b.h), col = C(it);
      const bump = Math.abs(Math.sin(t / 120)) * 2 * p;
      if (p > 0) for (const f of [0.25, 0.75]) {
        const x = b.x + b.w * f, y = b.y + b.h;
        circle(x, y, s * 0.2 * pp, INK); circle(x, y, s * 0.08 * pp, "#ced4da");
      }
      ctx.save(); ctx.translate(0, -bump);
      body(pts, col, b, 4);
      if (p > 0) clipTo(pts, () => {
        ctx.fillStyle = "#d0ebff";
        rrect(b.x + b.w * 0.2, b.y + b.h * 0.15, b.w * 0.25, b.h * 0.3 * pp, 6); ctx.fill();
        rrect(b.x + b.w * 0.55, b.y + b.h * 0.15, b.w * 0.25, b.h * 0.3 * pp, 6); ctx.fill();
      });
      if (p > 0) circle(b.x + b.w - 6, c.y + b.h * 0.1, 6 * pp, "#ffe066");
      ctx.restore();
    },
    puddle(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, s = Math.min(b.w, b.h);
      body(pts, "#8d6e4f", b, 4);
      if (p <= 0) return;
      clipTo(pts, () => {
        for (let k = 0; k < 3; k++) { const r = ((t / 1800 + k / 3) % 1) * s * 0.5; ellipse(c.x, c.y, r * 1.5, r * 0.6, 0, null, `rgba(255,255,255,${0.5 * (1 - r / (s * 0.5))})`, 2); }
      });
      const f = (t / 900) % 1;
      if (f < 0.5) for (let k = -2; k <= 2; k++) circle(c.x + k * 14 * f * 4, b.y + b.h * 0.3 - Math.sin(f * Math.PI * 2) * 30, 4, "#8d6e4f");
    },
    cloudRainbow(it, pts, p, t) {
      const ctx = X(), b = it.box, c = it.c, pp = easeBack(p), s = Math.min(b.w, b.h);
      if (p > 0) {
        const cols = ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#9775fa"];
        cols.forEach((col, k) => {
          ctx.strokeStyle = col; ctx.lineWidth = 12;
          ctx.beginPath(); ctx.arc(c.x + b.w * 0.6, c.y, (b.w * 0.6 - k * 12) * pp, Math.PI, Math.PI * 2); ctx.stroke();
        });
      }
      for (let i = 0; i < pts.length; i += 8) circle(pts[i].x, pts[i].y, s * 0.17 * pp, "#fff");
      body(pts, "#ffffff", b, 0.1);
      if (p > 0) face(c.x, c.y, s * 0.6 * pp, t, it.seed);
    },
    plain(it, pts, p, t) {
      const ctx = X(), col = C(it);
      tracePath(pts, true);
      ctx.fillStyle = rgba(col, 0.18); ctx.fill();
      ctx.lineWidth = it.size; ctx.strokeStyle = col; ctx.lineJoin = "round"; ctx.stroke();
    },
  };

  /* ================= ΤΕΛΕΙΕΣ ================= */
  const DOTS = {
    sparkle(it, pp, t) { const k = 0.7 + 0.3 * Math.sin(t / 250 + it.seed * 9); sparkle(it.c.x, it.c.y, 18 * pp * k, it.fixed || hsl(it.seed * 360, 90, 70)); },
    flower(it, pp) { flowerSmall(it.c.x, it.c.y, 12 * pp, C(it)); },
    cherry(it, pp, t) {
      const ctx = X(), x = it.c.x, y = it.c.y, sw = Math.sin(t / 700) * 3;
      ctx.strokeStyle = "#2b8a3e"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.quadraticCurveTo(x - 4, y - 30, x + sw, y - 36 * pp); ctx.moveTo(x + 12, y + 2); ctx.quadraticCurveTo(x + 6, y - 28, x + sw, y - 36 * pp); ctx.stroke();
      circle(x - 10, y + 6, 12 * pp, "#e03131", "#a51111", 2); circle(x + 12, y + 8, 12 * pp, "#e03131", "#a51111", 2);
      circle(x - 14, y + 2, 3 * pp, "rgba(255,255,255,.7)");
    },
    snowflake(it, pp, t) {
      const ctx = X(), r = 18 * pp;
      ctx.save(); ctx.translate(it.c.x, it.c.y); ctx.rotate(t / 2000 + it.seed * 6);
      ctx.strokeStyle = it.fixed || "#74c0fc"; ctx.lineWidth = 3; ctx.lineCap = "round";
      for (let k = 0; k < 6; k++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r, 0); ctx.moveTo(r * 0.6, 0); ctx.lineTo(r * 0.8, -r * 0.25); ctx.moveTo(r * 0.6, 0); ctx.lineTo(r * 0.8, r * 0.25); ctx.stroke();
      }
      ctx.restore();
    },
    confetti(it, pp, t) {
      const ctx = X(), R = rng(Math.floor(it.seed * 1e6));
      for (let k = 0; k < 10; k++) {
        const a = R() * TAU, d = R() * 30 * pp;
        ctx.save(); ctx.translate(it.c.x + Math.cos(a) * d, it.c.y + Math.sin(a) * d + ((t / 30 + k * 20) % 20) - 10); ctx.rotate(t / 300 + k);
        ctx.fillStyle = hsl(R() * 360, 85, 62); ctx.fillRect(-5, -2.5, 10, 5); ctx.restore();
      }
    },
    candy(it, pp, t) {
      const x = it.c.x, y = it.c.y, col = C(it), ctx = X();
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t / 600 + it.seed * 9) * 0.3);
      poly([{ x: -14, y: 0 }, { x: -28 * pp, y: -11 }, { x: -28 * pp, y: 11 }], lighten(col, 0.3), darken(col, 0.4), 2);
      poly([{ x: 14, y: 0 }, { x: 28 * pp, y: -11 }, { x: 28 * pp, y: 11 }], lighten(col, 0.3), darken(col, 0.4), 2);
      circle(0, 0, 15 * pp, col, darken(col, 0.4), 2);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 8 * pp, 0, 4); ctx.stroke();
      ctx.restore();
    },
    bee(it, pp, t) {
      const ctx = X(), a = t / 500 + it.seed * 9;
      const x = it.c.x + Math.cos(a) * 30, y = it.c.y + Math.sin(a * 2) * 14;
      const flap = Math.abs(Math.sin(t / 40));
      ellipse(x - 4, y - 12, 9, 12 * flap + 2, -0.3, "rgba(220,240,255,.85)", "#74c0fc", 1.5);
      ellipse(x + 6, y - 12, 9, 12 * flap + 2, 0.3, "rgba(220,240,255,.85)", "#74c0fc", 1.5);
      ellipse(x, y, 17 * pp, 12 * pp, 0, "#ffd43b", INK, 2);
      ctx.fillStyle = INK; ctx.fillRect(x - 5, y - 11, 4, 22); ctx.fillRect(x + 3, y - 11, 4, 22);
      circle(x + 12 * pp, y - 3, 2.5, INK);
    },
    duckling(it, pp, t) {
      const ctx = X(), x = it.c.x + Math.sin(t / 800 + it.seed * 9) * 10, y = it.c.y;
      ctx.save(); ctx.translate(x, y); ctx.scale(pp, pp);
      ellipse(0, 0, 18, 12, 0, "#ffe066", "#e67700", 2); circle(12, -12, 9, "#ffe066", "#e67700", 2);
      poly([{ x: 19, y: -13 }, { x: 28, y: -10 }, { x: 19, y: -8 }], "#ff922b"); circle(14, -14, 2, INK);
      ctx.restore();
    },
    note(it, pp, t) {
      const ctx = X(), col = C(it), b = Math.sin(t / 220 + it.seed * 9) * 6, x = it.c.x, y = it.c.y + b;
      ellipse(x, y, 11 * pp, 8 * pp, -0.4, col, darken(col, 0.5), 2);
      ctx.strokeStyle = darken(col, 0.5); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 10, y - 2); ctx.lineTo(x + 10, y - 40 * pp); ctx.quadraticCurveTo(x + 24, y - 32 * pp, x + 20, y - 20 * pp); ctx.stroke();
    },
    raindrop(it, pp, t) {
      const ctx = X(), f = (t / 1200 + it.seed) % 1, x = it.c.x, y = it.c.y + f * 30;
      ctx.beginPath(); ctx.moveTo(x, y - 18 * pp); ctx.quadraticCurveTo(x + 12 * pp, y + 2, x, y + 10 * pp); ctx.quadraticCurveTo(x - 12 * pp, y + 2, x, y - 18 * pp);
      ctx.fillStyle = rgba("#4dabf7", 1 - f * 0.6); ctx.fill();
    },
    coin(it, pp, t) {
      const ctx = X(), sx = Math.cos(t / 300 + it.seed * 9);
      ctx.save(); ctx.translate(it.c.x, it.c.y); ctx.scale(Math.max(0.12, Math.abs(sx)), 1);
      circle(0, 0, 17 * pp, "#fcc419", "#e67700", 3); circle(0, 0, 11 * pp, null, "#f59f00", 2);
      ctx.restore();
    },
    heart(it, pp, t) { heart(it.c.x, it.c.y, 16 * pp * (1 + 0.15 * Math.sin(t / 200)), it.fixed || "#ff6b9d"); },
    paw(it, pp) {
      const col = it.fixed || "#5c3d2e", x = it.c.x, y = it.c.y;
      ellipse(x, y + 4, 12 * pp, 10 * pp, 0, col);
      for (let k = -1.5; k <= 1.5; k++) circle(x + k * 8 * pp, y - 10 * pp - (Math.abs(k) < 1 ? 3 : 0), 4.5 * pp, col);
    },
    pearl(it, pp, t) {
      ellipse(it.c.x, it.c.y + 6, 24 * pp, 10 * pp, 0, "#ffc9de", "#e64980", 2);
      circle(it.c.x, it.c.y, 11 * pp, "#f8f9fa", "#ced4da", 2); circle(it.c.x - 3, it.c.y - 3, 3, "#fff");
    },
    gear(it, pp, t) {
      const ctx = X();
      ctx.save(); ctx.translate(it.c.x, it.c.y); ctx.rotate(t / 800);
      ctx.fillStyle = it.fixed || "#868e96";
      for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-4, -20 * pp, 8, 10 * pp); }
      circle(0, 0, 14 * pp, it.fixed || "#868e96"); circle(0, 0, 5 * pp, "#fff");
      ctx.restore();
    },
    tree(it, pp) {
      const ctx = X(), x = it.c.x, y = it.c.y;
      ctx.fillStyle = "#8d5a3b"; ctx.fillRect(x - 3, y, 6, 14 * pp);
      circle(x, y - 6, 15 * pp, "#51cf66", "#2b8a3e", 2);
    },
    gift(it, pp, t) {
      const ctx = X(), col = C(it), s = 18 * pp, x = it.c.x, y = it.c.y + Math.abs(Math.sin(t / 300)) * -3;
      ctx.fillStyle = col; ctx.strokeStyle = darken(col, 0.4); ctx.lineWidth = 2;
      ctx.fillRect(x - s, y - s, s * 2, s * 2); ctx.strokeRect(x - s, y - s, s * 2, s * 2);
      ctx.fillStyle = "#ffd43b"; ctx.fillRect(x - 3, y - s, 6, s * 2); ctx.fillRect(x - s, y - 3, s * 2, 6);
      ellipse(x - 7, y - s - 5, 7 * pp, 4 * pp, 0.4, "#ffd43b"); ellipse(x + 7, y - s - 5, 7 * pp, 4 * pp, -0.4, "#ffd43b");
    },
    egg(it, pp, t) { ellipse(it.c.x, it.c.y, 13 * pp, 17 * pp, Math.sin(t / 150) * 0.1, "#fff8f0", "#adb5bd", 2); },
    plain(it, pp) { circle(it.c.x, it.c.y, it.size * 0.8, C(it)); },
  };

  /* ---------------- φόντα ---------------- */
  function bgMaker(top, bottom, pattern, extra) {
    return function (x, R) {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, top); g.addColorStop(1, bottom);
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      if (pattern === "dots") {
        x.fillStyle = extra || "rgba(0,0,0,.04)";
        for (let yy = 30; yy < H; yy += 60) for (let xx = (yy / 60) % 2 ? 30 : 60; xx < W; xx += 60) { x.beginPath(); x.arc(xx, yy, 5, 0, TAU); x.fill(); }
      } else if (pattern === "stars") {
        for (let i = 0; i < 200; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.6})`; x.beginPath(); x.arc(R() * W, R() * H, R() * 1.6 + 0.3, 0, TAU); x.fill(); }
      } else if (pattern === "grid") {
        x.strokeStyle = extra || "rgba(0,0,0,.06)"; x.lineWidth = 2;
        for (let xx = 0; xx < W; xx += 50) { x.beginPath(); x.moveTo(xx, 0); x.lineTo(xx, H); x.stroke(); }
        for (let yy = 0; yy < H; yy += 50) { x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
      } else if (pattern === "grass") {
        x.fillStyle = "rgba(47,158,68,.12)";
        for (let i = 0; i < 300; i++) { const xx = R() * W, yy = R() * H; x.fillRect(xx, yy, 2, 8); }
      } else if (pattern === "hearts") {
        x.fillStyle = extra || "rgba(255,107,157,.10)";
        for (let i = 0; i < 40; i++) {
          const xx = R() * W, yy = R() * H, s = 10 + R() * 14;
          x.beginPath(); x.moveTo(xx, yy + s * 0.35);
          x.bezierCurveTo(xx - s * 1.1, yy - s * 0.35, xx - s * 0.45, yy - s * 1.05, xx, yy - s * 0.45);
          x.bezierCurveTo(xx + s * 0.45, yy - s * 1.05, xx + s * 1.1, yy - s * 0.35, xx, yy + s * 0.35); x.fill();
        }
      } else if (pattern === "confetti") {
        for (let i = 0; i < 120; i++) { x.fillStyle = hsl(R() * 360, 80, 75); x.save(); x.translate(R() * W, R() * H); x.rotate(R() * 6); x.fillRect(-5, -2, 10, 4); x.restore(); }
      } else if (pattern === "waves") {
        x.strokeStyle = extra || "rgba(255,255,255,.25)"; x.lineWidth = 3;
        for (let yy = 60; yy < H; yy += 70) { x.beginPath(); for (let xx = 0; xx <= W; xx += 10) x.lineTo(xx, yy + Math.sin(xx / 40) * 8); x.stroke(); }
      } else if (pattern === "checker") {
        x.fillStyle = extra || "rgba(224,49,49,.07)";
        for (let yy = 0; yy < H; yy += 70) for (let xx = (yy / 70) % 2 ? 0 : 70; xx < W; xx += 140) x.fillRect(xx, yy, 70, 70);
      }
    };
  }
  const SNOW = (() => { const R = rng(11); return Array.from({ length: 70 }, () => ({ x: R() * W, y: R() * H, r: 2 + R() * 4, s: 20 + R() * 40 })); })();
  function snowAnim(t) {
    const ctx = X();
    ctx.fillStyle = "rgba(255,255,255,.9)";
    for (const f of SNOW) {
      const y = (f.y + (t / 1000) * f.s) % H, x = f.x + Math.sin(t / 1500 + f.y) * 12;
      ctx.beginPath(); ctx.arc(x, y, f.r, 0, TAU); ctx.fill();
    }
  }
  function rainAnim(t) {
    const ctx = X();
    ctx.strokeStyle = "rgba(160,200,255,.45)"; ctx.lineWidth = 2;
    for (const f of SNOW) {
      const y = (f.y + (t / 1000) * f.s * 8) % H;
      ctx.beginPath(); ctx.moveTo(f.x, y); ctx.lineTo(f.x - 5, y + 16); ctx.stroke();
    }
  }

  /* ---------------- ορισμός κόσμων ---------------- */
  function world(key, emoji, name, palette, hint, line, closed, dot, bg, opts) {
    opts = opts || {};
    const def = {
      name, emoji, palette, hint, bg, bgAnim: opts.anim, env: opts.env || ["sun", "clouds", "hearts"], onAdd: opts.onAdd,
      draw(it, pts, p, t) {
        if (it.kind === "dot") {
          const fn = DOTS[dot] || DOTS.sparkle;
          fn(it, Math.max(0.15, easeBack(p)), t);
          return;
        }
        if (it.kind === "line") {
          const name2 = typeof line === "function" ? line(it) : line;
          LINES[name2](it, pts, p, t);
          return;
        }
        let c = typeof closed === "function" ? closed(it) : closed;
        if (c && c.indexOf("K:") === 0) { K[c.slice(2)](it, pts, p, t); return; }
        CLOSED[c](it, pts, p, t);
      },
    };
    MZ.magic.registerWorld(key, def, opts.first);
  }
  const P = {
    bright: ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#9775fa", "#f783ac", "#38d9a9"],
    snake: ["#51cf66", "#fcc419", "#ff922b", "#4dabf7", "#cc5de8", "#ff6b6b", "#20c997", "#f06595"],
    xmas: ["#e03131", "#2f9e44", "#fcc419", "#1971c2", "#c2255c", "#f08c00"],
    candy: ["#ff8fab", "#ffc9de", "#b197fc", "#74c0fc", "#ffd43b", "#ff6b6b", "#63e6be"],
    earth: ["#e8590c", "#2f9e44", "#1971c2", "#f08c00", "#c2255c", "#5f3dc4"],
    gem: ["#f03e3e", "#1c7ed6", "#37b24d", "#ae3ec9", "#f59f00", "#0ca678"],
    metal: ["#748ffc", "#ff922b", "#20c997", "#f06595", "#fab005", "#4dabf7"],
  };
  const playMelody = () => MZ.pling(5);

  // Φιδάκια πρώτα — είναι τα αγαπημένα!
  world("snakes", "🐍", "Φιδάκια", P.snake, "Κάθε γραμμή γίνεται φιδάκι με ρίγες ή βούλες 🐍 · κύκλος → αυγό με φιδάκι μέσα!", "snake", "egg", "cherry", bgMaker("#f4fce3", "#d8f5a2", "grass"), { first: true, env: ["sun", "grass", "clouds"] });
  world("dragons", "🐉", "Δράκοι", P.earth, "Οι γραμμές γίνονται δράκοι με φτερά που βγάζουν φωτιά! 🔥 · κύκλος → πολύτιμο πετράδι", "dragon", "gem", "coin", bgMaker("#ffe8cc", "#ffc9a3", "dots", "rgba(200,80,0,.06)"), { env: ["sun", "clouds"] });
  world("dinos", "🦕", "Δεινόσαυροι", P.snake, "Γραμμή → δεινόσαυρος με αγκάθια 🦕 · κύκλος → αυγό δεινόσαυρου", "dino", "egg", "paw", bgMaker("#fff4e6", "#e9fac8", "grass"), { env: ["sun", "grass", "clouds"] });
  world("trains", "🚂", "Τρενάκια", P.bright, "Η γραμμή σου γίνεται σιδηρόδρομος και περνάει τρενάκι! 🚂 · κύκλος → αερόστατο", "train", (it) => "balloonHot", "tree", bgMaker("#e7f5ff", "#d3f9d8", "grass"), { env: ["sun", "clouds", "grass"] });
  world("roads", "🚗", "Δρόμοι", P.bright, "Γραμμή → δρόμος με αυτοκίνητο 🚗 · κλειστό σχήμα → αυτοκινητάκι · τελεία → δεντράκι", "road", "car", "tree", bgMaker("#d3f9d8", "#b2f2bb", "grass"), { env: ["sun", "clouds"] });
  world("river", "🛶", "Ποτάμι", P.bright, "Γραμμή → ποτάμι με βαρκούλα ⛵ · κύκλος → λιμνούλα με βατραχάκι 🐸", "river", "pond", "flower", bgMaker("#ebfbee", "#c3fae8", "grass"), { env: ["sun", "clouds", "butterflies"] });
  world("xmas", "🎄", "Χριστούγεννα", P.xmas, "Γραμμή → λαμπάκια 💡 · τρίγωνο → έλατο · κύκλος → μπάλα για το δέντρο · τελεία → δώρο 🎁", "lights", (it) => (it.shape === "tri" ? "K:drawGarden" : "ornament"), "gift", bgMaker("#1b2a4a", "#33476b", "stars"), { anim: snowAnim, env: ["moon", "stars"] });
  world("snow", "⛄", "Χιόνι", P.xmas, "Κάθε σχήμα γίνεται χιονάνθρωπος ⛄ · γραμμή → κασκόλ · τελεία → νιφάδα ❄️", "scarf", "snowman", "snowflake", bgMaker("#d0ebff", "#f8f9fa", "none"), { anim: snowAnim, env: ["clouds", "moon"] });
  world("party", "🎉", "Πάρτι", P.candy, "Γραμμή → σημαιάκια 🎊 · κύκλος → μπαλόνι 🎈 · τελεία → κομφετί", "bunting", "balloon", "confetti", bgMaker("#fff0f6", "#f3f0ff", "confetti"), { env: ["hearts", "sparkles", "rainbow"] });
  world("sweets", "🍩", "Γλυκά", P.candy, "Γραμμή → γλειφιτζούρι-μπαστουνάκι 🍭 · κύκλος → ντόνατ · τετράγωνο → τούρτα 🎂 · τελεία → καραμέλα", "candycane", (it) => (it.shape === "rect" ? "cake" : "donut"), "candy", bgMaker("#fff5f5", "#ffe3e3", "checker", "rgba(255,143,171,.10)"), { env: ["hearts", "sparkles"] });
  world("food", "🍕", "Φαγητό", P.earth, "Γραμμή → μακαρόνια με κεφτεδάκια 🍝 · κύκλος → πίτσα 🍕 · τελεία → κεράσια", "spaghetti", "pizza", "cherry", bgMaker("#fff9db", "#fff3bf", "checker"), { env: ["sun"] });
  world("fruits", "🍎", "Φρούτα", P.bright, "Γραμμή → κληματαριά με σταφύλια 🍇 · κύκλος → μήλο, πορτοκάλι ή καρπούζι 🍉", "grapes", "fruit", "cherry", bgMaker("#f4fce3", "#fff9db", "dots", "rgba(100,160,0,.07)"), { env: ["sun", "grass", "butterflies"] });
  world("bugs", "🐞", "Ζουζουνάκια", P.bright, "Γραμμή → μυρμηγκάκια που περπατάνε 🐜 · κύκλος → σκαθάρι · τελεία → μελισσούλα 🐝", "ants", "beetle", "bee", bgMaker("#ebfbee", "#d8f5a2", "grass"), { env: ["grass", "sun", "butterflies"] });
  world("ducks", "🦆", "Παπάκια", P.bright, "Γραμμή → η μαμά πάπια με τα παπάκια της 🦆 · κύκλος → φωλιά με αυγά 🪺", "ducks", "nest", "duckling", bgMaker("#e3fafc", "#c5f6fa", "waves", "rgba(255,255,255,.4)"), { env: ["sun", "clouds", "grass"] });
  world("music", "🎵", "Μουσική", P.bright, "Γραμμή → πεντάγραμμο με νότες 🎶 · κύκλος → τύμπανο 🥁 · τελεία → νότα", "music", "drum", "note", bgMaker("#fffdf5", "#fff4e6", "dots", "rgba(120,80,200,.05)"), { onAdd: playMelody, env: ["sparkles", "hearts"] });
  world("rainbows", "🌈", "Ουράνια τόξα", P.bright, "Γραμμή → ουράνιο τόξο 🌈 · κύκλος → συννεφάκι με τόξο · τελεία → αστεράκι", "rainbow", "cloudRainbow", "sparkle", bgMaker("#e7f5ff", "#fff0f6", "none"), { env: ["sun", "clouds", "sparkles"] });
  world("storm", "⛈️", "Καταιγίδα", P.bright, "Γραμμή → κεραυνός ⚡ · κύκλος → σύννεφο που βρέχει · τελεία → σταγόνα", "lightning", "raincloud", "raindrop", bgMaker("#495057", "#868e96", "none"), { anim: rainAnim, env: ["clouds"] });
  world("treasure", "💎", "Θησαυρός", P.gem, "Γραμμή → χρυσό κολιέ με πετράδια 📿 · κύκλος → διαμάντι 💎 · τελεία → χρυσό νόμισμα", (it) => "goldBeads", "gem", "coin", bgMaker("#2b1d4f", "#4b2a6b", "stars"), { env: ["sparkles", "stars"] });
  world("hearts", "💖", "Καρδούλες", P.candy, "Γραμμή → αλυσίδα από καρδούλες 💕 · κύκλος → χαμογελαστή καρδιά · τελεία → καρδούλα", "hearts", "heartFace", "heart", bgMaker("#fff0f6", "#ffdeeb", "hearts"), { env: ["hearts", "sparkles", "rainbow"] });
  world("steps", "👣", "Πατημασιές", P.earth, "Γραμμή → πατημασιές που περπατάνε 👣🐾 · κύκλος → λασπόνερα · τελεία → πατουσίτσα", "footprints", "puddle", "paw", bgMaker("#fff4e6", "#ffe8cc", "dots", "rgba(120,80,40,.06)"), { env: ["sun", "grass"] });
  world("octopus", "🐙", "Χταποδάκια", P.candy, "Κύκλος → χταποδάκι με 8 πλοκάμια 🐙 · γραμμή → πλοκάμι · τελεία → μαργαριτάρι", "tentacle", "octopus", "pearl", bgMaker("#99e9f2", "#1c7ed6", "waves"), { env: ["bubbles", "seaweed", "sand"] });
  world("butterflies", "🦋", "Πεταλούδες", P.candy, "Κάθε σχήμα γίνεται φτερό πεταλούδας 🦋 · γραμμή → πεταλούδες που πετάνε · τελεία → λουλουδάκι", "butterflyTrail", "butterflyWings", "flower", bgMaker("#e6fcf5", "#fff0f6", "none"), { env: ["grass", "sun", "butterflies"] });
  world("robots", "🤖", "Ρομπότ", P.metal, "Κλειστό σχήμα → ρομποτάκι 🤖 · γραμμή → ρομποτικό χέρι · τελεία → γρανάζι ⚙️", "robotArm", "robot", "gear", bgMaker("#e9ecef", "#dee2e6", "grid"), { env: ["stars", "sparkles"] });
  world("glitter", "✨", "Αστερόσκονη", P.bright, "Κάθε γραμμή αφήνει αστερόσκονη ✨ · κύκλος → μπαλόνι · τελεία → αστεράκι", "sparkleTrail", "balloon", "sparkle", bgMaker("#2b1d5c", "#120a2a", "stars"), { env: ["stars", "shooting", "moon"] });
  /* ---------------- ✏️ Σκέτο μολύβι, με εργαλεία ---------------- */
  const PEN = (MZ.pencil = { brush: "pencil", mirror: false, ruler: false, perfect: false, fill: false, grid: false });
  const PAPER = "#fffcf5";
  function brushStroke(pts, closed, brush, col, size, seed) {
    const ctx = X();
    if (!pts || !pts.length) return;
    if (pts.length === 1) pts = [pts[0], { x: pts[0].x + 0.1, y: pts[0].y }];
    const loop = closed ? pts.concat([pts[0]]) : pts;
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    switch (brush) {
      case "marker":
        ctx.globalAlpha = 0.85; ctx.strokeStyle = col; ctx.lineWidth = size * 1.5;
        tracePath(pts, closed); ctx.stroke();
        break;
      case "crayon": {
        const R = rng(Math.floor(seed * 1e6));
        ctx.strokeStyle = col; ctx.lineWidth = size * 0.55; ctx.globalAlpha = 0.45;
        for (let k = 0; k < 4; k++) {
          const jx = (R() - 0.5) * size * 0.5, jy = (R() - 0.5) * size * 0.5;
          ctx.setLineDash([size * 0.9, size * 0.25 + 1]); ctx.lineDashOffset = k * 3;
          tracePath(pts.map((q) => ({ x: q.x + jx, y: q.y + jy })), closed); ctx.stroke();
        }
        break;
      }
      case "spray": {
        const R = rng(Math.floor(seed * 1e6));
        ctx.fillStyle = col;
        for (const q of sampleAlong(loop, 3)) for (let k = 0; k < 7; k++) {
          const a = R() * TAU, d = Math.sqrt(R()) * size * 1.6;
          ctx.globalAlpha = 0.35 + R() * 0.4;
          ctx.fillRect(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, 2.2, 2.2);
        }
        break;
      }
      case "neon":
        ctx.strokeStyle = col;
        tracePath(pts, closed);
        ctx.globalAlpha = 0.18; ctx.lineWidth = size * 3.2; ctx.stroke();
        ctx.globalAlpha = 0.45; ctx.lineWidth = size * 1.7; ctx.stroke();
        ctx.globalAlpha = 1; ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(2, size * 0.45); ctx.stroke();
        break;
      case "rainbow": {
        const sm = sampleAlong(loop, 4);
        ctx.lineWidth = size * 1.1;
        if (sm.length < 2) { circle(pts[0].x, pts[0].y, size * 0.55, hsl(seed * 360, 90, 58)); break; }
        for (let i = 1; i < sm.length; i++) {
          ctx.strokeStyle = hsl((i * 5 + seed * 360) % 360, 90, 58);
          ctx.beginPath(); ctx.moveTo(sm[i - 1].x, sm[i - 1].y); ctx.lineTo(sm[i].x, sm[i].y); ctx.stroke();
        }
        break;
      }
      case "eraser":
        ctx.strokeStyle = PAPER; ctx.lineWidth = size * 2.6;
        tracePath(pts, closed); ctx.stroke();
        break;
      default: // μολύβι: λεπτή γραμμή με λίγη «υφή» γραφίτη
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.92; ctx.lineWidth = Math.max(2, size * 0.55);
        tracePath(pts, closed); ctx.stroke();
        ctx.globalAlpha = 0.25; ctx.lineWidth = Math.max(1, size * 0.25);
        tracePath(pts.map((q) => ({ x: q.x + 1.2, y: q.y + 0.8 })), closed); ctx.stroke();
    }
    ctx.restore();
  }
  const mirrorPts = (pts) => pts.map((q) => ({ x: W - q.x, y: q.y }));
  MZ.magic.registerWorld("pencil", {
    name: "Σκέτο μολύβι", emoji: "✏️", palette: P.bright,
    hint: "✏️ Σκέτο μολύβι: οι γραμμές μένουν όπως τις ζωγραφίζεις. Δοκίμασε πινέλα, καθρέφτη, χάρακα, γέμισμα!",
    env: ["sun", "grass", "clouds"],
    bg: bgMaker(PAPER, "#fff8ec", "none"),
    bgAnim() {
      const ctx = X();
      if (PEN.grid) {
        ctx.save(); ctx.strokeStyle = "rgba(77,171,247,.22)"; ctx.lineWidth = 1.5;
        for (let x = 50; x < W; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 50; y < H; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        ctx.restore();
      }
      if (PEN.mirror) {
        ctx.save(); ctx.setLineDash([12, 10]); ctx.strokeStyle = "rgba(123,92,255,.45)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); ctx.restore();
      }
    },
    preAdd(raw) {
      let r = raw;
      if (PEN.ruler && raw.length > 1) {
        const a = raw[0], b = raw[raw.length - 1];
        if (K.dist(a, b) > 30) { r = []; for (let i = 0; i <= 20; i++) r.push({ x: a.x + ((b.x - a.x) * i) / 20, y: a.y + ((b.y - a.y) * i) / 20 }); }
      }
      return PEN.mirror ? [r, mirrorPts(r)] : [r];
    },
    decorate(it) {
      it.brush = PEN.brush;
      it.perfect = PEN.perfect;
      it.fillOn = PEN.fill;
    },
    drawLive(L) {
      let pts = L.pts;
      if (PEN.ruler && pts.length > 1) pts = [pts[0], pts[pts.length - 1]];
      const col = PEN.brush === "eraser" ? PAPER : L.color;
      brushStroke(pts, false, PEN.brush, col, L.size, 0.5);
      if (PEN.mirror) brushStroke(mirrorPts(pts), false, PEN.brush, col, L.size, 0.5);
    },
    draw(it, pts, p, t) {
      const ctx = X();
      const brush = it.brush || "pencil", col = brush === "eraser" ? PAPER : C(it);
      if (it.kind === "dot") return brushStroke([it.c], false, brush, col, it.size, it.seed);
      const closed = it.kind === "closed";
      const P2 = it.perfect ? pts : it.raw || pts;
      if (closed && it.fillOn && brush !== "eraser") {
        tracePath(P2, true);
        ctx.fillStyle = brush === "rainbow" ? hsl(it.seed * 360, 85, 75) : rgba(col, 0.45);
        ctx.fill();
      }
      brushStroke(P2, closed, brush, col, it.size, it.seed);
    },
  });
  MZ.$$("#pBrushes [data-brush]").forEach((b) =>
    b.addEventListener("click", () => {
      PEN.brush = b.dataset.brush;
      MZ.$$("#pBrushes [data-brush]").forEach((c) => c.classList.toggle("is-on", c === b));
    })
  );
  const OPT_HINT = {
    mirror: "🪞 Ζωγράφισε στη μία πλευρά — η άλλη γίνεται μόνη της, σαν καθρέφτης!",
    ruler: "📏 Κάθε γραμμή γίνεται ίσια, από εκεί που ξεκίνησες ως εκεί που σταμάτησες.",
    perfect: "⭕ Οι κύκλοι, τα τρίγωνα και τα τετράγωνα γίνονται τέλεια.",
    fill: "🪣 Κλείσε ένα σχήμα και θα γεμίσει χρώμα!",
    grid: "#️⃣ Τετραγωνάκια σαν τετράδιο — βοηθάνε να αντιγράφεις.",
  };
  MZ.$$("#pencilTools [data-opt]").forEach((b) =>
    b.addEventListener("click", () => {
      const k = b.dataset.opt;
      PEN[k] = !PEN[k];
      b.classList.toggle("is-on", PEN[k]);
      if (PEN[k]) MZ.magic.showHint(OPT_HINT[k], 4000);
    })
  );

  // μικρές αντιστοιχίες για ειδικές παραλλαγές
  LINES.goldBeads = (it, pts, p, t) => LINES.beads(it, pts, p, t, true);
  CLOSED.balloonHot = (it, pts, p, t) => CLOSED.balloon(it, pts, p, t, true);

  MZ.worlds = { LINES, CLOSED, DOTS };
})();
