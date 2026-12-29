// Koh Light v1.2.0 — Phòng Quản Lý & Chỉnh Ảnh Chuyên Nghiệp (RAW/EXIF, Mặt nạ cọ, 8 kênh HSL, AI API, Xuất ảnh)

(function () {
  const PRESET_KEY = 'koh_light_presets_v2';

  const DEFAULT_PARAMS = {
    mode: 'color',
    temp: 0, tint: 0, exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0,
    clarity: 0, vibrance: 0, saturation: 0, dehaze: 0,
    curveDark: 0, curveMid: 0, curveLight: 0,
    // 8 kênh HSL (Sắc / Bão hòa / Độ sáng)
    hslH: [0, 0, 0, 0, 0, 0, 0, 0],
    hslS: [0, 0, 0, 0, 0, 0, 0, 0],
    hslL: [0, 0, 0, 0, 0, 0, 0, 0],
    splitShadowHue: 220, splitShadowSat: 0, splitHighHue: 40, splitHighSat: 0,
    vignette: 0, grain: 0,
    calRed: 0, calGreen: 0, calBlue: 0,
    // Chỉnh riêng cho vùng mặt nạ
    maskExp: 0, maskTemp: 0, maskSat: 0, maskInvert: false,
    rotate: 0, flipH: false, flipV: false, cropRatio: 'free'
  };

  const HSL_NAMES = ['Đỏ', 'Cam', 'Vàng', 'Lục', 'Lam ngọc', 'Lam', 'Tím', 'Hồng tím'];
  const HSL_CENTERS = [0, 30, 60, 120, 180, 225, 275, 320];

  const BUILTIN_PRESETS = [
    { name: 'Nguyên bản', p: {} },
    { name: 'Giờ vàng ấm áp', p: { temp: 24, tint: 6, exposure: 8, contrast: 12, highlights: -18, shadows: 16, vibrance: 18, vignette: 18 } },
    { name: 'Phim cổ điển', p: { temp: 10, contrast: 15, blacks: 12, saturation: -14, splitShadowHue: 205, splitShadowSat: 16, grain: 22, vignette: 24 } },
    { name: 'Đen trắng kịch tính', p: { mode: 'bw', contrast: 32, highlights: 10, shadows: -14, clarity: 22, grain: 14, vignette: 26 } },
    { name: 'Trong trẻo hiện đại', p: { exposure: 10, contrast: 8, highlights: -12, shadows: 20, clarity: 16, dehaze: 12, vibrance: 14 } },
    { name: 'Xanh điện ảnh', p: { temp: -18, tint: -4, contrast: 18, splitShadowHue: 200, splitShadowSat: 24, splitHighHue: 36, splitHighSat: 16, vignette: 20 } }
  ];

  const LABELS = ['Không', 'Đỏ', 'Vàng', 'Lục', 'Tím'];
  const LABEL_COLORS = { 'Không': 'transparent', 'Đỏ': '#ec4647', 'Vàng': '#f2a600', 'Lục': '#008a17', 'Tím': '#6a4ce2' };

  function clamp(v, lo = 0, hi = 255) { return v < lo ? lo : v > hi ? hi : v; }
  function cloneParams(p) {
    return { ...p, hslH: [...(p.hslH || DEFAULT_PARAMS.hslH)], hslS: [...(p.hslS || DEFAULT_PARAMS.hslS)], hslL: [...(p.hslL || DEFAULT_PARAMS.hslL)] };
  }

  // Đọc thông số EXIF thật từ tệp JPEG (Model, ISO, FNumber, ExposureTime)
  function parseExifBasic(buf) {
    try {
      const v = new DataView(buf);
      if (v.byteLength < 12 || v.getUint16(0) !== 0xffd8) return null;
      let off = 2;
      while (off + 4 < v.byteLength) {
        const marker = v.getUint16(off);
        const len = v.getUint16(off + 2);
        if (marker === 0xffe1 && v.getUint32(off + 4) === 0x45786966) {
          const tiff = off + 10;
          const le = v.getUint16(tiff) === 0x4949;
          const g16 = (o) => v.getUint16(o, le);
          const g32 = (o) => v.getUint32(o, le);
          const firstIfd = tiff + g32(tiff + 4);
          const tags = {};
          const readIfd = (ifdOff) => {
            if (ifdOff + 2 > v.byteLength) return;
            const n = g16(ifdOff);
            for (let i = 0; i < n; i++) {
              const e = ifdOff + 2 + i * 12;
              if (e + 12 > v.byteLength) break;
              const tag = g16(e), type = g16(e + 2), count = g32(e + 4);
              const valOff = count * (type === 2 ? 1 : type === 3 ? 2 : type === 5 ? 8 : 4) > 4 ? tiff + g32(e + 8) : e + 8;
              if (tag === 0x0110 && type === 2 && valOff + count <= v.byteLength) {
                tags.model = new TextDecoder().decode(new Uint8Array(buf, valOff, count)).replace(/\0/g, '').trim();
              } else if (tag === 0x8769) {
                readIfd(tiff + g32(e + 8));
              } else if (tag === 0x8827 && type === 3) {
                tags.iso = g16(valOff);
              } else if (tag === 0x829d && type === 5 && valOff + 8 <= v.byteLength) {
                const den = g32(valOff + 4) || 1;
                tags.f = (g32(valOff) / den).toFixed(1);
              } else if (tag === 0x829a && type === 5 && valOff + 8 <= v.byteLength) {
                const num = g32(valOff), den = g32(valOff + 4) || 1;
                tags.exp = num < den ? `1/${Math.round(den / Math.max(1, num))} giây` : `${(num / den).toFixed(1)} giây`;
              } else if (tag === 0x920a && type === 5 && valOff + 8 <= v.byteLength) {
                const den = g32(valOff + 4) || 1;
                tags.fl = `${Math.round(g32(valOff) / den)}mm`;
              }
            }
          };
          readIfd(firstIfd);
          const parts = [tags.model, tags.f ? `f/${tags.f}` : '', tags.exp, tags.iso ? `ISO ${tags.iso}` : '', tags.fl].filter(Boolean);
          return parts.length ? parts.join(' • ') : null;
        }
        off += 2 + len;
      }
    } catch (_) {}
    return null;
  }

  // Trích xuất ảnh JPEG nhúng độ phân giải cao từ tệp RAW máy ảnh (.CR2/.CR3/.NEF/.ARW/.DNG/.RAF/.ORF)
  function extractRawPreviewBlob(buf) {
    const u8 = new Uint8Array(buf);
    let bestStart = -1, bestLen = 0;
    for (let i = 0; i < u8.length - 4; i++) {
      if (u8[i] === 0xff && u8[i + 1] === 0xd8 && u8[i + 2] === 0xff) {
        // Tìm dấu kết thúc FF D9 tiếp theo
        for (let j = i + 4096; j < Math.min(u8.length - 1, i + 15_000_000); j++) {
          if (u8[j] === 0xff && u8[j + 1] === 0xd9) {
            const len = j + 2 - i;
            if (len > bestLen) { bestStart = i; bestLen = len; }
            i = j;
            break;
          }
        }
      }
    }
    if (bestStart >= 0 && bestLen > 8192) {
      return new Blob([u8.subarray(bestStart, bestStart + bestLen)], { type: 'image/jpeg' });
    }
    return null;
  }

  function createDemoImage(variant) {
    const c = document.createElement('canvas');
    c.width = 900; c.height = 560;
    const ctx = c.getContext('2d');
    if (variant === 0) {
      const sky = ctx.createLinearGradient(0, 0, 0, 340);
      sky.addColorStop(0, '#1c3b6e'); sky.addColorStop(0.45, '#5b7db1');
      sky.addColorStop(0.78, '#f0945d'); sky.addColorStop(1, '#ffd49b');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, 900, 340);
      ctx.fillStyle = '#fff3d1'; ctx.beginPath(); ctx.arc(620, 235, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c3d59';
      ctx.beginPath(); ctx.moveTo(0, 340); ctx.lineTo(180, 210); ctx.lineTo(390, 305); ctx.lineTo(540, 230); ctx.lineTo(760, 320); ctx.lineTo(900, 260); ctx.lineTo(900, 340); ctx.closePath(); ctx.fill();
      const sea = ctx.createLinearGradient(0, 340, 0, 560);
      sea.addColorStop(0, '#2a4d7c'); sea.addColorStop(0.5, '#1b3152'); sea.addColorStop(1, '#101c30');
      ctx.fillStyle = sea; ctx.fillRect(0, 340, 900, 220);
      ctx.fillStyle = 'rgba(255,212,155,0.42)';
      for (let i = 0; i < 12; i++) ctx.fillRect(555 + i * 3, 348 + i * 16, 130 - i * 8, 5);
    } else {
      const bg = ctx.createLinearGradient(0, 0, 900, 560);
      bg.addColorStop(0, '#72aee6'); bg.addColorStop(0.55, '#cfe3f8'); bg.addColorStop(1, '#e8f0e2');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 900, 560);
      ctx.fillStyle = '#233b5d'; ctx.fillRect(140, 120, 260, 360);
      ctx.fillStyle = '#4c88c4';
      for (let r = 0; r < 6; r++) for (let col = 0; col < 4; col++) ctx.fillRect(160 + col * 58, 140 + r * 52, 42, 34);
      ctx.fillStyle = '#e06c3a'; ctx.fillRect(450, 210, 210, 270);
      ctx.fillStyle = '#2e7d32'; ctx.beginPath(); ctx.arc(740, 390, 110, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4caf50'; ctx.beginPath(); ctx.arc(710, 360, 75, 0, Math.PI * 2); ctx.fill();
    }
    return c;
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (d !== 0) {
      s = d / (1 - Math.abs(2 * l - 1));
      if (max === r) h = 60 * (((g - b) / d) % 6);
      else if (max === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
      if (h < 0) h += 360;
    }
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = clamp(s, 0, 1); l = clamp(l, 0, 1);
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }

  function hslTintRGB(hueDeg, satPct) {
    const [r, g, b] = hslToRgb(hueDeg, satPct / 100, 0.5);
    return [r / 255, g / 255, b / 255];
  }

  function processPixels(srcCanvas, maskCanvas, dstCanvas, histCanvas, p, showBeforeSplit, splitPos, showMaskOverlay) {
    const w = srcCanvas.width, h = srcCanvas.height;
    let sx = 0, sy = 0, sw = w, sh = h;
    if (p.cropRatio !== 'free') {
      const [rw, rh] = p.cropRatio.split(':').map(Number);
      const target = rw / rh, cur = w / h;
      if (cur > target) { sw = Math.round(h * target); sx = Math.round((w - sw) / 2); }
      else { sh = Math.round(w / target); sy = Math.round((h - sh) / 2); }
    }

    const rotated90 = Math.abs(p.rotate % 180) === 90;
    const outW = rotated90 ? sh : sw, outH = rotated90 ? sw : sh;
    dstCanvas.width = outW; dstCanvas.height = outH;
    const ctx = dstCanvas.getContext('2d', { willReadFrequently: true });

    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((p.rotate * Math.PI) / 180);
    ctx.scale(p.flipH ? -1 : 1, p.flipV ? -1 : 1);
    ctx.drawImage(srcCanvas, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();

    // Đọc dữ liệu mặt nạ (nếu có)
    let maskAlpha = null;
    if (maskCanvas && maskCanvas.width > 0) {
      const tmp = document.createElement('canvas');
      tmp.width = outW; tmp.height = outH;
      tmp.getContext('2d').drawImage(maskCanvas, 0, 0, outW, outH);
      maskAlpha = tmp.getContext('2d').getImageData(0, 0, outW, outH).data;
    }

    const origData = showBeforeSplit ? ctx.getImageData(0, 0, outW, outH) : null;
    const imgData = ctx.getImageData(0, 0, outW, outH);
    const d = imgData.data;

    const expMul = Math.pow(2, p.exposure / 45);
    const conF = (259 * (p.contrast * 1.4 + 255)) / (255 * (259 - p.contrast * 1.4));
    const satMul = 1 + p.saturation / 100;
    const vibMul = p.vibrance / 100;
    const dehazeF = p.dehaze / 100;
    const clarityF = p.clarity / 100;
    const [shR, shG, shB] = hslTintRGB(p.splitShadowHue, p.splitShadowSat);
    const [hiR, hiG, hiB] = hslTintRGB(p.splitHighHue, p.splitHighSat);
    const hasHsl = p.hslH.some(v => v !== 0) || p.hslS.some(v => v !== 0) || p.hslL.some(v => v !== 0);
    const hasMaskAdj = p.maskExp !== 0 || p.maskTemp !== 0 || p.maskSat !== 0;

    const histR = new Uint32Array(64), histG = new Uint32Array(64), histB = new Uint32Array(64);
    const splitX = Math.round((splitPos / 100) * outW);
    const cx = outW / 2, cy = outH / 2, maxDist = Math.hypot(cx, cy) || 1;

    for (let i = 0, px = 0; i < d.length; i += 4, px++) {
      const x = px % outW, y = (px / outW) | 0;
      if (showBeforeSplit && x < splitX && origData) {
        d[i] = origData.data[i]; d[i + 1] = origData.data[i + 1]; d[i + 2] = origData.data[i + 2];
        continue;
      }

      let r = d[i], g = d[i + 1], b = d[i + 2];
      r += p.temp * 0.9 + p.calRed * 0.6;
      g += p.tint * -0.6 + p.calGreen * 0.6;
      b += p.temp * -0.9 + p.tint * 0.4 + p.calBlue * 0.6;

      r *= expMul; g *= expMul; b *= expMul;

      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const shadowW = Math.max(0, 1 - lum * 2);
      const highW = Math.max(0, lum * 2 - 1);
      const midW = 1 - Math.abs(lum - 0.5) * 2;
      const deltaTone =
        shadowW * (p.shadows * 0.75 + p.blacks * 0.55 + p.curveDark * 0.6) +
        highW * (p.highlights * 0.75 + p.whites * 0.55 + p.curveLight * 0.6) +
        midW * (p.curveMid * 0.6 + clarityF * 12);
      r += deltaTone; g += deltaTone; b += deltaTone;

      const effCon = conF + dehazeF * 0.25;
      r = effCon * (r - 128) + 128 - dehazeF * 14;
      g = effCon * (g - 128) + 128 - dehazeF * 14;
      b = effCon * (b - 128) + 128 - dehazeF * 14;

      if (p.splitShadowSat > 0) { r += shadowW * shR * 55; g += shadowW * shG * 55; b += shadowW * shB * 55; }
      if (p.splitHighSat > 0) { r += highW * hiR * 55; g += highW * hiG * 55; b += highW * hiB * 55; }

      // 8 kênh HSL chuẩn (Sắc / Bão hòa / Độ sáng)
      if (p.mode !== 'bw' && hasHsl) {
        let [hh, ss, ll] = rgbToHsl(clamp(r), clamp(g), clamp(b));
        if (ss > 0.04) {
          let dh = 0, ds = 0, dl = 0;
          for (let k = 0; k < 8; k++) {
            let diff = Math.abs(hh - HSL_CENTERS[k]);
            if (diff > 180) diff = 360 - diff;
            if (diff < 45) {
              const wgt = 1 - diff / 45;
              dh += p.hslH[k] * 0.45 * wgt;
              ds += (p.hslS[k] / 100) * wgt;
              dl += (p.hslL[k] / 220) * wgt;
            }
          }
          [r, g, b] = hslToRgb(hh + dh, ss + ds * ss, ll + dl);
        }
      }

      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      if (p.mode === 'bw') {
        r = g = b = gray;
      } else {
        const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
        const curSat = maxC > 0 ? (maxC - minC) / maxC : 0;
        const boost = satMul + vibMul * (1 - curSat);
        r = gray + (r - gray) * boost;
        g = gray + (g - gray) * boost;
        b = gray + (b - gray) * boost;
      }

      // Áp dụng chỉnh cục bộ theo Mặt nạ (Masking)
      if (maskAlpha) {
        let mVal = maskAlpha[i + 3] / 255;
        if (p.maskInvert) mVal = 1 - mVal;
        if (mVal > 0.01 && hasMaskAdj) {
          const mExp = Math.pow(2, (p.maskExp * mVal) / 45);
          r = r * mExp + p.maskTemp * 0.9 * mVal;
          g = g * mExp;
          b = b * mExp - p.maskTemp * 0.9 * mVal;
          if (p.maskSat !== 0) {
            const mg = 0.299 * r + 0.587 * g + 0.114 * b;
            const ms = 1 + (p.maskSat / 100) * mVal;
            r = mg + (r - mg) * ms; g = mg + (g - mg) * ms; b = mg + (b - mg) * ms;
          }
        }
        if (showMaskOverlay && mVal > 0.02) {
          r = r * (1 - mVal * 0.48) + 236 * mVal * 0.48;
          g = g * (1 - mVal * 0.48) + 45 * mVal * 0.48;
          b = b * (1 - mVal * 0.48) + 55 * mVal * 0.48;
        }
      }

      if (p.vignette !== 0) {
        const dist = Math.hypot(x - cx, y - cy) / maxDist;
        const v = 1 - Math.pow(dist, 2.2) * (p.vignette / 85);
        r *= v; g *= v; b *= v;
      }
      if (p.grain > 0) {
        const n = (Math.random() - 0.5) * p.grain * 1.1;
        r += n; g += n; b += n;
      }

      const cr = clamp(r) | 0, cg = clamp(g) | 0, cb = clamp(b) | 0;
      d[i] = cr; d[i + 1] = cg; d[i + 2] = cb;
      histR[cr >> 2]++; histG[cg >> 2]++; histB[cb >> 2]++;
    }

    ctx.putImageData(imgData, 0, 0);
    if (showBeforeSplit) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(splitX, 0); ctx.lineTo(splitX, outH); ctx.stroke();
    }

    if (histCanvas) {
      const hctx = histCanvas.getContext('2d');
      const hw = histCanvas.width, hh = histCanvas.height;
      hctx.clearRect(0, 0, hw, hh);
      const maxVal = Math.max(1, ...histR, ...histG, ...histB);
      const drawChan = (arr, color) => {
        hctx.fillStyle = color;
        for (let b = 0; b < 64; b++) {
          const bh = Math.round((arr[b] / maxVal) * (hh - 4));
          hctx.fillRect((b / 64) * hw, hh - bh, hw / 64 + 1, bh);
        }
      };
      drawChan(histR, 'rgba(236,70,71,0.55)');
      drawChan(histG, 'rgba(0,184,148,0.55)');
      drawChan(histB, 'rgba(37,125,224,0.55)');
    }
  }

  window.renderKohLight = function renderKohLight(container, notify) {
    function makeMaskCanvas(w, h) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      return c;
    }

    const demo0 = createDemoImage(0);
    const demo1 = createDemoImage(1);
    const photos = [
      { id: 'demo-1', name: 'Hoang-Hon-Bien.jpg', src: demo0, mask: makeMaskCanvas(demo0.width, demo0.height), rating: 5, label: 'Vàng', exif: 'f/2.8 • 1/500 giây • ISO 100 • 35mm', params: cloneParams(DEFAULT_PARAMS) },
      { id: 'demo-2', name: 'Kien-Truc-Kinh.jpg', src: demo1, mask: makeMaskCanvas(demo1.width, demo1.height), rating: 4, label: 'Lục', exif: 'f/4.0 • 1/250 giây • ISO 200 • 50mm', params: cloneParams(DEFAULT_PARAMS) }
    ];
    let curIdx = 0;
    let activePanel = 'basic';
    let hslSub = 'hslS'; // hslH | hslS | hslL
    let showSplit = false, splitPos = 50;
    let brushActive = false, showMaskOverlay = true, brushSize = 48, eraseMode = false;
    let copiedParams = null;
    let userPresets = JSON.parse(localStorage.getItem(PRESET_KEY) || '[]');

    const PANELS = [
      ['basic', 'Cơ bản'],
      ['curve', 'Đường cong'],
      ['hsl', '8 màu HSL'],
      ['mask', 'Mặt nạ cọ'],
      ['split', 'Chia tông'],
      ['detail', 'Hiệu ứng'],
      ['crop', 'Cắt & Xoay'],
      ['presets', 'Bộ chỉnh sẵn'],
      ['ai', 'Sửa bằng AI'],
      ['export', 'Xuất ảnh']
    ];

    container.innerHTML = `
      <div class="miniapp-wrap" style="gap:10px">
        <div class="miniapp-banner">
          <span><b>Koh Light v1.2.0:</b> Đọc ảnh &amp; RAW/EXIF thật, 8 kênh HSL đầy đủ, vẽ Mặt nạ cọ, biểu đồ RGB, Trước/Sau, AI API và Xuất ảnh.</span>
          <span class="badge good">Chuẩn Pro 1:1</span>
        </div>

        <div class="line-up">
          <div class="tools">
            <label class="btn" style="cursor:pointer">
              <span>+ Nhập ảnh / RAW</span>
              <input type="file" id="klImport" accept="image/*,.dng,.cr2,.cr3,.nef,.arw,.raf,.orf" multiple hidden />
            </label>
            <button type="button" class="btn" id="klModeBtn">Ảnh màu</button>
            <button type="button" class="btn" id="klSplitBtn">So sánh Trước/Sau</button>
            <button type="button" class="btn" id="klCopyP">Chép chỉnh sửa</button>
            <button type="button" class="btn" id="klPasteP" disabled>Dán chỉnh sửa</button>
            <button type="button" class="btn danger" id="klReset">Đặt lại gốc</button>
          </div>
          <small id="klExif"></small>
        </div>

        <div style="display:grid;grid-template-columns:minmax(0,1.35fr) minmax(270px,1fr);gap:14px;align-items:start" class="kl-layout">
          <div class="form" style="gap:8px">
            <div style="position:relative;background:#0d1524;border-radius:14px;padding:8px;display:grid;place-items:center">
              <canvas id="klCanvas" class="miniapp-canvas" style="max-height:330px;touch-action:none"></canvas>
            </div>
            <div id="klSplitWrap" hidden class="line-up">
              <small>Vị trí đường so sánh Trước / Sau:</small>
              <input type="range" id="klSplitRange" min="5" max="95" value="50" style="flex:1" />
            </div>
            <div class="card phone-card" style="padding:10px 12px;gap:8px">
              <div class="line-up">
                <div class="tools" id="klStars"></div>
                <div class="tools" id="klLabels"></div>
              </div>
              <div id="klStrip" style="display:flex;gap:8px;overflow-x:auto;padding-bottom:2px"></div>
            </div>
          </div>

          <div class="card phone-card" style="padding:12px;gap:10px">
            <div>
              <div class="line-up" style="margin-bottom:4px">
                <small>Biểu đồ sáng RGB trực tiếp</small>
                <small id="klPhotoName"></small>
              </div>
              <canvas id="klHist" width="256" height="56" style="width:100%;height:56px;border-radius:8px;background:#0f1622"></canvas>
            </div>
            <div class="segmented" id="klTabs" style="max-width:100%;overflow-x:auto;scrollbar-width:none">
              ${PANELS.map(([id, txt]) => `<button type="button" data-p="${id}" aria-pressed="${id === activePanel}">${txt}</button>`).join('')}
            </div>
            <div id="klPanelBody" class="form" style="max-height:260px;overflow:auto;padding-right:4px"></div>
          </div>
        </div>
      </div>`;

    const canvas = container.querySelector('#klCanvas');
    const hist = container.querySelector('#klHist');
    const panelBody = container.querySelector('#klPanelBody');
    const curPhoto = () => photos[curIdx];

    function redraw() {
      const ph = curPhoto();
      processPixels(ph.src, ph.mask, canvas, hist, ph.params, showSplit, splitPos, activePanel === 'mask' && showMaskOverlay);
      canvas.style.cursor = activePanel === 'mask' && brushActive ? 'crosshair' : 'default';
      container.querySelector('#klExif').textContent = ph.exif;
      container.querySelector('#klPhotoName').textContent = ph.name;
      container.querySelector('#klModeBtn').textContent = ph.params.mode === 'bw' ? 'Đen trắng' : 'Ảnh màu';
      container.querySelector('#klSplitBtn').classList.toggle('primary', showSplit);
      container.querySelector('#klSplitWrap').hidden = !showSplit;
      renderMeta();
    }

    // Vẽ cọ Mặt nạ trực tiếp lên ảnh
    let painting = false;
    function paintAt(e) {
      if (activePanel !== 'mask' || !brushActive) return;
      const rect = canvas.getBoundingClientRect();
      const ph = curPhoto();
      const x = ((e.clientX - rect.left) / rect.width) * ph.mask.width;
      const y = ((e.clientY - rect.top) / rect.height) * ph.mask.height;
      const mctx = ph.mask.getContext('2d');
      mctx.save();
      mctx.globalCompositeOperation = eraseMode ? 'destination-out' : 'source-over';
      const grad = mctx.createRadialGradient(x, y, brushSize * 0.25, x, y, brushSize);
      grad.addColorStop(0, 'rgba(255,0,0,0.65)');
      grad.addColorStop(1, 'rgba(255,0,0,0)');
      mctx.fillStyle = grad;
      mctx.beginPath(); mctx.arc(x, y, brushSize, 0, Math.PI * 2); mctx.fill();
      mctx.restore();
      redraw();
    }
    canvas.addEventListener('pointerdown', (e) => { if (activePanel === 'mask' && brushActive) { painting = true; canvas.setPointerCapture(e.pointerId); paintAt(e); } });
    canvas.addEventListener('pointermove', (e) => { if (painting) paintAt(e); });
    canvas.addEventListener('pointerup', () => { painting = false; });

    function renderMeta() {
      const ph = curPhoto();
      const starsEl = container.querySelector('#klStars');
      starsEl.innerHTML = [1, 2, 3, 4, 5].map(n =>
        `<button type="button" class="icon-btn" style="width:26px;height:26px;color:${n <= ph.rating ? '#f2a600' : 'var(--text-2)'}" data-star="${n}">★</button>`
      ).join('');
      starsEl.querySelectorAll('[data-star]').forEach(b => { b.onclick = () => { ph.rating = Number(b.dataset.star); renderMeta(); }; });

      const labEl = container.querySelector('#klLabels');
      labEl.innerHTML = LABELS.map(l =>
        `<button type="button" class="btn" style="min-height:24px;padding:0 8px;font-size:11.5px;border-color:${ph.label === l ? 'var(--primary)' : 'var(--edge)'}" data-lab="${l}">${l !== 'Không' ? `<i style="width:8px;height:8px;border-radius:50%;background:${LABEL_COLORS[l]};display:inline-block"></i>` : ''}${l}</button>`
      ).join('');
      labEl.querySelectorAll('[data-lab]').forEach(b => { b.onclick = () => { ph.label = b.dataset.lab; renderMeta(); }; });

      const strip = container.querySelector('#klStrip');
      strip.innerHTML = photos.map((p, idx) => `
        <button type="button" data-idx="${idx}" style="flex:none;border:2px solid ${idx === curIdx ? 'var(--primary)' : 'var(--line)'};border-radius:10px;padding:4px 8px;background:var(--field);font-size:12px;display:flex;align-items:center;gap:6px">
          ${p.label !== 'Không' ? `<i style="width:8px;height:8px;border-radius:50%;background:${LABEL_COLORS[p.label]}"></i>` : ''}
          <span>${p.name}</span><small>${p.rating}★</small>
        </button>`).join('');
      strip.querySelectorAll('[data-idx]').forEach(b => { b.onclick = () => { curIdx = Number(b.dataset.idx); renderPanel(); redraw(); }; });
    }

    function sliderHtml(key, label, min, max) {
      const val = curPhoto().params[key];
      return `<label class="field" style="gap:2px"><span class="line-up"><span>${label}</span><b id="val-${key}">${val}</b></span><input type="range" data-k="${key}" min="${min}" max="${max}" value="${val}" /></label>`;
    }
    function bindSliders() {
      panelBody.querySelectorAll('input[type="range"][data-k]').forEach(inp => {
        inp.oninput = () => {
          curPhoto().params[inp.dataset.k] = Number(inp.value);
          const lbl = panelBody.querySelector(`#val-${inp.dataset.k}`);
          if (lbl) lbl.textContent = inp.value;
          redraw();
        };
      });
    }

    function renderPanel() {
      container.querySelectorAll('#klTabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === activePanel)));
      const p = curPhoto().params;

      if (activePanel === 'basic') {
        panelBody.innerHTML = [
          sliderHtml('temp', 'Nhiệt độ màu', -60, 60),
          sliderHtml('tint', 'Sắc lục tím', -60, 60),
          sliderHtml('exposure', 'Phơi sáng', -60, 60),
          sliderHtml('contrast', 'Tương phản', -60, 60),
          sliderHtml('highlights', 'Vùng sáng', -60, 60),
          sliderHtml('shadows', 'Vùng tối', -60, 60),
          sliderHtml('whites', 'Trắng', -50, 50),
          sliderHtml('blacks', 'Đen', -50, 50),
          sliderHtml('clarity', 'Độ trong', -50, 50),
          sliderHtml('dehaze', 'Khử mù', -50, 50),
          sliderHtml('vibrance', 'Độ rực', -60, 60),
          sliderHtml('saturation', 'Bão hòa', -80, 80)
        ].join('');
        bindSliders();
      } else if (activePanel === 'curve') {
        panelBody.innerHTML = [
          sliderHtml('curveDark', 'Đường cong — Vùng tối', -50, 50),
          sliderHtml('curveMid', 'Đường cong — Vùng giữa', -50, 50),
          sliderHtml('curveLight', 'Đường cong — Vùng sáng', -50, 50),
          sliderHtml('calRed', 'Hiệu chuẩn gốc Đỏ', -40, 40),
          sliderHtml('calGreen', 'Hiệu chuẩn gốc Lục', -40, 40),
          sliderHtml('calBlue', 'Hiệu chuẩn gốc Lam', -40, 40)
        ].join('');
        bindSliders();
      } else if (activePanel === 'hsl') {
        panelBody.innerHTML = `
          <div class="segmented" id="klHslSub">
            <button type="button" data-hs="hslH" aria-pressed="${hslSub === 'hslH'}">Sắc (Hue)</button>
            <button type="button" data-hs="hslS" aria-pressed="${hslSub === 'hslS'}">Bão hòa</button>
            <button type="button" data-hs="hslL" aria-pressed="${hslSub === 'hslL'}">Độ sáng</button>
          </div>
          ${HSL_NAMES.map((nm, i) => `
            <label class="field" style="gap:2px">
              <span class="line-up"><span>${nm}</span><b id="vhsl-${i}">${p[hslSub][i]}</b></span>
              <input type="range" data-hi="${i}" min="-60" max="60" value="${p[hslSub][i]}" />
            </label>`).join('')}`;
        panelBody.querySelectorAll('[data-hs]').forEach(b => { b.onclick = () => { hslSub = b.dataset.hs; renderPanel(); }; });
        panelBody.querySelectorAll('[data-hi]').forEach(inp => {
          inp.oninput = () => {
            const idx = Number(inp.dataset.hi);
            p[hslSub][idx] = Number(inp.value);
            panelBody.querySelector(`#vhsl-${idx}`).textContent = inp.value;
            redraw();
          };
        });
      } else if (activePanel === 'mask') {
        brushActive = true;
        panelBody.innerHTML = `
          <small>Kéo trực tiếp lên ảnh bên trái để vẽ vùng mặt nạ cục bộ.</small>
          <div class="tools">
            <button type="button" class="btn ${!eraseMode ? 'primary' : ''}" id="klBrDraw">Cọ vẽ</button>
            <button type="button" class="btn ${eraseMode ? 'primary' : ''}" id="klBrErase">Tẩy</button>
            <button type="button" class="btn ${p.maskInvert ? 'primary' : ''}" id="klBrInv">Đảo vùng</button>
            <button type="button" class="btn danger" id="klBrClr">Xoá mặt nạ</button>
          </div>
          <label class="check"><input type="checkbox" role="switch" id="klBrShow" ${showMaskOverlay ? 'checked' : ''} /><span>Tô đỏ vùng chọn</span></label>
          <label class="field"><span>Cỡ cọ (<b id="klBrSzV">${brushSize}px</b>)</span><input type="range" id="klBrSz" min="12" max="140" value="${brushSize}" /></label>
          ${sliderHtml('maskExp', 'Phơi sáng vùng chọn', -50, 50)}
          ${sliderHtml('maskTemp', 'Nhiệt độ vùng chọn', -50, 50)}
          ${sliderHtml('maskSat', 'Bão hòa vùng chọn', -80, 80)}`;
        bindSliders();
        panelBody.querySelector('#klBrDraw').onclick = () => { eraseMode = false; renderPanel(); };
        panelBody.querySelector('#klBrErase').onclick = () => { eraseMode = true; renderPanel(); };
        panelBody.querySelector('#klBrInv').onclick = () => { p.maskInvert = !p.maskInvert; renderPanel(); redraw(); };
        panelBody.querySelector('#klBrShow').onchange = e => { showMaskOverlay = e.target.checked; redraw(); };
        panelBody.querySelector('#klBrSz').oninput = e => { brushSize = Number(e.target.value); panelBody.querySelector('#klBrSzV').textContent = brushSize + 'px'; };
        panelBody.querySelector('#klBrClr').onclick = () => { const m = curPhoto().mask; m.getContext('2d').clearRect(0, 0, m.width, m.height); redraw(); notify('Đã xoá mặt nạ.'); };
        redraw();
      } else if (activePanel === 'split') {
        panelBody.innerHTML = [
          sliderHtml('splitShadowHue', 'Sắc vùng tối (0–360°)', 0, 360),
          sliderHtml('splitShadowSat', 'Bão hòa vùng tối', 0, 60),
          sliderHtml('splitHighHue', 'Sắc vùng sáng (0–360°)', 0, 360),
          sliderHtml('splitHighSat', 'Bão hòa vùng sáng', 0, 60)
        ].join('');
        bindSliders();
      } else if (activePanel === 'detail') {
        panelBody.innerHTML = [sliderHtml('vignette', 'Tối góc (Vignette)', -40, 70), sliderHtml('grain', 'Hạt phim (Grain)', 0, 60)].join('');
        bindSliders();
      } else if (activePanel === 'crop') {
        panelBody.innerHTML = `
          <label class="field"><span>Tỉ lệ khung cắt</span>
            <select id="klRatio">${[['free', 'Nguyên bản'], ['1:1', 'Vuông 1:1'], ['4:3', '4:3'], ['3:2', '3:2'], ['16:9', '16:9'], ['9:16', 'Dọc 9:16']].map(([v, t]) => `<option value="${v}" ${p.cropRatio === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
          </label>
          <div class="tools">
            <button type="button" class="btn" id="klRotL">Xoay trái 90°</button>
            <button type="button" class="btn" id="klRotR">Xoay phải 90°</button>
            <button type="button" class="btn" id="klFlipH">Lật ngang</button>
            <button type="button" class="btn" id="klFlipV">Lật dọc</button>
          </div>`;
        panelBody.querySelector('#klRatio').onchange = e => { p.cropRatio = e.target.value; redraw(); };
        panelBody.querySelector('#klRotL').onclick = () => { p.rotate = (p.rotate - 90) % 360; redraw(); };
        panelBody.querySelector('#klRotR').onclick = () => { p.rotate = (p.rotate + 90) % 360; redraw(); };
        panelBody.querySelector('#klFlipH').onclick = () => { p.flipH = !p.flipH; redraw(); };
        panelBody.querySelector('#klFlipV').onclick = () => { p.flipV = !p.flipV; redraw(); };
      } else if (activePanel === 'presets') {
        const all = [...BUILTIN_PRESETS, ...userPresets];
        panelBody.innerHTML = `
          <div class="tools">${all.map((pr, i) => `<button type="button" class="btn" data-pr="${i}">${pr.name}</button>`).join('')}</div>
          <div class="line-up" style="margin-top:8px"><input id="klNewPrName" placeholder="Đặt tên preset của tôi..." style="flex:1" /><button type="button" class="btn primary" id="klSavePr">Lưu</button></div>`;
        panelBody.querySelectorAll('[data-pr]').forEach(b => {
          b.onclick = () => { curPhoto().params = cloneParams({ ...DEFAULT_PARAMS, ...all[Number(b.dataset.pr)].p }); redraw(); notify(`Đã áp dụng "${all[Number(b.dataset.pr)].name}".`); };
        });
        panelBody.querySelector('#klSavePr').onclick = () => {
          const name = panelBody.querySelector('#klNewPrName').value.trim(); if (!name) return;
          userPresets.push({ name, p: cloneParams(curPhoto().params) }); localStorage.setItem(PRESET_KEY, JSON.stringify(userPresets)); renderPanel(); notify(`Đã lưu preset "${name}".`);
        };
      } else if (activePanel === 'ai') {
        const savedKey = localStorage.getItem('koh_gemini_key') || '';
        panelBody.innerHTML = `
          <small>Chỉnh ánh sáng tức thì hoặc nhập khoá Gemini API cá nhân để AI phân tích ảnh thật và tự chỉnh 12 thanh màu chuẩn xác.</small>
          <div class="pair">
            <label class="field"><span>Kịch bản nhanh</span>
              <select id="klAiMood"><option value="golden">Nắng chiều giờ vàng</option><option value="blue">Giờ xanh chạng vạng</option><option value="studio">Sáng phòng chụp trong trẻo</option><option value="fog">Sương mù mềm mại</option></select>
            </label>
            <label class="field"><span>Khoá Gemini API (tuỳ chọn)</span><input type="password" id="klAiKey" value="${savedKey}" placeholder="AIza..." /></label>
          </div>
          <label class="field"><span>Lời nhắc chỉnh ảnh bằng AI</span><input id="klAiPrompt" placeholder="Vd: Làm bầu trời ấm áp, tăng độ trong trẻo và giữ chi tiết vùng tối" /></label>
          <div class="tools">
            <button type="button" class="btn" id="klAiQuick">Áp kịch bản nhanh</button>
            <button type="button" class="btn primary" id="klAiCall">Gọi AI tự chỉnh thông số</button>
          </div>`;
        panelBody.querySelector('#klAiQuick').onclick = () => {
          const m = panelBody.querySelector('#klAiMood').value;
          const map = { golden: { temp: 28, exposure: 6, highlights: -14, shadows: 14, vibrance: 18 }, blue: { temp: -26, exposure: -8, contrast: 14, splitShadowHue: 215, splitShadowSat: 24 }, studio: { temp: 2, exposure: 12, contrast: 10, clarity: 18, whites: 10 }, fog: { dehaze: -26, contrast: -14, highlights: 12, saturation: -12 } };
          curPhoto().params = cloneParams({ ...curPhoto().params, ...map[m] }); redraw(); notify('Đã áp kịch bản ánh sáng.');
        };
        panelBody.querySelector('#klAiCall').onclick = async () => {
          const key = panelBody.querySelector('#klAiKey').value.trim();
          const promptTxt = panelBody.querySelector('#klAiPrompt').value.trim() || 'Cân bằng ánh sáng và màu sắc tự nhiên, chuyên nghiệp';
          if (!key) { notify('Hãy nhập khoá Gemini API cá nhân để gọi AI thật (hoặc dùng nút Áp kịch bản nhanh).', true); return; }
          localStorage.setItem('koh_gemini_key', key);
          notify('Đang gửi ảnh lên Gemini AI phân tích thông số...');
          try {
            const b64 = canvas.toDataURL('image/jpeg', 0.7).split(',')[1];
            const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: [{ text: `Trả về duy nhất 1 đối tượng JSON (không markdown) chứa các khóa số nguyên từ -50 đến 50: temp, tint, exposure, contrast, highlights, shadows, clarity, dehaze, vibrance, saturation, vignette để thực hiện yêu cầu: ${promptTxt}` }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }] }]
              })
            });
            const data = await res.json();
            const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
            const jsonMatch = txt.match(/\{[\s\S]*\}/);
            if (!jsonMatch) throw new Error(data?.error?.message || 'AI không trả về JSON hợp lệ');
            const adj = JSON.parse(jsonMatch[0]);
            Object.keys(adj).forEach(k => { if (typeof curPhoto().params[k] === 'number' && typeof adj[k] === 'number') curPhoto().params[k] = clamp(adj[k], -60, 60); });
            redraw(); notify('AI đã phân tích ảnh và áp dụng thông số thành công!');
          } catch (err) { notify(`Lỗi gọi AI: ${err.message}`, true); }
        };
      } else if (activePanel === 'export') {
        panelBody.innerHTML = `
          <div class="pair">
            <label class="field"><span>Định dạng</span><select id="klExFmt"><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label>
            <label class="field"><span>Chất lượng (%)</span><input type="number" id="klExQ" value="92" min="20" max="100" /></label>
          </div>
          <label class="field"><span>Đóng chữ / logo góc ảnh (tuỳ chọn)</span><input id="klExWm" placeholder="Ví dụ: Koh Ecosystem" /></label>
          <button type="button" class="btn primary" id="klExRun">Xuất &amp; Tải ảnh ngay</button>`;
        panelBody.querySelector('#klExRun').onclick = () => {
          const expC = document.createElement('canvas'); expC.width = canvas.width; expC.height = canvas.height;
          const ectx = expC.getContext('2d'); ectx.drawImage(canvas, 0, 0);
          const wm = panelBody.querySelector('#klExWm').value.trim();
          if (wm) { ectx.font = '600 20px "Fira Sans", sans-serif'; ectx.fillStyle = 'rgba(255,255,255,0.85)'; ectx.shadowColor = 'rgba(0,0,0,0.6)'; ectx.shadowBlur = 4; ectx.fillText(wm, 20, expC.height - 22); }
          const mime = panelBody.querySelector('#klExFmt').value, ext = mime.split('/')[1];
          expC.toBlob(blob => {
            if (!blob) return;
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${curPhoto().name.replace(/\.[^.]+$/, '')}-koh-light.${ext}`; a.click();
            notify(`Đã xuất ${a.download}`);
          }, mime, Number(panelBody.querySelector('#klExQ').value) / 100);
        };
      }
    }

    container.querySelectorAll('#klTabs button').forEach(b => { b.onclick = () => { activePanel = b.dataset.p; renderPanel(); redraw(); }; });
    container.querySelector('#klImport').onchange = async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      for (const f of files) {
        const ab = await f.arrayBuffer();
        const isRaw = /\.(dng|cr2|cr3|nef|arw|raf|orf)$/i.test(f.name);
        const exif = parseExifBasic(ab) || (isRaw ? 'Ảnh RAW máy ảnh' : 'Ảnh kỹ thuật số');
        const blob = isRaw ? (extractRawPreviewBlob(ab) || new Blob([ab])) : f;
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          const sc = Math.min(1, 1400 / Math.max(img.width, img.height));
          c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          photos.push({ id: 'u-' + Date.now() + Math.random(), name: f.name, src: c, mask: makeMaskCanvas(c.width, c.height), rating: 0, label: 'Không', exif: `${exif} • ${img.width}×${img.height}px`, params: cloneParams(DEFAULT_PARAMS) });
          curIdx = photos.length - 1; renderPanel(); redraw();
        };
        img.src = URL.createObjectURL(blob);
      }
      notify(`Đã nhập ${files.length} tệp ảnh/RAW vào Koh Light.`);
    };
    container.querySelector('#klModeBtn').onclick = () => { curPhoto().params.mode = curPhoto().params.mode === 'bw' ? 'color' : 'bw'; redraw(); };
    container.querySelector('#klSplitBtn').onclick = () => { showSplit = !showSplit; redraw(); };
    container.querySelector('#klSplitRange').oninput = e => { splitPos = Number(e.target.value); redraw(); };
    container.querySelector('#klCopyP').onclick = () => { copiedParams = cloneParams(curPhoto().params); container.querySelector('#klPasteP').disabled = false; notify('Đã chép thông số.'); };
    container.querySelector('#klPasteP').onclick = () => { if (!copiedParams) return; curPhoto().params = cloneParams(copiedParams); renderPanel(); redraw(); notify('Đã dán thông số.'); };
    container.querySelector('#klReset').onclick = () => {
      curPhoto().params = cloneParams(DEFAULT_PARAMS);
      const m = curPhoto().mask; m.getContext('2d').clearRect(0, 0, m.width, m.height);
      renderPanel(); redraw(); notify('Đã đưa ảnh về gốc.');
    };

    renderPanel();
    redraw();
  };
})();
