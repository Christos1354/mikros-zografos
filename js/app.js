/* Καρτέλες, αρχεία (άνοιγμα / σύρσιμο / επικόλληση), γκαλερί. */
(function () {
  let active = "magic";
  let fileTarget = "photo";

  MZ.showTab = function (name) {
    active = name;
    MZ.$$(".tab").forEach((t) => t.classList.toggle("is-on", t.dataset.tab === name));
    MZ.$$(".studio").forEach((s) => (s.hidden = s.id !== "tab-" + name));
    MZ.magic.setActive(name === "magic");
    if (name === "gallery") renderGallery();
  };

  function openFile(target) {
    fileTarget = target;
    const inp = MZ.$("#fileInput");
    inp.value = "";
    inp.click();
  }
  function handleFile(file, target) {
    if (!file) return;
    if (target === "portrait") MZ.portrait.load(file);
    else MZ.photo.load(file);
  }
  function dropZone(el, target) {
    el.addEventListener("dragover", (e) => { e.preventDefault(); el.classList.add("is-over"); });
    el.addEventListener("dragleave", () => el.classList.remove("is-over"));
    el.addEventListener("drop", (e) => {
      e.preventDefault();
      el.classList.remove("is-over");
      handleFile(e.dataTransfer.files[0], target);
    });
  }

  /* ---------- γκαλερί ---------- */
  let current = null;
  function renderGallery() {
    const list = MZ.gallery.list();
    const badge = MZ.$("#galCount");
    badge.hidden = !list.length;
    badge.textContent = list.length;
    if (active !== "gallery") return;
    MZ.$("#gEmpty").hidden = !!list.length;
    const grid = MZ.$("#gGrid");
    grid.innerHTML = "";
    for (const g of list) {
      const b = document.createElement("button");
      b.className = "card";
      const img = document.createElement("img");
      img.src = g.src;
      img.alt = g.title;
      const cap = document.createElement("small");
      cap.textContent = g.title + " · " + g.date;
      b.append(img, cap);
      b.addEventListener("click", () => {
        current = g;
        MZ.$("#modalImg").src = g.src;
        MZ.$("#modal").hidden = false;
      });
      grid.appendChild(b);
    }
  }

  function init() {
    MZ.magic.init();
    MZ.morph.init();
    MZ.photo.init();
    MZ.portrait.init();

    MZ.$$(".tab").forEach((t) => t.addEventListener("click", () => MZ.showTab(t.dataset.tab)));

    MZ.$("#cDrop").addEventListener("click", () => openFile("photo"));
    MZ.$("#pDrop").addEventListener("click", () => openFile("portrait"));
    MZ.$("#fileInput").addEventListener("change", (e) => handleFile(e.target.files[0], fileTarget));
    dropZone(MZ.$("#cDrop"), "photo");
    dropZone(MZ.$("#cStage"), "photo");
    dropZone(MZ.$("#pDrop"), "portrait");
    dropZone(MZ.$("#pStage"), "portrait");
    document.addEventListener("paste", (e) => {
      const item = Array.from(e.clipboardData.items || []).find((i) => i.type.startsWith("image/"));
      if (!item) return;
      if (active === "portrait") handleFile(item.getAsFile(), "portrait");
      else if (active === "photo") handleFile(item.getAsFile(), "photo");
    });

    MZ.$("#mClose").addEventListener("click", () => (MZ.$("#modal").hidden = true));
    MZ.$("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") MZ.$("#modal").hidden = true; });
    MZ.$("#mDownload").addEventListener("click", () => {
      if (!current) return;
      const a = document.createElement("a");
      a.href = current.src;
      a.download = "zografia-" + current.id + ".jpg";
      a.click();
    });
    MZ.$("#mDelete").addEventListener("click", () => {
      if (!current || !confirm("Να σβήσω αυτή τη ζωγραφιά;")) return;
      MZ.gallery.remove(current.id);
      MZ.$("#modal").hidden = true;
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") MZ.$("#modal").hidden = true; });
    document.addEventListener("gallery-changed", renderGallery);
    renderGallery();
    MZ.showTab("magic");
  }

  init();
})();
