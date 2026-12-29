// Koh Zip v1.2.0 — Nén DEFLATE thật, Giải nén từng tệp thật (Store & Deflate), Tạo .TAR và Kiểm tra an toàn đường dẫn

(function () {
  const HIST_KEY = 'koh_zip_hist_v2';
  const WIN_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;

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
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // Bảng CRC32 chuẩn ZIP
  const CRC_TBL = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    CRC_TBL[i] = c >>> 0;
  }
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TBL[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  // Nén DEFLATE thật bằng Web Streams API (deflate-raw)
  async function deflateRaw(u8) {
    if (typeof CompressionStream === 'undefined') return { method: 0, data: u8 };
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(u8);
      writer.close();
      const out = new Uint8Array(await new Response(cs.readable).arrayBuffer());
      // Nếu nén không nhỏ hơn thì giữ Store (method 0)
      if (out.length < u8.length) return { method: 8, data: out };
      return { method: 0, data: u8 };
    } catch (_) {
      return { method: 0, data: u8 };
    }
  }

  // Giải nén DEFLATE thật (method 8)
  async function inflateRaw(u8) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Trình duyệt không hỗ trợ DecompressionStream');
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(u8);
    writer.close();
    return new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }

  // Tạo tệp .ZIP chuẩn hỗ trợ cả DEFLATE (8) và Store (0)
  async function buildRealZip(items, useDeflate) {
    const enc = new TextEncoder();
    const parts = [], central = [];
    let off = 0, rawTotal = 0, compTotal = 0;

    for (const it of items) {
      const nb = enc.encode(it.name);
      const raw = it.data;
      rawTotal += raw.length;
      const crc = crc32(raw);
      const res = useDeflate ? await deflateRaw(raw) : { method: 0, data: raw };
      compTotal += res.data.length;

      const lh = new Uint8Array(30 + nb.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, res.method, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, res.data.length, true);
      lv.setUint32(22, raw.length, true);
      lv.setUint16(26, nb.length, true);
      lh.set(nb, 30);
      parts.push(lh, res.data);

      const ch = new Uint8Array(46 + nb.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, res.method, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, res.data.length, true);
      cv.setUint32(24, raw.length, true);
      cv.setUint16(28, nb.length, true);
      cv.setUint32(42, off, true);
      ch.set(nb, 46);
      central.push(ch);

      off += lh.length + res.data.length;
    }

    const cs = central.reduce((s, b) => s + b.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, items.length, true);
    ev.setUint16(10, items.length, true);
    ev.setUint32(12, cs, true);
    ev.setUint32(16, off, true);

    return { blob: new Blob([...parts, ...central, eocd], { type: 'application/zip' }), rawTotal, compTotal };
  }

  // Tạo tệp .TAR chuẩn POSIX ustar
  function buildRealTar(items) {
    const enc = new TextEncoder();
    const blocks = [];
    for (const it of items) {
      const hdr = new Uint8Array(512);
      const nameB = enc.encode(it.name.slice(0, 99));
      hdr.set(nameB, 0);
      hdr.set(enc.encode('0000644\0'), 100);
      hdr.set(enc.encode('0000000\0'), 108);
      hdr.set(enc.encode('0000000\0'), 116);
      hdr.set(enc.encode(it.data.length.toString(8).padStart(11, '0') + '\0'), 124);
      hdr.set(enc.encode(Math.floor(Date.now() / 1000).toString(8).padStart(11, '0') + '\0'), 136);
      for (let i = 148; i < 156; i++) hdr[i] = 32;
      hdr[156] = 48; // '0' regular file
      hdr.set(enc.encode('ustar\0'), 257);
      hdr.set(enc.encode('00'), 263);
      let sum = 0;
      for (let i = 0; i < 512; i++) sum += hdr[i];
      hdr.set(enc.encode(sum.toString(8).padStart(6, '0') + '\0 '), 148);
      blocks.push(hdr, it.data);
      const pad = (512 - (it.data.length % 512)) % 512;
      if (pad) blocks.push(new Uint8Array(pad));
    }
    blocks.push(new Uint8Array(1024));
    return new Blob(blocks, { type: 'application/x-tar' });
  }

  // Kiểm tra an toàn tên tệp theo đúng quy tắc bản gốc
  function auditEntryName(name) {
    const warnings = [];
    if (!name || !name.trim()) warnings.push('không có tên');
    if (name.includes('\0')) warnings.push('tên chứa ký tự rỗng');
    if (name.startsWith('/') || /^[A-Za-z]:/.test(name)) warnings.push('ghi thẳng vào ổ đĩa');
    if (name.split(/[\\/]/).includes('..')) warnings.push('trỏ ra ngoài thư mục đích');
    const base = name.split(/[\\/]/).pop() || '';
    if (WIN_RESERVED.test(base)) warnings.push('trùng tên thiết bị Windows');
    if (/[. ]$/.test(base)) warnings.push('tên có dấu chấm hoặc cách ở cuối');
    if (name.length > 240) warnings.push('tên quá dài');
    return warnings;
  }

  // Đọc toàn bộ mục lục .ZIP kèm vị trí dữ liệu để giải nén từng tệp thật
  function parseZipEntries(ab) {
    const view = new DataView(ab), bytes = new Uint8Array(ab), dec = new TextDecoder('utf-8');
    let eocd = -1;
    for (let i = Math.max(0, bytes.length - 65557); i <= bytes.length - 22; i++) {
      if (view.getUint32(i, true) === 0x06054b50) eocd = i;
    }
    if (eocd < 0) return null;
    const total = view.getUint16(eocd + 10, true);
    let pos = view.getUint32(eocd + 16, true);
    const out = [];
    for (let i = 0; i < total && pos + 46 <= bytes.length; i++) {
      if (view.getUint32(pos, true) !== 0x02014b50) break;
      const flags = view.getUint16(pos + 8, true);
      const method = view.getUint16(pos + 10, true);
      const compSize = view.getUint32(pos + 20, true);
      const rawSize = view.getUint32(pos + 24, true);
      const nl = view.getUint16(pos + 28, true);
      const el = view.getUint16(pos + 30, true);
      const cl = view.getUint16(pos + 32, true);
      const localOff = view.getUint32(pos + 42, true);
      const name = dec.decode(bytes.subarray(pos + 46, pos + 46 + nl));
      const encrypted = (flags & 1) !== 0;
      const isDir = name.endsWith('/');
      out.push({ name, method, compSize, rawSize, localOff, encrypted, isDir, warnings: auditEntryName(name) });
      pos += 46 + nl + el + cl;
    }
    return out;
  }

  async function extractSingleEntry(ab, entry) {
    if (entry.encrypted) throw new Error('Tệp này có mật khẩu.');
    const view = new DataView(ab), bytes = new Uint8Array(ab);
    const off = entry.localOff;
    if (view.getUint32(off, true) !== 0x04034b50) throw new Error('Tệp nén bị hỏng.');
    const nl = view.getUint16(off + 26, true);
    const el = view.getUint16(off + 28, true);
    const dataStart = off + 30 + nl + el;
    const compData = bytes.subarray(dataStart, dataStart + entry.compSize);
    if (entry.method === 0) return compData;
    if (entry.method === 8) return await inflateRaw(compData);
    throw new Error(`Chưa hỗ trợ phương thức nén #${entry.method}`);
  }

  window.renderKohZip = function renderKohZip(container, notify) {
    let tab = 'pack';
    let hist = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
    let loadedZipBuf = null;
    let loadedZipName = '';
    let loadedEntries = [];

    const addHist = (act, file, detail) => {
      hist.unshift({ time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }), act, file, detail });
      if (hist.length > 30) hist.pop();
      localStorage.setItem(HIST_KEY, JSON.stringify(hist));
    };

    function render() {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Zip v1.2.0:</b> Nén <b>DEFLATE</b> thật (.ZIP) / <b>.TAR</b>, Giải nén từng tệp thật, kiểm tra an toàn đường dẫn và Lịch sử.</span>
            <span class="badge good">Chuẩn Pro 1:1</span>
          </div>
          <div class="segmented" id="kzTabs">
            <button type="button" data-t="pack" aria-pressed="${tab === 'pack'}">Nén tệp</button>
            <button type="button" data-t="extract" aria-pressed="${tab === 'extract'}">Mở &amp; Giải nén (${loadedEntries.length})</button>
            <button type="button" data-t="hist" aria-pressed="${tab === 'hist'}">Lịch sử (${hist.length})</button>
          </div>
          <div id="kzBody"></div>
        </div>`;

      const body = container.querySelector('#kzBody');
      if (tab === 'pack') {
        body.innerHTML = `
          <div class="card phone-card">
            <div class="pair">
              <label class="field"><span>Định dạng nén</span>
                <select id="kzFmt">
                  <option value="zip-deflate">ZIP — Nén DEFLATE chuẩn (nhỏ gọn)</option>
                  <option value="zip-store">ZIP — Lưu nhanh không nén (Store)</option>
                  <option value="tar">TAR — Gói POSIX chuẩn</option>
                </select>
              </label>
              <label class="field"><span>Tên tệp xuất</span><input id="kzOutName" value="koh-archive" /></label>
            </div>
            <label class="field"><span>Chọn một hoặc nhiều tệp cần nén</span><input type="file" id="kzFiles" multiple /></label>
            <div class="tools">
              <button type="button" class="btn" id="kzDemo">Nén bộ tệp mẫu (DEFLATE)</button>
              <button type="button" class="btn primary" id="kzGo" disabled>Nén &amp; Tải xuống</button>
            </div>
            <small id="kzStat">Chọn tệp từ máy hoặc bấm Nén bộ tệp mẫu để kiểm chứng tỷ lệ nén DEFLATE thật.</small>
          </div>`;

        let files = [];
        body.querySelector('#kzFiles').onchange = e => {
          files = Array.from(e.target.files || []);
          body.querySelector('#kzGo').disabled = !files.length;
          const total = files.reduce((s, f) => s + f.size, 0);
          body.querySelector('#kzStat').textContent = `Đã chọn ${files.length} tệp — Tổng dung lượng gốc: ${fmtBytes(total)}`;
        };

        async function runPack(items, baseName) {
          const fmt = body.querySelector('#kzFmt').value;
          if (fmt === 'tar') {
            const blob = buildRealTar(items);
            const fname = `${baseName}.tar`;
            dlBlob(blob, fname);
            addHist(`Tạo TAR (${items.length} tệp)`, fname, fmtBytes(blob.size));
            body.querySelector('#kzStat').textContent = `Đã xuất ${fname} (${fmtBytes(blob.size)})`;
            notify(`Đã tạo ${fname}`);
            return;
          }
          const { blob, rawTotal, compTotal } = await buildRealZip(items, fmt === 'zip-deflate');
          const fname = `${baseName}.zip`;
          const savedPct = rawTotal > 0 ? Math.max(0, Math.round((1 - compTotal / rawTotal) * 100)) : 0;
          const ratioText = savedPct >= 5 ? `nhỏ hơn ${savedPct}%` : 'Gần như không đổi';
          dlBlob(blob, fname);
          addHist(`Nén ${items.length} tệp`, fname, `${fmtBytes(blob.size)} (${ratioText})`);
          body.querySelector('#kzStat').textContent = `Đã nén ${fname}: ${fmtBytes(rawTotal)} → ${fmtBytes(blob.size)} (${ratioText})`;
          notify(`Đã nén ${fname} (${ratioText})`);
        }

        body.querySelector('#kzDemo').onclick = async () => {
          const enc = new TextEncoder();
          const sampleText = 'Koh Zip v1.2.0 — Nén DEFLATE chuẩn trực tiếp trên trình duyệt.\n'.repeat(120);
          await runPack([
            { name: 'bao-cao-mau.txt', data: enc.encode(sampleText) },
            { name: 'du-lieu-bang.csv', data: enc.encode('STT,UngDung,TrangThai\n' + '1,Koh Zip,HoatDongTot\n'.repeat(80)) }
          ], 'koh-zip-mau');
        };
        body.querySelector('#kzGo').onclick = async () => {
          const items = [];
          for (const f of files) items.push({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) });
          const base = body.querySelector('#kzOutName').value.trim() || 'koh-archive';
          await runPack(items, base);
        };
      } else if (tab === 'extract') {
        body.innerHTML = `
          <div class="card phone-card">
            <div class="line-up">
              <label class="btn primary" style="cursor:pointer"><span>+ Mở tệp .ZIP</span><input type="file" id="kzOpen" accept=".zip" hidden /></label>
              <button type="button" class="btn" id="kzLoadDemo">Mở tệp ZIP mẫu thử giải nén</button>
              <small>${loadedZipName ? `${loadedZipName} (${loadedEntries.length} mục)` : 'Chưa mở tệp nén nào'}</small>
            </div>
            <ul class="journal" id="kzEntList">
              ${loadedEntries.slice(0, 60).map((it, idx) => `
                <li>
                  <time>${it.isDir ? 'Thư mục' : fmtBytes(it.rawSize)}</time>
                  <span class="line-up">
                    <span>
                      <b>${esc(it.name)}</b>
                      <small>${it.method === 8 ? 'DEFLATE' : 'Store'}${it.rawSize > 0 ? ` • nén còn ${fmtBytes(it.compSize)}` : ''}</small>
                      ${it.encrypted ? '<span class="badge critical">Có mật khẩu</span>' : ''}
                      ${it.warnings.map(w => `<span class="badge critical">${esc(w)}</span>`).join(' ')}
                    </span>
                    ${!it.isDir ? `<button type="button" class="btn" style="min-height:26px;padding:0 10px;font-size:12px" data-ex="${idx}">Giải nén</button>` : ''}
                  </span>
                </li>`).join('') || '<li><time>--</time><span>Mở một tệp .zip (hoặc bấm Mở tệp ZIP mẫu) để giải nén từng tệp thật.</span></li>'}
            </ul>
          </div>`;

        async function loadZip(ab, name) {
          const parsed = parseZipEntries(ab);
          if (!parsed) { notify('Tệp nén bị hỏng hoặc không phải định dạng ZIP.', true); return; }
          loadedZipBuf = ab; loadedZipName = name; loadedEntries = parsed;
          addHist(`Mở ${parsed.length} mục`, name, fmtBytes(ab.byteLength));
          render();
          notify(`Đã đọc ${parsed.length} mục trong ${name}`);
        }

        body.querySelector('#kzOpen').onchange = async e => {
          const f = e.target.files?.[0]; if (!f) return;
          await loadZip(await f.arrayBuffer(), f.name);
        };
        body.querySelector('#kzLoadDemo').onclick = async () => {
          const enc = new TextEncoder();
          const { blob } = await buildRealZip([
            { name: 'huong-dan.txt', data: enc.encode('Xin chào mr Hiệp! Tệp này được giải nén DEFLATE thật bằng Koh Zip v1.2.0.') },
            { name: 'thong-ke.csv', data: enc.encode('Ten,PhienBan\nKoh Zip,1.2.0\nKoh PC Monitor,1.2.0\n') }
          ], true);
          await loadZip(await blob.arrayBuffer(), 'goi-thu-nghiem.zip');
        };
        body.querySelectorAll('[data-ex]').forEach(b => {
          b.onclick = async () => {
            const ent = loadedEntries[Number(b.dataset.ex)];
            if (!ent || !loadedZipBuf) return;
            try {
              const raw = await extractSingleEntry(loadedZipBuf, ent);
              const base = ent.name.split(/[\\/]/).pop() || 'tep-giai-nen';
              dlBlob(new Blob([raw]), base);
              addHist('Giải nén tệp', base, fmtBytes(raw.length));
              notify(`Đã giải nén thật: ${base} (${fmtBytes(raw.length)})`);
            } catch (err) { notify(err.message, true); }
          };
        });
      } else {
        body.innerHTML = `
          <div class="card phone-card">
            <div class="line-up">
              <b>Lịch sử (Chỉ ghi tên tệp nén, không ghi mật khẩu)</b>
              <button type="button" class="btn danger" id="kzClr">Xóa lịch sử</button>
            </div>
            <ul class="journal">
              ${hist.map(h => `<li><time>${h.time}</time><span><b>${esc(h.act)}</b> — ${esc(h.file)} <small>${esc(h.detail || '')}</small></span></li>`).join('') || '<li><time>--</time><span>Chưa có việc nào.</span></li>'}
            </ul>
          </div>`;
        body.querySelector('#kzClr').onclick = () => { hist = []; localStorage.setItem(HIST_KEY, '[]'); render(); notify('Đã xóa lịch sử.'); };
      }

      container.querySelectorAll('#kzTabs button').forEach(b => { b.onclick = () => { tab = b.dataset.t; render(); }; });
    }
    render();
  };
})();
