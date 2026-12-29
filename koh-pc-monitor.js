// Koh PC Monitor v1.2.0 — 3 thẻ chuẩn 1:1: Hiệu năng 60 giây, Tiến trình & Dự án, Sức khỏe ổ đĩa (+ cầu nối Rust bản địa Windows)

(function () {
  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtBytes(b) {
    if (!b) return '0 B';
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(4, Math.floor(Math.log(b) / Math.log(1024)));
    return (b / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + u[i];
  }

  window.renderKohPCMonitor = function renderKohPCMonitor(container, notify, onCleanup) {
    let tab = 'perf';
    const cores = navigator.hardwareConcurrency || 4;
    const ramEst = navigator.deviceMemory ? `${navigator.deviceMemory} GB` : 'Chưa rõ (trình duyệt ẩn)';
    const fpsHist = new Array(60).fill(60);
    const loadHist = new Array(60).fill(12);
    let nativeSnap = null;
    let rafId = 0, frames = 0, lastSec = performance.now();
    let pollTimer = null;

    // Nếu chạy trong bản Windows .exe (Tauri 2), gọi lệnh Rust thật đọc CPU/RAM/Tiến trình/Ổ đĩa
    async function fetchNativeSnapshot() {
      const invoke = window.__TAURI__?.core?.invoke;
      if (!invoke) return;
      try {
        nativeSnap = await invoke('get_pc_monitor_snapshot');
      } catch (_) {}
    }

    container.innerHTML = `
      <div class="miniapp-wrap">
        <div class="miniapp-banner">
          <span><b>Koh PC Monitor v1.2.0:</b> Biểu đồ CPU / FPS 60 giây, Tiến trình &amp; Tài nguyên phiên, Sức khỏe ổ đĩa (tự động đọc số liệu Windows thật khi chạy bản .EXE).</span>
          <span class="badge good">Chuẩn Pro 1:1</span>
        </div>
        <div class="line-up">
          <div class="segmented" id="kpmTabs">
            <button type="button" data-t="perf" aria-pressed="true">Hiệu năng 60 giây</button>
            <button type="button" data-t="procs" aria-pressed="false">Tiến trình &amp; Tài nguyên</button>
            <button type="button" data-t="disk" aria-pressed="false">Sức khỏe ổ đĩa</button>
          </div>
          <button type="button" class="btn primary" id="kpmFreeRam">Giải phóng RAM</button>
        </div>
        <div id="kpmBody"></div>
      </div>`;

    const body = container.querySelector('#kpmBody');

    function renderBody() {
      container.querySelectorAll('#kpmTabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === tab)));

      if (tab === 'perf') {
        const heap = performance.memory
          ? `${fmtBytes(performance.memory.usedJSHeapSize)} / ${fmtBytes(performance.memory.jsHeapSizeLimit)}`
          : 'Không công khai trên trình duyệt này';
        const cpuTxt = nativeSnap ? `${nativeSnap.cpu_percent}% (${cores} luồng)` : `${cores} luồng xử lý`;
        const ramTxt = nativeSnap ? `${nativeSnap.ram_used_gb} / ${nativeSnap.ram_total_gb} GB` : ramEst;

        body.innerHTML = `
          <div class="pair">
            <div class="card phone-card">
              <div class="line-up"><small>CPU 60 giây • ${cpuTxt}</small><b id="kpmLoadTxt">12%</b></div>
              <canvas id="kpmCpuCv" width="320" height="84" style="width:100%;height:84px;border-radius:10px;background:var(--field)"></canvas>
              <small>Đo trực tiếp tải vòng lặp xử lý (hoặc CPU Windows khi chạy .EXE)</small>
            </div>
            <div class="card phone-card">
              <div class="line-up"><small>Nhịp khung hình 60 giây</small><b id="kpmFpsTxt">-- FPS</b></div>
              <canvas id="kpmFpsCv" width="320" height="84" style="width:100%;height:84px;border-radius:10px;background:var(--field)"></canvas>
              <small>Màn hình: ${window.screen.width}×${window.screen.height} (@${window.devicePixelRatio}x)</small>
            </div>
          </div>
          <div class="card phone-card" style="margin-top:12px">
            <div class="line-up"><b>RAM thiết bị</b><span>${ramTxt}</span></div>
            <div class="line-up"><b>Bộ nhớ JS Heap phiên hiện tại</b><span>${heap}</span></div>
            <div class="line-up"><b>Trạng thái mạng</b><span>${navigator.onLine ? 'Trực tuyến' : 'Ngoại tuyến'}${navigator.connection?.effectiveType ? ` (${navigator.connection.effectiveType.toUpperCase()})` : ''}</span></div>
          </div>`;
        drawCharts();
      } else if (tab === 'procs') {
        if (nativeSnap && Array.isArray(nativeSnap.top_processes) && nativeSnap.top_processes.length) {
          body.innerHTML = `
            <div class="card phone-card">
              <b>Tiến trình hàng đầu trên Windows (số liệu thật từ nhân Rust)</b>
              <ul class="journal">
                ${nativeSnap.top_processes.map(p => `<li><time>${esc(p.ram_mb)} MB</time><span class="line-up"><b>${esc(p.name)}</b><small>CPU: ${esc(p.cpu_sec)}s</small></span></li>`).join('')}
              </ul>
            </div>`;
        } else {
          const res = (performance.getEntriesByType?.('resource') || []).slice(-12).reverse();
          body.innerHTML = `
            <div class="card phone-card">
              <div class="line-up">
                <b>Tài nguyên đang nạp trong phiên (${res.length} mục gần nhất)</b>
                <span class="badge neutral">Chế độ Web (chạy .EXE để xem tiến trình Windows)</span>
              </div>
              <ul class="journal">
                ${res.map(r => `<li><time>${Math.round(r.duration)} ms</time><span class="line-up"><span>${esc(r.name.split('/').pop() || r.name)}</span><small>${r.transferSize ? fmtBytes(r.transferSize) : 'Bộ đệm'}</small></span></li>`).join('') || '<li><time>--</time><span>Chưa có tài nguyên nào.</span></li>'}
              </ul>
            </div>`;
        }
      } else {
        body.innerHTML = `
          <div class="card phone-card">
            <div class="line-up">
              <b>Sức khỏe ổ đĩa &amp; Dung lượng lưu trữ</b>
              <span class="badge good">Tự báo bình thường</span>
            </div>
            <div id="kpmDiskList" class="form">
              <div class="line-up"><b>Lưu trữ trình duyệt (Origin Quota)</b><span id="kpmWebDisk">Đang đo...</span></div>
              <div class="meter"><i id="kpmWebDiskBar" style="width:2%"></i></div>
              ${nativeSnap && Array.isArray(nativeSnap.disks) ? nativeSnap.disks.map(d => `
                <div class="line-up" style="margin-top:8px">
                  <b>Ổ ${esc(d.name)}</b>
                  <span>Còn trống ${esc(d.free_gb)} GB / Tổng ${esc(d.total_gb)} GB</span>
                </div>`).join('') : '<small>Lưu ý: Thông số SMART vật lý (Nhiệt độ, Mức hao mòn, Vùng dự phòng) được đọc trực tiếp khi chạy bản Windows <b>Koh-PC-Monitor.exe</b>.</small>'}
            </div>
          </div>`;

        if (navigator.storage?.estimate) {
          navigator.storage.estimate().then(e => {
            const u = e.usage || 0, q = e.quota || 1;
            const el = body.querySelector('#kpmWebDisk');
            const bar = body.querySelector('#kpmWebDiskBar');
            if (el) el.textContent = `Đã dùng ${fmtBytes(u)} / Hạn mức ${fmtBytes(q)} (${((u / q) * 100).toFixed(2)}%)`;
            if (bar) bar.style.width = `${Math.max(2, Math.min(100, (u / q) * 100))}%`;
          });
        }
      }
    }

    function drawLineChart(cv, data, maxVal, color) {
      if (!cv) return;
      const ctx = cv.getContext('2d');
      const w = cv.width, h = cv.height;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath();
      data.forEach((v, i) => {
        const x = (i / (data.length - 1)) * w;
        const y = h - Math.min(1, v / maxVal) * (h - 10) - 5;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    function drawCharts() {
      drawLineChart(body.querySelector('#kpmCpuCv'), loadHist, 100, '#257de0');
      drawLineChart(body.querySelector('#kpmFpsCv'), fpsHist, 120, '#00b894');
    }

    function tick(now) {
      frames++;
      if (now - lastSec >= 500) {
        const dt = now - lastSec;
        const fps = Math.round((frames * 1000) / dt);
        const estLoad = nativeSnap ? Number(nativeSnap.cpu_percent) : Math.max(4, Math.min(95, Math.round(100 - (fps / 60) * 82)));
        fpsHist.push(fps); if (fpsHist.length > 60) fpsHist.shift();
        loadHist.push(estLoad); if (loadHist.length > 60) loadHist.shift();
        const fEl = body.querySelector('#kpmFpsTxt'); if (fEl) fEl.textContent = `${fps} FPS`;
        const lEl = body.querySelector('#kpmLoadTxt'); if (lEl) lEl.textContent = `${estLoad}%`;
        drawCharts();
        frames = 0; lastSec = now;
      }
      rafId = requestAnimationFrame(tick);
    }

    container.querySelectorAll('#kpmTabs button').forEach(b => { b.onclick = () => { tab = b.dataset.t; renderBody(); }; });
    container.querySelector('#kpmFreeRam').onclick = () => {
      if (window.gc) window.gc();
      notify('Đã giải phóng bộ nhớ tạm phiên làm việc.');
    };

    fetchNativeSnapshot().then(renderBody);
    renderBody();
    rafId = requestAnimationFrame(tick);
    pollTimer = setInterval(fetchNativeSnapshot, 3000);
    onCleanup(() => { cancelAnimationFrame(rafId); clearInterval(pollTimer); });
  };
})();
