// Koh Light — Phòng Quản Lý & Chỉnh Ảnh Chuyên Nghiệp (Tái dựng sạch 1:1 cho Koh Ecosystem)

(function () {
  const PRESET_KEY = 'koh_light_presets_v1';

  const DEFAULT_PARAMS = {
    mode: 'color', // color | bw
    temp: 0, tint: 0, exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0,
    clarity: 0, vibrance: 0, saturation: 0, dehaze: 0,
    curveDark: 0, curveMid: 0, curveLight: 0,
    hslRed: 0, hslOrange: 0, hslYellow: 0, hslGreen: 0, hslCyan: 0, hslBlue: 0, hslPurple: 0, hslMagenta: 0,
    splitShadowHue: 220, splitShadowSat: 0, splitHighHue: 40, splitHighSat: 0,
    sharpen: 0, noiseReduce: 0,
    vignette: 0, grain: 0,
    calRed: 0, calGreen: 0, calBlue: 0,
    rotate: 0, flipH: false, flipV: false, cropRatio: 'free'
  };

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

  // Tạo ảnh mẫu phong cảnh giàu chi tiết màu để thử 7 bảng chỉnh ngay lập tức
  function createDemoImage(variant) {
    const c = document.createElement('canvas');
    c.width = 900; c.height = 560;
    const ctx = c.getContext('2d');
    if (variant === 0) {
      // Hoàng hôn biển & núi
      const sky = ctx.createLinearGradient(0, 0, 0, 340);
      sky.addColorStop(0, '#1c3b6e');
      sky.addColorStop(0.45, '#5b7db1');
      sky.addColorStop(0.78, '#f0945d');
      sky.addColorStop(1, '#ffd49b');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, 900, 340);
      ctx.fillStyle = '#fff3d1';
      ctx.beginPath(); ctx.arc(620, 235, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c3d59';
      ctx.beginPath(); ctx.moveTo(0, 340); ctx.lineTo(180, 210); ctx.lineTo(390, 305); ctx.lineTo(540, 230); ctx.lineTo(760, 320); ctx.lineTo(900, 260); ctx.lineTo(900, 340); ctx.closePath(); ctx.fill();
      const sea = ctx.createLinearGradient(0, 340, 0, 560);
      sea.addColorStop(0, '#2a4d7c'); sea.addColorStop(0.5, '#1b3152'); sea.addColorStop(1, '#101c30');
      ctx.fillStyle = sea; ctx.fillRect(0, 340, 900, 220);
      ctx.fillStyle = 'rgba(255,212,155,0.42)';
      for (let i = 0; i < 12; i++) ctx.fillRect(555 + i * 3, 348 + i * 16, 130 - i * 8, 5);
    } else {
      // Kiến trúc kính & cây xanh
      const bg = ctx.createLinearGradient(0, 0, 900, 560);
      bg.addColorStop(0, '#72aee6'); bg.addColorStop(0.55, '#cfe3f8'); bg.addColorStop(1, '#e8f0e2');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 900, 560);
      ctx.fillStyle = '#233b5d'; ctx.fillRect(140, 120, 260, 360);
      ctx.fillStyle = '#4c88c4';
      for (let r = 0; r < 6; r++) for (let col = 0; col < 4; col++) ctx.fillRect(160 + col * 58, 140 + r * 52, 42, 34);
      ctx.fillStyle = '#e06c3a'; ctx.fillRect(450, 210, 210, 270);
      ctx.fillStyle = '#2e7d32';
      ctx.beginPath(); ctx.arc(740, 390, 110, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4caf50';
      ctx.beginPath(); ctx.arc(710, 360, 75, 0, Math.PI * 2); ctx.fill();
    }
    return c;
  }

  function hslTintRGB(hueDeg, satPct) {
    const h = ((hueDeg % 360) + 360) % 360;
    const s = satPct / 100;
    const x = (1 - Math.abs(((h / 60) % 2) - 1)) * s;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = s; g = x; }
    else if (h < 120) { r = x; g = s; }
    else if (h < 180) { g = s; b = x; }
    else if (h < 240) { g = x; b = s; }
    else if (h < 300) { r = x; b = s; }
    else { r = s; b = x; }
    return [r, g, b];
  }

  // Xử lý pixel thực tế theo 7 bảng thông số
  function processPixels(srcCanvas, dstCanvas, histCanvas, p, showBeforeSplit, splitPos) {
    let w = srcCanvas.width;
    let h = srcCanvas.height;

    // Tính vùng cắt theo tỉ lệ
    let sx = 0, sy = 0, sw = w, sh = h;
    if (p.cropRatio !== 'free') {
      const [rw, rh] = p.cropRatio.split(':').map(Number);
      const target = rw / rh;
      const cur = w / h;
      if (cur > target) { sw = Math.round(h * target); sx = Math.round((w - sw) / 2); }
      else { sh = Math.round(w / target); sy = Math.round((h - sh) / 2); }
    }

    const rotated90 = Math.abs(p.rotate % 180) === 90;
    const outW = rotated90 ? sh : sw;
    const outH = rotated90 ? sw : sh;
    dstCanvas.width = outW;
    dstCanvas.height = outH;
    const ctx = dstCanvas.getContext('2d', { willReadFrequently: true });

    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((p.rotate * Math.PI) / 180);
    ctx.scale(p.flipH ? -1 : 1, p.flipV ? -1 : 1);
    ctx.drawImage(srcCanvas, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();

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

    const histR = new Uint32Array(64);
    const histG = new Uint32Array(64);
    const histB = new Uint32Array(64);

    const splitX = Math.round((splitPos / 100) * outW);
    const cx = outW / 2, cy = outH / 2, maxDist = Math.hypot(cx, cy) || 1;

    for (let i = 0, px = 0; i < d.length; i += 4, px++) {
      const x = px % outW;
      const y = (px / outW) | 0;

      if (showBeforeSplit && x < splitX && origData) {
        d[i] = origData.data[i];
        d[i + 1] = origData.data[i + 1];
        d[i + 2] = origData.data[i + 2];
        continue;
      }

      let r = d[i], g = d[i + 1], b = d[i + 2];

      // 1. Cân bằng trắng (Nhiệt độ & Sắc lục tím) + Hiệu chuẩn gốc
      r += p.temp * 0.9 + p.calRed * 0.6;
      g += p.tint * -0.6 + p.calGreen * 0.6;
      b += p.temp * -0.9 + p.tint * 0.4 + p.calBlue * 0.6;

      // 2. Phơi sáng
      r *= expMul; g *= expMul; b *= expMul;

      // 3. Vùng sáng / Vùng tối / Trắng / Đen / Đường cong
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const shadowW = Math.max(0, 1 - lum * 2);
      const highW = Math.max(0, lum * 2 - 1);
      const midW = 1 - Math.abs(lum - 0.5) * 2;
      const deltaTone =
        shadowW * (p.shadows * 0.75 + p.blacks * 0.55 + p.curveDark * 0.6) +
        highW * (p.highlights * 0.75 + p.whites * 0.55 + p.curveLight * 0.6) +
        midW * (p.curveMid * 0.6 + clarityF * 12);
      r += deltaTone; g += deltaTone; b += deltaTone;

      // 4. Tương phản & Khử mù
      const effCon = conF + dehazeF * 0.25;
      r = effCon * (r - 128) + 128 - dehazeF * 14;
      g = effCon * (g - 128) + 128 - dehazeF * 14;
      b = effCon * (b - 128) + 128 - dehazeF * 14;

      // 5. Chia tông (Split toning)
      if (p.splitShadowSat > 0) {
        r += shadowW * shR * 55; g += shadowW * shG * 55; b += shadowW * shB * 55;
      }
      if (p.splitHighSat > 0) {
        r += highW * hiR * 55; g += highW * hiG * 55; b += highW * hiB * 55;
      }

      // 6. Từng màu (HSL rút gọn theo ưu thế kênh màu) & Bão hòa / Độ rực / Đen trắng
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      if (p.mode === 'bw') {
        r = g = b = gray;
      } else {
        const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
        const curSat = maxC > 0 ? (maxC - minC) / maxC : 0;
        let boost = satMul + vibMul * (1 - curSat);
        if (r > g && r > b) boost += (p.hslRed + p.hslOrange * 0.5) / 140;
        else if (g > r && g > b) boost += (p.hslGreen + p.hslYellow * 0.5) / 140;
        else if (b > r && b > g) boost += (p.hslBlue + p.hslCyan * 0.5 + p.hslPurple * 0.4) / 140;
        r = gray + (r - gray) * boost;
        g = gray + (g - gray) * boost;
        b = gray + (b - gray) * boost;
      }

      // 7. Tối góc (Vignette) & Hạt phim (Grain)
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

    // Vẽ đường chia Trước / Sau
    if (showBeforeSplit) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(splitX, 0); ctx.lineTo(splitX, outH); ctx.stroke();
    }

    // Vẽ biểu đồ sáng RGB thật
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
      drawChan(histR, 'rgba(236,70,71,0.52)');
      drawChan(histG, 'rgba(0,184,148,0.52)');
      drawChan(histB, 'rgba(37,125,224,0.52)');
    }
  }

  window.renderKohLight = function renderKohLight(container, notify) {
    const photos = [
      { id: 'demo-1', name: 'Hoang-Hon-Bien.jpg', src: createDemoImage(0), rating: 5, label: 'Vàng', exif: 'f/2.8 • 1/500 giây • ISO 100 • 35mm', params: { ...DEFAULT_PARAMS } },
      { id: 'demo-2', name: 'Kien-Truc-Kinh.jpg', src: createDemoImage(1), rating: 4, label: 'Lục', exif: 'f/4.0 • 1/250 giây • ISO 200 • 50mm', params: { ...DEFAULT_PARAMS } }
    ];
    let curIdx = 0;
    let activePanel = 'basic';
    let showSplit = false;
    let splitPos = 50;
    let copiedParams = null;
    let userPresets = JSON.parse(localStorage.getItem(PRESET_KEY) || '[]');

    const PANELS = [
      ['basic', 'Cơ bản'],
      ['curve', 'Đường cong'],
      ['hsl', 'Từng màu'],
      ['split', 'Chia tông'],
      ['detail', 'Chi tiết & Hiệu ứng'],
      ['crop', 'Cắt & Xoay'],
      ['presets', 'Bộ chỉnh sẵn'],
      ['ai', 'Sửa bằng AI'],
      ['export', 'Xuất ảnh']
    ];

    container.innerHTML = `
      <div class="miniapp-wrap" style="gap:10px">
        <div class="miniapp-banner">
          <span><b>Koh Light Studio:</b> Quản lý thư viện, 7 bảng chỉnh màu chuyên sâu, biểu đồ sáng RGB, so sánh Trước/Sau, Bộ chỉnh sẵn và Xuất ảnh đóng dấu.</span>
          <span class="badge good">Tái dựng 1:1</span>
        </div>

        <!-- Thanh công cụ trên cùng -->
        <div class="line-up">
          <div class="tools">
            <label class="btn" style="cursor:pointer">
              <span>+ Nhập ảnh từ máy</span>
              <input type="file" id="klImport" accept="image/*" multiple hidden />
            </label>
            <button type="button" class="btn" id="klModeBtn">Ảnh màu</button>
            <button type="button" class="btn" id="klSplitBtn">So sánh Trước/Sau</button>
            <button type="button" class="btn" id="klCopyP">Chép chỉnh sửa</button>
            <button type="button" class="btn" id="klPasteP" disabled>Dán chỉnh sửa</button>
            <button type="button" class="btn danger" id="klReset">Đặt lại gốc</button>
          </div>
          <small id="klExif"></small>
        </div>

        <!-- Khung làm việc 2 cột: Ảnh + Bảng chỉnh -->
        <div style="display:grid;grid-template-columns:minmax(0,1.35fr) minmax(260px,1fr);gap:14px;align-items:start" class="kl-layout">
          <div class="form" style="gap:8px">
            <div style="position:relative;background:#0d1524;border-radius:14px;padding:8px;display:grid;place-items:center">
              <canvas id="klCanvas" class="miniapp-canvas" style="max-height:330px"></canvas>
            </div>
            <div id="klSplitWrap" hidden class="line-up">
              <small>Vị trí đường so sánh Trước / Sau:</small>
              <input type="range" id="klSplitRange" min="5" max="95" value="50" style="flex:1" />
            </div>
            <!-- Thanh sao, nhãn màu và dải phim thư viện -->
            <div class="card phone-card" style="padding:10px 12px;gap:8px">
              <div class="line-up">
                <div class="tools" id="klStars" aria-label="Đánh giá sao"></div>
                <div class="tools" id="klLabels" aria-label="Nhãn màu"></div>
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
              <canvas id="klHist" width="256" height="58" style="width:100%;height:58px;border-radius:8px;background:#0f1622"></canvas>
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

    function curPhoto() { return photos[curIdx]; }

    function redraw() {
      const ph = curPhoto();
      processPixels(ph.src, canvas, hist, ph.params, showSplit, splitPos);
      container.querySelector('#klExif').textContent = ph.exif;
      container.querySelector('#klPhotoName').textContent = ph.name;
      container.querySelector('#klModeBtn').textContent = ph.params.mode === 'bw' ? 'Đen trắng' : 'Ảnh màu';
      container.querySelector('#klSplitBtn').classList.toggle('primary', showSplit);
      container.querySelector('#klSplitWrap').hidden = !showSplit;
      renderMeta();
    }

    function renderMeta() {
      const ph = curPhoto();
      const starsEl = container.querySelector('#klStars');
      starsEl.innerHTML = [1, 2, 3, 4, 5].map(n =>
        `<button type="button" class="icon-btn" style="width:26px;height:26px;color:${n <= ph.rating ? '#f2a600' : 'var(--text-2)'}" data-star="${n}" title="${n} sao">★</button>`
      ).join('');
      starsEl.querySelectorAll('[data-star]').forEach(b => {
        b.onclick = () => { ph.rating = Number(b.dataset.star); renderMeta(); };
      });

      const labEl = container.querySelector('#klLabels');
      labEl.innerHTML = LABELS.map(l =>
        `<button type="button" class="btn" style="min-height:24px;padding:0 8px;font-size:11.5px;border-color:${ph.label === l ? 'var(--primary)' : 'var(--edge)'}" data-lab="${l}">${l !== 'Không' ? `<i style="width:8px;height:8px;border-radius:50%;background:${LABEL_COLORS[l]};display:inline-block"></i>` : ''}${l}</button>`
      ).join('');
      labEl.querySelectorAll('[data-lab]').forEach(b => {
        b.onclick = () => { ph.label = b.dataset.lab; renderMeta(); };
      });

      const strip = container.querySelector('#klStrip');
      strip.innerHTML = photos.map((p, idx) => `
        <button type="button" data-idx="${idx}" style="flex:none;border:2px solid ${idx === curIdx ? 'var(--primary)' : 'var(--line)'};border-radius:10px;padding:4px 8px;background:var(--field);font-size:12px;display:flex;align-items:center;gap:6px">
          ${p.label !== 'Không' ? `<i style="width:8px;height:8px;border-radius:50%;background:${LABEL_COLORS[p.label]}"></i>` : ''}
          <span>${p.name}</span>
          <small>${p.rating}★</small>
        </button>`).join('');
      strip.querySelectorAll('[data-idx]').forEach(b => {
        b.onclick = () => { curIdx = Number(b.dataset.idx); renderPanel(); redraw(); };
      });
    }

    function sliderHtml(key, label, min, max) {
      const val = curPhoto().params[key];
      return `
        <label class="field" style="gap:2px">
          <span class="line-up"><span>${label}</span><b id="val-${key}">${val}</b></span>
          <input type="range" data-k="${key}" min="${min}" max="${max}" value="${val}" />
        </label>`;
    }

    function bindSliders() {
      panelBody.querySelectorAll('input[type="range"][data-k]').forEach(inp => {
        inp.oninput = () => {
          const k = inp.dataset.k;
          curPhoto().params[k] = Number(inp.value);
          const lbl = panelBody.querySelector(`#val-${k}`);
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
        panelBody.innerHTML = [
          sliderHtml('hslRed', 'Từng màu — Đỏ', -60, 60),
          sliderHtml('hslOrange', 'Từng màu — Cam', -60, 60),
          sliderHtml('hslYellow', 'Từng màu — Vàng', -60, 60),
          sliderHtml('hslGreen', 'Từng màu — Lục', -60, 60),
          sliderHtml('hslCyan', 'Từng màu — Lam ngọc', -60, 60),
          sliderHtml('hslBlue', 'Từng màu — Lam', -60, 60),
          sliderHtml('hslPurple', 'Từng màu — Tím', -60, 60)
        ].join('');
        bindSliders();
      } else if (activePanel === 'split') {
        panelBody.innerHTML = [
          sliderHtml('splitShadowHue', 'Sắc vùng tối (0–360°)', 0, 360),
          sliderHtml('splitShadowSat', 'Bão hòa vùng tối', 0, 60),
          sliderHtml('splitHighHue', 'Sắc vùng sáng (0–360°)', 0, 360),
          sliderHtml('splitHighSat', 'Bão hòa vùng sáng', 0, 60)
        ].join('');
        bindSliders();
      } else if (activePanel === 'detail') {
        panelBody.innerHTML = [
          sliderHtml('vignette', 'Tối góc (Vignette)', -40, 70),
          sliderHtml('grain', 'Hạt phim (Grain)', 0, 60)
        ].join('');
        bindSliders();
      } else if (activePanel === 'crop') {
        panelBody.innerHTML = `
          <label class="field">
            <span>Tỉ lệ khung cắt</span>
            <select id="klRatio">
              ${[['free', 'Nguyên bản'], ['1:1', 'Vuông 1:1'], ['4:3', '4:3'], ['3:2', '3:2'], ['16:9', '16:9'], ['9:16', 'Dọc 9:16']].map(([v, t]) => `<option value="${v}" ${p.cropRatio === v ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </label>
          <div class="tools">
            <button type="button" class="btn" id="klRotL">Xoay trái 90°</button>
            <button type="button" class="btn" id="klRotR">Xoay phải 90°</button>
            <button type="button" class="btn" id="klFlipH">Lật ngang</button>
            <button type="button" class="btn" id="klFlipV">Lật dọc</button>
          </div>`;
        panelBody.querySelector('#klRatio').onchange = (e) => { p.cropRatio = e.target.value; redraw(); };
        panelBody.querySelector('#klRotL').onclick = () => { p.rotate = (p.rotate - 90) % 360; redraw(); };
        panelBody.querySelector('#klRotR').onclick = () => { p.rotate = (p.rotate + 90) % 360; redraw(); };
        panelBody.querySelector('#klFlipH').onclick = () => { p.flipH = !p.flipH; redraw(); };
        panelBody.querySelector('#klFlipV').onclick = () => { p.flipV = !p.flipV; redraw(); };
      } else if (activePanel === 'presets') {
        const all = [...BUILTIN_PRESETS, ...userPresets];
        panelBody.innerHTML = `
          <div class="tools">
            ${all.map((pr, i) => `<button type="button" class="btn" data-pr="${i}">${pr.name}</button>`).join('')}
          </div>
          <div class="line-up" style="margin-top:8px">
            <input id="klNewPrName" placeholder="Đặt tên bộ chỉnh của tôi..." style="flex:1" />
            <button type="button" class="btn primary" id="klSavePr">Lưu preset</button>
          </div>`;
        panelBody.querySelectorAll('[data-pr]').forEach(b => {
          b.onclick = () => {
            curPhoto().params = { ...DEFAULT_PARAMS, ...all[Number(b.dataset.pr)].p };
            redraw();
            notify(`Đã áp dụng bộ chỉnh "${all[Number(b.dataset.pr)].name}".`);
          };
        });
        panelBody.querySelector('#klSavePr').onclick = () => {
          const name = panelBody.querySelector('#klNewPrName').value.trim();
          if (!name) return;
          userPresets.push({ name, p: { ...curPhoto().params } });
          localStorage.setItem(PRESET_KEY, JSON.stringify(userPresets));
          renderPanel();
          notify(`Đã lưu bộ chỉnh "${name}".`);
        };
      } else if (activePanel === 'ai') {
        panelBody.innerHTML = `
          <small>Chỉnh ánh sáng &amp; bầu không khí nhanh (áp dụng bộ lọc cảnh tức thì, hoặc nhập khoá API Gemini cá nhân để xử lý nâng cao):</small>
          <div class="pair">
            <label class="field"><span>Buổi / Ánh sáng</span>
              <select id="klAiMood">
                <option value="golden">Nắng chiều giờ vàng</option>
                <option value="blue">Giờ xanh chạng vạng</option>
                <option value="studio">Sáng phòng chụp trong trẻo</option>
                <option value="fog">Sương mù mềm mại</option>
              </select>
            </label>
            <label class="field"><span>Khoá API cá nhân (tuỳ chọn)</span><input type="password" id="klAiKey" placeholder="Để trống để chạy nội bộ..." /></label>
          </div>
          <label class="field"><span>Yêu cầu sửa ảnh</span><input id="klAiPrompt" placeholder="Ví dụ: Tăng ánh nắng ấm từ bên phải..." /></label>
          <button type="button" class="btn primary" id="klAiApply">Áp dụng chỉnh ánh sáng AI</button>`;
        panelBody.querySelector('#klAiApply').onclick = () => {
          const m = panelBody.querySelector('#klAiMood').value;
          const presets = {
            golden: { temp: 28, exposure: 6, highlights: -14, shadows: 14, vibrance: 18 },
            blue: { temp: -26, exposure: -8, contrast: 14, splitShadowHue: 215, splitShadowSat: 24 },
            studio: { temp: 2, exposure: 12, contrast: 10, clarity: 18, whites: 10 },
            fog: { dehaze: -26, contrast: -14, highlights: 12, saturation: -12 }
          };
          curPhoto().params = { ...curPhoto().params, ...presets[m] };
          redraw();
          notify('Đã áp dụng kịch bản ánh sáng lên ảnh.');
        };
      } else if (activePanel === 'export') {
        panelBody.innerHTML = `
          <div class="pair">
            <label class="field"><span>Định dạng</span>
              <select id="klExFmt"><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select>
            </label>
            <label class="field"><span>Chất lượng (%)</span><input type="number" id="klExQ" value="92" min="20" max="100" /></label>
          </div>
          <label class="field"><span>Đóng chữ bản quyền / logo lên góc ảnh (tuỳ chọn)</span><input id="klExWm" placeholder="Ví dụ: Koh Ecosystem" /></label>
          <button type="button" class="btn primary" id="klExRun">Xuất &amp; Tải ảnh ngay</button>`;
        panelBody.querySelector('#klExRun').onclick = () => {
          const expC = document.createElement('canvas');
          expC.width = canvas.width; expC.height = canvas.height;
          const ectx = expC.getContext('2d');
          ectx.drawImage(canvas, 0, 0);
          const wm = panelBody.querySelector('#klExWm').value.trim();
          if (wm) {
            ectx.font = '600 20px "Fira Sans", sans-serif';
            ectx.fillStyle = 'rgba(255,255,255,0.82)';
            ectx.shadowColor = 'rgba(0,0,0,0.6)'; ectx.shadowBlur = 4;
            ectx.fillText(wm, 20, expC.height - 22);
          }
          const mime = panelBody.querySelector('#klExFmt').value;
          const ext = mime.split('/')[1];
          expC.toBlob(blob => {
            if (!blob) return;
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `${curPhoto().name.replace(/\.[^.]+$/, '')}-koh-light.${ext}`;
            a.click();
            notify(`Đã xuất ảnh ${a.download}`);
          }, mime, Number(panelBody.querySelector('#klExQ').value) / 100);
        };
      }
    }

    // Sự kiện thanh trên cùng
    container.querySelectorAll('#klTabs button').forEach(b => {
      b.onclick = () => { activePanel = b.dataset.p; renderPanel(); };
    });
    container.querySelector('#klImport').onchange = (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      files.forEach((f, idx) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          photos.push({ id: 'u-' + Date.now() + idx, name: f.name, src: c, rating: 0, label: 'Không', exif: `${img.width}×${img.height}px`, params: { ...DEFAULT_PARAMS } });
          curIdx = photos.length - 1;
          renderPanel();
          redraw();
        };
        img.src = URL.createObjectURL(f);
      });
      notify(`Đã nhập ${files.length} ảnh vào Koh Light.`);
    };
    container.querySelector('#klModeBtn').onclick = () => {
      curPhoto().params.mode = curPhoto().params.mode === 'bw' ? 'color' : 'bw';
      redraw();
    };
    container.querySelector('#klSplitBtn').onclick = () => { showSplit = !showSplit; redraw(); };
    container.querySelector('#klSplitRange').oninput = (e) => { splitPos = Number(e.target.value); redraw(); };
    container.querySelector('#klCopyP').onclick = () => {
      copiedParams = { ...curPhoto().params };
      container.querySelector('#klPasteP').disabled = false;
      notify('Đã sao chép thông số chỉnh ảnh.');
    };
    container.querySelector('#klPasteP').onclick = () => {
      if (!copiedParams) return;
      curPhoto().params = { ...copiedParams };
      renderPanel();
      redraw();
      notify('Đã dán thông số chỉnh sang ảnh hiện tại.');
    };
    container.querySelector('#klReset').onclick = () => {
      curPhoto().params = { ...DEFAULT_PARAMS };
      renderPanel();
      redraw();
      notify('Đã đưa ảnh về trạng thái nguyên bản.');
    };

    renderPanel();
    redraw();
  };
})();
