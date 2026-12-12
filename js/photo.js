/* Καθάρισμα φωτογραφίας: φως, φυσικά χρώματα, θόρυβος, ευκρίνεια, σκόνη. Πριν / μετά με χερούλι. */
(function () {
  const S = { orig: null, origData: null, out: null, outCanvas: null, split: 0.5, timer: 0, dragging: false };
  let canvas, ctx;

  function opts() {
    return {
      light: +MZ.$("#cLight").value,
      color: +MZ.$("#cColor").value,
      sharp: +MZ.$("#cSharp").value,
      smooth: +MZ.$("#cSmooth").value,
      wb: MZ.$("#cWB").classList.contains("is-on"),
      dust: MZ.$("#cDust").classList.contains("is-on"),
    };
  }

  function draw() {
    if (!S.orig) return;
    const w = canvas.width, h = canvas.height, sx = Math.round(w * S.split);
    ctx.drawImage(S.orig, 0, 0);
    if (S.outCanvas) {
      ctx.drawImage(S.outCanvas, sx, 0, w - sx, h, sx, 0, w - sx, h);
    }
    const lw = Math.max(3, w / 300);
    ctx.fillStyle = "#fff";
    ctx.fillRect(sx - lw / 2, 0, lw, h);
    const r = Math.max(16, w / 45);
    ctx.beginPath();
    ctx.arc(sx, h / 2, r, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "rgba(0,0,0,.35)";
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#3a2f55";
    ctx.font = `bold ${Math.round(r * 0.9)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("◀▶", sx, h / 2 + 1);
  }

  function process() {
    clearTimeout(S.timer);
    S.timer = setTimeout(() => {
      if (!S.origData) return;
      const out = MZ.imaging.clean(S.origData, opts());
      if (!S.outCanvas) S.outCanvas = document.createElement("canvas");
      S.outCanvas.width = out.width;
      S.outCanvas.height = out.height;
      S.outCanvas.getContext("2d").putImageData(out, 0, 0);
      draw();
    }, 90);
  }

  function setChip(id, on) { MZ.$(id).classList.toggle("is-on", !!on); }

  function auto() {
    const a = MZ.imaging.analyse(S.origData);
    const notes = [];
    let light = 0;
    if (a.dark) { light = 28; notes.push("ήταν σκοτεινή → τη φώτισα"); }
    else if (a.bright) { light = -12; notes.push("ήταν πολύ φωτεινή → τη μαλάκωσα"); }
    if (a.flat) notes.push("ήταν «θαμπή» → έδωσα αντίθεση");
    let sharp = 35, smooth = 22;
    if (a.blurry) { sharp = 75; smooth = 12; notes.push("ήταν θολή → την καθάρισα"); }
    let color = 35;
    if (a.gray) { color = 0; notes.push("είναι ασπρόμαυρη → κράτησα τους τόνους"); }
    if (a.cast) notes.push("είχε χρωματική απόχρωση → έφερα φυσικά χρώματα");
    MZ.$("#cLight").value = light;
    MZ.$("#cSharp").value = sharp;
    MZ.$("#cSmooth").value = smooth;
    MZ.$("#cColor").value = color;
    setChip("#cWB", !a.gray);
    setChip("#cDust", a.gray);
    if (a.gray) notes.push("καθάρισα σκόνη και γρατζουνιές");
    MZ.$("#cReport").textContent = notes.length ? "Βρήκα ότι " + notes.join(", ") + ". ✨" : "Η φωτογραφία ήταν ήδη καλή — τη γυάλισα λίγο! ✨";
    process();
  }

  async function load(file) {
    try {
      const c = await MZ.loadImageFile(file, 1600);
      setPhoto(c);
    } catch (e) {
      MZ.toast("Δεν μπόρεσα να ανοίξω αυτό το αρχείο 😕");
    }
  }
  function setPhoto(c) {
    S.orig = c;
    S.origData = c.getContext("2d").getImageData(0, 0, c.width, c.height);
    S.outCanvas = null;
    canvas.width = c.width;
    canvas.height = c.height;
    canvas.classList.remove("is-blank");
    MZ.$("#cEmpty").hidden = true;
    MZ.$("#cControls").hidden = false;
    MZ.$("#cFoot").hidden = false;
    MZ.$("#cBA").hidden = false;
    S.split = 0.5;
    draw();
    auto();
  }

  function onPointer(e) {
    if (!S.orig) return;
    if (e.type === "pointerdown") { S.dragging = true; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* - */ } }
    if (e.type === "pointerup" || e.type === "pointercancel") { S.dragging = false; return; }
    if (!S.dragging) return;
    const q = MZ.canvasPoint(canvas, e);
    S.split = MZ.clamp(q.x / canvas.width, 0, 1);
    draw();
  }

  function init() {
    canvas = MZ.$("#cCanvas");
    ctx = canvas.getContext("2d");
    canvas.classList.add("is-blank");
    ["pointerdown", "pointermove", "pointerup", "pointercancel"].forEach((ev) => canvas.addEventListener(ev, onPointer));
    ["#cLight", "#cColor", "#cSharp", "#cSmooth"].forEach((id) => MZ.$(id).addEventListener("input", process));
    ["#cWB", "#cDust"].forEach((id) =>
      MZ.$(id).addEventListener("click", () => { MZ.$(id).classList.toggle("is-on"); process(); })
    );
    MZ.$("#cAuto").addEventListener("click", () => { auto(); MZ.pling(3); });
    MZ.$("#cDownload").addEventListener("click", () => S.outCanvas && MZ.download(S.outCanvas, "katharismeni-fotografia", "jpg"));
    MZ.$("#cSave").addEventListener("click", () => S.outCanvas && MZ.gallery.add(S.outCanvas, "📷 Καθαρή φωτογραφία"));
    MZ.$("#cToPortrait").addEventListener("click", () => {
      if (!S.outCanvas) return;
      MZ.portrait.setPhoto(MZ.copyCanvas(S.outCanvas));
      MZ.showTab("portrait");
    });
  }

  MZ.photo = { init, load, setPhoto };
})();
