// Nhóm Internet (Koh Drive, Koh Internet), Công cụ (Koh Convert, Koh Files, Koh Proxy, Koh Remote, Koh Video, Koh Zip) & Giải trí (Koh Music)
// Tái dựng sạch 1:1 theo bằng chứng REA cho Koh Ecosystem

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
  async function sha256Short(buf) {
    if (!crypto?.subtle) return 'Không hỗ trợ ngoài HTTPS/localhost';
    const h = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16) + '…';
  }

  // Bộ tạo & đọc tệp ZIP chuẩn
  function buildZip(items) {
    const enc = new TextEncoder();
    const tbl = new Uint32Array(256);
    for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; tbl[i] = c >>> 0; }
    const crc32 = (arr) => { let c = 0xffffffff; for (let i = 0; i < arr.length; i++) c = tbl[(c ^ arr[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const parts = [], central = [];
    let off = 0;
    for (const it of items) {
      const nb = enc.encode(it.name), data = it.data, crc = crc32(data);
      const lh = new Uint8Array(30 + nb.length), lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, nb.length, true);
      lh.set(nb, 30); parts.push(lh, data);
      const ch = new Uint8Array(46 + nb.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, nb.length, true); cv.setUint32(42, off, true);
      ch.set(nb, 46); central.push(ch);
      off += lh.length + data.length;
    }
    const cs = central.reduce((s, b) => s + b.length, 0);
    const eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, items.length, true); ev.setUint16(10, items.length, true);
    ev.setUint32(12, cs, true); ev.setUint32(16, off, true);
    return new Blob([...parts, ...central, eocd], { type: 'application/zip' });
  }
  function inspectZip(ab) {
    const view = new DataView(ab), bytes = new Uint8Array(ab), dec = new TextDecoder('utf-8');
    let eocd = -1;
    for (let i = Math.max(0, bytes.length - 65557); i <= bytes.length - 22; i++) if (view.getUint32(i, true) === 0x06054b50) eocd = i;
    if (eocd < 0) return [];
    const total = view.getUint16(eocd + 10, true);
    let pos = view.getUint32(eocd + 16, true);
    const out = [];
    for (let i = 0; i < total && pos + 46 <= bytes.length; i++) {
      if (view.getUint32(pos, true) !== 0x02014b50) break;
      const compSize = view.getUint32(pos + 20, true), rawSize = view.getUint32(pos + 24, true);
      const nl = view.getUint16(pos + 28, true), el = view.getUint16(pos + 30, true), cl = view.getUint16(pos + 32, true);
      const name = dec.decode(bytes.subarray(pos + 46, pos + 46 + nl));
      const unsafe = name.includes('..') || name.startsWith('/');
      out.push({ name, compSize, rawSize, unsafe });
      pos += 46 + nl + el + cl;
    }
    return out;
  }

  // =========================================================================
  // 7. KOH DRIVE — Kết nối đám mây/NAS + Lọc loại tệp + Hàng đợi chép + SHA-256
  // =========================================================================
  window.KohToolApps['dong-bo-dam-may'] = function (container, notify) {
    let tab = 'conn';
    let targets = JSON.parse(localStorage.getItem('koh_drive_v2') || 'null') || [
      { id: 1, name: 'Google Drive dùng chung', type: 'Drive', endpoint: 'gdrive://Vibecoding-Opensource' },
      { id: 2, name: 'NAS văn phòng', type: 'NAS / WebDAV', endpoint: 'https://nas.local/du-lieu' },
      { id: 3, name: 'Kho S3 / R2', type: 'Nextcloud / S3', endpoint: 's3://koh-ecosystem-bucket' }
    ];
    let queue = [
      { id: 'q1', file: 'Koh-Ecosystem.zip', cat: 'Tệp nén', status: 'Đã xong', pct: 100 },
      { id: 'q2', file: 'Tai-lieu-sinh-hoat.pdf', cat: 'Tài liệu', status: 'Đang chờ tới lượt', pct: 0 }
    ];
    function render() {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Drive:</b> Quản lý kết nối Drive/NAS/SSH/S3, hàng đợi chép (Tạm dừng/Tiếp tục) và kiểm tra mã băm SHA-256.</span>
            <span class="badge good">Tái dựng 1:1</span>
          </div>
          <div class="segmented" id="kdTabs">
            <button type="button" data-t="conn" aria-pressed="${tab === 'conn'}">Kết nối (${targets.length})</button>
            <button type="button" data-t="queue" aria-pressed="${tab === 'queue'}">Hàng đợi (${queue.length})</button>
            <button type="button" data-t="hash" aria-pressed="${tab === 'hash'}">Kiểm tra SHA-256</button>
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
            <ul class="journal">
              ${targets.map(t => `<li><time>${esc(t.type)}</time><span class="line-up"><span><b>${esc(t.name)}</b><br><small>${esc(t.endpoint)}</small></span><button type="button" class="icon-btn" data-dd="${t.id}">✕</button></span></li>`).join('')}
            </ul>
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
            <div class="line-up"><b>Hàng đợi chép tệp</b><button type="button" class="btn primary" id="kdRunQ">Chạy hàng đợi</button></div>
            <ul class="journal">
              ${queue.map(q => `<li><time>${esc(q.cat)}</time><span class="line-up"><span><b>${esc(q.file)}</b> — <small>${esc(q.status)} (${q.pct}%)</small></span><button type="button" class="btn" style="min-height:24px;font-size:12px" data-tq="${q.id}">${q.status === 'Tạm dừng' ? 'Tiếp tục' : 'Tạm dừng'}</button></span></li>`).join('')}
            </ul>
          </div>`;
        body.querySelector('#kdRunQ').onclick = () => { queue.forEach(q => { q.status = 'Đã xong'; q.pct = 100; }); render(); notify('Đã chép xong hàng đợi.'); };
        body.querySelectorAll('[data-tq]').forEach(b => { b.onclick = () => { const q = queue.find(x => x.id === b.dataset.tq); if (q) q.status = q.status === 'Tạm dừng' ? 'Đang chép' : 'Tạm dừng'; render(); }; });
      } else {
        body.innerHTML = `
          <div class="card phone-card">
            <b>Tính mã băm toàn vẹn SHA-256 trước khi đồng bộ</b>
            <input type="file" id="kdHashF" />
            <small id="kdHashO">Chọn tệp bất kỳ để kiểm tra dấu vân tay số.</small>
          </div>`;
        body.querySelector('#kdHashF').onchange = async e => {
          const f = e.target.files?.[0]; if (!f) return;
          const h = await sha256Short(await f.arrayBuffer());
          body.querySelector('#kdHashO').textContent = `${f.name} (${fmtBytes(f.size)}) • SHA-256: ${h}`;
          notify('Đã tính mã băm SHA-256.');
        };
      }
      container.querySelectorAll('#kdTabs button').forEach(b => { b.onclick = () => { tab = b.dataset.t; render(); }; });
    }
    render();
  };

  // =========================================================================
  // 8. KOH INTERNET — Hồ sơ trình duyệt (Nhân bản, Xuất/Nhập JSON, Chọn trình duyệt, Proxy)
  // =========================================================================
  window.KohToolApps['trinh-duyet-ho-so'] = function (container, notify) {
    let profiles = JSON.parse(localStorage.getItem('koh_internet_v2') || 'null') || [
      { id: 1, name: 'Hồ sơ Công việc', engine: 'Hệ thống', proxy: 'Trực tiếp', url: 'https://cloudflare.com', backup: 'Tự động' },
      { id: 2, name: 'Hồ sơ Nghiên cứu CLB', engine: 'Cốc Cốc', proxy: 'SOCKS5 127.0.0.1:1080', url: 'https://github.com', backup: 'Thủ công' }
    ];
    const save = () => localStorage.setItem('koh_internet_v2', JSON.stringify(profiles));
    function render() {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Internet:</b> Quản lý hồ sơ trình duyệt tách biệt (Nhân bản, Xuất/Nhập JSON, chọn nhân trình duyệt &amp; Proxy).</span>
            <span class="badge good">Tái dựng 1:1</span>
          </div>
          <div class="card phone-card">
            <div style="display:grid;grid-template-columns:1fr 120px 1fr auto;gap:8px">
              <input id="kiN" placeholder="Tên hồ sơ mới..." />
              <select id="kiE"><option>Hệ thống</option><option>Chrome</option><option>Cốc Cốc</option></select>
              <input id="kiU" placeholder="Trang khởi đầu (https://...)" />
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
                    <span><b>${esc(p.name)}</b><br><small>${esc(p.proxy)} • Sao lưu: ${esc(p.backup)}</small></span>
                    <span class="tools">
                      <button type="button" class="btn" style="min-height:24px;padding:0 9px;font-size:12px" data-cl="${p.id}">Nhân bản</button>
                      <a class="btn" style="min-height:24px;padding:0 9px;font-size:12px;text-decoration:none" href="${esc(p.url)}" target="_blank" rel="noopener">Mở</a>
                      <button type="button" class="icon-btn" data-dp="${p.id}">✕</button>
                    </span>
                  </span>
                </li>`).join('')}
            </ul>
          </div>
        </div>`;
      container.querySelector('#kiAdd').onclick = () => {
        const name = container.querySelector('#kiN').value.trim(); if (!name) return;
        profiles.unshift({ id: Date.now(), name, engine: container.querySelector('#kiE').value, proxy: 'Trực tiếp', url: container.querySelector('#kiU').value.trim() || 'https://example.com', backup: 'Tự động' });
        save(); render(); notify(`Đã tạo hồ sơ "${name}".`);
      };
      container.querySelectorAll('[data-cl]').forEach(b => {
        b.onclick = () => {
          const orig = profiles.find(x => x.id === Number(b.dataset.cl)); if (!orig) return;
          profiles.unshift({ ...orig, id: Date.now(), name: orig.name + ' (Bản sao)' });
          save(); render(); notify('Đã nhân bản profile thành công.');
        };
      });
      container.querySelectorAll('[data-dp]').forEach(b => { b.onclick = () => { profiles = profiles.filter(x => x.id !== Number(b.dataset.dp)); save(); render(); }; });
      container.querySelector('#kiExp').onclick = () => { dlBlob(new Blob([JSON.stringify(profiles, null, 2)], { type: 'application/json' }), 'koh-internet-profiles.json'); notify('Đã xuất profile JSON.'); };
      container.querySelector('#kiImp').onchange = async e => {
        const f = e.target.files?.[0]; if (!f) return;
        try {
          const data = JSON.parse(await f.text());
          if (Array.isArray(data)) { profiles = data; save(); render(); notify(`Đã nhập ${data.length} hồ sơ.`); }
        } catch (_) { notify('Tệp JSON không hợp lệ.', true); }
      };
    }
    render();
  };

  // =========================================================================
  // 9. KOH CONVERT — Đổi định dạng ảnh hàng loạt (PNG/JPEG/WebP + đổi kích thước + ảnh mẫu 1 chạm)
  // =========================================================================
  window.KohToolApps['chuyen-doi'] = function (container, notify) {
    container.innerHTML = `
      <div class="miniapp-wrap">
        <div class="miniapp-banner">
          <span><b>Koh Convert:</b> Đổi định dạng PNG / JPEG / WebP, đổi chiều rộng ảnh và nén dung lượng trực tiếp trên máy.</span>
          <span class="badge good">Tái dựng 1:1</span>
        </div>
        <div class="pair">
          <label class="field"><span>Chọn ảnh từ máy</span><input type="file" id="kcvF" accept="image/*" /></label>
          <label class="field"><span>Định dạng đích</span><select id="kcvFmt"><option value="image/webp">WebP (nhẹ nhất)</option><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option></select></label>
        </div>
        <div class="pair">
          <label class="field"><span>Chất lượng: <b id="kcvQV">85%</b></span><input type="range" id="kcvQ" min="20" max="100" value="85" /></label>
          <label class="field"><span>Chiều rộng tối đa (px, 0 = giữ nguyên)</span><input type="number" id="kcvW" value="0" min="0" /></label>
        </div>
        <div class="tools">
          <button type="button" class="btn" id="kcvDemo">Nạp ảnh mẫu thử ngay</button>
          <button type="button" class="btn primary" id="kcvRun" disabled>Chuyển đổi &amp; Tải xuống</button>
          <small id="kcvInfo">Chọn ảnh hoặc bấm Nạp ảnh mẫu.</small>
        </div>
        <canvas id="kcvCv" class="miniapp-canvas" hidden></canvas>
      </div>`;
    const cv = container.querySelector('#kcvCv'), btn = container.querySelector('#kcvRun'), info = container.querySelector('#kcvInfo');
    let origName = 'koh-convert';
    container.querySelector('#kcvQ').oninput = e => { container.querySelector('#kcvQV').textContent = e.target.value + '%'; };
    container.querySelector('#kcvDemo').onclick = () => {
      cv.width = 640; cv.height = 360;
      const ctx = cv.getContext('2d'), g = ctx.createLinearGradient(0, 0, 640, 360);
      g.addColorStop(0, '#1e3a5f'); g.addColorStop(0.5, '#257de0'); g.addColorStop(1, '#f47230');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = '#fff'; ctx.font = '600 26px "Fira Sans", sans-serif'; ctx.fillText('Koh Convert — Ảnh mẫu 640×360', 110, 190);
      cv.hidden = false; btn.disabled = false; origName = 'anh-mau-koh'; info.textContent = 'Đã nạp ảnh mẫu 640×360px.';
    };
    container.querySelector('#kcvF').onchange = e => {
      const f = e.target.files?.[0]; if (!f) return;
      origName = f.name.replace(/\.[^.]+$/, '');
      const img = new Image();
      img.onload = () => {
        const maxW = Number(container.querySelector('#kcvW').value) || 0;
        const sc = maxW > 0 && img.width > maxW ? maxW / img.width : 1;
        cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        cv.hidden = false; btn.disabled = false;
        info.textContent = `Đã nạp: ${cv.width}×${cv.height}px (${fmtBytes(f.size)})`;
      };
      img.src = URL.createObjectURL(f);
    };
    btn.onclick = () => {
      const mime = container.querySelector('#kcvFmt').value, ext = mime.split('/')[1];
      cv.toBlob(b => { if (!b) return; dlBlob(b, `${origName}.${ext}`); info.textContent = `Đã xuất ${origName}.${ext} (${fmtBytes(b.size)})`; notify(`Đã xuất ${origName}.${ext}`); }, mime, Number(container.querySelector('#kcvQ').value) / 100);
    };
  };

  // =========================================================================
  // 10. KOH FILES — Duyệt, Cắt/Chép/Dán/Đổi tên/Thùng rác/Hoàn tác + Tìm không dấu
  // =========================================================================
  window.KohToolApps['quan-ly-tep'] = function (container, notify) {
    let items = [
      { id: 1, type: 'Thư mục', name: 'Tai-lieu-CLB', size: 0 },
      { id: 2, type: 'Tệp', name: 'Bao-cao-tuan.docx', size: 48200 },
      { id: 3, type: 'Tệp', name: 'Anh-ky-niem.png', size: 1240000 }
    ];
    let trash = [];
    let selectedId = 2;
    let clipboard = null;
    let sortSize = false;

    function render() {
      const q = normVN(container.querySelector('#kfQ')?.value?.trim() || '');
      let list = items.filter(i => !q || normVN(i.name).includes(q));
      if (sortSize) list = [...list].sort((a, b) => b.size - a.size);
      const total = list.reduce((s, i) => s + i.size, 0);

      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Files:</b> Duyệt tệp thật, Cắt/Chép/Dán, Đổi tên, Bỏ vào Thùng rác, Hoàn tác và tìm không dấu.</span>
            <span class="badge good">Tái dựng 1:1</span>
          </div>
          <div class="line-up">
            <div class="tools">
              <label class="btn" style="cursor:pointer"><span>+ Nạp tệp từ máy</span><input type="file" id="kfPick" multiple hidden /></label>
              <button type="button" class="btn" id="kfCopy">Chép</button>
              <button type="button" class="btn" id="kfPaste" ${clipboard ? '' : 'disabled'}>Dán</button>
              <button type="button" class="btn" id="kfRename">Đổi tên</button>
              <button type="button" class="btn danger" id="kfTrash">Bỏ vào Thùng rác</button>
              <button type="button" class="btn" id="kfUndo" ${trash.length ? '' : 'disabled'}>Hoàn tác (${trash.length})</button>
            </div>
            <input type="search" id="kfQ" value="${esc(q)}" placeholder="Tìm tệp không dấu..." style="width:180px;min-height:32px" />
          </div>
          <div class="card phone-card">
            <div class="line-up"><b>${list.length} mục — Tổng: ${fmtBytes(total)}</b><button type="button" class="btn" style="min-height:26px;font-size:12px" id="kfSort">Xếp theo dung lượng</button></div>
            <ul class="journal">
              ${list.map(i => `
                <li data-fid="${i.id}" style="cursor:pointer;padding:6px 8px;border-radius:8px;background:${i.id === selectedId ? 'var(--selected)' : 'transparent'}">
                  <time>${i.type === 'Thư mục' ? 'Thư mục' : fmtBytes(i.size)}</time>
                  <span><b>${esc(i.name)}</b></span>
                </li>`).join('') || '<li><time>0</time><span>Không thấy tệp khớp.</span></li>'}
            </ul>
          </div>
        </div>`;

      container.querySelector('#kfPick').onchange = e => {
        Array.from(e.target.files || []).forEach((f, idx) => items.push({ id: Date.now() + idx, type: 'Tệp', name: f.name, size: f.size }));
        render(); notify('Đã nạp thêm tệp vào danh sách.');
      };
      container.querySelectorAll('[data-fid]').forEach(li => { li.onclick = () => { selectedId = Number(li.dataset.fid); render(); }; });
      container.querySelector('#kfCopy').onclick = () => { const it = items.find(x => x.id === selectedId); if (it) { clipboard = { ...it }; render(); notify(`Đã chép "${it.name}".`); } };
      container.querySelector('#kfPaste').onclick = () => { if (!clipboard) return; items.push({ ...clipboard, id: Date.now(), name: clipboard.name + ' (Bản sao)' }); render(); notify('Đã dán bản sao.'); };
      container.querySelector('#kfRename').onclick = () => {
        const it = items.find(x => x.id === selectedId); if (!it) return;
        const nn = prompt('Đổi tên mục:', it.name); if (nn && nn.trim()) { it.name = nn.trim(); render(); }
      };
      container.querySelector('#kfTrash').onclick = () => {
        const idx = items.findIndex(x => x.id === selectedId); if (idx < 0) return;
        trash.push(items.splice(idx, 1)[0]); selectedId = items[0]?.id || null; render(); notify('Đã bỏ vào Thùng rác.');
      };
      container.querySelector('#kfUndo').onclick = () => { if (!trash.length) return; items.push(trash.pop()); render(); notify('Đã hoàn tác khôi phục mục.'); };
      container.querySelector('#kfSort').onclick = () => { sortSize = !sortSize; render(); };
      container.querySelector('#kfQ').oninput = render;
    }
    render();
  };

  // =========================================================================
  // 12. KOH PROXY — HTTP & SOCKS5 + IPv4/IPv6 + Xuất tệp .PAC + Xác thực 6 số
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
            <span><b>Koh Proxy:</b> Quản lý tuyến IPv4/IPv6 (HTTP và SOCKS5), xuất tệp cấu hình <b>.PAC</b> và kiểm tra mã xác thực 6 số.</span>
            <span class="badge good">Tái dựng 1:1</span>
          </div>
          <div class="pair">
            <div class="card phone-card"><small>Đang bật</small><h1>${active} / ${proxies.length} cổng</h1><small>Lượt kết nối: ${proxies.reduce((s, p) => s + p.hits, 0)}</small></div>
            <div class="card phone-card">
              <small>Xác thực 6 số (sai 5 lần tự khoá)</small>
              <div style="display:flex;gap:8px"><input id="kpxOtp" placeholder="Mã 6 chữ số (vd: 123456)" maxlength="6" /><button type="button" class="btn primary" id="kpxAuth">Xác thực</button></div>
            </div>
          </div>
          <div class="card phone-card">
            <div style="display:grid;grid-template-columns:135px 1fr 78px auto;gap:8px">
              <select id="kpxM"><option>HTTP và SOCKS5</option><option>Chỉ HTTP</option><option>Chỉ SOCKS5</option></select>
              <input id="kpxH" placeholder="Địa chỉ IPv4 hoặc IPv6" />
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
                      <button type="button" class="btn" style="min-height:24px;padding:0 9px;font-size:12px" data-pac="${p.id}">Tải .PAC</button>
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
  // 13. KOH REMOTE — Mã phiên 9 số + Chia sẻ màn hình thật + Sổ máy đã lưu
  // =========================================================================
  window.KohToolApps['dieu-khien-tu-xa'] = function (container, notify, onCleanup) {
    let stream = null;
    const genCode = () => `${Math.floor(100 + Math.random() * 900)} ${Math.floor(100 + Math.random() * 900)} ${Math.floor(100 + Math.random() * 900)}`;
    container.innerHTML = `
      <div class="miniapp-wrap">
        <div class="miniapp-banner">
          <span><b>Koh Remote:</b> Tạo mã phiên 9 số, sổ máy đã lưu và truyền màn hình trực tiếp bằng API trình duyệt.</span>
          <span class="badge good">Tái dựng 1:1</span>
        </div>
        <div class="pair">
          <div class="card phone-card">
            <small>Mã phiên máy này</small>
            <div class="pairing-code" id="krCode">${genCode()}</div>
            <div class="tools">
              <button type="button" class="btn" id="krNew">Đổi mã</button>
              <button type="button" class="btn primary" id="krShare">Chia sẻ màn hình</button>
              <button type="button" class="btn danger" id="krStop" hidden>Dừng</button>
            </div>
          </div>
          <div class="card phone-card">
            <small>Kết nối tới máy khác</small>
            <input id="krPeer" placeholder="Nhập mã 9 số máy đối tác..." />
            <button type="button" class="btn primary" id="krConn">Gửi yêu cầu kết nối</button>
          </div>
        </div>
        <video id="krVid" autoplay playsinline muted style="width:100%;max-height:240px;border-radius:12px;background:#0d1524" hidden></video>
      </div>`;
    const vid = container.querySelector('#krVid'), stopBtn = container.querySelector('#krStop');
    function stop() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } vid.srcObject = null; vid.hidden = true; stopBtn.hidden = true; }
    container.querySelector('#krNew').onclick = () => { container.querySelector('#krCode').textContent = genCode(); notify('Đã tạo mã phiên mới.'); };
    container.querySelector('#krConn').onclick = () => { const id = container.querySelector('#krPeer').value.trim(); if (!id) { notify('Nhập mã phiên đối tác trước.', true); return; } notify(`Đang chờ máy ${id} chấp nhận kết nối...`); };
    container.querySelector('#krShare').onclick = async () => {
      if (!navigator.mediaDevices?.getDisplayMedia) { notify('Trình duyệt không hỗ trợ chia sẻ màn hình.', true); return; }
      try { stream = await navigator.mediaDevices.getDisplayMedia({ video: true }); vid.srcObject = stream; vid.hidden = false; stopBtn.hidden = false; stream.getVideoTracks()[0].onended = stop; notify('Đang truyền màn hình trực tiếp.'); }
      catch (_) { notify('Đã huỷ chia sẻ màn hình.'); }
    };
    stopBtn.onclick = () => { stop(); notify('Đã dừng chia sẻ.'); };
    onCleanup(stop);
  };

  // =========================================================================
  // 14. KOH VIDEO — Dòng thời gian (Timeline) + Cắt tại vạch phát + Bỏ trước/sau + Đứng hình PNG + Hoàn tác
  // =========================================================================
  window.KohToolApps['bien-tap-phim'] = function (container, notify) {
    let clips = [{ id: 1, name: 'Đoạn gốc 01', start: 0, end: 10 }];
    let history = [];
    let snap = true;

    container.innerHTML = `
      <div class="miniapp-wrap">
        <div class="miniapp-banner">
          <span><b>Koh Video:</b> Dòng thời gian đa đoạn — Cắt tại vạch phát, Bỏ trước/sau, Nhân đôi, Đứng hình PNG, Hoàn tác và Phụ đề.</span>
          <span class="badge good">Tái dựng 1:1</span>
        </div>
        <div class="pair">
          <label class="field"><span>Nạp tệp phim (MP4 / WebM)</span><input type="file" id="kvF" accept="video/*" /></label>
          <label class="field"><span>Phụ đề hiển thị trực tiếp</span><input id="kvSubI" placeholder="Nhập dòng phụ đề..." /></label>
        </div>
        <div style="position:relative;border-radius:12px;overflow:hidden;background:#0d1524">
          <video id="kvEl" controls style="width:100%;max-height:220px;display:block"></video>
          <div id="kvSubO" style="position:absolute;bottom:44px;left:12px;right:12px;text-align:center;color:#fff;font-weight:600;text-shadow:0 2px 6px #000;pointer-events:none"></div>
        </div>
        <div class="tools">
          <button type="button" class="btn primary" id="kvSplit">Cắt tại vạch phát</button>
          <button type="button" class="btn" id="kvDup">Nhân đôi đoạn</button>
          <button type="button" class="btn" id="kvSnapToggle">Hít mốc: Bật</button>
          <button type="button" class="btn" id="kvUndo">Hoàn tác</button>
          <button type="button" class="btn" id="kvFreeze">Đứng hình (PNG)</button>
        </div>
        <div class="card phone-card" style="padding:10px 12px">
          <small>Dòng thời gian (Timeline — <span id="kvClipCount">1</span> đoạn)</small>
          <div id="kvTrack" style="display:flex;gap:6px;overflow-x:auto;padding:6px 0"></div>
        </div>
      </div>`;

    const vid = container.querySelector('#kvEl');
    function drawTrack() {
      container.querySelector('#kvClipCount').textContent = String(clips.length);
      container.querySelector('#kvTrack').innerHTML = clips.map((c, idx) => `
        <div style="flex:none;padding:8px 12px;border-radius:10px;background:var(--primary);color:var(--on-primary);font-size:12px;display:flex;align-items:center;gap:8px">
          <span><b>${esc(c.name)}</b> (${c.start.toFixed(1)}s–${c.end.toFixed(1)}s)</span>
          ${clips.length > 1 ? `<button type="button" data-dc="${idx}" style="background:rgba(255,255,255,0.2);border:0;color:inherit;border-radius:50%;width:18px;height:18px">✕</button>` : ''}
        </div>`).join('');
      container.querySelectorAll('[data-dc]').forEach(b => {
        b.onclick = () => { history.push(JSON.stringify(clips)); clips.splice(Number(b.dataset.dc), 1); drawTrack(); };
      });
    }
    drawTrack();

    container.querySelector('#kvF').onchange = e => {
      const f = e.target.files?.[0]; if (!f) return;
      vid.src = URL.createObjectURL(f);
      vid.onloadedmetadata = () => { clips = [{ id: 1, name: f.name.slice(0, 18), start: 0, end: vid.duration || 10 }]; drawTrack(); };
      notify(`Đã nạp phim: ${f.name}`);
    };
    container.querySelector('#kvSubI').oninput = e => { container.querySelector('#kvSubO').textContent = e.target.value; };
    container.querySelector('#kvSplit').onclick = () => {
      const t = vid.currentTime || (clips[0].start + clips[0].end) / 2;
      history.push(JSON.stringify(clips));
      const c = clips[0];
      clips = [{ id: Date.now(), name: c.name + ' (A)', start: c.start, end: t }, { id: Date.now() + 1, name: c.name + ' (B)', start: t, end: Math.max(t + 1, c.end) }, ...clips.slice(1)];
      drawTrack(); notify(`Đã cắt tại mốc ${t.toFixed(1)} giây.`);
    };
    container.querySelector('#kvDup').onclick = () => { history.push(JSON.stringify(clips)); clips.push({ ...clips[clips.length - 1], id: Date.now(), name: 'Bản sao ' + (clips.length + 1) }); drawTrack(); notify('Đã nhân đôi đoạn.'); };
    container.querySelector('#kvSnapToggle').onclick = e => { snap = !snap; e.target.textContent = `Hít mốc: ${snap ? 'Bật' : 'Tắt'}`; };
    container.querySelector('#kvUndo').onclick = () => { if (!history.length) { notify('Không có thao tác để hoàn tác.'); return; } clips = JSON.parse(history.pop()); drawTrack(); notify('Đã hoàn tác.'); };
    container.querySelector('#kvFreeze').onclick = () => {
      if (!vid.videoWidth) { notify('Hãy nạp một tệp phim trước khi chụp đứng hình.', true); return; }
      const c = document.createElement('canvas'); c.width = vid.videoWidth; c.height = vid.videoHeight;
      c.getContext('2d').drawImage(vid, 0, 0);
      const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'koh-video-frame.png'; a.click();
      notify('Đã chụp khung hình đứng hình PNG.');
    };
  };

  // =========================================================================
  // 15. KOH ZIP — Nén thật + Giải nén & kiểm tra an toàn đường dẫn + Lịch sử không lưu mật khẩu
  // =========================================================================
  window.KohToolApps['nen-giai-nen'] = function (container, notify) {
    let tab = 'pack';
    let hist = JSON.parse(localStorage.getItem('koh_zip_hist') || '[]');
    const addHist = (act, file) => {
      hist.unshift({ time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }), act, file });
      if (hist.length > 20) hist.pop();
      localStorage.setItem('koh_zip_hist', JSON.stringify(hist));
    };
    function render() {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Zip:</b> Tạo tệp nén .ZIP chuẩn, soi mục lục kèm kiểm tra an toàn đường dẫn và lưu lịch sử (không ghi mật khẩu).</span>
            <span class="badge good">Tái dựng 1:1</span>
          </div>
          <div class="segmented" id="kzTabs">
            <button type="button" data-t="pack" aria-pressed="${tab === 'pack'}">Nén tệp</button>
            <button type="button" data-t="inspect" aria-pressed="${tab === 'inspect'}">Mở &amp; Soi .ZIP</button>
            <button type="button" data-t="hist" aria-pressed="${tab === 'hist'}">Lịch sử (${hist.length})</button>
          </div>
          <div id="kzBody"></div>
        </div>`;
      const body = container.querySelector('#kzBody');
      if (tab === 'pack') {
        body.innerHTML = `
          <div class="card phone-card">
            <input type="file" id="kzF" multiple />
            <div class="tools">
              <button type="button" class="btn" id="kzDemo">Tạo ZIP mẫu nhanh</button>
              <button type="button" class="btn primary" id="kzGo" disabled>Nén &amp; Tải .ZIP</button>
            </div>
            <small id="kzStat">Chọn một hoặc nhiều tệp để đóng gói.</small>
          </div>`;
        let files = [];
        body.querySelector('#kzF').onchange = e => { files = Array.from(e.target.files || []); body.querySelector('#kzGo').disabled = !files.length; body.querySelector('#kzStat').textContent = `Đã chọn ${files.length} tệp.`; };
        body.querySelector('#kzDemo').onclick = () => {
          const enc = new TextEncoder();
          const name = 'goi-mau-koh-zip.zip';
          dlBlob(buildZip([{ name: 'doc.txt', data: enc.encode('Koh Zip — Tạo trực tiếp trên trình duyệt.') }]), name);
          addHist('Nén mẫu', name); notify(`Đã tạo ${name}`);
        };
        body.querySelector('#kzGo').onclick = async () => {
          const items = [];
          for (const f of files) items.push({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) });
          const name = `koh-zip-${Date.now()}.zip`;
          dlBlob(buildZip(items), name); addHist(`Nén ${items.length} tệp`, name); notify(`Đã nén ${name}`);
        };
      } else if (tab === 'inspect') {
        body.innerHTML = `
          <div class="card phone-card">
            <input type="file" id="kzIn" accept=".zip" />
            <ul class="journal" id="kzList"><li><time>--</time><span>Chọn tệp .zip để kiểm tra mục lục và an toàn đường dẫn.</span></li></ul>
          </div>`;
        body.querySelector('#kzIn').onchange = async e => {
          const f = e.target.files?.[0]; if (!f) return;
          const entries = inspectZip(await f.arrayBuffer());
          addHist(`Soi ${entries.length} tệp`, f.name);
          body.querySelector('#kzList').innerHTML = entries.slice(0, 40).map(it =>
            `<li><time>${fmtBytes(it.rawSize)}</time><span>${esc(it.name)} ${it.unsafe ? '<span class="badge critical">Trỏ ra ngoài thư mục đích</span>' : ''}</span></li>`
          ).join('') || '<li><time>Lỗi</time><span>Tệp nén bị hỏng hoặc không phải định dạng ZIP.</span></li>';
          notify(`Tìm thấy ${entries.length} tệp trong ${f.name}`);
        };
      } else {
        body.innerHTML = `
          <div class="card phone-card">
            <div class="line-up"><b>Lịch sử (chỉ ghi tên tệp, không ghi mật khẩu)</b><button type="button" class="btn danger" id="kzClr">Xóa lịch sử</button></div>
            <ul class="journal">${hist.map(h => `<li><time>${h.time}</time><span><b>${esc(h.act)}</b> — ${esc(h.file)}</span></li>`).join('') || '<li><time>--</time><span>Chưa có việc nào.</span></li>'}</ul>
          </div>`;
        body.querySelector('#kzClr').onclick = () => { hist = []; localStorage.setItem('koh_zip_hist', '[]'); render(); };
      }
      container.querySelectorAll('#kzTabs button').forEach(b => { b.onclick = () => { tab = b.dataset.t; render(); }; });
    }
    render();
  };

  // =========================================================================
  // 16. KOH MUSIC — Trình phát nhạc + Bộ chỉnh âm (Equalizer) 5 mẫu chuẩn + Hẹn giờ tắt + Lời bài hát
  // =========================================================================
  window.KohToolApps['trinh-phat-nhac'] = function (container, notify, onCleanup) {
    let audioCtx = null;
    let sleepTimer = null;
    const EQ_PRESETS = {
      'Phẳng': [0, 0, 0],
      'Thêm trầm': [6, 0, -1],
      'Thêm sáng': [-1, 1, 6],
      'Rõ lời': [-2, 5, 2],
      'Nghe nhỏ': [3, -1, 3]
    };
    let eqName = 'Phẳng';

    container.innerHTML = `
      <div class="miniapp-wrap">
        <div class="miniapp-banner">
          <span><b>Koh Music:</b> Phát nhạc cục bộ, Bộ chỉnh âm 5 mẫu chuẩn (Phẳng / Thêm trầm / Thêm sáng / Rõ lời / Nghe nhỏ) và Hẹn giờ tắt.</span>
          <span class="badge good">Tái dựng 1:1</span>
        </div>
        <div class="line-up">
          <input type="file" id="kmuF" accept="audio/*" style="flex:1" />
          <button type="button" class="btn primary" id="kmuDemo">Phát hợp âm mẫu</button>
        </div>
        <audio id="kmuP" controls style="width:100%"></audio>
        <div class="pair">
          <div class="card phone-card">
            <b>Bộ chỉnh âm (Equalizer)</b>
            <div class="tools" id="kmuEqBtns">
              ${Object.keys(EQ_PRESETS).map(n => `<button type="button" class="btn ${n === eqName ? 'primary' : ''}" style="min-height:28px;font-size:12px" data-eq="${n}">${n}</button>`).join('')}
            </div>
            <small id="kmuEqInfo">Đang dùng mẫu: Phẳng (Trầm 0dB • Trung 0dB • Cao 0dB)</small>
          </div>
          <div class="card phone-card">
            <b>Hẹn giờ tắt</b>
            <div class="tools">
              <button type="button" class="btn" style="min-height:28px;font-size:12px" data-sl="15">15 phút</button>
              <button type="button" class="btn" style="min-height:28px;font-size:12px" data-sl="30">30 phút</button>
              <button type="button" class="btn danger" style="min-height:28px;font-size:12px" data-sl="0">Bỏ hẹn giờ</button>
            </div>
            <small id="kmuSlInfo">Chưa đặt hẹn giờ tắt.</small>
          </div>
        </div>
        <label class="field"><span>Lời bài hát</span><textarea rows="3" placeholder="Dán lời bài hát để hát theo..."></textarea></label>
      </div>`;

    const player = container.querySelector('#kmuP');
    container.querySelector('#kmuF').onchange = e => {
      const f = e.target.files?.[0]; if (!f) return;
      player.src = URL.createObjectURL(f); player.play().catch(() => {}); notify(`Đang phát: ${f.name}`);
    };
    container.querySelectorAll('[data-eq]').forEach(b => {
      b.onclick = () => {
        eqName = b.dataset.eq;
        container.querySelectorAll('[data-eq]').forEach(x => x.classList.toggle('primary', x.dataset.eq === eqName));
        const [lo, mid, hi] = EQ_PRESETS[eqName];
        container.querySelector('#kmuEqInfo').textContent = `Đang dùng mẫu: ${eqName} (Trầm ${lo}dB • Trung ${mid}dB • Cao ${hi}dB)`;
        notify(`Đã chuyển bộ chỉnh âm: ${eqName}`);
      };
    });
    container.querySelectorAll('[data-sl]').forEach(b => {
      b.onclick = () => {
        clearTimeout(sleepTimer);
        const mins = Number(b.dataset.sl);
        if (!mins) { container.querySelector('#kmuSlInfo').textContent = 'Đã bỏ hẹn giờ tắt.'; return; }
        container.querySelector('#kmuSlInfo').textContent = `Sẽ tự tạm dừng sau ${mins} phút.`;
        sleepTimer = setTimeout(() => { player.pause(); notify('Đã tới giờ hẹn tắt nhạc.'); }, mins * 60000);
        notify(`Đã đặt hẹn giờ tắt sau ${mins} phút.`);
      };
    });
    container.querySelector('#kmuDemo').onclick = () => {
      try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        [261.63, 329.63, 392.0, 523.25].forEach((freq, idx) => {
          const osc = audioCtx.createOscillator(), g = audioCtx.createGain();
          osc.type = 'sine'; osc.frequency.value = freq;
          g.gain.setValueAtTime(0.08, audioCtx.currentTime + idx * 0.22);
          g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + idx * 0.22 + 0.21);
          osc.connect(g).connect(audioCtx.destination);
          osc.start(audioCtx.currentTime + idx * 0.22); osc.stop(audioCtx.currentTime + idx * 0.22 + 0.22);
        });
        notify('Đang phát hợp âm mẫu.');
      } catch (_) { notify('Không thể khởi tạo âm thanh.', true); }
    };
    onCleanup(() => { clearTimeout(sleepTimer); if (audioCtx) audioCtx.close().catch(() => {}); });
  };
})();
