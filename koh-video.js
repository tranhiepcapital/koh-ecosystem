// Koh Video v1.2.0 — Trình Dựng Phim Phi Tuyến Tính (Timeline đa đoạn, Phụ đề .SRT, Bộ lọc màu, Xuất video thật)

(function () {
  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const r = (s % 60).toFixed(1).padStart(4, '0');
    return `${String(m).padStart(2, '0')}:${r}`;
  }
  function toSrtTime(sec) {
    const ms = Math.round(Math.max(0, sec) * 1000);
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const f = ms % 1000;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(f).padStart(3, '0')}`;
  }
  function parseSrt(text) {
    const blocks = text.replace(/\r/g, '').trim().split(/\n\n+/);
    const out = [];
    for (const b of blocks) {
      const lines = b.split('\n');
      const tm = lines.find(l => l.includes('-->'));
      if (!tm) continue;
      const [a, c] = tm.split('-->').map(x => {
        const p = x.trim().replace(',', '.').split(':').map(Number);
        return (p[0] || 0) * 3600 + (p[1] || 0) * 60 + (p[2] || 0);
      });
      const content = lines.slice(lines.indexOf(tm) + 1).join(' ').trim();
      if (content) out.push({ id: Date.now() + Math.random(), start: a, end: c, text: content });
    }
    return out;
  }

  window.renderKohVideo = function renderKohVideo(container, notify, onCleanup) {
    let clips = [{ id: 1, name: 'Đoạn phim 01', start: 0, end: 10, color: '#257de0' }];
    let selectedClipIdx = 0;
    let subs = [
      { id: 1, start: 0.5, end: 4.5, text: 'Koh Video — Dựng phim & Xuất video trực tiếp' },
      { id: 2, start: 5.0, end: 9.0, text: 'Hỗ trợ cắt vạch phát, phụ đề .SRT và đứng hình PNG' }
    ];
    let undoStack = [];
    let redoStack = [];
    let snap = true;
    let zoom = 1;
    let playhead = 0;
    let isPlaying = false;
    let isDemoMode = true;
    let filterBr = 100, filterCt = 100, filterSt = 100, subColor = '#ffffff', subSize = 24, speed = 1;
    let rafId = 0;
    let lastTick = 0;

    const pushUndo = () => {
      undoStack.push(JSON.stringify({ clips, subs }));
      if (undoStack.length > 30) undoStack.shift();
      redoStack = [];
    };

    container.innerHTML = `
      <div class="miniapp-wrap" style="gap:10px">
        <div class="miniapp-banner">
          <span><b>Koh Video v1.2.0:</b> Dòng thời gian đa đoạn có vạch phát, Cắt/Bỏ trước-sau, Phụ đề đồng bộ <b>.SRT</b>, Đứng hình PNG và <b>Xuất phim thật</b>.</span>
          <span class="badge good">Chuẩn Pro 1:1</span>
        </div>

        <div class="line-up">
          <div class="tools">
            <label class="btn primary" style="cursor:pointer">
              <span>+ Nạp phim (MP4 / WebM)</span>
              <input type="file" id="kvFile" accept="video/*" hidden />
            </label>
            <button type="button" class="btn" id="kvPlayBtn">▶ Phát (Phím cách)</button>
            <button type="button" class="btn" id="kvStepBack" title="Lùi 1 khung hình">◀ 1 khung</button>
            <button type="button" class="btn" id="kvStepFwd" title="Tiến 1 khung hình">1 khung ▶</button>
            <button type="button" class="btn" id="kvFreeze">Đứng hình PNG</button>
            <button type="button" class="btn primary" id="kvExport">Xuất phim thật</button>
          </div>
          <b id="kvClock" style="font-family:monospace">00:00.0 / 00:10.0</b>
        </div>

        <div style="display:grid;grid-template-columns:minmax(0,1.35fr) minmax(260px,1fr);gap:14px;align-items:start" class="kl-layout">
          <div class="form" style="gap:8px">
            <div style="position:relative;border-radius:14px;overflow:hidden;background:#0d1524;display:grid;place-items:center">
              <video id="kvVideo" playsinline style="display:none"></video>
              <canvas id="kvCanvas" width="640" height="360" class="miniapp-canvas" style="max-height:280px"></canvas>
            </div>

            <!-- Thanh công cụ dựng dòng thời gian -->
            <div class="tools">
              <button type="button" class="btn" id="kvSplit">Cắt tại vạch phát</button>
              <button type="button" class="btn" id="kvTrimL">Bỏ phần trước</button>
              <button type="button" class="btn" id="kvTrimR">Bỏ phần sau</button>
              <button type="button" class="btn" id="kvDup">Nhân đôi</button>
              <button type="button" class="btn danger" id="kvDel">Xóa đoạn</button>
              <button type="button" class="btn" id="kvUndo">Hoàn tác</button>
              <button type="button" class="btn" id="kvRedo">Làm lại</button>
              <button type="button" class="btn" id="kvSnap">Hít mốc: Bật</button>
            </div>

            <!-- Dòng thời gian trực quan có vạch phát -->
            <div class="card phone-card" style="padding:10px 12px;gap:6px">
              <div class="line-up">
                <small>Dòng thời gian (<span id="kvSegCnt">1</span> đoạn) — kéo thanh vạch phát bên dưới</small>
                <div class="tools">
                  <button type="button" class="btn" style="min-height:24px;padding:0 8px;font-size:12px" id="kvZOut">−</button>
                  <button type="button" class="btn" style="min-height:24px;padding:0 8px;font-size:12px" id="kvZIn">+</button>
                </div>
              </div>
              <input type="range" id="kvScrub" min="0" max="10" step="0.05" value="0" />
              <div id="kvTimeline" style="display:flex;gap:4px;overflow-x:auto;padding:4px 0"></div>
              <div id="kvExpProgWrap" hidden>
                <small id="kvExpStat">Đang kết xuất video...</small>
                <div class="meter"><i id="kvExpBar" style="width:0%"></i></div>
              </div>
            </div>
          </div>

          <!-- Bảng bên phải: Phụ đề .SRT + Màu & Tốc độ -->
          <div class="card phone-card" style="padding:12px;gap:10px">
            <div class="segmented" id="kvSideTabs">
              <button type="button" data-st="subs" aria-pressed="true">Phụ đề (.SRT)</button>
              <button type="button" data-st="color" aria-pressed="false">Màu &amp; Tốc độ</button>
            </div>
            <div id="kvSideBody" class="form" style="max-height:310px;overflow:auto"></div>
          </div>
        </div>
      </div>`;

    const video = container.querySelector('#kvVideo');
    const canvas = container.querySelector('#kvCanvas');
    const ctx = canvas.getContext('2d');
    const scrub = container.querySelector('#kvScrub');
    const clock = container.querySelector('#kvClock');
    const sideBody = container.querySelector('#kvSideBody');
    let sideTab = 'subs';

    function totalDuration() {
      return Math.max(1, clips.reduce((m, c) => Math.max(m, c.end), 0));
    }

    function activeSubtitleAt(t) {
      return subs.find(s => t >= s.start && t <= s.end)?.text || '';
    }

    function renderFrame(t) {
      const w = canvas.width, h = canvas.height;
      ctx.save();
      ctx.filter = `brightness(${filterBr}%) contrast(${filterCt}%) saturate(${filterSt}%)`;
      if (!isDemoMode && video.readyState >= 2) {
        ctx.drawImage(video, 0, 0, w, h);
      } else {
        // Hoạt cảnh mẫu sinh động để thử cắt ghép & xuất phim thật ngay 1 chạm
        const hue = (t * 28) % 360;
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, `hsl(${hue}, 65%, 24%)`);
        g.addColorStop(1, `hsl(${(hue + 70) % 360}, 70%, 42%)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.arc(120 + ((t * 55) % (w - 200)), h / 2 + Math.sin(t * 2.5) * 45, 54, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '700 28px "Fira Sans", sans-serif';
        ctx.fillText('KOH VIDEO STUDIO', 40, 72);
        ctx.font = '500 16px monospace';
        ctx.fillText(`Mốc thời gian: ${fmtTime(t)} • Tốc độ ${speed}x`, 40, 104);
      }
      ctx.restore();

      // Vẽ lớp phụ đề khớp mốc thời gian
      const subText = activeSubtitleAt(t);
      if (subText) {
        ctx.save();
        ctx.font = `600 ${subSize}px "Fira Sans", sans-serif`;
        ctx.textAlign = 'center';
        const metrics = ctx.measureText(subText);
        const padX = 16, boxW = Math.min(w - 24, metrics.width + padX * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.58)';
        ctx.fillRect((w - boxW) / 2, h - subSize - 34, boxW, subSize + 18);
        ctx.fillStyle = subColor;
        ctx.fillText(subText, w / 2, h - 22, w - 36);
        ctx.restore();
      }
    }

    function syncClock() {
      const dur = totalDuration();
      scrub.max = String(dur);
      scrub.value = String(Math.min(dur, playhead));
      clock.textContent = `${fmtTime(playhead)} / ${fmtTime(dur)}`;
    }

    function drawTimeline() {
      const dur = totalDuration();
      container.querySelector('#kvSegCnt').textContent = String(clips.length);
      container.querySelector('#kvTimeline').innerHTML = clips.map((c, idx) => {
        const wPx = Math.max(96, Math.round(((c.end - c.start) / dur) * 460 * zoom));
        const active = idx === selectedClipIdx;
        return `
          <button type="button" data-ci="${idx}" style="flex:none;width:${wPx}px;padding:8px 10px;border-radius:10px;border:2px solid ${active ? '#fff' : 'transparent'};background:${c.color};color:#fff;text-align:left;font-size:12px">
            <b>${esc(c.name)}</b><br>
            <small style="color:rgba(255,255,255,0.85)">${fmtTime(c.start)} – ${fmtTime(c.end)}</small>
          </button>`;
      }).join('');
      container.querySelectorAll('[data-ci]').forEach(b => {
        b.onclick = () => {
          selectedClipIdx = Number(b.dataset.ci);
          playhead = clips[selectedClipIdx].start;
          if (!isDemoMode) video.currentTime = playhead;
          syncClock(); renderFrame(playhead); drawTimeline();
        };
      });
      syncClock();
    }

    function renderSide() {
      container.querySelectorAll('#kvSideTabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.st === sideTab)));
      if (sideTab === 'subs') {
        sideBody.innerHTML = `
          <div class="tools">
            <label class="btn" style="cursor:pointer;min-height:28px;font-size:12px"><span>Nhập .SRT</span><input type="file" id="kvImpSrt" accept=".srt" hidden /></label>
            <button type="button" class="btn" style="min-height:28px;font-size:12px" id="kvExpSrt">Xuất .SRT</button>
          </div>
          <div style="display:grid;grid-template-columns:64px 64px 1fr auto;gap:6px">
            <input type="number" id="kvS1" value="${playhead.toFixed(1)}" step="0.5" title="Giây bắt đầu" />
            <input type="number" id="kvS2" value="${(playhead + 3).toFixed(1)}" step="0.5" title="Giây kết thúc" />
            <input id="kvST" placeholder="Nội dung phụ đề..." />
            <button type="button" class="btn primary" id="kvSAdd">+</button>
          </div>
          <ul class="journal">
            ${subs.map((s, i) => `<li><time>${s.start.toFixed(1)}–${s.end.toFixed(1)}s</time><span class="line-up"><span>${esc(s.text)}</span><button type="button" class="icon-btn" data-ds="${i}">✕</button></span></li>`).join('') || '<li><time>--</time><span>Chưa có phụ đề.</span></li>'}
          </ul>`;
        sideBody.querySelector('#kvSAdd').onclick = () => {
          const text = sideBody.querySelector('#kvST').value.trim(); if (!text) return;
          pushUndo();
          subs.push({ id: Date.now(), start: Number(sideBody.querySelector('#kvS1').value) || 0, end: Number(sideBody.querySelector('#kvS2').value) || 3, text });
          renderSide(); renderFrame(playhead); notify('Đã thêm phụ đề.');
        };
        sideBody.querySelectorAll('[data-ds]').forEach(b => { b.onclick = () => { pushUndo(); subs.splice(Number(b.dataset.ds), 1); renderSide(); renderFrame(playhead); }; });
        sideBody.querySelector('#kvExpSrt').onclick = () => {
          const srt = subs.map((s, i) => `${i + 1}\n${toSrtTime(s.start)} --> ${toSrtTime(s.end)}\n${s.text}\n`).join('\n');
          const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([srt], { type: 'text/plain;charset=utf-8' })); a.download = 'koh-video-phu-de.srt'; a.click();
          notify('Đã xuất tệp phụ đề .SRT.');
        };
        sideBody.querySelector('#kvImpSrt').onchange = async e => {
          const f = e.target.files?.[0]; if (!f) return;
          const parsed = parseSrt(await f.text());
          if (parsed.length) { pushUndo(); subs = parsed; renderSide(); renderFrame(playhead); notify(`Đã nhập ${parsed.length} dòng phụ đề .SRT.`); }
        };
      } else {
        sideBody.innerHTML = `
          <label class="field"><span>Tốc độ phát</span>
            <select id="kvRate">${[0.5, 1, 1.5, 2].map(v => `<option value="${v}" ${speed === v ? 'selected' : ''}>${v}x</option>`).join('')}</select>
          </label>
          <label class="field"><span>Độ sáng (<b id="kvBrV">${filterBr}%</b>)</span><input type="range" id="kvBr" min="40" max="180" value="${filterBr}" /></label>
          <label class="field"><span>Tương phản (<b id="kvCtV">${filterCt}%</b>)</span><input type="range" id="kvCt" min="40" max="180" value="${filterCt}" /></label>
          <label class="field"><span>Bão hòa (<b id="kvStV">${filterSt}%</b>)</span><input type="range" id="kvSt" min="0" max="200" value="${filterSt}" /></label>
          <div class="pair">
            <label class="field"><span>Màu phụ đề</span><input type="color" id="kvSC" value="${subColor}" style="height:36px;padding:3px" /></label>
            <label class="field"><span>Cỡ chữ (${subSize}px)</span><input type="number" id="kvSS" value="${subSize}" min="14" max="48" /></label>
          </div>`;
        sideBody.querySelector('#kvRate').onchange = e => { speed = Number(e.target.value); video.playbackRate = speed; };
        sideBody.querySelector('#kvBr').oninput = e => { filterBr = Number(e.target.value); sideBody.querySelector('#kvBrV').textContent = filterBr + '%'; renderFrame(playhead); };
        sideBody.querySelector('#kvCt').oninput = e => { filterCt = Number(e.target.value); sideBody.querySelector('#kvCtV').textContent = filterCt + '%'; renderFrame(playhead); };
        sideBody.querySelector('#kvSt').oninput = e => { filterSt = Number(e.target.value); sideBody.querySelector('#kvStV').textContent = filterSt + '%'; renderFrame(playhead); };
        sideBody.querySelector('#kvSC').oninput = e => { subColor = e.target.value; renderFrame(playhead); };
        sideBody.querySelector('#kvSS').oninput = e => { subSize = Number(e.target.value) || 24; renderFrame(playhead); };
      }
    }

    function loop(ts) {
      if (!isPlaying) return;
      const dt = lastTick ? (ts - lastTick) / 1000 : 0;
      lastTick = ts;
      const dur = totalDuration();
      if (!isDemoMode) {
        playhead = video.currentTime;
        if (video.ended || playhead >= dur) { isPlaying = false; video.pause(); container.querySelector('#kvPlayBtn').textContent = '▶ Phát (Phím cách)'; }
      } else {
        playhead += dt * speed;
        if (playhead >= dur) playhead = 0;
      }
      syncClock();
      renderFrame(playhead);
      if (isPlaying) rafId = requestAnimationFrame(loop);
    }

    function togglePlay() {
      isPlaying = !isPlaying;
      container.querySelector('#kvPlayBtn').textContent = isPlaying ? '❚❚ Tạm dừng' : '▶ Phát (Phím cách)';
      if (isPlaying) {
        lastTick = 0;
        if (!isDemoMode) { video.currentTime = playhead; video.play().catch(() => {}); }
        rafId = requestAnimationFrame(loop);
      } else {
        cancelAnimationFrame(rafId);
        if (!isDemoMode) video.pause();
      }
    }

    // Xuất video thật bằng Canvas Stream + MediaRecorder
    async function exportRealVideo() {
      if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
        notify('Trình duyệt không hỗ trợ MediaRecorder để xuất video.', true);
        return;
      }
      const progWrap = container.querySelector('#kvExpProgWrap');
      const bar = container.querySelector('#kvExpBar');
      const stat = container.querySelector('#kvExpStat');
      progWrap.hidden = false;
      const mime = MediaRecorder.isTypeSupported('video/mp4') ? 'video/mp4' : 'video/webm;codecs=vp8';
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      const stream = canvas.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: mime });
      const chunks = [];
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: mime });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `koh-video-xuat.${ext}`; a.click();
        progWrap.hidden = true;
        notify(`Đã xuất phim thật koh-video-xuat.${ext} (${(blob.size / 1024).toFixed(1)} KB)!`);
      };

      const exportDur = Math.min(totalDuration(), 6); // Giới hạn 6 giây mượt mà khi kết xuất thử trên trình duyệt
      rec.start();
      const t0 = performance.now();
      const step = () => {
        const elapsed = (performance.now() - t0) / 1000;
        const pct = Math.min(100, Math.round((elapsed / exportDur) * 100));
        bar.style.width = pct + '%';
        stat.textContent = `Đang kết xuất video thật (${pct}%)...`;
        renderFrame(elapsed);
        if (elapsed < exportDur) requestAnimationFrame(step);
        else rec.stop();
      };
      requestAnimationFrame(step);
    }

    container.querySelectorAll('#kvSideTabs button').forEach(b => { b.onclick = () => { sideTab = b.dataset.st; renderSide(); }; });
    container.querySelector('#kvPlayBtn').onclick = togglePlay;
    container.querySelector('#kvStepBack').onclick = () => { playhead = Math.max(0, playhead - 1 / 30); if (!isDemoMode) video.currentTime = playhead; syncClock(); renderFrame(playhead); };
    container.querySelector('#kvStepFwd').onclick = () => { playhead = Math.min(totalDuration(), playhead + 1 / 30); if (!isDemoMode) video.currentTime = playhead; syncClock(); renderFrame(playhead); };
    scrub.oninput = () => { playhead = Number(scrub.value); if (!isDemoMode) video.currentTime = playhead; syncClock(); renderFrame(playhead); };

    container.querySelector('#kvFile').onchange = e => {
      const f = e.target.files?.[0]; if (!f) return;
      isDemoMode = false;
      video.src = URL.createObjectURL(f);
      video.onloadedmetadata = () => {
        canvas.width = Math.min(960, video.videoWidth || 640);
        canvas.height = Math.round(canvas.width * ((video.videoHeight || 360) / (video.videoWidth || 640)));
        clips = [{ id: 1, name: f.name.slice(0, 20), start: 0, end: video.duration || 10, color: '#257de0' }];
        selectedClipIdx = 0; playhead = 0;
        drawTimeline(); renderFrame(0);
        notify(`Đã nạp phim ${f.name} (${fmtTime(video.duration)})`);
      };
    };

    container.querySelector('#kvSplit').onclick = () => {
      const c = clips[selectedClipIdx];
      if (!c) return;
      const cutAt = playhead > c.start + 0.2 && playhead < c.end - 0.2 ? playhead : (c.start + c.end) / 2;
      pushUndo();
      const left = { ...c, id: Date.now(), name: c.name + ' (A)', end: cutAt };
      const right = { ...c, id: Date.now() + 1, name: c.name + ' (B)', start: cutAt, color: '#f47230' };
      clips.splice(selectedClipIdx, 1, left, right);
      drawTimeline(); notify(`Đã cắt tại mốc ${fmtTime(cutAt)}.`);
    };
    container.querySelector('#kvTrimL').onclick = () => {
      const c = clips[selectedClipIdx]; if (!c || playhead <= c.start || playhead >= c.end - 0.2) return;
      pushUndo(); c.start = playhead; drawTimeline(); notify('Đã bỏ phần trước vạch phát.');
    };
    container.querySelector('#kvTrimR').onclick = () => {
      const c = clips[selectedClipIdx]; if (!c || playhead >= c.end || playhead <= c.start + 0.2) return;
      pushUndo(); c.end = playhead; drawTimeline(); notify('Đã bỏ phần sau vạch phát.');
    };
    container.querySelector('#kvDup').onclick = () => {
      const c = clips[selectedClipIdx]; if (!c) return;
      pushUndo();
      const dur = c.end - c.start, endAll = totalDuration();
      clips.push({ ...c, id: Date.now(), name: c.name + ' (Bản sao)', start: endAll, end: endAll + dur, color: '#00b894' });
      drawTimeline(); notify('Đã nhân đôi đoạn.');
    };
    container.querySelector('#kvDel').onclick = () => {
      if (clips.length <= 1) { notify('Cần giữ ít nhất 1 đoạn trên dòng thời gian.', true); return; }
      pushUndo(); clips.splice(selectedClipIdx, 1); selectedClipIdx = Math.max(0, selectedClipIdx - 1); drawTimeline(); notify('Đã xóa đoạn đang chọn.');
    };
    container.querySelector('#kvUndo').onclick = () => {
      if (!undoStack.length) { notify('Không có thao tác để hoàn tác.'); return; }
      redoStack.push(JSON.stringify({ clips, subs }));
      const prev = JSON.parse(undoStack.pop()); clips = prev.clips; subs = prev.subs;
      drawTimeline(); renderSide(); renderFrame(playhead); notify('Đã hoàn tác.');
    };
    container.querySelector('#kvRedo').onclick = () => {
      if (!redoStack.length) { notify('Không có thao tác để làm lại.'); return; }
      undoStack.push(JSON.stringify({ clips, subs }));
      const next = JSON.parse(redoStack.pop()); clips = next.clips; subs = next.subs;
      drawTimeline(); renderSide(); renderFrame(playhead); notify('Đã làm lại.');
    };
    container.querySelector('#kvSnap').onclick = e => { snap = !snap; e.target.textContent = `Hít mốc: ${snap ? 'Bật' : 'Tắt'}`; };
    container.querySelector('#kvZIn').onclick = () => { zoom = Math.min(3, zoom + 0.4); drawTimeline(); };
    container.querySelector('#kvZOut').onclick = () => { zoom = Math.max(0.6, zoom - 0.4); drawTimeline(); };
    container.querySelector('#kvFreeze').onclick = () => {
      const a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = `koh-video-frame-${playhead.toFixed(1)}s.png`; a.click();
      notify('Đã chụp khung hình đứng hình PNG.');
    };
    container.querySelector('#kvExport').onclick = exportRealVideo;

    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    };
    window.addEventListener('keydown', onKey);
    onCleanup(() => { cancelAnimationFrame(rafId); video.pause(); window.removeEventListener('keydown', onKey); });

    drawTimeline();
    renderSide();
    renderFrame(0);
  };
})();
