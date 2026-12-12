/* Κοινά βοηθητικά: επιλογή στοιχείων, μηνύματα, αποθήκευση, γκαλερί, ήχος. */
(function () {
  const MZ = (window.MZ = {});

  MZ.$ = (s) => document.querySelector(s);
  MZ.$$ = (s) => Array.from(document.querySelectorAll(s));
  MZ.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  let toastTimer = 0;
  MZ.toast = function (msg, ms) {
    const t = MZ.$("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("is-on"), ms || 2400);
  };

  /* Σημείο του δείκτη σε συντεταγμένες καμβά (ο καμβάς μπορεί να είναι μικρότερος στην οθόνη). */
  MZ.canvasPoint = function (canvas, e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * canvas.width) / r.width,
      y: ((e.clientY - r.top) * canvas.height) / r.height,
    };
  };

  MZ.download = function (canvas, name, type) {
    const a = document.createElement("a");
    const mime = type === "jpg" ? "image/jpeg" : "image/png";
    a.href = canvas.toDataURL(mime, 0.92);
    a.download = name + (type === "jpg" ? ".jpg" : ".png");
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  /* Φορτώνει αρχείο εικόνας σε καμβά, με μέγιστη πλευρά maxSide. */
  MZ.loadImageFile = function (file, maxSide) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error("not image"));
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * k));
        c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const x = c.getContext("2d");
        x.imageSmoothingQuality = "high";
        x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
      img.src = url;
    });
  };

  MZ.copyCanvas = function (src, maxSide) {
    const k = maxSide ? Math.min(1, maxSide / Math.max(src.width, src.height)) : 1;
    const c = document.createElement("canvas");
    c.width = Math.round(src.width * k);
    c.height = Math.round(src.height * k);
    const x = c.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(src, 0, 0, c.width, c.height);
    return c;
  };

  /* ---------- γκαλερί (localStorage) ---------- */
  const KEY = "mikros-zografos-gallery-v2";
  MZ.gallery = {
    list() {
      try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; }
    },
    save(list) {
      localStorage.setItem(KEY, JSON.stringify(list));
    },
    add(canvas, title) {
      const small = MZ.copyCanvas(canvas, 1100);
      const x = small.getContext("2d");
      // λευκό φόντο κάτω από τυχόν διαφάνεια
      x.globalCompositeOperation = "destination-over";
      x.fillStyle = "#fff";
      x.fillRect(0, 0, small.width, small.height);
      const item = { id: Date.now(), title, date: new Date().toLocaleDateString("el-GR"), src: small.toDataURL("image/jpeg", 0.85) };
      let list = [item].concat(this.list()).slice(0, 30);
      while (list.length) {
        try { this.save(list); break; } catch (e) { list = list.slice(0, list.length - 1); }
      }
      if (!list.length) { MZ.toast("Η γκαλερί γέμισε — σβήσε μερικές παλιές."); return; }
      MZ.toast("💾 Μπήκε στη γκαλερί!");
      document.dispatchEvent(new Event("gallery-changed"));
    },
    remove(id) {
      this.save(this.list().filter((g) => g.id !== id));
      document.dispatchEvent(new Event("gallery-changed"));
    },
  };

  /* ---------- ήχος: μικρά «πλινγκ» από πεντατονική κλίμακα ---------- */
  let audio = null;
  MZ.soundOn = localStorage.getItem("mz-sound") !== "off";
  const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
  MZ.pling = function (count) {
    if (!MZ.soundOn) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const now = audio.currentTime;
      const n = count || 2;
      let base = Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.type = "sine";
        o.frequency.value = NOTES[(base + i * 2) % NOTES.length];
        const t0 = now + i * 0.09;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
        o.connect(g).connect(audio.destination);
        o.start(t0);
        o.stop(t0 + 0.5);
      }
    } catch (e) { /* χωρίς ήχο */ }
  };
})();
