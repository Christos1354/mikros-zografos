/* =====================================================================
   Μάθε πορτραίτο
   Από μια φωτογραφία προσώπου φτιάχνει σκίτσο και διδάσκει βήμα-βήμα:
   1) το αυγό του κεφαλιού, 2) οι αναλογίες (μάτια στη μέση, 5 μάτια
   πλάτος, μύτη, στόμα, αυτιά), 3) οι γραμμές, 4) φως-σκιά σε 3 τόνους,
   5) τελικό σκίτσο. Πλέγμα για αντιγραφή σε χαρτί, εκτύπωση, και
   «ζωγράφισε από πάνω» για εξάσκηση με το δάχτυλο.
   ===================================================================== */
(function () {
  const TAU = Math.PI * 2;
  const S = {
    photo: null, w: 0, h: 0, L: null, rgb: null,
    cache: {}, step: 1, eyes: null, mode: null, tmpEye: null,
    guides: true, grid: false, hide: false, style: "pencil",
    strokes: [], live: null,
  };
  let canvas, ctx;

  const TIPS = {
    1: "🥚 Το κεφάλι μοιάζει με <b>αυγό</b>: πιο φαρδύ πάνω, πιο στενό στο πηγούνι. Ζωγράφισε πρώτα το αυγό απαλά και μια κάθετη γραμμή στη μέση.<br><b>Μυστικό:</b> τα μάτια είναι στη <b>μέση</b> του κεφαλιού — όχι ψηλά!",
    2: "📏 Ανάμεσα στα μάτια <b>χωράει ένα ακόμη μάτι</b>. Όλο το πρόσωπο έχει πλάτος περίπου <b>5 μάτια</b>.<br>Η μύτη τελειώνει περίπου στη μέση ανάμεσα σε μάτια και πηγούνι. Οι άκρες του στόματος είναι κάτω από τις κόρες. Τα αυτιά είναι ανάμεσα στα φρύδια και στη μύτη.",
    3: "✏️ Τώρα οι <b>γραμμές</b>: σχήμα των ματιών, μύτη, στόμα, μαλλιά, περίγραμμα. Πάτα <b>απαλά</b> το μολύβι — στην αρχή όλα σβήνονται!",
    4: "🌗 Μισόκλεισε τα μάτια σου 😑 — βλέπεις μόνο <b>3 χρώματα</b>: ανοιχτό, μεσαίο, σκούρο. Σκίασε πρώτα τα <b>σκούρα</b>, μετά τα <b>μεσαία</b>. Τα ανοιχτά μένουν άσπρο χαρτί!",
    5: "🎨 Το <b>τελικό σκίτσο</b>. Πρόσεξε πού σκουραίνει: κάτω από τη μύτη, κάτω από το πηγούνι, στα μαλλιά. Πρώτα τα μεγάλα σχήματα, στο τέλος οι λεπτομέρειες!",
  };
  const ALPHA_FOR_STEP = { 1: 60, 2: 55, 3: 25, 4: 15, 5: 0 };

  /* ---------- στρώματα (με cache) ---------- */
  function grayCanvas(arr, grain) {
    const c = document.createElement("canvas");
    c.width = S.w; c.height = S.h;
    const x = c.getContext("2d");
    const img = x.createImageData(S.w, S.h);
    const d = img.data;
    for (let i = 0, j = 0; i < arr.length; i++, j += 4) {
      const v = arr[i] + (grain ? (Math.random() - 0.5) * grain : 0);
      d[j] = d[j + 1] = d[j + 2] = v; d[j + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c;
  }
  function detail() { return +MZ.$("#pDetail").value / 100; }
  function getOutline() {
    const key = "ol" + detail();
    if (!S.cache[key]) S.cache[key] = MZ.imaging.outline(S.L, S.w, S.h, detail());
    return S.cache[key];
  }
  function layer(step) {
    const key = "L" + step + "|" + (step === 5 ? S.style : "") + "|" + detail();
    if (S.cache[key]) return S.cache[key];
    const n = S.L.length;
    const ol = getOutline();
    let c = null;
    if (step === 3) {
      c = grayCanvas(ol, 0);
    } else if (step === 4) {
      const t = S.cache.tones || (S.cache.tones = MZ.imaging.tones(S.L, S.w, S.h));
      const vals = [92, 172, 252];
      const arr = new Float32Array(n);
      for (let i = 0; i < n; i++) arr[i] = vals[t[i]] * (0.55 + 0.45 * (ol[i] / 255));
      c = grayCanvas(arr, 6);
    } else if (step === 5) {
      const dt = detail();
      if (S.style === "charcoal") {
        const pv = MZ.imaging.pencil(S.L, S.w, S.h, 2.4 + dt);
        const arr = new Float32Array(n);
        for (let i = 0; i < n; i++) arr[i] = Math.min(255 * Math.pow(pv[i] / 255, 1.7), 255 - (255 - ol[i]) * 0.8);
        c = grayCanvas(arr, 14);
      } else {
        const pv = MZ.imaging.pencil(S.L, S.w, S.h, 1.3 + dt * 0.8);
        const arr = new Float32Array(n);
        for (let i = 0; i < n; i++) arr[i] = Math.min(pv[i], 255 - (255 - ol[i]) * 0.5);
        if (S.style === "color") {
          c = document.createElement("canvas");
          c.width = S.w; c.height = S.h;
          const x = c.getContext("2d");
          const img = x.createImageData(S.w, S.h);
          const d = img.data, src = S.rgb;
          for (let i = 0, j = 0; i < n; i++, j += 4) {
            let r = src[j], g = src[j + 1], b = src[j + 2];
            const l = 0.299 * r + 0.587 * g + 0.114 * b;
            r = l + (r - l) * 1.5; g = l + (g - l) * 1.5; b = l + (b - l) * 1.5;
            const k = arr[i] / 255, grain = (Math.random() - 0.5) * 10;
            d[j] = k * (255 - (255 - r) * 0.7) + grain;
            d[j + 1] = k * (255 - (255 - g) * 0.7) + grain;
            d[j + 2] = k * (255 - (255 - b) * 0.7) + grain;
            d[j + 3] = 255;
          }
          x.putImageData(img, 0, 0);
        } else {
          c = grayCanvas(arr, 9);
        }
      }
    }
    S.cache[key] = c;
    return c;
  }

  /* ---------- γραμμές βοήθειας (αναλογίες προσώπου) ---------- */
  function guides(x, step) {
    const [A, B] = S.eyes;
    const d = Math.hypot(B.x - A.x, B.y - A.y);
    const E = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const lw = Math.max(2, S.w / 330);
    const fs = Math.max(13, Math.round(d * 0.15));
    x.save();
    x.translate(E.x, E.y);
    x.rotate(Math.atan2(B.y - A.y, B.x - A.x));
    x.lineCap = "round";
    const line = (y, x0, x1, col, label) => {
      x.strokeStyle = col; x.lineWidth = lw; x.setLineDash([d * 0.07, d * 0.05]);
      x.beginPath(); x.moveTo(x0, y); x.lineTo(x1, y); x.stroke();
      x.setLineDash([]);
      if (label) {
        x.font = `700 ${fs}px "Avenir Next", system-ui, sans-serif`;
        x.textBaseline = "middle";
        const tw = x.measureText(label).width;
        x.fillStyle = "rgba(255,255,255,.88)";
        x.fillRect(x1 + 6, y - fs * 0.7, tw + 12, fs * 1.4);
        x.fillStyle = col;
        x.fillText(label, x1 + 12, y);
      }
    };
    // αυγό
    x.strokeStyle = "#7b5cff"; x.lineWidth = lw * 1.4; x.setLineDash([]);
    x.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * TAU, s = Math.sin(a);
      const rx = 1.1 * d * (1 - 0.14 * Math.max(0, s));
      const px = Math.cos(a) * rx, py = s * (s < 0 ? 1.9 * d : 1.8 * d);
      i ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.stroke();
    // κάθετη μέση
    x.strokeStyle = "#339af0"; x.lineWidth = lw; x.setLineDash([d * 0.07, d * 0.05]);
    x.beginPath(); x.moveTo(0, -1.95 * d); x.lineTo(0, 1.85 * d); x.stroke();
    x.setLineDash([]);
    line(0, -1.15 * d, 1.15 * d, "#f03e3e", step === 1 ? "μάτια = μέση!" : "μάτια");
    if (step >= 2) {
      line(-0.35 * d, -0.9 * d, 0.9 * d, "#f59f00", "φρύδια");
      line(0.85 * d, -0.5 * d, 0.5 * d, "#2f9e44", "μύτη");
      line(1.2 * d, -0.65 * d, 0.65 * d, "#f76707", "στόμα");
      line(1.8 * d, -0.3 * d, 0.3 * d, "#845ef7", "πηγούνι");
      // 5 μάτια πλάτος
      x.strokeStyle = "#f03e3e"; x.lineWidth = lw;
      for (const t of [-1.1, -0.72, -0.28, 0.28, 0.72, 1.1]) {
        x.beginPath(); x.moveTo(t * d, -0.1 * d); x.lineTo(t * d, 0.1 * d); x.stroke();
      }
      x.setLineDash([d * 0.04, d * 0.04]);
      for (const sx of [-0.5, 0, 0.5]) {
        x.strokeStyle = sx === 0 ? "rgba(240,62,62,.55)" : "#f03e3e";
        x.beginPath(); x.ellipse(sx * d, 0, 0.21 * d, 0.09 * d, 0, 0, TAU); x.stroke();
      }
      // μύτη
      x.strokeStyle = "#2f9e44";
      x.beginPath(); x.moveTo(-0.08 * d, 0.05 * d); x.lineTo(-0.25 * d, 0.85 * d); x.moveTo(0.08 * d, 0.05 * d); x.lineTo(0.25 * d, 0.85 * d); x.stroke();
      // στόμα: άκρες κάτω από τις κόρες
      x.strokeStyle = "#f76707";
      x.beginPath(); x.moveTo(-0.5 * d, 0.1 * d); x.lineTo(-0.5 * d, 1.25 * d); x.moveTo(0.5 * d, 0.1 * d); x.lineTo(0.5 * d, 1.25 * d); x.stroke();
      // αυτιά
      x.strokeStyle = "#1098ad";
      for (const side of [-1, 1]) {
        x.beginPath(); x.ellipse(side * 1.12 * d, 0.25 * d, 0.16 * d, 0.6 * d, 0, 0, TAU); x.stroke();
      }
      x.setLineDash([]);
    }
    x.restore();
    for (const p of S.eyes) {
      x.beginPath(); x.arc(p.x, p.y, Math.max(4, d * 0.04), 0, TAU);
      x.fillStyle = "#f03e3e"; x.fill();
    }
  }
  function grid(x) {
    const cell = Math.min(S.w, S.h) / 6;
    x.save();
    x.strokeStyle = "rgba(51,154,240,.75)";
    x.lineWidth = Math.max(1.5, S.w / 600);
    x.font = `700 ${Math.max(12, Math.round(cell * 0.16))}px system-ui, sans-serif`;
    x.fillStyle = "rgba(51,154,240,.95)";
    x.textBaseline = "top";
    let i = 0;
    for (let gx = 0; gx <= S.w + 1; gx += cell, i++) {
      x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, S.h); x.stroke();
      if (gx < S.w - 5) x.fillText(String.fromCharCode(65 + i), gx + 5, 4);
    }
    i = 1;
    for (let gy = 0; gy <= S.h + 1; gy += cell, i++) {
      x.beginPath(); x.moveTo(0, gy); x.lineTo(S.w, gy); x.stroke();
      if (gy < S.h - 5) x.fillText(String(i), 4, gy + 4 + (i === 1 ? 16 : 0));
    }
    x.restore();
  }

  /* ---------- σύνθεση ---------- */
  function compose(x) {
    x.save();
    x.globalCompositeOperation = "source-over";
    x.fillStyle = "#fffdf8";
    x.fillRect(0, 0, S.w, S.h);
    if (!S.hide) {
      const a = +MZ.$("#pPhotoAlpha").value / 100;
      if (a > 0) {
        x.globalAlpha = a;
        x.drawImage(S.photo, 0, 0);
        x.globalAlpha = 1;
      }
      const l = S.step >= 3 ? layer(S.step) : null;
      if (l) {
        x.globalCompositeOperation = "multiply";
        x.drawImage(l, 0, 0);
        x.globalCompositeOperation = "source-over";
      }
    }
    if (S.guides && S.eyes && S.step <= 3) guides(x, S.step);
    if (S.grid) grid(x);
    const lw = Math.max(2.5, S.w / 320);
    x.lineCap = "round"; x.lineJoin = "round";
    for (const st of S.strokes.concat(S.live ? [S.live] : [])) {
      x.strokeStyle = "#2b2b33"; x.lineWidth = lw;
      x.beginPath();
      st.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)));
      if (st.length === 1) x.lineTo(st[0].x + 0.1, st[0].y);
      x.stroke();
    }
    if (S.tmpEye) {
      x.beginPath(); x.arc(S.tmpEye.x, S.tmpEye.y, Math.max(6, S.w / 120), 0, TAU);
      x.fillStyle = "#f03e3e"; x.fill();
    }
    x.restore();
  }
  function draw() {
    if (!S.photo) return;
    compose(ctx);
  }

  function renderTip() {
    let html = TIPS[S.step];
    if (S.step <= 2 && !S.eyes) html += "<br>👉 Πάτησε <b>«👀 Δείξε τα μάτια»</b> για να βάλω τις γραμμές βοήθειας.";
    MZ.$("#pTip").innerHTML = html;
    MZ.$$("#pSteps li").forEach((li) => {
      const n = +li.dataset.step;
      li.classList.toggle("is-on", n === S.step);
      li.classList.toggle("is-done", n < S.step);
    });
  }
  function setStep(n) {
    S.step = n;
    MZ.$("#pPhotoAlpha").value = ALPHA_FOR_STEP[n];
    renderTip();
    if (n >= 3) {
      MZ.$("#pHint").hidden = false;
      MZ.$("#pHint").textContent = "Φτιάχνω το σκίτσο… ✏️";
      setTimeout(() => { draw(); if (S.mode !== "eyes1" && S.mode !== "eyes2") MZ.$("#pHint").hidden = true; }, 30);
    } else draw();
  }

  /* ---------- μάτια ---------- */
  function hint(text) {
    const h = MZ.$("#pHint");
    h.hidden = !text;
    h.textContent = text || "";
  }
  function askEyes() {
    S.mode = "eyes1";
    S.tmpEye = null;
    MZ.$("#pEyes").classList.add("is-on");
    MZ.$("#pTrace").classList.remove("is-on");
    hint("👀 Πάτησε πάνω στο ένα μάτι…");
    draw();
  }
  async function tryDetect() {
    if (!("FaceDetector" in window)) return false;
    try {
      const fd = new window.FaceDetector({ fastMode: false, maxDetectedFaces: 1 });
      const faces = await fd.detect(S.photo);
      const lm = faces[0] && faces[0].landmarks && faces[0].landmarks.filter((l) => l.type === "eye");
      if (lm && lm.length >= 2) {
        const pts = lm.slice(0, 2).map((l) => {
          const ls = l.locations;
          return { x: ls.reduce((s, q) => s + q.x, 0) / ls.length, y: ls.reduce((s, q) => s + q.y, 0) / ls.length };
        }).sort((a, b) => a.x - b.x);
        S.eyes = pts;
        return true;
      }
    } catch (e) { /* δεν υποστηρίζεται */ }
    return false;
  }

  /* ---------- δείκτης ---------- */
  function onDown(e) {
    if (!S.photo) return;
    const q = MZ.canvasPoint(canvas, e);
    if (S.mode === "eyes1") {
      S.tmpEye = q; S.mode = "eyes2";
      hint("👀 Ωραία! Τώρα πάτησε στο άλλο μάτι…");
      draw();
      return;
    }
    if (S.mode === "eyes2") {
      const a = S.tmpEye;
      if (Math.hypot(q.x - a.x, q.y - a.y) < S.w / 60) return;
      S.eyes = [a, q].sort((p1, p2) => p1.x - p2.x);
      S.tmpEye = null; S.mode = null;
      MZ.$("#pEyes").classList.remove("is-on");
      hint("");
      MZ.pling(3);
      if (S.step > 2) setStep(1); else { renderTip(); draw(); }
      return;
    }
    if (S.mode === "trace") {
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* παλιοί browsers */ }
      S.live = [q];
      draw();
    }
  }
  function onMove(e) {
    if (!S.live) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) S.live.push(MZ.canvasPoint(canvas, ev));
    draw();
  }
  function onUp() {
    if (!S.live) return;
    S.strokes.push(S.live);
    S.live = null;
    draw();
  }

  /* ---------- εκτύπωση ---------- */
  function printIt() {
    const c = document.createElement("canvas");
    c.width = S.w; c.height = S.h;
    compose(c.getContext("2d"));
    const url = c.toDataURL("image/png");
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(f);
    const doc = f.contentWindow.document;
    doc.open();
    doc.write('<!doctype html><html><head><title>Πορτραίτο</title><style>@page{margin:12mm}body{margin:0;text-align:center}img{max-width:100%;max-height:96vh}</style></head><body><img src="' + url + '"></body></html>');
    doc.close();
    f.contentWindow.onafterprint = () => setTimeout(() => f.remove(), 500);
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); }, 300);
  }
  function composed() {
    const c = document.createElement("canvas");
    c.width = S.w; c.height = S.h;
    compose(c.getContext("2d"));
    return c;
  }

  /* ---------- φόρτωμα ---------- */
  async function setPhoto(src) {
    const c = MZ.copyCanvas(src, 1000);
    S.photo = c;
    S.w = c.width; S.h = c.height;
    const img = c.getContext("2d").getImageData(0, 0, S.w, S.h);
    S.rgb = img.data;
    // απαλό θόλωμα: ο θόρυβος της κάμερας να μη γίνεται «μουτζούρες» στο μολύβι
    S.L = MZ.imaging.blur(MZ.imaging.grayLevels(img), S.w, S.h, Math.max(0.8, Math.max(S.w, S.h) / 800));
    S.cache = {};
    S.eyes = null; S.strokes = []; S.live = null; S.hide = false;
    MZ.$("#pHide").classList.remove("is-on");
    canvas.width = S.w; canvas.height = S.h;
    canvas.classList.remove("is-blank");
    MZ.$("#pEmpty").hidden = true;
    MZ.$("#pControls").hidden = false;
    MZ.$("#pFoot").hidden = false;
    setStep(1);
    if (await tryDetect()) { hint(""); renderTip(); draw(); MZ.toast("Βρήκα τα μάτια! 👀"); }
    else askEyes();
  }
  async function load(file) {
    try { setPhoto(await MZ.loadImageFile(file, 1400)); }
    catch (e) { MZ.toast("Δεν μπόρεσα να ανοίξω αυτό το αρχείο 😕"); }
  }

  function init() {
    canvas = MZ.$("#pCanvas");
    ctx = canvas.getContext("2d");
    canvas.classList.add("is-blank");
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    MZ.$$("#pSteps li").forEach((li) => li.addEventListener("click", () => S.photo && setStep(+li.dataset.step)));
    MZ.$("#pEyes").addEventListener("click", () => S.photo && askEyes());
    MZ.$("#pGuides").addEventListener("click", (e) => { S.guides = !S.guides; e.currentTarget.classList.toggle("is-on", S.guides); draw(); });
    MZ.$("#pGrid").addEventListener("click", (e) => { S.grid = !S.grid; e.currentTarget.classList.toggle("is-on", S.grid); draw(); });
    MZ.$("#pHide").addEventListener("click", (e) => { S.hide = !S.hide; e.currentTarget.classList.toggle("is-on", S.hide); draw(); });
    MZ.$("#pTrace").addEventListener("click", (e) => {
      const on = S.mode !== "trace";
      S.mode = on ? "trace" : null;
      S.tmpEye = null;
      MZ.$("#pEyes").classList.remove("is-on");
      e.currentTarget.classList.toggle("is-on", on);
      hint(on ? "✍️ Ζωγράφισε με το δάχτυλο ή το ποντίκι πάνω στο σκίτσο!" : "");
      if (on) setTimeout(() => hint(""), 3500);
      draw();
    });
    MZ.$("#pTraceUndo").addEventListener("click", () => { S.strokes.pop(); draw(); });
    MZ.$("#pTraceClear").addEventListener("click", () => { S.strokes = []; draw(); });
    MZ.$("#pPhotoAlpha").addEventListener("input", draw);
    let dt = 0;
    MZ.$("#pDetail").addEventListener("input", () => { clearTimeout(dt); dt = setTimeout(draw, 120); });
    MZ.$$("#pStyles .chip").forEach((b) =>
      b.addEventListener("click", () => {
        S.style = b.dataset.style;
        MZ.$$("#pStyles .chip").forEach((c) => c.classList.toggle("is-on", c === b));
        if (S.photo) setStep(5);
      })
    );
    MZ.$("#pPrint").addEventListener("click", () => S.photo && printIt());
    MZ.$("#pSave").addEventListener("click", () => S.photo && MZ.gallery.add(composed(), "👩‍🎨 Πορτραίτο · βήμα " + S.step));
    MZ.$("#pDownload").addEventListener("click", () => S.photo && MZ.download(composed(), "portraito-vima-" + S.step, "png"));
  }

  MZ.portrait = { init, load, setPhoto, _state: S, _compose: compose };
})();
