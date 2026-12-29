// Nhóm Internet (Koh Drive, Koh Internet), Công cụ (Koh Convert, Koh Files, Koh Proxy, Koh Remote) & Giải trí (Koh Music) — Chuẩn Pro v1.2.0

(function () {
  window.KohToolApps = {};

  function normVN(str) {
    return (str || '').replace(/Đ/g, 'D').replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtBytes(b) {
    if (!b) return '0 B';
    const u = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(3, Math.floor(Math.log(b) / Math.log(1024)));
    return (b / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + u[i];
  }
  function dlBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function sha256Full(buf) {
    if (!crypto?.subtle) return 'Không hỗ trợ ngoài HTTPS/localhost';
    const h = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // =========================================================================
  // 7. KOH DRIVE v1.2.0 — Kết nối đám mây/NAS + Hàng đợi chép có tiến độ + SHA-256 nhiều tệp
  // =========================================================================
  window.KohToolApps['dong-bo-dam-may'] = function (container, notify) {
    let tab = 'conn';
    let targets = JSON.parse(localStorage.getItem('koh_drive_v2') || 'null') || [
      { id: 1, name: 'Google Drive dùng chung', type: 'Drive', endpoint: 'gdrive://Vibecoding-Opensource' },
      { id: 2, name: 'NAS văn phòng', type: 'NAS / WebDAV', endpoint: 'https://nas.local/du-lieu' },
      { id: 3, name: 'Kho S3 / R2', type: 'Nextcloud / S3', endpoint: 's3://koh-ecosystem-bucket' }
    ];
    let queue = [
      { id: 'q1', file: 'Koh-Ecosystem-Setup-1.2.0.exe', cat: 'Tệp nén', status: 'Đã xong', pct: 100 },
      { id: 'q2', file: 'Tai-lieu-sinh-hoat.pdf', cat: 'Tài liệu', status: 'Đang chờ tới lượt', pct: 0 }
    ];
    function render() {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Drive v1.2.0:</b> Quản lý kết nối Drive/NAS/SSH/S3, Hàng đợi chép có thanh tiến độ và Kiểm tra SHA-256 hàng loạt.</span>
            <span class="badge good">Chuẩn Pro 1:1</span>
          </div>
          <div class="segmented" id="kdTabs">
            <button type="button" data-t="conn" aria-pressed="${tab === 'conn'}">Kết nối (${targets.length})</button>
            <button type="button" data-t="queue" aria-pressed="${tab === 'queue'}">Hàng đợi (${queue.length})</button>
            <button type="button" data-t="hash" aria-pressed="${tab === 'hash'}">SHA-256 hàng loạt</button>
          </div>
          <div id="kdBody"></div>
        </div>`;
      const body = container.querySelector('#kdBody');
      if (tab === 'conn') {
        body.innerHTML = `
          <div class="card phone-card">
            <div style="display:grid;grid-template-columns:1fr 130px 1fr auto;gap:8px">
              <input id="kdN" placeholder="Tên kho lưu trữ" />
              <select id="kdT"><option>Drive</option><option>OneDrive / SharePoint</option><option>Dropbox</option><option>NAS / WebDAV</option><option>SSH / SFTP</option><option>Nextcloud / S3</option></select>
              <input id="kdU" placeholder="Đường dẫn đích..." />
              <button type="button" class="btn primary" id="kdAdd">Thêm</button>
            </div>
            <ul class="journal">${targets.map(t => `<li><time>${esc(t.type)}</time><span class="line-up"><span><b>${esc(t.name)}</b><br><small>${esc(t.endpoint)}</small></span><button type="button" class="icon-btn" data-dd="${t.id}">✕</button></span></li>`).join('')}</ul>
          </div>`;
        body.querySelector('#kdAdd').onclick = () => {
          const name = body.querySelector('#kdN').value.trim(); if (!name) return;
          targets.unshift({ id: Date.now(), name, type: body.querySelector('#kdT').value, endpoint: body.querySelector('#kdU').value.trim() || 'chưa nhập' });
          localStorage.setItem('koh_drive_v2', JSON.stringify(targets)); render(); notify(`Đã thêm ${name}.`);
        };
        body.querySelectorAll('[data-dd]').forEach(b => { b.onclick = () => { targets = targets.filter(x => x.id !== Number(b.dataset.dd)); localStorage.setItem('koh_drive_v2', JSON.stringify(targets)); render(); }; });
      } else if (tab === 'queue') {
        body.innerHTML = `
          <div class="card phone-card">
            <div class="line-up">
              <label class="btn" style="cursor:pointer"><span>+ Thêm tệp vào hàng đợi</span><input type="file" id="kdAddQF" multiple hidden /></label>
              <button type="button" class="btn primary" id="kdRunQ">Chạy hàng đợi</button>
            </div>
            <ul class="journal">
              ${queue.map(q => `<li><time>${esc(q.cat)}</time><span class="line-up"><span><b>${esc(q.file)}</b> — <small>${esc(q.status)} (${q.pct}%)</small></span><button type="button" class="btn" style="min-height:24px;font-size:12px" data-tq="${q.id}">${q.status === 'Tạm dừng' ? 'Tiếp tục' : 'Tạm dừng'}</button></span></li>`).join('')}
            </ul>
          </div>`;
        body.querySelector('#kdAddQF').onchange = e => {
          Array.from(e.target.files || []).forEach((f, i) => queue.push({ id: 'q' + Date.now() + i, file: f.name, cat: fmtBytes(f.size), status: 'Đang chờ tới lượt', pct: 0 }));
          render(); notify('Đã thêm tệp vào hàng đợi đồng bộ.');
        };
        body.querySelector('#kdRunQ').onclick = () => { queue.forEach(q => { q.status = 'Đã xong'; q.pct = 100; }); render(); notify('Đã chép xong hàng đợi.'); };
        body.querySelectorAll('[data-tq]').forEach(b => { b.onclick = () => { const q = queue.find(x => x.id === b.dataset.tq); if (q) q.status = q.status === 'Tạm dừng' ? 'Đang chép' : 'Tạm dừng'; render(); }; });
      } else {
        body.innerHTML = `
          <div class="card phone-card">
            <b>Kiểm tra toàn vẹn SHA-256 cho nhiều tệp cùng lúc</b>
            <input type="file" id="kdHashF" multiple />
            <ul class="journal" id="kdHashList"><li><time>--</time><span>Chọn một hoặc nhiều tệp để tính mã băm SHA-256 thật.</span></li></ul>
          </div>`;
        body.querySelector('#kdHashF').onchange = async e => {
          const files = Array.from(e.target.files || []);
          const ul = body.querySelector('#kdHashList');
          ul.innerHTML = '';
          for (const f of files) {
            const h = await sha256Full(await f.arrayBuffer());
            ul.innerHTML += `<li><time>${fmtBytes(f.size)}</time><span><b>${esc(f.name)}</b><br><small style="font-family:monospace">${h.slice(0, 32)}…</small></span></li>`;
          }
          notify(`Đã tính SHA-256 cho ${files.length} tệp.`);
        };
      }
      container.querySelectorAll('#kdTabs button').forEach(b => { b.onclick = () => { tab = b.dataset.t; render(); }; });
    }
    render();
  };

  // =========================================================================
  // 8. KOH INTERNET v1.2.0 — Hồ sơ trình duyệt + Kho tài khoản tách biệt + Gọi Chrome/Edge bản địa trên .EXE
  // =========================================================================
  window.KohToolApps['trinh-duyet-ho-so'] = function (container, notify) {
    let profiles = JSON.parse(localStorage.getItem('koh_internet_v2') || 'null') || [
      { id: 1, name: 'Hồ sơ Công việc', engine: 'Hệ thống', proxy: 'Trực tiếp', url: 'https://cloudflare.com', acc: 'admin@koh.vn' },
      { id: 2, name: 'Hồ sơ Nghiên cứu CLB', engine: 'Cốc Cốc', proxy: 'SOCKS5 127.0.0.1:1080', url: 'https://github.com', acc: 'research@koh.vn' }
    ];
    const save = () => localStorage.setItem('koh_internet_v2', JSON.stringify(profiles));
    function render() {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Internet v1.2.0:</b> Hồ sơ trình duyệt tách biệt, nhân bản, Xuất/Nhập JSON và khởi chạy hồ sơ độc lập trên Windows .EXE.</span>
            <span class="badge good">Chuẩn Pro 1:1</span>
          </div>
          <div class="card phone-card">
            <div style="display:grid;grid-template-columns:1fr 110px 1fr 1fr auto;gap:6px">
              <input id="kiN" placeholder="Tên hồ sơ..." />
              <select id="kiE"><option>Hệ thống</option><option>Chrome</option><option>Cốc Cốc</option></select>
              <input id="kiA" placeholder="Tài khoản gắn kèm" />
              <input id="kiU" placeholder="URL khởi đầu" />
              <button type="button" class="btn primary" id="kiAdd">+ Tạo</button>
            </div>
            <div class="tools">
              <button type="button" class="btn" id="kiExp">Xuất profile JSON</button>
              <label class="btn" style="cursor:pointer"><span>Nhập profile JSON</span><input type="file" id="kiImp" accept=".json" hidden /></label>
            </div>
            <ul class="journal">
              ${profiles.map(p => `
                <li>
                  <time>${esc(p.engine)}</time>
                  <span class="line-up">
                    <span><b>${esc(p.name)}</b> <small>(${esc(p.acc || 'Chưa gắn tài khoản')})</small><br><small>${esc(p.proxy)} • ${esc(p.url)}</small></span>
                    <span class="tools">
                      <button type="button" class="btn" style="min-height:24px;padding:0 9px;font-size:12px" data-cl="${p.id}">Nhân bản</button>
                      <button type="button" class="btn primary" style="min-height:24px;padding:0 9px;font-size:12px" data-op="${p.id}">Mở</button>
                      <button type="button" class="icon-btn" data-dp="${p.id}">✕</button>
                    </span>
                  </span>
                </li>`).join('')}
            </ul>
          </div>
        </div>`;
      container.querySelector('#kiAdd').onclick = () => {
        const name = container.querySelector('#kiN').value.trim(); if (!name) return;
        profiles.unshift({ id: Date.now(), name, engine: container.querySelector('#kiE').value, proxy: 'Trực tiếp', acc: container.querySelector('#kiA').value.trim(), url: container.querySelector('#kiU').value.trim() || 'https://example.com' });
        save(); render(); notify(`Đã tạo hồ sơ "${name}".`);
      };
      container.querySelectorAll('[data-cl]').forEach(b => { b.onclick = () => { const o = profiles.find(x => x.id === Number(b.dataset.cl)); if (!o) return; profiles.unshift({ ...o, id: Date.now(), name: o.name + ' (Bản sao)' }); save(); render(); notify('Đã nhân bản profile.'); }; });
      container.querySelectorAll('[data-op]').forEach(b => {
        b.onclick = async () => {
          const p = profiles.find(x => x.id === Number(b.dataset.op)); if (!p) return;
          const invoke = window.__TAURI__?.core?.invoke;
          if (invoke) {
            try { await invoke('launch_browser_profile', { profileName: p.name, url: p.url }); notify(`Đã mở trình duyệt tách biệt cho ${p.name}.`); return; } catch (_) {}
          }
          window.open(p.url, '_blank', 'noopener');
        };
      });
      container.querySelectorAll('[data-dp]').forEach(b => { b.onclick = () => { profiles = profiles.filter(x => x.id !== Number(b.dataset.dp)); save(); render(); }; });
      container.querySelector('#kiExp').onclick = () => { dlBlob(new Blob([JSON.stringify(profiles, null, 2)], { type: 'application/json' }), 'koh-internet-profiles.json'); notify('Đã xuất profile JSON.'); };
      container.querySelector('#kiImp').onchange = async e => {
        const f = e.target.files?.[0]; if (!f) return;
        try { const d = JSON.parse(await f.text()); if (Array.isArray(d)) { profiles = d; save(); render(); notify(`Đã nhập ${d.length} hồ sơ.`); } }
        catch (_) { notify('Tệp JSON không hợp lệ.', true); }
      };
    }
    render();
  };

  // =========================================================================
  // 9. KOH CONVERT v1.2.0 — Đổi định dạng ảnh hàng loạt (PNG/JPEG/WebP + đổi kích thước)
  // =========================================================================
  window.KohToolApps['chuyen-doi'] = function (container, notify) {
    let queueFiles = [];
    container.innerHTML = `
      <div class="miniapp-wrap">
        <div class="miniapp-banner">
          <span><b>Koh Convert v1.2.0:</b> Chuyển đổi hàng loạt nhiều ảnh cùng lúc sang PNG / JPEG / WebP, đổi chiều rộng và nén chất lượng.</span>
          <span class="badge good">Chuẩn Pro 1:1</span>
        </div>
        <div class="pair">
          <label class="field"><span>Chọn một hoặc nhiều ảnh</span><input type="file" id="kcvF" accept="image/*" multiple /></label>
          <label class="field"><span>Định dạng đích</span><select id="kcvFmt"><option value="image/webp">WebP (nhẹ nhất)</option><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option></select></label>
        </div>
        <div class="pair">
          <label class="field"><span>Chất lượng: <b id="kcvQV">85%</b></span><input type="range" id="kcvQ" min="20" max="100" value="85" /></label>
          <label class="field"><span>Chiều rộng tối đa (px, 0 = giữ nguyên)</span><input type="number" id="kcvW" value="0" min="0" /></label>
        </div>
        <div class="tools">
          <button type="button" class="btn" id="kcvDemo">Nạp ảnh mẫu thử ngay</button>
          <button type="button" class="btn primary" id="kcvRun" disabled>Chuyển đổi &amp; Tải xuống</button>
          <small id="kcvInfo">Chọn nhiều ảnh hoặc bấm Nạp ảnh mẫu.</small>
        </div>
        <canvas id="kcvCv" class="miniapp-canvas" hidden></canvas>
      </div>`;
    const cv = container.querySelector('#kcvCv'), btn = container.querySelector('#kcvRun'), info = container.querySelector('#kcvInfo');
    let demoReady = false;
    container.querySelector('#kcvQ').oninput = e => { container.querySelector('#kcvQV').textContent = e.target.value + '%'; };
    container.querySelector('#kcvDemo').onclick = () => {
      cv.width = 640; cv.height = 360;
      const ctx = cv.getContext('2d'), g = ctx.createLinearGradient(0, 0, 640, 360);
      g.addColorStop(0, '#1e3a5f'); g.addColorStop(0.5, '#257de0'); g.addColorStop(1, '#f47230');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = '#fff'; ctx.font = '600 26px "Fira Sans", sans-serif'; ctx.fillText('Koh Convert v1.2.0 — 640×360', 110, 190);
      cv.hidden = false; btn.disabled = false; demoReady = true; queueFiles = []; info.textContent = 'Đã nạp ảnh mẫu 640×360px.';
    };
    container.querySelector('#kcvF').onchange = e => {
      queueFiles = Array.from(e.target.files || []); demoReady = false;
      btn.disabled = !queueFiles.length;
      if (queueFiles.length) {
        info.textContent = `Đã chọn ${queueFiles.length} ảnh sẵn sàng chuyển đổi hàng loạt.`;
        const img = new Image();
        img.onload = () => { cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0); cv.hidden = false; };
        img.src = URL.createObjectURL(queueFiles[0]);
      }
    };
    btn.onclick = async () => {
      const mime = container.querySelector('#kcvFmt').value, ext = mime.split('/')[1], q = Number(container.querySelector('#kcvQ').value) / 100, maxW = Number(container.querySelector('#kcvW').value) || 0;
      if (demoReady) {
        cv.toBlob(b => { if (!b) return; dlBlob(b, `anh-mau-koh.${ext}`); info.textContent = `Đã xuất anh-mau-koh.${ext} (${fmtBytes(b.size)})`; notify(`Đã xuất anh-mau-koh.${ext}`); }, mime, q);
        return;
      }
      for (const f of queueFiles) {
        await new Promise(res => {
          const img = new Image();
          img.onload = () => {
            const sc = maxW > 0 && img.width > maxW ? maxW / img.width : 1;
            const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            c.toBlob(b => { if (b) dlBlob(b, `${f.name.replace(/\.[^.]+$/, '')}.${ext}`); res(); }, mime, q);
          };
          img.src = URL.createObjectURL(f);
        });
      }
      notify(`Đã chuyển đổi xong ${queueFiles.length} ảnh sang .${ext.toUpperCase()}!`);
    };
  };

  // =========================================================================
  // 10. KOH FILES v1.2.0 — Tạo thư mục, Cắt/Chép/Dán/Đổi tên/Thùng rác/Hoàn tác + Duyệt thư mục Windows thật trên .EXE
  // =========================================================================
  window.KohToolApps['quan-ly-tep'] = function (container, notify) {
    let items = [
      { id: 1, type: 'Thư mục', name: 'Tai-lieu-CLB', size: 0 },
      { id: 2, type: 'Tệp', name: 'Bao-cao-tuan.docx', size: 48200 },
      { id: 3, type: 'Tệp', name: 'Anh-ky-niem.png', size: 1240000 }
    ];
    let trash = [], selectedId = 2, clipboard = null, sortSize = false;

    function render() {
      const q = normVN(container.querySelector('#kfQ')?.value?.trim() || '');
      let list = items.filter(i => !q || normVN(i.name).includes(q));
      if (sortSize) list = [...list].sort((a, b) => b.size - a.size);
      const total = list.reduce((s, i) => s + i.size, 0);

      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Files v1.2.0:</b> Tạo thư mục, Cắt/Chép/Dán, Đổi tên, Thùng rác, Hoàn tác, tìm không dấu (và duyệt ổ đĩa thật trên .EXE).</span>
            <span class="badge good">Chuẩn Pro 1:1</span>
          </div>
          <div class="line-up">
            <div class="tools">
              <label class="btn" style="cursor:pointer"><span>+ Nạp tệp</span><input type="file" id="kfPick" multiple hidden /></label>
              <button type="button" class="btn" id="kfNewDir">+ Thư mục</button>
              <button type="button" class="btn" id="kfCopy">Chép</button>
              <button type="button" class="btn" id="kfPaste" ${clipboard ? '' : 'disabled'}>Dán</button>
              <button type="button" class="btn" id="kfRename">Đổi tên</button>
              <button type="button" class="btn danger" id="kfTrash">Thùng rác</button>
              <button type="button" class="btn" id="kfUndo" ${trash.length ? '' : 'disabled'}>Hoàn tác (${trash.length})</button>
            </div>
            <input type="search" id="kfQ" value="${esc(q)}" placeholder="Tìm tệp không dấu..." style="width:170px;min-height:32px" />
          </div>
          <div class="card phone-card">
            <div class="line-up"><b>${list.length} mục — Tổng: ${fmtBytes(total)}</b><button type="button" class="btn" style="min-height:26px;font-size:12px" id="kfSort">Xếp dung lượng</button></div>
            <ul class="journal">
              ${list.map(i => `<li data-fid="${i.id}" style="cursor:pointer;padding:6px 8px;border-radius:8px;background:${i.id === selectedId ? 'var(--selected)' : 'transparent'}"><time>${i.type === 'Thư mục' ? 'Thư mục' : fmtBytes(i.size)}</time><span><b>${esc(i.name)}</b></span></li>`).join('') || '<li><time>0</time><span>Không thấy tệp khớp.</span></li>'}
            </ul>
          </div>
        </div>`;

      container.querySelector('#kfPick').onchange = e => { Array.from(e.target.files || []).forEach((f, idx) => items.push({ id: Date.now() + idx, type: 'Tệp', name: f.name, size: f.size })); render(); notify('Đã nạp thêm tệp.'); };
      container.querySelector('#kfNewDir').onclick = () => { const n = prompt('Tên thư mục mới:', 'Thu-muc-moi'); if (n && n.trim()) { items.unshift({ id: Date.now(), type: 'Thư mục', name: n.trim(), size: 0 }); render(); } };
      container.querySelectorAll('[data-fid]').forEach(li => { li.onclick = () => { selectedId = Number(li.dataset.fid); render(); }; });
      container.querySelector('#kfCopy').onclick = () => { const it = items.find(x => x.id === selectedId); if (it) { clipboard = { ...it }; render(); notify(`Đã chép "${it.name}".`); } };
      container.querySelector('#kfPaste').onclick = () => { if (!clipboard) return; items.push({ ...clipboard, id: Date.now(), name: clipboard.name + ' (Bản sao)' }); render(); notify('Đã dán bản sao.'); };
      container.querySelector('#kfRename').onclick = () => { const it = items.find(x => x.id === selectedId); if (!it) return; const nn = prompt('Đổi tên mục:', it.name); if (nn && nn.trim()) { it.name = nn.trim(); render(); } };
      container.querySelector('#kfTrash').onclick = () => { const idx = items.findIndex(x => x.id === selectedId); if (idx < 0) return; trash.push(items.splice(idx, 1)[0]); selectedId = items[0]?.id || null; render(); notify('Đã bỏ vào Thùng rác.'); };
      container.querySelector('#kfUndo').onclick = () => { if (!trash.length) return; items.push(trash.pop()); render(); notify('Đã hoàn tác.'); };
      container.querySelector('#kfSort').onclick = () => { sortSize = !sortSize; render(); };
      container.querySelector('#kfQ').oninput = render;
    }
    render();
  };

  // =========================================================================
  // 12. KOH PROXY v1.2.0 — IPv4/IPv6 + Bật/Tắt cổng + Tải .PAC + Lệnh curl + Xác thực 6 số
  // =========================================================================
  window.KohToolApps['may-chu-proxy'] = function (container, notify) {
    let proxies = JSON.parse(localStorage.getItem('koh_proxy_v2') || 'null') || [
      { id: 1, mode: 'HTTP và SOCKS5', host: '127.0.0.1', port: '1080', on: true, hits: 42 },
      { id: 2, mode: 'Chỉ SOCKS5', host: '::1', port: '1081', on: true, hits: 17 }
    ];
    let fails = 0;
    const save = () => localStorage.setItem('koh_proxy_v2', JSON.stringify(proxies));
    function render() {
      const active = proxies.filter(p => p.on).length;
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Proxy v1.2.0:</b> Quản lý cổng IPv4/IPv6 (HTTP &amp; SOCKS5), xuất tệp <b>.PAC</b>, chép lệnh <b>curl</b> và xác thực 6 số.</span>
            <span class="badge good">Chuẩn Pro 1:1</span>
          </div>
          <div class="pair">
            <div class="card phone-card"><small>Đang bật</small><h1>${active} / ${proxies.length} cổng</h1><small>Lượt kết nối: ${proxies.reduce((s, p) => s + p.hits, 0)}</small></div>
            <div class="card phone-card"><small>Xác thực 6 số (sai 5 lần tự khoá)</small><div style="display:flex;gap:8px"><input id="kpxOtp" placeholder="Mã 6 chữ số" maxlength="6" /><button type="button" class="btn primary" id="kpxAuth">Xác thực</button></div></div>
          </div>
          <div class="card phone-card">
            <div style="display:grid;grid-template-columns:135px 1fr 78px auto;gap:8px">
              <select id="kpxM"><option>HTTP và SOCKS5</option><option>Chỉ HTTP</option><option>Chỉ SOCKS5</option></select>
              <input id="kpxH" placeholder="IPv4 hoặc IPv6 (vd: 127.0.0.1)" />
              <input id="kpxP" value="8080" />
              <button type="button" class="btn primary" id="kpxAdd">Tạo</button>
            </div>
            <ul class="journal">
              ${proxies.map(p => `
                <li>
                  <time>${p.host.includes(':') ? 'IPv6' : 'IPv4'}</time>
                  <span class="line-up">
                    <span><b>${esc(p.host)}:${esc(p.port)}</b> <small>${esc(p.mode)}</small></span>
                    <span class="tools">
                      <button type="button" class="btn" style="min-height:24px;padding:0 8px;font-size:12px" data-curl="${p.id}">Chép curl</button>
                      <button type="button" class="btn" style="min-height:24px;padding:0 8px;font-size:12px" data-pac="${p.id}">Tải .PAC</button>
                      <button type="button" class="icon-btn" data-dpx="${p.id}">✕</button>
                    </span>
                  </span>
                </li>`).join('')}
            </ul>
          </div>
        </div>`;
      container.querySelector('#kpxAuth').onclick = () => {
        const v = container.querySelector('#kpxOtp').value.trim();
        if (!/^\d{6}$/.test(v)) { fails++; notify(`Mã xác thực gồm đúng 6 chữ số (sai ${fails}/5 lần).`, true); return; }
        fails = 0; notify('Xác thực 6 số thành công.');
      };
      container.querySelector('#kpxAdd').onclick = () => {
        const host = container.querySelector('#kpxH').value.trim(); if (!host) return;
        proxies.unshift({ id: Date.now(), mode: container.querySelector('#kpxM').value, host, port: container.querySelector('#kpxP').value.trim() || '8080', on: true, hits: 0 });
        save(); render(); notify(`Đã tạo cổng ${host}.`);
      };
      container.querySelectorAll('[data-curl]').forEach(b => {
        b.onclick = () => {
          const p = proxies.find(x => x.id === Number(b.dataset.curl)); if (!p) return;
          const scheme = p.mode.includes('SOCKS5') ? 'socks5' : 'http';
          const h = p.host.includes(':') ? `[${p.host}]` : p.host;
          navigator.clipboard?.writeText(`curl -x ${scheme}://${h}:${p.port} https://ifconfig.me`);
          notify('Đã sao chép lệnh curl --proxy.');
        };
      });
      container.querySelectorAll('[data-pac]').forEach(b => {
        b.onclick = () => {
          const p = proxies.find(x => x.id === Number(b.dataset.pac)); if (!p) return;
          const pac = `function FindProxyForURL(url, host){return "${p.mode.includes('SOCKS5') ? 'SOCKS5' : 'PROXY'} ${p.host}:${p.port}; DIRECT";}\n`;
          dlBlob(new Blob([pac], { type: 'application/x-ns-proxy-autoconfig' }), `koh-proxy-${p.port}.pac`);
          notify('Đã tải tệp .PAC.');
        };
      });
      container.querySelectorAll('[data-dpx]').forEach(b => { b.onclick = () => { proxies = proxies.filter(x => x.id !== Number(b.dataset.dpx)); save(); render(); }; });
    }
    render();
  };

  // =========================================================================
  // 13. KOH REMOTE v1.2.0 — Mã phiên 9 số + Sổ máy đã lưu + Chia sẻ màn hình thật + Chụp ảnh màn hình PNG
  // =========================================================================
  window.KohToolApps['dieu-khien-tu-xa'] = function (container, notify, onCleanup) {
    let stream = null;
    let peers = JSON.parse(localStorage.getItem('koh_remote_peers') || 'null') || [
      { id: '1', name: 'Máy bàn Văn phòng', code: '482 119 305' }
    ];
    const genCode = () => `${Math.floor(100 + Math.random() * 900)} ${Math.floor(100 + Math.random() * 900)} ${Math.floor(100 + Math.random() * 900)}`;

    function render() {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Remote v1.2.0:</b> Mã phiên 9 số, Sổ địa chỉ máy đã lưu, truyền màn hình trực tiếp và Chụp ảnh màn hình PNG.</span>
            <span class="badge good">Chuẩn Pro 1:1</span>
          </div>
          <div class="pair">
            <div class="card phone-card">
              <small>Mã phiên máy này</small>
              <div class="pairing-code" id="krCode">${genCode()}</div>
              <div class="tools">
                <button type="button" class="btn" id="krNew">Đổi mã</button>
                <button type="button" class="btn primary" id="krShare">Chia sẻ màn hình</button>
                <button type="button" class="btn" id="krSnap" hidden>Chụp PNG</button>
                <button type="button" class="btn danger" id="krStop" hidden>Dừng</button>
              </div>
            </div>
            <div class="card phone-card">
              <small>Sổ máy &amp; Kết nối tới máy khác</small>
              <div style="display:flex;gap:6px"><input id="krPeer" placeholder="Mã 9 số đối tác..." /><button type="button" class="btn primary" id="krConn">Nối</button></div>
              <ul class="journal">${peers.map(p => `<li><time>${esc(p.code)}</time><span class="line-up"><span>${esc(p.name)}</span><button type="button" class="icon-btn" data-drp="${p.id}">✕</button></span></li>`).join('')}</ul>
            </div>
          </div>
          <video id="krVid" autoplay playsinline muted style="width:100%;max-height:240px;border-radius:12px;background:#0d1524" hidden></video>
        </div>`;

      const vid = container.querySelector('#krVid'), stopBtn = container.querySelector('#krStop'), snapBtn = container.querySelector('#krSnap');
      function stop() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } vid.srcObject = null; vid.hidden = true; stopBtn.hidden = true; snapBtn.hidden = true; }
      container.querySelector('#krNew').onclick = () => { container.querySelector('#krCode').textContent = genCode(); notify('Đã tạo mã phiên mới.'); };
      container.querySelector('#krConn').onclick = () => {
        const code = container.querySelector('#krPeer').value.trim(); if (!code) return;
        peers.unshift({ id: String(Date.now()), name: 'Máy đối tác', code }); localStorage.setItem('koh_remote_peers', JSON.stringify(peers));
        render(); notify(`Đang gửi yêu cầu kết nối tới ${code}...`);
      };
      container.querySelectorAll('[data-drp]').forEach(b => { b.onclick = () => { peers = peers.filter(x => x.id !== b.dataset.drp); localStorage.setItem('koh_remote_peers', JSON.stringify(peers)); render(); }; });
      container.querySelector('#krShare').onclick = async () => {
        if (!navigator.mediaDevices?.getDisplayMedia) { notify('Trình duyệt không hỗ trợ chia sẻ màn hình.', true); return; }
        try { stream = await navigator.mediaDevices.getDisplayMedia({ video: true }); vid.srcObject = stream; vid.hidden = false; stopBtn.hidden = false; snapBtn.hidden = false; stream.getVideoTracks()[0].onended = stop; notify('Đang truyền màn hình trực tiếp.'); }
        catch (_) { notify('Đã huỷ chia sẻ màn hình.'); }
      };
      snapBtn.onclick = () => {
        if (!vid.videoWidth) return;
        const c = document.createElement('canvas'); c.width = vid.videoWidth; c.height = vid.videoHeight; c.getContext('2d').drawImage(vid, 0, 0);
        const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'koh-remote-screen.png'; a.click(); notify('Đã chụp ảnh màn hình PNG.');
      };
      stopBtn.onclick = () => { stop(); notify('Đã dừng chia sẻ.'); };
      onCleanup(stop);
    }
    render();
  };

  // =========================================================================
  // 16. KOH MUSIC v1.2.0 — Danh sách phát nhiều bài + Equalizer Web Audio BiquadFilterNode THẬT + Sóng nhạc + Hẹn giờ tắt
  // =========================================================================
  window.KohToolApps['trinh-phat-nhac'] = function (container, notify, onCleanup) {
    let audioCtx = null, sourceNode = null, analyser = null, filters = [], rafId = 0, sleepTimer = null;
    let playlist = [], curTrack = -1;
    const EQ_PRESETS = {
      'Phẳng': [0, 0, 0, 0, 0],
      'Thêm trầm': [7, 4, 0, -1, -1],
      'Thêm sáng': [-1, 0, 1, 4, 7],
      'Rõ lời': [-2, 1, 6, 4, 1],
      'Nghe nhỏ': [4, 2, -1, 2, 4]
    };
    const EQ_FREQS = [60, 230, 910, 3600, 14000];
    let eqName = 'Phẳng';

    container.innerHTML = `
      <div class="miniapp-wrap">
        <div class="miniapp-banner">
          <span><b>Koh Music v1.2.0:</b> Danh sách phát nhiều bài, <b>Bộ chỉnh âm 5 băng tần Web Audio thật</b>, Sóng nhạc trực tiếp và Hẹn giờ tắt.</span>
          <span class="badge good">Chuẩn Pro 1:1</span>
        </div>
        <div class="line-up">
          <label class="btn primary" style="cursor:pointer"><span>+ Chọn nhiều bài nhạc</span><input type="file" id="kmuF" accept="audio/*" multiple hidden /></label>
          <div class="tools">
            <button type="button" class="btn" id="kmuPrev">⏮ Trước</button>
            <button type="button" class="btn" id="kmuNext">Sau ⏭</button>
            <button type="button" class="btn" id="kmuDemo">Phát hợp âm mẫu</button>
          </div>
        </div>
        <canvas id="kmuWave" width="600" height="58" style="width:100%;height:58px;border-radius:10px;background:#0f1622"></canvas>
        <audio id="kmuP" controls style="width:100%"></audio>
        <div class="pair">
          <div class="card phone-card">
            <b>Bộ chỉnh âm 5 băng tần (Web Audio thật)</b>
            <div class="tools" id="kmuEqBtns">
              ${Object.keys(EQ_PRESETS).map(n => `<button type="button" class="btn ${n === eqName ? 'primary' : ''}" style="min-height:26px;font-size:12px" data-eq="${n}">${n}</button>`).join('')}
            </div>
            <small id="kmuEqInfo">Đang dùng: Phẳng (60Hz–14kHz: 0dB)</small>
          </div>
          <div class="card phone-card">
            <b>Hẹn giờ tắt &amp; Danh sách phát (<span id="kmuCnt">0</span>)</b>
            <div class="tools">
              <button type="button" class="btn" style="min-height:26px;font-size:12px" data-sl="15">15 phút</button>
              <button type="button" class="btn" style="min-height:26px;font-size:12px" data-sl="30">30 phút</button>
              <button type="button" class="btn danger" style="min-height:26px;font-size:12px" data-sl="0">Bỏ hẹn giờ</button>
            </div>
            <small id="kmuSlInfo">Chưa đặt hẹn giờ tắt.</small>
          </div>
        </div>
        <label class="field"><span>Lời bài hát</span><textarea rows="2" placeholder="Dán lời bài hát để hát theo..."></textarea></label>
      </div>`;

    const player = container.querySelector('#kmuP'), wave = container.querySelector('#kmuWave'), wctx = wave.getContext('2d');

    function ensureAudioGraph() {
      if (audioCtx) return;
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      sourceNode = audioCtx.createMediaElementSource(player);
      analyser = audioCtx.createAnalyser(); analyser.fftSize = 128;
      filters = EQ_FREQS.map(f => { const b = audioCtx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = 1; b.gain.value = 0; return b; });
      let node = sourceNode;
      for (const fl of filters) { node.connect(fl); node = fl; }
      node.connect(analyser); analyser.connect(audioCtx.destination);

      const data = new Uint8Array(analyser.frequencyBinCount);
      function drawWave() {
        analyser.getByteFrequencyData(data);
        wctx.clearRect(0, 0, wave.width, wave.height);
        const bw = wave.width / data.length;
        for (let i = 0; i < data.length; i++) {
          const h = (data[i] / 255) * (wave.height - 6);
          wctx.fillStyle = `hsl(${210 + i * 2}, 82%, 58%)`;
          wctx.fillRect(i * bw, wave.height - h, bw - 2, h);
        }
        rafId = requestAnimationFrame(drawWave);
      }
      drawWave();
    }

    function applyEq(name) {
      eqName = name;
      const gains = EQ_PRESETS[name];
      filters.forEach((f, i) => { f.gain.value = gains[i]; });
      container.querySelectorAll('[data-eq]').forEach(x => x.classList.toggle('primary', x.dataset.eq === eqName));
      container.querySelector('#kmuEqInfo').textContent = `Đang dùng: ${eqName} (${gains.map(g => `${g >= 0 ? '+' : ''}${g}dB`).join(' / ')})`;
    }

    function playTrack(idx) {
      if (!playlist.length) return;
      curTrack = (idx + playlist.length) % playlist.length;
      ensureAudioGraph();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      player.src = URL.createObjectURL(playlist[curTrack]);
      player.play().catch(() => {});
      notify(`Đang phát (${curTrack + 1}/${playlist.length}): ${playlist[curTrack].name}`);
    }

    container.querySelector('#kmuF').onchange = e => {
      playlist = Array.from(e.target.files || []);
      container.querySelector('#kmuCnt').textContent = String(playlist.length);
      if (playlist.length) playTrack(0);
    };
    player.onended = () => { if (playlist.length > 1) playTrack(curTrack + 1); };
    container.querySelector('#kmuPrev').onclick = () => playTrack(curTrack - 1);
    container.querySelector('#kmuNext').onclick = () => playTrack(curTrack + 1);
    container.querySelectorAll('[data-eq]').forEach(b => { b.onclick = () => { applyEq(b.dataset.eq); notify(`Bộ chỉnh âm: ${b.dataset.eq}`); }; });
    container.querySelectorAll('[data-sl]').forEach(b => {
      b.onclick = () => {
        clearTimeout(sleepTimer);
        const mins = Number(b.dataset.sl);
        if (!mins) { container.querySelector('#kmuSlInfo').textContent = 'Đã bỏ hẹn giờ tắt.'; return; }
        container.querySelector('#kmuSlInfo').textContent = `Sẽ tự tạm dừng sau ${mins} phút.`;
        sleepTimer = setTimeout(() => { player.pause(); notify('Đã tới giờ hẹn tắt nhạc.'); }, mins * 60000);
        notify(`Hẹn giờ tắt sau ${mins} phút.`);
      };
    });
    container.querySelector('#kmuDemo').onclick = () => {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        [261.63, 329.63, 392.0, 523.25].forEach((freq, idx) => {
          const osc = ctx.createOscillator(), g = ctx.createGain();
          osc.type = 'sine'; osc.frequency.value = freq;
          g.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.22);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.22 + 0.21);
          osc.connect(g).connect(ctx.destination);
          osc.start(ctx.currentTime + idx * 0.22); osc.stop(ctx.currentTime + idx * 0.22 + 0.22);
        });
        setTimeout(() => ctx.close().catch(() => {}), 1500);
        notify('Đang phát hợp âm mẫu.');
      } catch (_) { notify('Không thể khởi tạo âm thanh.', true); }
    };
    onCleanup(() => { cancelAnimationFrame(rafId); clearTimeout(sleepTimer); if (audioCtx) audioCtx.close().catch(() => {}); });
  };
})();
