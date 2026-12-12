/* Επεξεργασία εικόνας χωρίς βιβλιοθήκες: θόλωμα, επίπεδα, καθάρισμα, σκίτσο. */
(function () {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* Γρήγορο θόλωμα κουτιού (ένα πέρασμα οριζόντια + κάθετα). */
  function boxPass(src, dst, w, h, r) {
    const tmp = new Float32Array(w * h);
    const k = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let acc = src[o] * (r + 1);
      for (let i = 1; i <= r; i++) acc += src[o + Math.min(i, w - 1)];
      for (let x = 0; x < w; x++) {
        tmp[o + x] = acc * k;
        acc += src[o + Math.min(x + r + 1, w - 1)] - src[o + Math.max(x - r, 0)];
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = tmp[x] * (r + 1);
      for (let i = 1; i <= r; i++) acc += tmp[Math.min(i, h - 1) * w + x];
      for (let y = 0; y < h; y++) {
        dst[y * w + x] = acc * k;
        acc += tmp[Math.min(y + r + 1, h - 1) * w + x] - tmp[Math.max(y - r, 0) * w + x];
      }
    }
  }
  /* Περίπου γκαουσιανό θόλωμα με 3 περάσματα κουτιού. */
  function blur(src, w, h, sigma) {
    const out = new Float32Array(src);
    if (sigma < 0.4) return out;
    const r = Math.max(1, Math.round(Math.sqrt((12 * sigma * sigma) / 3 + 1) / 2));
    const tmp = new Float32Array(w * h);
    boxPass(out, tmp, w, h, r);
    boxPass(tmp, out, w, h, r);
    boxPass(out, tmp, w, h, r);
    return tmp;
  }

  function planes(img) {
    const n = img.width * img.height, d = img.data;
    const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) { R[i] = d[j]; G[i] = d[j + 1]; B[i] = d[j + 2]; }
    return [R, G, B];
  }
  function luma(R, G, B) {
    const n = R.length, L = new Float32Array(n);
    for (let i = 0; i < n; i++) L[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i];
    return L;
  }
  function percentile(arr, lo, hi) {
    const hist = new Uint32Array(256);
    for (let i = 0; i < arr.length; i++) hist[clamp(arr[i] | 0, 0, 255)]++;
    const n = arr.length;
    let acc = 0, a = 0, b = 255;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * lo) { a = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= n * (1 - hi)) { b = v; break; } }
    return [a, b];
  }

  /* Ανάλυση: θολή; σκοτεινή; ασπρόμαυρη; κιτρινισμένη; */
  function analyse(img) {
    const w = img.width, h = img.height;
    const [R, G, B] = planes(img);
    const L = luma(R, G, B);
    let mean = 0, sat = 0, mr = 0, mg = 0, mb = 0;
    for (let i = 0; i < L.length; i++) {
      mean += L[i]; mr += R[i]; mg += G[i]; mb += B[i];
      const mx = Math.max(R[i], G[i], B[i]), mn = Math.min(R[i], G[i], B[i]);
      sat += mx - mn;
    }
    const n = L.length;
    mean /= n; sat /= n; mr /= n; mg /= n; mb /= n;
    let lap = 0, cnt = 0;
    for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
      const i = y * w + x;
      const v = 4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w];
      lap += v * v; cnt++;
    }
    const sharpness = lap / Math.max(1, cnt);
    const [lo, hi] = percentile(L, 0.01, 0.99);
    return {
      dark: mean < 112,
      bright: mean > 185,
      flat: hi - lo < 170,
      blurry: sharpness < 60,
      gray: sat < 12,
      cast: Math.max(mr, mg, mb) - Math.min(mr, mg, mb) > 22 && sat >= 12,
      mean, sharpness, contrast: hi - lo,
    };
  }

  /* Καθάρισμα φωτογραφίας. */
  function clean(img, o) {
    const w = img.width, h = img.height, n = w * h;
    let [R, G, B] = planes(img);

    // 1) σκόνη & γρατζουνιές: μικρές κουκκίδες που διαφέρουν πολύ από τη γειτονιά
    if (o.dust) {
      const L = luma(R, G, B);
      const LB = blur(L, w, h, 2.2);
      const RB = blur(R, w, h, 2.2), GB = blur(G, w, h, 2.2), BB = blur(B, w, h, 2.2);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (Math.abs(L[i] - LB[i]) <= 22) continue;
        const v = [L[i - w - 1], L[i - w], L[i - w + 1], L[i - 1], L[i], L[i + 1], L[i + w - 1], L[i + w], L[i + w + 1]].sort((a, b) => a - b)[4];
        if (Math.abs(L[i] - v) > 28 && Math.abs(L[i] - LB[i]) > 22) {
          R[i] = RB[i]; G[i] = GB[i]; B[i] = BB[i];
        }
      }
    }

    // 2) φυσικά χρώματα (λευκή ισορροπία «γκρι κόσμου», με μέτρο)
    if (o.wb) {
      let mr = 0, mg = 0, mb = 0;
      for (let i = 0; i < n; i++) { mr += R[i]; mg += G[i]; mb += B[i]; }
      mr /= n; mg /= n; mb /= n;
      const avg = (mr + mg + mb) / 3;
      const gr = clamp(1 + (avg / mr - 1) * 0.7, 0.75, 1.4), gg = clamp(1 + (avg / mg - 1) * 0.7, 0.75, 1.4), gb = clamp(1 + (avg / mb - 1) * 0.7, 0.75, 1.4);
      for (let i = 0; i < n; i++) { R[i] *= gr; G[i] *= gg; B[i] *= gb; }
    }

    // 3) αυτόματα επίπεδα (ίδιο τέντωμα σε όλα τα κανάλια → ίδιες αποχρώσεις)
    {
      const L = luma(R, G, B);
      const [lo, hi] = percentile(L, 0.005, 0.995);
      const span = Math.max(40, hi - lo);
      const k = 255 / span;
      for (let i = 0; i < n; i++) { R[i] = (R[i] - lo) * k; G[i] = (G[i] - lo) * k; B[i] = (B[i] - lo) * k; }
    }

    // 4) λείανση θορύβου που κρατάει τις άκρες
    if (o.smooth > 0) {
      const s = 0.8 + o.smooth / 35;
      const T = 6 + o.smooth * 0.32;
      const RB = blur(R, w, h, s), GB = blur(G, w, h, s), BB = blur(B, w, h, s);
      const amt = Math.min(1, o.smooth / 60);
      for (let i = 0; i < n; i++) {
        const d = Math.abs(R[i] - RB[i]) + Math.abs(G[i] - GB[i]) + Math.abs(B[i] - BB[i]);
        const wgt = Math.exp(-(d * d) / (2 * T * T)) * amt;
        R[i] += (RB[i] - R[i]) * wgt; G[i] += (GB[i] - G[i]) * wgt; B[i] += (BB[i] - B[i]) * wgt;
      }
    }

    // 5) φως (γάμμα: φωτίζει τις σκιές χωρίς να «καίει» τα φωτεινά)
    const gamma = Math.pow(2, -o.light / 50 * 0.75);
    const lut = new Float32Array(256 * 2);
    for (let v = 0; v < lut.length; v++) lut[v] = 255 * Math.pow(Math.min(v, 511) / 255, gamma);
    // 6) χρώμα (ζωντάνια: ενισχύει περισσότερο τα ξεθωριασμένα)
    const vib = o.color / 100;
    // 7) ευκρίνεια (unsharp mask)
    let LS = null, LB2 = null;
    if (o.sharp > 0) {
      LS = luma(R, G, B);
      LB2 = blur(LS, w, h, 1.3);
    }
    const sharpAmt = (o.sharp / 100) * 1.6;
    const out = new ImageData(w, h);
    const d = out.data;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      let r = R[i], g = G[i], b = B[i];
      r = r <= 0 ? 0 : lut[Math.min(511, r | 0)];
      g = g <= 0 ? 0 : lut[Math.min(511, g | 0)];
      b = b <= 0 ? 0 : lut[Math.min(511, b | 0)];
      if (vib > 0) {
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const s = mx > 0 ? (mx - mn) / mx : 0;
        const f = 1 + vib * 0.9 * (1 - s);
        r = l + (r - l) * f; g = l + (g - l) * f; b = l + (b - l) * f;
      }
      if (LS) {
        const det = (LS[i] - LB2[i]) * sharpAmt;
        r += det; g += det; b += det;
      }
      d[j] = r; d[j + 1] = g; d[j + 2] = b; d[j + 3] = 255;
    }
    return out;
  }

  /* ---------- σκίτσο για πορτραίτο ---------- */
  function grayLevels(img) {
    const [R, G, B] = planes(img);
    const L = luma(R, G, B);
    const [lo, hi] = percentile(L, 0.01, 0.99);
    const k = 255 / Math.max(30, hi - lo);
    for (let i = 0; i < L.length; i++) L[i] = clamp((L[i] - lo) * k, 0, 255);
    return L;
  }
  /* Μολύβι: «color dodge» της εικόνας με το θολωμένο αρνητικό της. */
  function pencil(L, w, h, strength) {
    const n = L.length, inv = new Float32Array(n);
    for (let i = 0; i < n; i++) inv[i] = 255 - L[i];
    const s = Math.max(1.5, Math.max(w, h) / 160);
    const ib = blur(inv, w, h, s);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let v = Math.min(255, (L[i] * 255) / Math.max(1, 255 - ib[i]));
      v = 255 - (255 - v) * strength;
      out[i] = clamp(v, 0, 255);
    }
    return out;
  }
  /* Γραμμές: διαφορά δύο θολωμάτων (DoG) — κρατά τις σκοτεινές ακμές. */
  function outline(L, w, h, detail) {
    const s1 = Math.max(0.8, Math.max(w, h) / 650);
    const g1 = blur(L, w, h, s1), g2 = blur(L, w, h, s1 * 1.8);
    const t = 1.5 + (1 - detail) * 7;
    const out = new Float32Array(L.length);
    for (let i = 0; i < L.length; i++) {
      const diff = g2[i] - g1[i];
      const k = clamp((diff - t) / 9, 0, 1);
      out[i] = 255 * (1 - k);
    }
    return out;
  }
  /* Φως και σκιά σε 3 τόνους (μελέτη «αξιών»). */
  function tones(L, w, h) {
    const b = blur(L, w, h, Math.max(2, Math.max(w, h) / 140));
    const [a, c] = [percentile(b, 0.3, 0.7)[0], percentile(b, 0.3, 0.7)[1]];
    const out = new Uint8Array(L.length);
    for (let i = 0; i < L.length; i++) out[i] = b[i] < a ? 0 : b[i] < c ? 1 : 2;
    return out;
  }

  MZ.imaging = { blur, planes, luma, analyse, clean, grayLevels, pencil, outline, tones, percentile };
})();
