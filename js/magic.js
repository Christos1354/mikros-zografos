/* =====================================================================
   Μαγική ζωγραφιά
   Το παιδί τραβάει γραμμές. Κάθε γραμμή αναγνωρίζεται (κύκλος, τρίγωνο,
   τετράγωνο, αστέρι, «μπλομπ», ανοιχτή γραμμή ή τελεία), ισιώνει απαλά
   («μπόινγκ») και ο κόσμος που διάλεξε της προσθέτει γραμμές και χρώματα:
   μάτια, αυτιά, πέταλα, στέγη, ουρά, δαχτυλίδι πλανήτη, φλόγες…
   Αλλάζοντας κόσμο, η ΙΔΙΑ ζωγραφιά ξαναγίνεται κάτι άλλο.
   ===================================================================== */
(function () {
  const W = 1400, H = 1000, TAU = Math.PI * 2, INK = "#2a2140";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* ---------------- χρώματα ---------------- */
  function hex2rgb(h) {
    h = h.replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgb2hex(r, g, b) {
    return "#" + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
  }
  function mix(a, b, t) {
    const A = hex2rgb(a), B = hex2rgb(b);
    return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  const lighten = (c, t) => mix(c, "#ffffff", t);
  const darken = (c, t) => mix(c, "#000000", t);
  function rgba(hex, a) {
    const [r, g, b] = hex2rgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  }
  function hsl(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return rgb2hex(f(0) * 255, f(8) * 255, f(4) * 255);
  }
  function rng(seed) {
    let a = (seed * 2654435761) >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  function easeBack(t) {
    const c1 = 1.9, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  const THEMES = {
    creatures: {
      name: "Ζωάκια", emoji: "🐾",
      palette: ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#9775fa", "#f783ac", "#38d9a9", "#ff8787", "#74c0fc"],
      hint: "Κάθε σχήμα γίνεται ζωάκι! Μια γραμμή γίνεται κάμπια 🐛, μια τελεία πασχαλίτσα 🐞",
      env: ["sun", "grass", "clouds", "hearts", "rainbow"],
    },
    garden: {
      name: "Κήπος", emoji: "🌸",
      palette: ["#ff6b9d", "#ff8c42", "#c77dff", "#ff5d8f", "#f9844a", "#e56b6f", "#b5179e", "#4cc9f0", "#ffd23f"],
      hint: "Κύκλος → λουλούδι 🌼 · τρίγωνο → δέντρο 🌲 · τετράγωνο → σπίτι 🏠 · γραμμή → κλήμα 🌱",
      env: ["grass", "sun", "clouds", "butterflies", "rainbow"],
    },
    sea: {
      name: "Θάλασσα", emoji: "🐠",
      palette: ["#ff9f1c", "#ff6b6b", "#f15bb5", "#fee440", "#00f5d4", "#9b5de5", "#ff8fa3", "#ffbf69"],
      hint: "Κάθε σχήμα γίνεται ψαράκι 🐟 · αστέρι → αστερίας · γραμμή → κύμα ή φύκι 🌊",
      env: ["sand", "seaweed", "bubbles", "fishschool"],
    },
    space: {
      name: "Διάστημα", emoji: "🚀",
      palette: ["#9d4edd", "#ff6d00", "#3a86ff", "#ff006e", "#8ac926", "#ffbe0b", "#06d6a0", "#4cc9f0"],
      hint: "Κύκλος → πλανήτης 🪐 · τρίγωνο → πύραυλος 🚀 · γραμμή → κομήτης ☄️ · τελεία → αστεράκι",
      env: ["moon", "stars", "planetbg", "shooting"],
    },
    kaleido: {
      name: "Καλειδοσκόπιο", emoji: "🔮",
      palette: ["#ff6b9d", "#ffb23d", "#ffe066", "#69db7c", "#4dd4ff", "#7b8cff", "#c77dff", "#ff8787"],
      hint: "Ό,τι ζωγραφίζεις γίνεται 16 φορές — φτιάξε ένα μαγικό μάνταλα! 🔮",
      env: ["mandala", "rings", "sparkles"],
    },
  };

  /* ---------------- γεωμετρία ---------------- */
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function pathLen(p) {
    let s = 0;
    for (let i = 1; i < p.length; i++) s += dist(p[i - 1], p[i]);
    return s;
  }
  function bbox(p) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of p) {
      if (q.x < x0) x0 = q.x; if (q.y < y0) y0 = q.y;
      if (q.x > x1) x1 = q.x; if (q.y > y1) y1 = q.y;
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function centroid(p) {
    let x = 0, y = 0;
    for (const q of p) { x += q.x; y += q.y; }
    return { x: x / p.length, y: y / p.length };
  }
  function signedArea(p) {
    let s = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      s += a.x * b.y - b.x * a.y;
    }
    return s / 2;
  }
  function resample(p, n, closed) {
    const pts = closed ? p.concat([p[0]]) : p.slice();
    const L = pathLen(pts);
    if (L === 0) return Array.from({ length: n }, () => ({ x: p[0].x, y: p[0].y }));
    const step = L / (closed ? n : n - 1);
    const out = [{ x: pts[0].x, y: pts[0].y }];
    let acc = 0;
    for (let i = 1; i < pts.length && out.length < n; i++) {
      let a = pts[i - 1];
      const b = pts[i];
      let d = dist(a, b);
      if (d === 0) continue;
      while (acc + d >= step && out.length < n) {
        const t = (step - acc) / d;
        const q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        out.push(q);
        a = q;
        d = dist(a, b);
        acc = 0;
      }
      acc += d;
    }
    const last = pts[pts.length - 1];
    while (out.length < n) out.push({ x: last.x, y: last.y });
    return out;
  }
  function smooth(p, win, passes, closed) {
    let cur = p;
    const n = p.length;
    for (let k = 0; k < passes; k++) {
      const nx = [];
      for (let i = 0; i < n; i++) {
        if (!closed && (i === 0 || i === n - 1)) { nx.push(cur[i]); continue; }
        let sx = 0, sy = 0, c = 0;
        for (let j = -win; j <= win; j++) {
          let idx = i + j;
          if (closed) idx = (idx + n) % n;
          else idx = clamp(idx, 0, n - 1);
          sx += cur[idx].x; sy += cur[idx].y; c++;
        }
        nx.push({ x: sx / c, y: sy / c });
      }
      cur = nx;
    }
    return cur;
  }
  function segDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
    if (!L2) return dist(p, a);
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / L2, 0, 1);
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
  }
  function rdp(p, eps) {
    if (p.length < 3) return p.slice();
    let dmax = 0, idx = 0;
    const a = p[0], b = p[p.length - 1];
    for (let i = 1; i < p.length - 1; i++) {
      const d = segDist(p[i], a, b);
      if (d > dmax) { dmax = d; idx = i; }
    }
    if (dmax > eps) {
      const l = rdp(p.slice(0, idx + 1), eps), r = rdp(p.slice(idx), eps);
      return l.slice(0, -1).concat(r);
    }
    return [a, b];
  }
  function turn(prev, v, next) {
    const a1 = Math.atan2(v.y - prev.y, v.x - prev.x), a2 = Math.atan2(next.y - v.y, next.x - v.x);
    let d = Math.abs(a2 - a1);
    if (d > Math.PI) d = TAU - d;
    return d;
  }
  function dropFlat(verts, minTurn) {
    let v = verts.slice();
    let changed = true;
    while (changed && v.length > 3) {
      changed = false;
      let worst = -1, wt = Infinity;
      for (let i = 0; i < v.length; i++) {
        const t = turn(v[(i - 1 + v.length) % v.length], v[i], v[(i + 1) % v.length]);
        if (t < wt) { wt = t; worst = i; }
      }
      if (wt < minTurn) { v.splice(worst, 1); changed = true; }
    }
    return v;
  }
  function axisAligned(vs) {
    for (let i = 0; i < vs.length; i++) {
      const a = vs[i], b = vs[(i + 1) % vs.length];
      let ang = Math.abs(Math.atan2(b.y - a.y, b.x - a.x)) % (Math.PI / 2);
      ang = Math.min(ang, Math.PI / 2 - ang);
      if (ang > 0.33) return false;
    }
    return true;
  }
  function sampleAlong(pts, step) {
    if (pts.length < 2 || step <= 0) return [{ x: pts[0].x, y: pts[0].y, a: 0 }];
    const out = [{ x: pts[0].x, y: pts[0].y, a: Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) }];
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      let a = pts[i - 1];
      const b = pts[i];
      let d = dist(a, b);
      if (d === 0) continue;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      while (acc + d >= step) {
        const t = (step - acc) / d;
        const q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: ang };
        out.push(q);
        a = q;
        d = dist(a, b);
        acc = 0;
      }
      acc += d;
    }
    return out;
  }
  function topAt(pts, x, b) {
    let best = Infinity;
    const tol = Math.max(6, b.w * 0.07);
    for (const p of pts) if (Math.abs(p.x - x) < tol && p.y < best) best = p.y;
    return best === Infinity ? b.y : best;
  }

  /* ---------------- αναγνώριση σχήματος ---------------- */
  const N = 96;
  function analyse(raw) {
    const b = bbox(raw);
    const d = Math.hypot(b.w, b.h);
    const L = pathLen(raw);
    if (d < 22 || L < 30) return { kind: "dot", c: { x: b.x + b.w / 2, y: b.y + b.h / 2 } };
    const gap = dist(raw[0], raw[raw.length - 1]);
    const closed = gap < Math.max(40, 0.3 * d) && L > d * 1.5;
    if (!closed) {
      const n = clamp(Math.round(L / 6), 8, 500);
      const r = resample(raw, n, false);
      return { kind: "line", raw: r, pts: smooth(r, 3, 3, false) };
    }
    const loop = resample(raw, N, true);
    const c = centroid(loop);
    const radii = loop.map((p) => dist(p, c));
    const mean = radii.reduce((s, v) => s + v, 0) / N;
    const sd = Math.sqrt(radii.reduce((s, v) => s + (v - mean) * (v - mean), 0) / N);
    const cv = sd / (mean || 1);
    let k = 0;
    radii.forEach((r, i) => { if (r > radii[k]) k = i; });
    const rot = loop.slice(k).concat(loop.slice(0, k));
    const verts = dropFlat(rdp(rot.concat([rot[0]]), 0.065 * d).slice(0, -1), 0.5);
    const v = verts.length;
    let shape;
    if (v === 3) shape = "tri";
    else if (v === 4) shape = "rect";
    else if ((v >= 8 && cv > 0.2) || (v === 5 && cv > 0.27)) shape = "star";
    else if (cv < 0.17) shape = "circle";
    else shape = "blob";

    let pretty, pv = null;
    if (shape === "circle") {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      pretty = Array.from({ length: N }, (_, i) => {
        const a = (i / N) * TAU;
        return { x: cx + (Math.cos(a) * b.w) / 2, y: cy + (Math.sin(a) * b.h) / 2 };
      });
    } else if (shape === "tri" || shape === "rect") {
      pv = verts;
      if (shape === "rect" && axisAligned(verts)) {
        pv = [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h }];
      }
      pretty = resample(pv, N, true);
    } else if (shape === "star") {
      const n = v === 5 ? 5 : clamp(Math.round(v / 2), 5, 8);
      const R = Math.max.apply(null, radii) * 0.95, r = R * 0.45;
      const a0 = Math.atan2(rot[0].y - c.y, rot[0].x - c.x);
      pv = [];
      for (let i = 0; i < n * 2; i++) {
        const rr = i % 2 ? r : R, a = a0 + (i * Math.PI) / n;
        pv.push({ x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr });
      }
      pretty = resample(pv, N, true);
    } else {
      pretty = smooth(loop, 3, 4, true);
    }
    if (Math.sign(signedArea(pretty)) !== Math.sign(signedArea(loop))) pretty.reverse();
    let j = 0, bd = Infinity;
    pretty.forEach((p, i) => { const dd = dist(p, loop[0]); if (dd < bd) { bd = dd; j = i; } });
    pretty = pretty.slice(j).concat(pretty.slice(0, j));
    return { kind: "closed", shape, raw: loop, pts: pretty, verts: pv };
  }

  /* ---------------- κατάσταση ---------------- */
  let canvas, ctx;
  const state = {
    theme: "creatures",
    items: [],
    live: null,
    pointer: { x: W / 2, y: H / 2 },
    color: null,
    size: 14,
    ci: 0,
    paletteShift: 0,
    particles: [],
    active: true,
  };
  let nextId = 1;
  const pal = () => THEMES[state.theme].palette;
  function C(it) {
    if (it.fixed) return it.fixed;
    const p = pal();
    return p[(it.ci + state.paletteShift) % p.length];
  }
  function C2(it) {
    if (it.fixed) return lighten(it.fixed, 0.45);
    const p = pal();
    return p[(it.ci + 3 + state.paletteShift) % p.length];
  }

  /* Ένας κόσμος μπορεί να αλλάξει τη γραμμή πριν μπει (π.χ. ευθεία με χάρακα)
     ή να τη διπλασιάσει (καθρέφτης). Όλα τα κομμάτια μοιράζονται μια «ομάδα»
     ώστε το «Πίσω» να τα σβήνει μαζί. */
  function addItem(raw) {
    const th = THEMES[state.theme];
    const raws = th.preAdd ? th.preAdd(raw) : [raw];
    const group = nextId;
    raws.forEach((r, i) => addOne(r, group, i > 0));
  }
  function addOne(raw, group, quiet) {
    const info = analyse(raw);
    const it = Object.assign(info, {
      group,
      id: nextId++,
      seed: Math.random(),
      ci: state.ci++,
      fixed: state.color,
      size: state.size,
      born: performance.now(),
    });
    if (it.kind !== "dot") {
      it.box = bbox(it.pts);
      it.c = it.shape === "star" ? centroid(it.verts) : centroid(it.pts);
      it.len = pathLen(it.pts);
    } else {
      it.box = { x: it.c.x - 10, y: it.c.y - 10, w: 20, h: 20 };
    }
    if (THEMES[state.theme].decorate) THEMES[state.theme].decorate(it);
    state.items.push(it);
    if (quiet) return;
    burst(it.c.x, it.c.y, C(it));
    if (THEMES[state.theme].onAdd) THEMES[state.theme].onAdd(it);
    else MZ.pling(it.kind === "closed" ? 3 : 2);
  }

  function burst(x, y, col) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * TAU, s = 2 + Math.random() * 5;
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 1, col: i % 3 ? col : "#ffe066", r: 3 + Math.random() * 5 });
    }
  }

  /* ---------------- βασικά σχεδίασης ---------------- */
  function tracePath(pts, closed) {
    const n = pts.length;
    ctx.beginPath();
    if (n < 3) {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y);
      if (closed) ctx.closePath();
      return;
    }
    if (closed) {
      const m0 = { x: (pts[n - 1].x + pts[0].x) / 2, y: (pts[n - 1].y + pts[0].y) / 2 };
      ctx.moveTo(m0.x, m0.y);
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
      }
      ctx.closePath();
    } else {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < n - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
      }
      ctx.lineTo(pts[n - 1].x, pts[n - 1].y);
    }
  }
  function body(pts, col, b, lw) {
    tracePath(pts, true);
    const g = ctx.createLinearGradient(0, b.y, 0, b.y + Math.max(1, b.h));
    g.addColorStop(0, lighten(col, 0.28));
    g.addColorStop(1, darken(col, 0.06));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = lw || 5;
    ctx.lineJoin = "round";
    ctx.strokeStyle = darken(col, 0.38);
    ctx.stroke();
  }
  function circle(x, y, r, fill, stroke, lw) {
    if (r <= 0) return;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 3; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function ellipse(x, y, rx, ry, rot, fill, stroke, lw) {
    if (rx <= 0 || ry <= 0) return;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 3; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function poly(vs, fill, stroke, lw) {
    ctx.beginPath();
    vs.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.lineJoin = "round";
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 3; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function eye(x, y, r, t, seed) {
    if (r < 2) return;
    const blink = ((t / 1000 + seed * 13) % 4.2) < 0.13;
    ctx.lineCap = "round";
    if (blink) {
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.quadraticCurveTo(x, y + r * 0.7, x + r, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, r * 0.25);
      ctx.stroke();
      return;
    }
    circle(x, y, r, "#fff", INK, Math.max(1.5, r * 0.13));
    const dx = state.pointer.x - x, dy = state.pointer.y - y;
    const dl = Math.hypot(dx, dy) || 1, k = Math.min(1, dl / 160) * r * 0.36;
    const px = x + (dx / dl) * k, py = y + (dy / dl) * k;
    circle(px, py, r * 0.55, INK);
    circle(px - r * 0.18, py - r * 0.2, r * 0.18, "#fff");
  }
  function face(x, y, s, t, seed, o) {
    o = o || {};
    if (s < 10) return;
    const r = clamp(s * 0.11, 4, 30), gap = s * 0.19;
    eye(x - gap, y, r, t, seed);
    eye(x + gap, y, r, t, seed);
    if (!o.noCheeks) {
      ellipse(x - gap * 1.5, y + r * 1.4, r * 0.75, r * 0.45, 0, "rgba(255,110,150,.45)");
      ellipse(x + gap * 1.5, y + r * 1.4, r * 0.75, r * 0.45, 0, "rgba(255,110,150,.45)");
    }
    if (!o.noMouth) {
      ctx.beginPath();
      ctx.arc(x, y + r * 0.9, r * 0.85, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, r * 0.22);
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }
  function starPath(x, y, R, r, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const rr = i % 2 ? r : R, a = rot + (i * Math.PI) / n - Math.PI / 2;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  function heart(x, y, s, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.45, y - s * 1.05, x, y - s * 0.45);
    ctx.bezierCurveTo(x + s * 0.45, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function flowerSmall(x, y, r, col) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      circle(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, col);
    }
    circle(x, y, r * 0.6, "#ffd43b", "#f08c00", 1.5);
  }
  function leaf(x, y, len, ang, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, -len * 0.45, len, 0);
    ctx.quadraticCurveTo(len * 0.5, len * 0.45, 0, 0);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = darken(col, 0.3);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  function cloud(x, y, s) {
    ctx.fillStyle = "rgba(255,255,255,.95)";
    ctx.beginPath();
    ctx.arc(x, y, s * 0.5, 0, TAU);
    ctx.arc(x + s * 0.5, y - s * 0.25, s * 0.6, 0, TAU);
    ctx.arc(x + s * 1.05, y, s * 0.48, 0, TAU);
    ctx.rect(x, y - s * 0.1, s * 1.05, s * 0.5);
    ctx.fill();
  }
  function butterfly(x, y, s, t, seed, c1, c2) {
    const flap = 0.3 + 0.7 * Math.abs(Math.sin(t / 160 + seed * 20));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t / 700 + seed * 9) * 0.25);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * flap, 1);
      ellipse(s * 0.55, -s * 0.35, s * 0.6, s * 0.48, -0.5, c1, darken(c1, 0.35), 2);
      ellipse(s * 0.45, s * 0.35, s * 0.42, s * 0.34, 0.5, c2, darken(c2, 0.35), 2);
      circle(s * 0.6, -s * 0.38, s * 0.15, "rgba(255,255,255,.75)");
      ctx.restore();
    }
    ellipse(0, 0, s * 0.12, s * 0.55, 0, INK);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.5); ctx.quadraticCurveTo(-s * 0.2, -s * 0.9, -s * 0.3, -s * 0.95);
    ctx.moveTo(0, -s * 0.5); ctx.quadraticCurveTo(s * 0.2, -s * 0.9, s * 0.3, -s * 0.95);
    ctx.stroke();
    ctx.restore();
  }
  function smallFish(x, y, s, col, dir) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    poly([{ x: -s * 0.8, y: 0 }, { x: -s * 1.3, y: -s * 0.45 }, { x: -s * 1.3, y: s * 0.45 }], darken(col, 0.1));
    ellipse(0, 0, s, s * 0.55, 0, col, darken(col, 0.35), 2);
    circle(s * 0.45, -s * 0.12, s * 0.16, "#fff");
    circle(s * 0.5, -s * 0.12, s * 0.08, INK);
    ctx.restore();
  }

  /* ---------------- φόντα ---------------- */
  const bgCache = {};
  function makeBg(theme) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d");
    const R = rng(7);
    if (THEMES[theme].bg) {
      THEMES[theme].bg(x, R);
    } else if (theme === "creatures") {
      x.fillStyle = "#fff8ee"; x.fillRect(0, 0, W, H);
      x.fillStyle = "#ffeedd";
      for (let yy = 30; yy < H; yy += 60) for (let xx = (yy / 60) % 2 ? 30 : 60; xx < W; xx += 60) { x.beginPath(); x.arc(xx, yy, 5, 0, TAU); x.fill(); }
    } else if (theme === "garden") {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#d6f0ff"); g.addColorStop(0.7, "#f4fbff"); g.addColorStop(1, "#effbe6");
      x.fillStyle = g; x.fillRect(0, 0, W, H);
    } else if (theme === "sea") {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#8fdcff"); g.addColorStop(0.5, "#38a3e0"); g.addColorStop(1, "#1a5ea8");
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.globalAlpha = 0.12; x.fillStyle = "#fff";
      for (let i = 0; i < 6; i++) {
        const x0 = 100 + i * 230;
        x.beginPath(); x.moveTo(x0, 0); x.lineTo(x0 + 90, 0); x.lineTo(x0 - 80, H); x.lineTo(x0 - 200, H); x.closePath(); x.fill();
      }
      x.globalAlpha = 1;
    } else if (theme === "space") {
      const g = x.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, W * 0.75);
      g.addColorStop(0, "#2d1f66"); g.addColorStop(1, "#090620");
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 260; i++) {
        x.fillStyle = `rgba(255,255,255,${0.25 + R() * 0.6})`;
        x.beginPath(); x.arc(R() * W, R() * H, R() * 1.6 + 0.3, 0, TAU); x.fill();
      }
      x.globalAlpha = 0.18;
      const n = x.createRadialGradient(W * 0.25, H * 0.3, 10, W * 0.25, H * 0.3, 380);
      n.addColorStop(0, "#ff5ec4"); n.addColorStop(1, "rgba(255,94,196,0)");
      x.fillStyle = n; x.fillRect(0, 0, W, H);
      const m = x.createRadialGradient(W * 0.8, H * 0.75, 10, W * 0.8, H * 0.75, 420);
      m.addColorStop(0, "#4cc9f0"); m.addColorStop(1, "rgba(76,201,240,0)");
      x.fillStyle = m; x.fillRect(0, 0, W, H);
      x.globalAlpha = 1;
    } else {
      const g = x.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.7);
      g.addColorStop(0, "#3b2275"); g.addColorStop(1, "#120a2a");
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.strokeStyle = "rgba(255,255,255,.06)"; x.lineWidth = 2;
      for (let r = 80; r < 800; r += 80) { x.beginPath(); x.arc(W / 2, H / 2, r, 0, TAU); x.stroke(); }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        x.beginPath(); x.moveTo(W / 2, H / 2); x.lineTo(W / 2 + Math.cos(a) * 900, H / 2 + Math.sin(a) * 900); x.stroke();
      }
    }
    return c;
  }
  const STARS = (() => { const R = rng(3); return Array.from({ length: 40 }, () => ({ x: R() * W, y: R() * H, s: 0.5 + R(), p: R() * 10 })); })();
  function sparkle(x, y, s, col) {
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x, y, x + s, y);
    ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s, y);
    ctx.quadraticCurveTo(x, y, x, y - s);
    ctx.fillStyle = col;
    ctx.fill();
  }
  function drawBg(t) {
    if (!bgCache[state.theme]) bgCache[state.theme] = makeBg(state.theme);
    ctx.drawImage(bgCache[state.theme], 0, 0);
    if (THEMES[state.theme].bgAnim) THEMES[state.theme].bgAnim(t);
    if (state.theme === "space") {
      for (const s of STARS) {
        const k = 0.5 + 0.5 * Math.sin(t / 500 + s.p);
        sparkle(s.x, s.y, 3 + s.s * 5 * k, `rgba(255,255,230,${0.3 + 0.7 * k})`);
      }
    }
  }

  /* ---------------- ΖΩΑΚΙΑ ---------------- */
  function drawCreatures(it, pts, p, t) {
    const pp = easeBack(p);
    if (it.kind === "dot") return ladybug(it, pp, t);
    if (it.kind === "line") return caterpillar(it, pts, p, t);
    const b = it.box, c = it.c, s = Math.min(b.w, b.h), col = C(it), col2 = C2(it);
    const variant = Math.floor(it.seed * 4);
    ctx.save();
    ctx.translate(0, Math.sin(t / 420 + it.seed * 10) * 4 * p);
    // πίσω: πόδια, αυτιά, φτερά
    if (p > 0 && it.shape !== "star") {
      const step = Math.sin(t / 250 + it.seed * 5) * 3;
      for (const side of [-1, 1]) {
        ellipse(c.x + side * b.w * 0.2, b.y + b.h + s * 0.03 + (side > 0 ? step : -step) * 0.4, s * 0.13 * pp, s * 0.08 * pp, 0, darken(col, 0.25), darken(col, 0.45), 3);
      }
    }
    if (p > 0 && (it.shape === "circle" || it.shape === "blob")) {
      for (const side of [-1, 1]) {
        const ex = c.x + side * b.w * 0.28, ey = topAt(pts, ex, b) + s * 0.04;
        if (variant === 0) {
          circle(ex, ey, s * 0.15 * pp, col, darken(col, 0.38), 5);
          circle(ex, ey, s * 0.08 * pp, "#ffb3c6");
        } else if (variant === 1) {
          const h = s * 0.3 * pp;
          poly([{ x: ex - s * 0.13, y: ey + 6 }, { x: ex + side * s * 0.06, y: ey - h }, { x: ex + s * 0.13, y: ey + 6 }], col, darken(col, 0.38), 5);
          poly([{ x: ex - s * 0.06, y: ey + 2 }, { x: ex + side * s * 0.04, y: ey - h * 0.6 }, { x: ex + s * 0.06, y: ey + 2 }], "#ffb3c6");
        } else if (variant === 2) {
          const h = s * 0.42 * pp;
          ellipse(ex, ey - h * 0.7, s * 0.09, h * 0.8, side * 0.18, col, darken(col, 0.38), 5);
          ellipse(ex, ey - h * 0.7, s * 0.04, h * 0.6, side * 0.18, "#ffb3c6");
        } else {
          const h = s * 0.4 * pp;
          ctx.strokeStyle = darken(col, 0.38);
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(ex, ey + 4);
          ctx.quadraticCurveTo(ex + side * s * 0.12, ey - h * 0.6, ex + side * s * 0.05, ey - h);
          ctx.stroke();
          circle(ex + side * s * 0.05, ey - h, s * 0.06 * pp + 2, col2, darken(col2, 0.4), 3);
        }
      }
    }
    if (p > 0 && it.shape === "tri") {
      const flap = Math.sin(t / 150 + it.seed * 7) * 0.35;
      for (const side of [-1, 1]) {
        ellipse(c.x + side * b.w * 0.36, c.y + b.h * 0.12, s * 0.2 * pp, s * 0.1 * pp, side * (0.6 + flap), col2, darken(col2, 0.4), 3);
      }
    }
    if (p > 0 && it.shape === "rect") {
      const ty = b.y;
      ctx.strokeStyle = darken(col, 0.45);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(c.x, ty);
      ctx.lineTo(c.x, ty - s * 0.28 * pp);
      ctx.stroke();
      const blink = Math.sin(t / 200 + it.seed * 9) > 0;
      circle(c.x, ty - s * 0.28 * pp, s * 0.07 * pp + 2, blink ? "#ff4d4d" : "#ffe066", darken(col, 0.45), 3);
      for (const side of [-1, 1]) circle(c.x + side * b.w * 0.5, c.y, s * 0.06 * pp, "#adb5bd", "#495057", 3);
    }
    body(pts, col, b, 5);
    // κοιλίτσα
    if (p > 0 && it.shape !== "star") {
      ctx.save();
      tracePath(pts, true);
      ctx.clip();
      if (it.shape === "rect") {
        const w = b.w * 0.5 * pp, h = b.h * 0.25 * pp;
        ctx.fillStyle = rgba("#ffffff", 0.55);
        ctx.fillRect(c.x - w / 2, c.y + b.h * 0.12, w, h);
        for (let i = 0; i < 3; i++) circle(c.x - w / 3 + (i * w) / 3, c.y + b.h * 0.12 + h / 2, Math.max(2, h * 0.2), ["#ff6b6b", "#51cf66", "#339af0"][i]);
      } else {
        ellipse(c.x, b.y + b.h * 0.85, b.w * 0.32 * pp, b.h * 0.28 * pp, 0, rgba(lighten(col, 0.6), 0.7));
      }
      ctx.restore();
    }
    if (it.shape === "star" && p > 0) {
      ctx.save(); tracePath(pts, true); ctx.clip();
      const R = rng(Math.floor(it.seed * 1e6));
      for (let i = 0; i < 10; i++) circle(b.x + R() * b.w, b.y + R() * b.h, s * 0.03 * pp, lighten(col, 0.55));
      ctx.restore();
    }
    // πρόσωπο
    if (p > 0) {
      const fy = it.shape === "tri" ? c.y + b.h * 0.02 : it.shape === "star" ? c.y : c.y - b.h * 0.08;
      const fs = (it.shape === "tri" ? s * 0.7 : it.shape === "star" ? s * 0.55 : s * 0.85) * pp;
      face(c.x, fy, fs, t, it.seed, { noMouth: it.shape === "tri" });
      if (it.shape === "tri") {
        const r = clamp(fs * 0.11, 4, 30);
        poly([{ x: c.x - r, y: fy + r * 1.2 }, { x: c.x + r, y: fy + r * 1.2 }, { x: c.x, y: fy + r * 2.5 }], "#ff922b", "#d9480f", 2);
      }
    }
    ctx.restore();
  }
  function caterpillar(it, pts, p, t) {
    const r = clamp(it.size * 1.25, 11, 32), step = r * 1.3;
    const sm = sampleAlong(pts, step);
    const n = Math.max(1, Math.ceil(sm.length * clamp(p * 1.3, 0, 1)));
    const col = C(it), col2 = C2(it);
    for (let i = 0; i < n; i++) {
      const q = sm[i];
      const w = Math.sin(t / 220 - i * 0.7) * r * 0.18;
      const x = q.x - Math.sin(q.a) * w, y = q.y + Math.cos(q.a) * w;
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - r * 0.4, y + r * 0.7); ctx.lineTo(x - r * 0.5, y + r * 1.15);
      ctx.moveTo(x + r * 0.4, y + r * 0.7); ctx.lineTo(x + r * 0.5, y + r * 1.15);
      ctx.stroke();
      circle(x, y, r, i % 2 ? col2 : col, darken(col, 0.4), 3);
      circle(x - r * 0.3, y - r * 0.35, r * 0.25, "rgba(255,255,255,.5)");
    }
    const h = sm[n - 1];
    const hr = r * 1.35;
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(h.x - hr * 0.3, h.y - hr * 0.8); ctx.lineTo(h.x - hr * 0.55, h.y - hr * 1.5);
    ctx.moveTo(h.x + hr * 0.3, h.y - hr * 0.8); ctx.lineTo(h.x + hr * 0.55, h.y - hr * 1.5);
    ctx.stroke();
    circle(h.x - hr * 0.55, h.y - hr * 1.5, 5, col2);
    circle(h.x + hr * 0.55, h.y - hr * 1.5, 5, col2);
    circle(h.x, h.y, hr, col, darken(col, 0.4), 3);
    face(h.x, h.y - hr * 0.1, hr * 1.9, t, it.seed);
  }
  function ladybug(it, pp, t) {
    const R = clamp(it.size * 1.6, 18, 36) * Math.max(0.2, pp);
    const x = it.c.x, y = it.c.y;
    const col = it.fixed || "#ff4d4d";
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t / 600 + it.seed * 20) * 0.25);
    circle(0, -R * 0.85, R * 0.5, INK);
    circle(0, 0, R, col, darken(col, 0.45), 3);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -R); ctx.lineTo(0, R); ctx.stroke();
    const S = rng(Math.floor(it.seed * 1e6));
    for (let i = 0; i < 6; i++) {
      const a = S() * TAU, d = R * (0.35 + S() * 0.4);
      circle(Math.cos(a) * d, Math.sin(a) * d, R * 0.16, INK);
    }
    circle(-R * 0.2, -R * 0.95, R * 0.12, "#fff");
    circle(R * 0.2, -R * 0.95, R * 0.12, "#fff");
    ctx.restore();
  }

  /* ---------------- ΚΗΠΟΣ ---------------- */
  function drawGarden(it, pts, p, t) {
    const pp = easeBack(p);
    if (it.kind === "dot") {
      const c1 = C(it), c2 = C2(it);
      const x = it.c.x + Math.sin(t / 900 + it.seed * 9) * 14 * p, y = it.c.y + Math.cos(t / 700 + it.seed * 7) * 8 * p;
      return butterfly(x, y, clamp(it.size * 2, 20, 40) * Math.max(0.2, pp), t, it.seed, c1, c2);
    }
    if (it.kind === "line") return vine(it, pts, p, t);
    const b = it.box, c = it.c, s = Math.min(b.w, b.h), col = C(it), col2 = C2(it);
    if (it.shape === "tri") {
      const vs = it.verts.slice().sort((a, b2) => b2.y - a.y);
      const base = { x: (vs[0].x + vs[1].x) / 2, y: (vs[0].y + vs[1].y) / 2 };
      const top = vs[2];
      if (p > 0) {
        const tw = s * 0.2, th = s * 0.45 * pp;
        ctx.fillStyle = "#9c6644"; ctx.strokeStyle = "#5e3b25"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.rect(base.x - tw / 2, base.y - 6, tw, th + 6); ctx.fill(); ctx.stroke();
      }
      tracePath(pts, true);
      const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      g.addColorStop(0, "#8ce99a"); g.addColorStop(1, "#2f9e44");
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = "#2b8a3e"; ctx.lineJoin = "round"; ctx.stroke();
      if (p > 0) {
        const R = rng(Math.floor(it.seed * 1e6));
        const [A, B, Cc] = it.verts;
        for (let i = 0; i < 7; i++) {
          let u = R(), v = R();
          if (u + v > 1) { u = 1 - u; v = 1 - v; }
          u = 0.12 + u * 0.76; v = 0.12 + v * 0.76;
          if (u + v > 0.9) { const k = 0.9 / (u + v); u *= k; v *= k; }
          const x = A.x + (B.x - A.x) * u + (Cc.x - A.x) * v, y = A.y + (B.y - A.y) * u + (Cc.y - A.y) * v;
          circle(x, y, s * 0.055 * pp, i % 2 ? col : col2, darken(col, 0.4), 2);
          circle(x - s * 0.015, y - s * 0.015, s * 0.015 * pp, "rgba(255,255,255,.7)");
        }
        ctx.save();
        ctx.translate(top.x, top.y);
        ctx.rotate(Math.sin(t / 800) * 0.1);
        starPath(0, 0, s * 0.12 * pp, s * 0.05 * pp, 5, 0);
        ctx.fillStyle = "#ffd43b"; ctx.fill(); ctx.strokeStyle = "#f08c00"; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
      }
      return;
    }
    if (it.shape === "rect") {
      const roofH = Math.min(b.w * 0.5, b.h * 0.8 + 20) * pp;
      if (p > 0) {
        const chx = b.x + b.w * 0.72, chw = b.w * 0.12;
        ctx.fillStyle = "#c9734a"; ctx.strokeStyle = "#6b3a22"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.rect(chx, b.y - roofH * 0.75, chw, roofH * 0.6); ctx.fill(); ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const k = ((t / 2200 + i / 3 + it.seed) % 1);
          circle(chx + chw / 2 + Math.sin(k * 6) * 10, b.y - roofH * 0.8 - k * 120, 8 + k * 16, `rgba(230,230,240,${0.7 * (1 - k)})`);
        }
      }
      body(pts, lighten(col, 0.55), b, 5);
      if (p > 0) {
        poly([{ x: b.x - b.w * 0.1, y: b.y + 2 }, { x: c.x, y: b.y - roofH }, { x: b.x + b.w * 1.1, y: b.y + 2 }], col2, darken(col2, 0.4), 5);
        const dw = b.w * 0.22, dh = b.h * 0.45 * pp;
        ctx.fillStyle = darken(col, 0.25); ctx.strokeStyle = darken(col, 0.5); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.rect(c.x - dw / 2, b.y + b.h - dh, dw, dh); ctx.fill(); ctx.stroke();
        circle(c.x + dw * 0.28, b.y + b.h - dh * 0.45, Math.max(2, dw * 0.07), "#ffd43b");
        const ws = Math.min(b.w * 0.2, b.h * 0.3) * pp;
        for (const fx of [0.24, 0.76]) {
          const wx = b.x + b.w * fx - ws / 2, wy = b.y + b.h * 0.18;
          ctx.fillStyle = "#fff3bf"; ctx.strokeStyle = darken(col, 0.5); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.rect(wx, wy, ws, ws); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(wx + ws / 2, wy); ctx.lineTo(wx + ws / 2, wy + ws); ctx.moveTo(wx, wy + ws / 2); ctx.lineTo(wx + ws, wy + ws / 2); ctx.stroke();
        }
        for (let i = 0; i < 4; i++) flowerSmall(b.x + b.w * (0.08 + i * 0.28), b.y + b.h - 6, 6 * pp, i % 2 ? col2 : "#ff6b9d");
      }
      return;
    }
    if (it.shape === "star") {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(t / 3000);
      ctx.strokeStyle = "rgba(255,190,40,.6)"; ctx.lineWidth = 5; ctx.lineCap = "round";
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, r0 = s * 0.6, r1 = r0 + s * 0.25 * pp;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
      }
      ctx.restore();
      body(pts, "#ffd43b", b, 5);
      if (p > 0) face(c.x, c.y, s * 0.5 * pp, t, it.seed);
      return;
    }
    // λουλούδι
    if (p > 0) {
      const L = Math.max(0, Math.min(H - (b.y + b.h) - 8, b.h * 1.5)) * pp;
      if (L > 10) {
        const sway = Math.sin(t / 900 + it.seed * 5) * 12;
        const x0 = c.x, y0 = b.y + b.h;
        ctx.strokeStyle = "#37b24d"; ctx.lineWidth = clamp(s * 0.07, 5, 14); ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + sway, y0 + L * 0.5, x0 - sway * 0.3, y0 + L); ctx.stroke();
        leaf(x0 + sway * 0.5, y0 + L * 0.45, clamp(s * 0.35, 20, 90), -0.5, "#69db7c");
        leaf(x0 + sway * 0.3, y0 + L * 0.7, clamp(s * 0.3, 18, 80), Math.PI + 0.5, "#51cf66");
      }
      const n = clamp(Math.round(it.len / 60), 6, 14);
      const pl = clamp(s * 0.42, 14, 160) * pp;
      for (let i = 0; i < n; i++) {
        const q = pts[Math.floor((i * pts.length) / n)];
        const a = Math.atan2(q.y - c.y, q.x - c.x) + Math.sin(t / 1200 + i) * 0.04;
        const pc = i % 2 ? lighten(col, 0.25) : col;
        ellipse(q.x + Math.cos(a) * pl * 0.42, q.y + Math.sin(a) * pl * 0.42, pl * 0.55, pl * 0.3, a, pc, darken(col, 0.35), 3);
      }
    }
    body(pts, "#ffd43b", b, 4);
    if (p > 0) {
      ctx.save(); tracePath(pts, true); ctx.clip();
      ctx.fillStyle = "rgba(240,140,0,.45)";
      const gs = clamp(s * 0.12, 8, 30);
      for (let yy = b.y; yy < b.y + b.h; yy += gs) for (let xx = b.x + ((yy / gs) % 2 ? gs / 2 : 0); xx < b.x + b.w; xx += gs) { ctx.beginPath(); ctx.arc(xx, yy, gs * 0.15, 0, TAU); ctx.fill(); }
      ctx.restore();
      if (it.seed > 0.4) face(c.x, c.y, s * 0.7 * pp, t, it.seed);
    }
  }
  function vine(it, pts, p, t) {
    const col = C(it), col2 = C2(it);
    const w = clamp(it.size * 0.7, 4, 16);
    const sm = sampleAlong(pts, 6);
    const n = Math.max(2, Math.ceil(sm.length * clamp(p * 1.2 + 0.15, 0, 1)));
    ctx.strokeStyle = "#2f9e44"; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round";
    tracePath(sm.slice(0, n), false);
    ctx.stroke();
    const leafEvery = 7, ls = clamp(it.size * 2.4, 18, 50);
    for (let i = 3; i < n - 1; i += leafEvery) {
      const q = sm[i], side = (i / leafEvery) % 2 < 1 ? 1 : -1;
      leaf(q.x, q.y, ls * (0.85 + 0.15 * Math.sin(t / 700 + i)), q.a + side * 1.0, i % 2 ? "#69db7c" : "#8ce99a");
    }
    for (let i = 20; i < n - 8; i += 24) flowerSmall(sm[i].x, sm[i].y, clamp(it.size * 0.8, 7, 16), i % 48 < 24 ? col : col2);
    if (p > 0.6) {
      const e = sm[n - 1], k = easeBack((p - 0.6) / 0.4) * clamp(it.size * 1.4, 12, 30);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + t / 4000;
        ellipse(e.x + Math.cos(a) * k, e.y + Math.sin(a) * k, k * 0.75, k * 0.4, a, i % 2 ? col : lighten(col, 0.3), darken(col, 0.35), 2);
      }
      circle(e.x, e.y, k * 0.55, "#ffd43b", "#f08c00", 2);
    }
  }

  /* ---------------- ΘΑΛΑΣΣΑ ---------------- */
  function drawSea(it, pts, p, t) {
    const pp = easeBack(p);
    if (it.kind === "dot") {
      for (let i = 0; i < 4; i++) {
        const k = (t / 2600 + i / 4 + it.seed) % 1;
        const r = clamp(it.size, 8, 22) * (0.6 + i * 0.15) * Math.max(0.2, pp);
        circle(it.c.x + Math.sin(k * 9 + i) * 10, it.c.y - k * 160, r, `rgba(255,255,255,${0.25 * (1 - k)})`, `rgba(255,255,255,${0.9 * (1 - k)})`, 3);
      }
      return;
    }
    if (it.kind === "line") {
      const b = it.box;
      if (b.h > b.w * 1.3) return seaweed(it, pts, p, t);
      return wave(it, pts, p, t);
    }
    const b = it.box, c = it.c, s = Math.min(b.w, b.h), col = C(it), col2 = C2(it);
    if (it.shape === "star") {
      ctx.save();
      ctx.translate(c.x, c.y); ctx.rotate(Math.sin(t / 1500 + it.seed * 4) * 0.08); ctx.translate(-c.x, -c.y);
      body(pts, col, b, 5);
      if (p > 0) {
        ctx.save(); tracePath(pts, true); ctx.clip();
        const R = rng(Math.floor(it.seed * 1e6));
        for (let i = 0; i < 16; i++) circle(b.x + R() * b.w, b.y + R() * b.h, s * 0.025 * pp + 1, lighten(col, 0.6));
        ctx.restore();
        face(c.x, c.y, s * 0.5 * pp, t, it.seed);
      }
      ctx.restore();
      return;
    }
    const dir = it.seed > 0.5 ? 1 : -1;
    ctx.save();
    ctx.translate(Math.sin(t / 900 + it.seed * 6) * 10 * p, Math.sin(t / 650 + it.seed * 3) * 6 * p);
    if (p > 0) {
      const ax = dir > 0 ? b.x + 4 : b.x + b.w - 4, ay = c.y;
      const tl = s * 0.5 * pp, th = s * 0.38 * pp;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(Math.sin(t / 180 + it.seed * 9) * 0.28);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-dir * tl, -th);
      ctx.quadraticCurveTo(-dir * tl * 0.75, 0, -dir * tl, th);
      ctx.closePath();
      ctx.fillStyle = col2; ctx.fill(); ctx.strokeStyle = darken(col2, 0.4); ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.stroke();
      ctx.restore();
      const fy = topAt(pts, c.x, b);
      poly([{ x: c.x - b.w * 0.18, y: fy + 6 }, { x: c.x - dir * b.w * 0.08, y: fy - s * 0.28 * pp }, { x: c.x + b.w * 0.16, y: fy + 6 }], col2, darken(col2, 0.4), 4);
    }
    body(pts, col, b, 5);
    if (p > 0) {
      ctx.save(); tracePath(pts, true); ctx.clip();
      ctx.fillStyle = rgba(lighten(col2, 0.25), 0.75);
      for (let k = 0; k < 3; k++) {
        const x = c.x - dir * b.w * 0.05 - dir * k * b.w * 0.17;
        ctx.fillRect(x - s * 0.04, b.y, s * 0.08 * pp, b.h);
      }
      ctx.restore();
      const ex = c.x + dir * b.w * 0.24, ey = c.y - b.h * 0.12;
      eye(ex, ey, clamp(s * 0.13, 5, 34) * pp, t, it.seed);
      ctx.beginPath();
      ctx.arc(c.x + dir * b.w * 0.36, c.y + b.h * 0.1, s * 0.07 * pp, dir > 0 ? 0.3 * Math.PI : 0.2 * Math.PI, dir > 0 ? 0.8 * Math.PI : 0.7 * Math.PI);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const k = (t / 3000 + i / 3 + it.seed) % 1;
        circle(c.x + dir * (b.w * 0.5 + 10) + Math.sin(k * 8) * 6, c.y - k * 140, 4 + i * 2 + k * 6, null, `rgba(255,255,255,${0.9 * (1 - k)})`, 2);
      }
    }
    ctx.restore();
  }
  function seaweed(it, pts, p, t) {
    const b = it.box, col = it.fixed || "#2f9e44";
    const bottomY = b.y + b.h;
    const moved = pts.map((q) => {
      const k = clamp((bottomY - q.y) / Math.max(1, b.h), 0, 1);
      return { x: q.x + Math.sin(t / 700 + q.y * 0.02 + it.seed * 6) * 16 * k * p, y: q.y };
    });
    ctx.strokeStyle = darken(col, 0.2); ctx.lineWidth = clamp(it.size * 1.4, 8, 30); ctx.lineCap = "round"; ctx.lineJoin = "round";
    tracePath(moved, false); ctx.stroke();
    ctx.strokeStyle = lighten(col, 0.25); ctx.lineWidth = clamp(it.size * 0.6, 3, 12);
    tracePath(moved, false); ctx.stroke();
    if (p > 0) {
      const sm = sampleAlong(moved, 40);
      sm.forEach((q, i) => i % 1 === 0 && leaf(q.x, q.y, clamp(it.size * 2.2, 16, 44) * easeBack(p), q.a + (i % 2 ? 1.1 : -1.1), lighten(col, 0.15)));
    }
  }
  function wave(it, pts, p, t) {
    const col = it.fixed || "#4dabf7";
    const moved = pts.map((q, i) => ({ x: q.x, y: q.y + Math.sin(t / 500 + i * 0.12) * 4 * p }));
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = darken(col, 0.3); ctx.lineWidth = clamp(it.size * 1.8, 12, 40);
    tracePath(moved, false); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = clamp(it.size * 1.2, 8, 28);
    tracePath(moved, false); ctx.stroke();
    if (p > 0) {
      const sm = sampleAlong(moved, 60);
      const r = clamp(it.size * 1.2, 10, 26) * easeBack(p);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 4;
      for (let i = 1; i < sm.length; i++) {
        const q = sm[i];
        const nx = Math.sin(q.a), ny = -Math.cos(q.a);
        const ox = q.x + nx * r * 0.6, oy = q.y + ny * r * 0.6;
        ctx.beginPath(); ctx.arc(ox, oy, r * 0.6, q.a + Math.PI, q.a + Math.PI * 2.1); ctx.stroke();
        circle(ox + nx * r * 0.7, oy + ny * r * 0.7, 3, "#fff");
      }
    }
  }

  /* ---------------- ΔΙΑΣΤΗΜΑ ---------------- */
  function drawSpace(it, pts, p, t) {
    const pp = easeBack(p);
    if (it.kind === "dot") {
      const k = 0.7 + 0.3 * Math.sin(t / 300 + it.seed * 20);
      const s = clamp(it.size * 1.8, 16, 40) * Math.max(0.2, pp) * k;
      const col = it.fixed || "#fff3bf";
      const g = ctx.createRadialGradient(it.c.x, it.c.y, 0, it.c.x, it.c.y, s * 1.6);
      g.addColorStop(0, rgba(col, 0.55)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.fillRect(it.c.x - s * 2, it.c.y - s * 2, s * 4, s * 4);
      sparkle(it.c.x, it.c.y, s, col);
      return;
    }
    if (it.kind === "line") return comet(it, pts, p, t);
    const b = it.box, c = it.c, s = Math.min(b.w, b.h), col = C(it), col2 = C2(it);
    if (it.shape === "tri") {
      const vs = it.verts.slice().sort((a, b2) => a.y - b2.y);
      const apex = vs[0], b1 = vs[1], b2 = vs[2];
      const M = { x: (b1.x + b2.x) / 2, y: (b1.y + b2.y) / 2 };
      let ux = M.x - apex.x, uy = M.y - apex.y;
      const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
      const px = -uy, py = ux;
      const bw = dist(b1, b2) / 2;
      ctx.save();
      ctx.translate(Math.sin(t / 60) * 1.2 * p, 0);
      if (p > 0) {
        const fl = s * 0.7 * pp * (0.8 + 0.2 * Math.sin(t / 50 + it.seed * 9));
        const fw = bw * 0.55;
        const g = ctx.createLinearGradient(M.x, M.y, M.x + ux * fl, M.y + uy * fl);
        g.addColorStop(0, "#fff3bf"); g.addColorStop(0.35, "#ffa94d"); g.addColorStop(1, "rgba(255,60,60,0)");
        ctx.beginPath();
        ctx.moveTo(M.x + px * fw, M.y + py * fw);
        ctx.quadraticCurveTo(M.x + ux * fl * 0.5 + px * fw, M.y + uy * fl * 0.5 + py * fw, M.x + ux * fl, M.y + uy * fl);
        ctx.quadraticCurveTo(M.x + ux * fl * 0.5 - px * fw, M.y + uy * fl * 0.5 - py * fw, M.x - px * fw, M.y - py * fw);
        ctx.closePath();
        ctx.fillStyle = g; ctx.fill();
        for (const bv of [b1, b2]) {
          const ox = bv.x - M.x, oy = bv.y - M.y, ol = Math.hypot(ox, oy) || 1;
          const fx = (ox / ol) * s * 0.22 * pp, fy = (oy / ol) * s * 0.22 * pp;
          poly([{ x: bv.x - ux * s * 0.3, y: bv.y - uy * s * 0.3 }, { x: bv.x + fx + ux * s * 0.12, y: bv.y + fy + uy * s * 0.12 }, { x: bv.x, y: bv.y }], col, darken(col, 0.4), 4);
        }
      }
      body(pts, "#f1f3f5", b, 5);
      ctx.save(); tracePath(pts, true); ctx.clip();
      const sx = apex.x + ux * ul * 0.28, sy = apex.y + uy * ul * 0.28;
      ctx.strokeStyle = col; ctx.lineWidth = s * 0.1;
      ctx.beginPath(); ctx.moveTo(sx - px * s, sy - py * s); ctx.lineTo(sx + px * s, sy + py * s); ctx.stroke();
      ctx.restore();
      if (p > 0) {
        const wx = apex.x + ux * ul * 0.6, wy = apex.y + uy * ul * 0.6;
        circle(wx, wy, s * 0.14 * pp, "#74c0fc", darken(col, 0.3), 5);
        circle(wx - s * 0.04, wy - s * 0.04, s * 0.04 * pp, "rgba(255,255,255,.8)");
      }
      ctx.restore();
      return;
    }
    if (it.shape === "star") {
      const k = 1 + 0.06 * Math.sin(t / 300 + it.seed * 9);
      const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, s * 1.1);
      g.addColorStop(0, "rgba(255,240,150,.55)"); g.addColorStop(1, "rgba(255,240,150,0)");
      ctx.fillStyle = g; ctx.fillRect(c.x - s * 1.2, c.y - s * 1.2, s * 2.4, s * 2.4);
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(k, k); ctx.translate(-c.x, -c.y);
      body(pts, it.fixed || "#ffd43b", b, 5);
      if (p > 0) face(c.x, c.y, s * 0.5 * pp, t, it.seed);
      ctx.restore();
      return;
    }
    if (it.shape === "rect") {
      body(pts, col, b, 5);
      if (p > 0) {
        const n = Math.max(3, Math.round(b.w / 40));
        for (let i = 0; i < n; i++) {
          const on = Math.sin(t / 180 + i * 1.3) > 0;
          circle(b.x + ((i + 0.5) * b.w) / n, b.y + b.h * 0.15, Math.min(10, s * 0.06) * pp, on ? ["#ffe066", "#ff6b6b", "#69db7c"][i % 3] : "#495057");
        }
        ctx.fillStyle = "#a5d8ff"; ctx.strokeStyle = darken(col, 0.4); ctx.lineWidth = 4;
        const ww = b.w * 0.6 * pp, wh = b.h * 0.4 * pp;
        ctx.beginPath(); ctx.rect(c.x - ww / 2, c.y - wh / 2 + b.h * 0.08, ww, wh); ctx.fill(); ctx.stroke();
        face(c.x, c.y + b.h * 0.05, Math.min(ww, wh * 1.8) * 0.9, t, it.seed);
      }
      return;
    }
    // πλανήτης
    const ring = it.seed < 0.6;
    const ra = -0.35;
    if (p > 0 && ring) {
      ctx.beginPath(); ctx.ellipse(c.x, c.y, b.w * 0.85 * pp, b.h * 0.2 * pp, ra, Math.PI, TAU);
      ctx.strokeStyle = rgba(col2, 0.85); ctx.lineWidth = s * 0.07; ctx.stroke();
    }
    const moonA = t / 1600 + it.seed * 6;
    const mx = c.x + Math.cos(moonA) * b.w * 0.85, my = c.y + Math.sin(moonA) * b.h * 0.35;
    if (p > 0 && !ring && Math.sin(moonA) < 0) circle(mx, my, s * 0.1 * pp, "#ced4da", "#868e96", 3);
    tracePath(pts, true);
    const g = ctx.createRadialGradient(c.x - b.w * 0.2, c.y - b.h * 0.2, s * 0.05, c.x, c.y, s * 0.75);
    g.addColorStop(0, lighten(col, 0.5)); g.addColorStop(0.55, col); g.addColorStop(1, darken(col, 0.45));
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = darken(col, 0.5); ctx.stroke();
    if (p > 0) {
      ctx.save(); tracePath(pts, true); ctx.clip();
      const R = rng(Math.floor(it.seed * 1e6));
      for (let i = 0; i < 4; i++) circle(b.x + (0.2 + R() * 0.6) * b.w, b.y + (0.2 + R() * 0.6) * b.h, s * (0.05 + R() * 0.06) * pp, rgba(darken(col, 0.3), 0.5));
      ctx.restore();
      if (it.seed > 0.3) face(c.x, c.y, s * 0.6 * pp, t, it.seed);
    }
    if (p > 0 && ring) {
      ctx.beginPath(); ctx.ellipse(c.x, c.y, b.w * 0.85 * pp, b.h * 0.2 * pp, ra, 0, Math.PI);
      ctx.strokeStyle = col2; ctx.lineWidth = s * 0.07; ctx.stroke();
    }
    if (p > 0 && !ring && Math.sin(moonA) >= 0) circle(mx, my, s * 0.1 * pp, "#ced4da", "#868e96", 3);
  }
  function comet(it, pts, p, t) {
    const col = C(it);
    const sm = sampleAlong(pts, 8);
    const n = sm.length;
    const w = clamp(it.size * 1.6, 10, 36);
    ctx.lineCap = "round";
    for (let i = 1; i < n; i++) {
      const k = i / n;
      ctx.strokeStyle = rgba(mix(col, "#ffffff", k * 0.6), 0.15 + 0.75 * k);
      ctx.lineWidth = w * (0.2 + 0.8 * k);
      ctx.beginPath(); ctx.moveTo(sm[i - 1].x, sm[i - 1].y); ctx.lineTo(sm[i].x, sm[i].y); ctx.stroke();
    }
    const h = sm[n - 1];
    const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, w * 2.2);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.3, rgba(lighten(col, 0.4), 0.8)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, w * 2.2, 0, TAU); ctx.fill();
    if (p > 0) {
      const R = rng(Math.floor(it.seed * 1e6));
      for (let i = 0; i < n; i += 5) {
        const q = sm[i], k = 0.5 + 0.5 * Math.sin(t / 200 + i);
        sparkle(q.x + (R() - 0.5) * w * 3, q.y + (R() - 0.5) * w * 3, (3 + R() * 6) * k * p, "#fff9db");
      }
    }
  }

  /* ---------------- ΚΑΛΕΙΔΟΣΚΟΠΙΟ ---------------- */
  function kColor(it, k) {
    if (it.fixed) return k % 2 ? lighten(it.fixed, 0.3) : it.fixed;
    const base = (it.ci * 47 + state.paletteShift * 60 + it.seed * 40) % 360;
    return hsl((base + k * 14) % 360, 88, 64);
  }
  function drawKaleido(it, pts, p, t, live) {
    const copies = 16;
    const shown = live ? copies : Math.max(1, Math.ceil(clamp(p * 1.4, 0, 1) * copies));
    for (let k = 0; k < shown; k++) {
      const rot = Math.floor(k / 2), mirror = k % 2;
      const col = live ? (it.fixed || "#ffffff") : kColor(it, rot);
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate((rot * TAU) / 8);
      if (mirror) ctx.scale(1, -1);
      ctx.translate(-W / 2, -H / 2);
      if (!pts) {
        const r = clamp(it.size, 6, 20);
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; circle(it.c.x + Math.cos(a) * r, it.c.y + Math.sin(a) * r, r * 0.7, rgba(col, 0.75)); }
        circle(it.c.x, it.c.y, r * 0.6, "#fff");
      } else if (it.kind === "closed") {
        tracePath(pts, true);
        ctx.fillStyle = rgba(col, 0.28); ctx.fill();
        ctx.lineJoin = "round";
        ctx.strokeStyle = rgba(col, 0.35); ctx.lineWidth = it.size * 2.2; ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = it.size * 0.7; ctx.stroke();
      } else {
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        tracePath(pts, false);
        ctx.strokeStyle = rgba(col, 0.3); ctx.lineWidth = it.size * 2.4; ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = it.size * 0.8; ctx.stroke();
        if (!live && p > 0.5) { const e = pts[pts.length - 1]; circle(e.x, e.y, it.size * 0.9, "#fff"); }
      }
      ctx.restore();
    }
  }

  /* ---------------- «Κι άλλη μαγεία»: στολίδια του κόσμου ---------------- */
  const FRONT = { hearts: 1, butterflies: 1, bubbles: 1, fishschool: 1, shooting: 1, sparkles: 1 };
  function drawEnv(e, t) {
    const p = easeBack(clamp((t - e.born) / 800, 0, 1));
    const R = rng(Math.floor(e.seed * 1e6));
    ctx.save();
    switch (e.type) {
      case "sun": {
        const x = W - 150, y = 140, r = 70 * p;
        ctx.translate(x, y); ctx.rotate(t / 4000);
        ctx.strokeStyle = "#ffc23d"; ctx.lineWidth = 8; ctx.lineCap = "round";
        for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25); ctx.lineTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6); ctx.stroke(); }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        circle(x, y, r, "#ffd43b", "#f59f00", 5);
        face(x, y + 5, r * 1.3, t, 0.3);
        break;
      }
      case "grass": {
        const g = ctx.createLinearGradient(0, H - 140, 0, H);
        g.addColorStop(0, "#8ce99a"); g.addColorStop(1, "#40c057");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H - 90 * p - Math.sin(x / 140) * 25 * p);
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#2f9e44"; ctx.lineWidth = 3; ctx.lineCap = "round";
        for (let i = 0; i < 70; i++) {
          const x = R() * W, y = H - R() * 70 * p, h = 14 + R() * 18, sw = Math.sin(t / 600 + x) * 4;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sw, y - h / 2, x + sw * 1.5, y - h * p); ctx.stroke();
        }
        for (let i = 0; i < 9; i++) flowerSmall(R() * W, H - 20 - R() * 50, 7 * p, ["#ff6b9d", "#fff", "#ffd43b", "#c77dff"][i % 4]);
        break;
      }
      case "clouds": {
        for (let i = 0; i < 3; i++) {
          const x = ((R() * W + t / (40 + i * 15)) % (W + 300)) - 200;
          cloud(x, 90 + i * 70 + R() * 30, (60 + R() * 40) * p);
        }
        break;
      }
      case "rainbow": {
        const cols = ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#9775fa"];
        ctx.lineWidth = 18; ctx.globalAlpha = 0.85;
        cols.forEach((c, i) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(260, 380, (230 - i * 18) * p, Math.PI, Math.PI * (1 + p)); ctx.stroke(); });
        ctx.globalAlpha = 1;
        cloud(20, 380, 50 * p); cloud(420, 380, 50 * p);
        break;
      }
      case "hearts": {
        for (let i = 0; i < 14; i++) {
          const k = (t / 9000 + R()) % 1;
          heart(R() * W + Math.sin(t / 900 + i) * 20, H + 40 - k * (H + 80), (12 + R() * 14) * p, rgba(["#ff6b9d", "#ff8787", "#f783ac", "#ffa8a8"][i % 4], 0.8));
        }
        break;
      }
      case "butterflies": {
        const cols = ["#ff6b9d", "#ffd43b", "#74c0fc", "#c77dff"];
        for (let i = 0; i < 4; i++) {
          const a = t / (5000 + i * 900) + R() * TAU;
          butterfly(W / 2 + Math.cos(a) * (W * 0.38) * Math.cos(a * 0.5), H * 0.4 + Math.sin(a * 1.3) * H * 0.25, 22 * p, t, R(), cols[i], cols[(i + 2) % 4]);
        }
        break;
      }
      case "sand": {
        const g = ctx.createLinearGradient(0, H - 120, 0, H);
        g.addColorStop(0, "#ffe8a3"); g.addColorStop(1, "#e9c46a");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H - 70 * p - Math.sin(x / 180) * 20 * p);
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
        for (let i = 0; i < 25; i++) circle(R() * W, H - R() * 45, (3 + R() * 6) * p, ["#d4a373", "#f4a261", "#e5989b", "#fff"][i % 4]);
        for (let i = 0; i < 3; i++) {
          const x = 200 + R() * (W - 400), y = H - 30;
          ctx.save(); ctx.translate(x, y); ctx.scale(p, p);
          ctx.beginPath(); ctx.moveTo(0, 0);
          for (let k = 0; k <= 6; k++) { const a = Math.PI + (k / 6) * Math.PI; ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26); }
          ctx.closePath(); ctx.fillStyle = "#ffc9de"; ctx.fill(); ctx.strokeStyle = "#e64980"; ctx.lineWidth = 2; ctx.stroke();
          ctx.restore();
        }
        break;
      }
      case "seaweed": {
        for (let i = 0; i < 7; i++) {
          const x0 = 60 + R() * (W - 120), h = (180 + R() * 220) * p, col = ["#2f9e44", "#37b24d", "#099268"][i % 3];
          ctx.strokeStyle = col; ctx.lineWidth = 14; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(x0, H);
          for (let k = 1; k <= 10; k++) { const y = H - (h * k) / 10; ctx.lineTo(x0 + Math.sin(t / 800 + k * 0.6 + i) * 12 * (k / 10) * 2, y); }
          ctx.stroke();
        }
        break;
      }
      case "bubbles": {
        for (let i = 0; i < 26; i++) {
          const k = (t / (5000 + R() * 4000) + R()) % 1;
          const r = (4 + R() * 12) * p;
          circle(R() * W + Math.sin(t / 700 + i) * 10, H - k * (H + 40), r, "rgba(255,255,255,.18)", "rgba(255,255,255,.8)", 2);
        }
        break;
      }
      case "fishschool": {
        const cols = ["#ffd43b", "#ff922b", "#f783ac"];
        for (let g = 0; g < 2; g++) {
          const dir = g ? -1 : 1, y0 = 220 + g * 330 + R() * 60, speed = 12 + R() * 10;
          const x0 = dir > 0 ? ((t / speed) % (W + 400)) - 200 : W + 200 - ((t / speed) % (W + 400));
          for (let i = 0; i < 6; i++) smallFish(x0 - dir * (i % 3) * 50, y0 + (i - 3) * 22 + Math.sin(t / 300 + i) * 4, 18 * p, cols[i % 3], dir);
        }
        break;
      }
      case "moon": {
        const x = 170, y = 160, r = 80 * p;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2);
        g.addColorStop(0, "rgba(255,245,200,.35)"); g.addColorStop(1, "rgba(255,245,200,0)");
        ctx.fillStyle = g; ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
        circle(x, y, r, "#fff3bf", "#fab005", 4);
        circle(x + r * 0.35, y - r * 0.3, r * 0.15, "rgba(250,176,5,.25)");
        circle(x - r * 0.4, y + r * 0.35, r * 0.12, "rgba(250,176,5,.25)");
        face(x, y, r * 1.1, t, 0.77);
        break;
      }
      case "stars": {
        for (let i = 0; i < 40; i++) {
          const k = 0.5 + 0.5 * Math.sin(t / 400 + i * 1.7);
          sparkle(R() * W, R() * H, (6 + R() * 10) * k * p, ["#fff9db", "#ffd8a8", "#d0bfff", "#a5d8ff"][i % 4]);
        }
        break;
      }
      case "planetbg": {
        const x = W - 120, y = H - 80, r = 210 * p;
        ctx.beginPath(); ctx.ellipse(x, y, r * 1.7, r * 0.35, -0.3, Math.PI, TAU); ctx.strokeStyle = "rgba(255,200,120,.6)"; ctx.lineWidth = 22; ctx.stroke();
        const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 10, x, y, r);
        g.addColorStop(0, "#ffd8a8"); g.addColorStop(1, "#e8590c");
        circle(x, y, r, g);
        ctx.beginPath(); ctx.ellipse(x, y, r * 1.7, r * 0.35, -0.3, 0, Math.PI); ctx.strokeStyle = "rgba(255,220,160,.9)"; ctx.lineWidth = 22; ctx.stroke();
        break;
      }
      case "shooting": {
        for (let i = 0; i < 2; i++) {
          const k = (t / 3500 + i * 0.5 + e.seed) % 1;
          if (k > 0.5) continue;
          const q = k * 2, x = W * (0.1 + q * 0.9), y = 80 + i * 200 + q * 260;
          const g = ctx.createLinearGradient(x - 220, y - 70, x, y);
          g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(255,255,255,.95)");
          ctx.strokeStyle = g; ctx.lineWidth = 5; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(x - 220, y - 70); ctx.lineTo(x, y); ctx.stroke();
          sparkle(x, y, 14, "#fff");
        }
        break;
      }
      case "mandala": {
        ctx.translate(W / 2, H / 2); ctx.rotate(t / 9000);
        for (let ring = 0; ring < 3; ring++) {
          const n = 8 + ring * 8, rr = (60 + ring * 55) * p;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU;
            ellipse(Math.cos(a) * rr, Math.sin(a) * rr, 26 - ring * 5, 11 - ring * 2, a, rgba(hsl((i * 360) / n + ring * 40, 90, 65), 0.8));
          }
        }
        circle(0, 0, 36 * p, "#ffe066", "#fff", 4);
        break;
      }
      case "rings": {
        ctx.translate(W / 2, H / 2);
        for (let i = 0; i < 4; i++) {
          ctx.save(); ctx.rotate((i % 2 ? -1 : 1) * t / (6000 + i * 2000));
          const r = (240 + i * 110) * p, n = 24 + i * 12;
          for (let k = 0; k < n; k++) { const a = (k / n) * TAU; circle(Math.cos(a) * r, Math.sin(a) * r, 4 + (k % 3), rgba(hsl((k * 360) / n + i * 50, 90, 70), 0.85)); }
          ctx.restore();
        }
        break;
      }
      case "sparkles": {
        for (let i = 0; i < 40; i++) {
          const k = 0.5 + 0.5 * Math.sin(t / 300 + i * 2.1);
          sparkle(R() * W, R() * H, (4 + R() * 9) * k * p, hsl(R() * 360, 90, 80));
        }
        break;
      }
    }
    ctx.restore();
  }
  function moreMagic() {
    const th = THEMES[state.theme];
    const have = new Set(state.items.filter((i) => i.kind === "env" && i.theme === state.theme).map((i) => i.type));
    const next = th.env.find((e) => !have.has(e));
    if (!next) {
      // όλα τα στολίδια υπάρχουν: «ξανανακάτεψε» τα χρώματα και χορεψε
      state.paletteShift++;
      for (const it of state.items) if (it.kind !== "env") it.born = performance.now() - 300;
      MZ.toast("🎉 Όλη η μαγεία είναι εδώ! Ξαναχορεύουν όλα!");
      MZ.pling(4);
      return;
    }
    state.items.push({ kind: "env", theme: state.theme, type: next, seed: Math.random(), born: performance.now() });
    MZ.pling(3);
  }

  /* ---------------- κύριος βρόχος ---------------- */
  function morph(it, m) {
    if (m >= 1 || !it.raw) return it.pts;
    const e = easeBack(m);
    const out = new Array(it.pts.length);
    for (let i = 0; i < it.pts.length; i++) {
      const a = it.raw[i] || it.pts[i], b = it.pts[i];
      out[i] = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
    }
    return out;
  }
  function drawItem(it, t) {
    const age = t - it.born;
    const m = clamp(age / 450, 0, 1);
    const p = clamp((age - 280) / 700, 0, 1);
    const pts = it.kind === "dot" ? null : morph(it, m);
    ctx.save();
    const th = THEMES[state.theme];
    if (th.draw) th.draw(it, pts, p, t);
    else switch (state.theme) {
      case "creatures": drawCreatures(it, pts, p, t); break;
      case "garden": drawGarden(it, pts, p, t); break;
      case "sea": drawSea(it, pts, p, t); break;
      case "space": drawSpace(it, pts, p, t); break;
      default: drawKaleido(it, pts, p, t, false);
    }
    ctx.restore();
  }
  function drawLive() {
    const L = state.live;
    if (!L || L.pts.length < 1) return;
    const col = L.color;
    if (THEMES[state.theme].drawLive) { THEMES[state.theme].drawLive(L); return; }
    if (state.theme === "kaleido") {
      drawKaleido({ kind: "line", size: L.size, fixed: col }, L.pts.length > 1 ? L.pts : null, 1, 0, true);
      return;
    }
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = rgba(col, 0.35); ctx.lineWidth = L.size + 8;
    tracePath(L.pts.length > 1 ? L.pts : [L.pts[0], L.pts[0]], false); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = L.size;
    ctx.stroke();
    ctx.restore();
  }
  function drawParticles() {
    const ps = state.particles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const q = ps[i];
      q.x += q.vx; q.y += q.vy; q.vy += 0.12; q.life -= 0.025;
      if (q.life <= 0) { ps.splice(i, 1); continue; }
      ctx.globalAlpha = q.life;
      sparkle(q.x, q.y, q.r * 1.6, q.col);
    }
    ctx.globalAlpha = 1;
  }
  function frame() {
    requestAnimationFrame(frame);
    if (!state.active || document.hidden) return;
    const t = performance.now();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (MZ.morph && MZ.morph.active()) {
      MZ.morph.draw(ctx, t);
      drawParticles();
      return;
    }
    drawBg(t);
    if (MZ.morph) MZ.morph.drawGuide(ctx, t);
    const env = state.items.filter((i) => i.kind === "env" && i.theme === state.theme);
    env.filter((e) => !FRONT[e.type]).forEach((e) => drawEnv(e, t));
    for (const it of state.items) if (it.kind !== "env") drawItem(it, t);
    env.filter((e) => FRONT[e.type]).forEach((e) => drawEnv(e, t));
    drawParticles();
    drawLive();
  }

  /* ---------------- εισαγωγή ---------------- */
  function liveColor() {
    if (state.color) return state.color;
    if (state.theme === "kaleido") return "#ffffff";
    const p = pal();
    return p[(state.ci + state.paletteShift) % p.length];
  }
  function onDown(e) {
    if (e.button !== undefined && e.button > 0) return;
    if (MZ.morph && MZ.morph.active()) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* παλιοί browsers */ }
    const q = MZ.canvasPoint(canvas, e);
    state.live = { pts: [q], color: liveColor(), size: state.size, id: e.pointerId };
    state.pointer = q;
    hideHint();
  }
  function onMove(e) {
    const q = MZ.canvasPoint(canvas, e);
    state.pointer = q;
    const L = state.live;
    if (!L || L.id !== e.pointerId) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) {
      const r = MZ.canvasPoint(canvas, ev);
      const last = L.pts[L.pts.length - 1];
      if (dist(r, last) >= 2.5) L.pts.push(r);
    }
  }
  function onUp(e) {
    const L = state.live;
    if (!L || L.id !== e.pointerId) return;
    state.live = null;
    addItem(L.pts);
  }

  let hintTimer = 0;
  function showHint(text, ms) {
    const h = MZ.$("#magicHint");
    h.textContent = text;
    h.classList.remove("is-gone");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(hideHint, ms || 5000);
  }
  function hideHint() { MZ.$("#magicHint").classList.add("is-gone"); }

  const SWATCHES = [null, "#ff4d4d", "#ff922b", "#ffd43b", "#51cf66", "#339af0", "#845ef7", "#f06595", "#8d5a3b", "#ffffff", "#212529"];

  function init() {
    canvas = MZ.$("#magicCanvas");
    ctx = canvas.getContext("2d");
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    const box = MZ.$("#magicColors");
    SWATCHES.forEach((c, i) => {
      const b = document.createElement("button");
      b.className = "swatch" + (c ? "" : " swatch--rainbow") + (i === 0 ? " is-on" : "");
      if (c) b.style.background = c;
      b.title = c ? "Χρώμα" : "Μαγικά χρώματα (αυτόματα)";
      b.addEventListener("click", () => {
        state.color = c;
        box.querySelectorAll(".swatch").forEach((s) => s.classList.toggle("is-on", s === b));
      });
      box.appendChild(b);
    });
    MZ.$$("#magicSizes .size").forEach((b) =>
      b.addEventListener("click", () => {
        state.size = +b.dataset.size;
        MZ.$$("#magicSizes .size").forEach((s) => s.classList.toggle("is-on", s === b));
      })
    );
    const worlds = MZ.$("#worlds");
    worlds.innerHTML = "";
    for (const key of ORDER) {
      if (key === "pencil") continue; // το «Σκέτο μολύβι» έχει δικό του κουμπί δεξιά
      const th = THEMES[key];
      const b = document.createElement("button");
      b.className = "world" + (key === state.theme ? " is-on" : "");
      b.dataset.theme = key;
      b.innerHTML = "<span>" + th.emoji + "</span>" + th.name;
      b.addEventListener("click", () => setTheme(key));
      worlds.appendChild(b);
    }
    // κουμπί-μενού: ανοίγει προς τα κάτω
    const menuBtn = MZ.$("#worldsBtn");
    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      worlds.hidden = !worlds.hidden;
      menuBtn.classList.toggle("is-open", !worlds.hidden);
      if (!worlds.hidden) hideHint();
    });
    document.addEventListener("click", (e) => {
      if (!worlds.hidden && !worlds.contains(e.target)) { worlds.hidden = true; menuBtn.classList.remove("is-open"); }
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { worlds.hidden = true; menuBtn.classList.remove("is-open"); } });
    // «Σκέτο μολύβι» δεξιά: πατάς μία φορά → μολύβι, ξανά → πίσω στον κόσμο που ήσουν
    MZ.$("#pencilBtn").addEventListener("click", () => {
      if (state.theme === "pencil") setTheme(state.lastWorld || "creatures");
      else setTheme("pencil");
    });
    updateTopbar();
    MZ.$("#btnMoreMagic").addEventListener("click", moreMagic);
    MZ.$("#btnRecolor").addEventListener("click", () => {
      state.paletteShift++;
      for (const it of state.items) if (it.kind !== "env") it.ci = Math.floor(Math.random() * 20);
      MZ.pling(2);
    });
    MZ.$("#btnUndo").addEventListener("click", () => {
      // αμέσως μετά από «Από την αρχή», το «Πίσω» φέρνει πίσω όλη τη ζωγραφιά
      if (!state.items.length && state.backup) {
        state.items = state.backup;
        state.backup = null;
        MZ.toast("↶ Η ζωγραφιά γύρισε πίσω!");
        return;
      }
      for (let i = state.items.length - 1; i >= 0; i--) {
        const it = state.items[i];
        if (it.kind !== "env" || it.theme === state.theme) {
          state.items.splice(i, 1);
          if (it.group != null) state.items = state.items.filter((o) => o.group !== it.group);
          break;
        }
      }
    });
    MZ.$("#btnClear").addEventListener("click", resetAll);
    MZ.$("#mReset").addEventListener("click", resetAll);
    MZ.$("#btnMagicSave").addEventListener("click", () => {
      if (!state.items.length) return MZ.toast("Ζωγράφισε πρώτα κάτι! ✏️");
      MZ.gallery.add(canvas, "✨ " + THEMES[state.theme].name);
    });
    const snd = MZ.$("#btnSound");
    const paintSound = () => (snd.textContent = MZ.soundOn ? "🔊" : "🔇");
    paintSound();
    snd.addEventListener("click", () => {
      MZ.soundOn = !MZ.soundOn;
      localStorage.setItem("mz-sound", MZ.soundOn ? "on" : "off");
      paintSound();
      MZ.pling(2);
    });
    requestAnimationFrame(frame);
  }

  /* 🔄 Από την αρχή: σβήνει ΑΜΕΣΩΣ τα πάντα (γραμμές, στολίδια, οδηγό,
     μεταμόρφωση) — χωρίς ερωτήσεις. Το «↶ Πίσω» αμέσως μετά τα φέρνει πίσω. */
  function resetAll() {
    if (state.items.length) state.backup = state.items;
    state.items = [];
    state.live = null;
    state.particles = [];
    state.paletteShift = 0;
    if (MZ.morph) MZ.morph.reset();
    showHint("🔄 Καθαρό χαρτί! Ζωγράφισε ό,τι θέλεις ✏️  (Άλλαξες γνώμη; Πάτα «↶ Πίσω»)", 4000);
    MZ.pling(2);
  }

  function updateTopbar() {
    const pencil = state.theme === "pencil";
    const shown = pencil ? THEMES[state.lastWorld || "creatures"] : THEMES[state.theme];
    MZ.$("#worldNow").textContent = shown.emoji + " " + shown.name;
    MZ.$("#worldsBtn").classList.toggle("is-dim", pencil);
    MZ.$("#pencilBtn").classList.toggle("is-on", pencil);
    MZ.$("#pencilBtn").textContent = pencil ? "✏️ Σκέτο μολύβι ✓" : "✏️ Σκέτο μολύβι";
    MZ.$("#pencilTools").hidden = !pencil;
  }

  function setTheme(key, quiet) {
    if (!THEMES[key]) return;
    if (key !== "pencil") state.lastWorld = key;
    state.theme = key;
    MZ.$$("#worlds .world").forEach((s) => s.classList.toggle("is-on", s.dataset.theme === key));
    MZ.$("#worlds").hidden = true;
    MZ.$("#worldsBtn").classList.remove("is-open");
    updateTopbar();
    const now = performance.now();
    for (const it of state.items) if (it.kind !== "env") it.born = now - 250 - Math.random() * 150;
    if (!quiet) { showHint(THEMES[key].hint, 6000); MZ.pling(3); }
  }

  /* Νέοι κόσμοι από άλλα αρχεία (worlds.js). */
  const ORDER = ["creatures", "garden", "sea", "space", "kaleido"];
  function registerWorld(key, def, first) {
    THEMES[key] = def;
    if (first) ORDER.unshift(key); else ORDER.push(key);
  }

  MZ.magic = {
    init,
    setTheme,
    showHint,
    reset: resetAll,
    registerWorld,
    canvas: () => canvas,
    kit: {
      W, H, TAU, INK, clamp, mix, lighten, darken, rgba, hsl, rng, easeBack, easeOut,
      dist, pathLen, bbox, centroid, resample, smooth, sampleAlong, topAt,
      ctx: () => ctx, state, C, C2, pal,
      tracePath, body, circle, ellipse, poly, eye, face, starPath, heart, flowerSmall, leaf, cloud,
      butterfly, smallFish, sparkle, burst,
      drawCreatures, drawGarden, drawSea, drawSpace, drawKaleido, ladybug, caterpillar, vine,
    },
    setActive(v) { state.active = v; },
    // για δοκιμές
    _analyse: analyse,
    _state: state,
    _addItem: addItem,
  };
})();
