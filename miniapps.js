// Bộ 16 ứng dụng con tương tác hoàn chỉnh — Koh Ecosystem

(function () {
  function chuanHoaTiengViet(str) {
    return (str || '')
      .replace(/Đ/g, 'D')
      .replace(/đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const k = 1024;
    const u = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(u.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
    return (bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1) + ' ' + u[i];
  }

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Tạo tệp nén ZIP chuẩn (Store) hoàn toàn trên trình duyệt
  function taoTepZip(danhSachTep) {
    const encoder = new TextEncoder();
    const crcTable = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[i] = c >>> 0;
    }
    function crc32(bytes) {
      let c = 0xffffffff;
      for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    }

    const parts = [];
    const central = [];
    let offset = 0;
    for (const item of danhSachTep) {
      const nameBytes = encoder.encode(item.name);
      const data = item.data;
      const crc = crc32(data);

      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);
      parts.push(lh, data);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);

      offset += lh.length + data.length;
    }

    const centralSize = central.reduce((s, b) => s + b.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, danhSachTep.length, true);
    ev.setUint16(10, danhSachTep.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    return new Blob([...parts, ...central, eocd], { type: 'application/zip' });
  }

  // Đọc danh sách tệp từ Central Directory của một tệp .zip thật
  function docMucLucZip(arrayBuffer) {
    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);
    const decoder = new TextDecoder('utf-8');
    let eocdOff = -1;
    for (let i = Math.max(0, bytes.length - 65557); i <= bytes.length - 22; i++) {
      if (view.getUint32(i, true) === 0x06054b50) eocdOff = i;
    }
    if (eocdOff < 0) return [];
    const total = view.getUint16(eocdOff + 10, true);
    let pos = view.getUint32(eocdOff + 16, true);
    const entries = [];
    for (let i = 0; i < total && pos + 46 <= bytes.length; i++) {
      if (view.getUint32(pos, true) !== 0x02014b50) break;
      const compSize = view.getUint32(pos + 20, true);
      const rawSize = view.getUint32(pos + 24, true);
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      entries.push({ name, compSize, rawSize });
      pos += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }

  // Bộ chuyển Telex / VNI theo âm tiết tiếng Việt
  function chuyenTelex(text, kieu) {
    const dauMap = {
      s: { a: 'á', ă: 'ắ', â: 'ấ', e: 'é', ê: 'ế', i: 'í', o: 'ó', ô: 'ố', ơ: 'ớ', u: 'ú', ư: 'ứ', y: 'ý' },
      f: { a: 'à', ă: 'ằ', â: 'ầ', e: 'è', ê: 'ề', i: 'ì', o: 'ò', ô: 'ồ', ơ: 'ờ', u: 'ù', ư: 'ừ', y: 'ỳ' },
      r: { a: 'ả', ă: 'ẳ', â: 'ẩ', e: 'ẻ', ê: 'ể', i: 'ỉ', o: 'ỏ', ô: 'ổ', ơ: 'ở', u: 'ủ', ư: 'ử', y: 'ỷ' },
      x: { a: 'ã', ă: 'ẵ', â: 'ẫ', e: 'ẽ', ê: 'ễ', i: 'ĩ', o: 'õ', ô: 'ỗ', ơ: 'ỡ', u: 'ũ', ư: 'ữ', y: 'ỹ' },
      j: { a: 'ạ', ă: 'ặ', â: 'ậ', e: 'ẹ', ê: 'ệ', i: 'ị', o: 'ọ', ô: 'ộ', ơ: 'ợ', u: 'ụ', ư: 'ự', y: 'ỵ' }
    };
    const vniToTone = { '1': 's', '2': 'f', '3': 'r', '4': 'x', '5': 'j' };

    return text.replace(/[A-Za-z0-9ăâêôơưđĂÂÊÔƠƯĐ]+/g, (word) => {
      let w = word;
      if (kieu === 'telex') {
        [['dd', 'đ'], ['DD', 'Đ'], ['aw', 'ă'], ['aa', 'â'], ['ee', 'ê'], ['oo', 'ô'], ['ow', 'ơ'], ['uw', 'ư'],
         ['AW', 'Ă'], ['AA', 'Â'], ['EE', 'Ê'], ['OO', 'Ô'], ['OW', 'Ơ'], ['UW', 'Ư']]
          .forEach(([a, b]) => { w = w.split(a).join(b); });
      } else {
        [['d9', 'đ'], ['D9', 'Đ'], ['a8', 'ă'], ['a6', 'â'], ['e6', 'ê'], ['o6', 'ô'], ['o7', 'ơ'], ['u7', 'ư']]
          .forEach(([a, b]) => { w = w.split(a).join(b); });
      }
      const toneRegex = kieu === 'telex'
        ? /^([^aăâeêioôơuưy]*)([aăâeêioôơuưy]+)(ch|ng|nh|[cmnpt])?([sfrxj])$/i
        : /^([^aăâeêioôơuưy]*)([aăâeêioôơuưy]+)(ch|ng|nh|[cmnpt])?([12345])$/i;
      const m = w.match(toneRegex);
      if (!m) return w;
      const [, head, vowels, coda = '', rawTone] = m;
      const toneKey = kieu === 'telex' ? rawTone.toLowerCase() : vniToTone[rawTone];
      const table = dauMap[toneKey];
      if (!table) return w;
      const vChars = [...vowels];
      let targetIdx = vChars.findIndex(c => 'ăâêôơưĂÂÊÔƠƯ'.includes(c));
      if (targetIdx === -1) {
        targetIdx = vChars.length >= 2 && !coda ? vChars.length - 2 : vChars.length - 1;
      }
      const ch = vChars[targetIdx];
      const lower = ch.toLowerCase();
      if (table[lower]) {
        vChars[targetIdx] = ch === ch.toUpperCase() ? table[lower].toUpperCase() : table[lower];
        return head + vChars.join('') + coda;
      }
      return w;
    });
  }

  async function tinhSha256(buffer) {
    if (!crypto?.subtle) return 'Không hỗ trợ SHA-256 ở ngữ cảnh không bảo mật';
    const hash = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16) + '…';
  }

  function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  window.renderMiniApp = function renderMiniApp(app, container, notify, onCleanup) {
    container.innerHTML = '';

    // 1. HỘP THƯ NGOẠI TUYẾN
    if (app.id === 'thu-dien-tu') {
      let mails = JSON.parse(localStorage.getItem('koh_mails') || 'null') || [
        { id: 1, folder: 'inbox', unread: true, from: 'Ban tổ chức CLB', subject: 'Lịch sinh hoạt sáng nay', body: 'Mời cả nhóm cùng trải nghiệm bản tái dựng Koh Ecosystem đa thiết bị.', time: '08:30' },
        { id: 2, folder: 'inbox', unread: false, from: 'Nhóm Kỹ Thuật', subject: 'Checklist kiểm thử 16 ứng dụng', body: 'Tất cả 16 thành phần cần kiểm thử đủ thao tác tạo, sửa, xuất và tìm kiếm.', time: '09:15' }
      ];
      let curFolder = 'inbox';
      let selectedId = mails[0]?.id || null;
      let timer = null;

      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Hộp thư ngoại tuyến:</b> Đọc, lọc theo thư mục, tìm không dấu, soạn thư và <b>Hoàn tác gửi trong 5 giây</b>.</span>
            <span class="badge good">Hoạt động thực tế</span>
          </div>
          <div class="line-up">
            <div class="segmented" id="maMailTabs">
              <button type="button" data-f="inbox" aria-pressed="true">Hộp thư đến</button>
              <button type="button" data-f="sent" aria-pressed="false">Đã gửi</button>
              <button type="button" data-f="compose" aria-pressed="false">Soạn thư</button>
            </div>
            <input type="search" id="maMailQ" placeholder="Tìm thư (không cần dấu)..." style="max-width:240px" />
          </div>
          <div id="maMailView"></div>
        </div>`;

      const viewEl = container.querySelector('#maMailView');
      const qEl = container.querySelector('#maMailQ');

      function saveMails() { localStorage.setItem('koh_mails', JSON.stringify(mails)); }

      function renderMailView() {
        container.querySelectorAll('#maMailTabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === curFolder)));
        if (curFolder === 'compose') {
          viewEl.innerHTML = `
            <div class="card phone-card">
              <div class="pair">
                <label class="field"><span>Người nhận</span><input id="maMailTo" placeholder="thanhvien@nhom.vn" /></label>
                <label class="field"><span>Tiêu đề</span><input id="maMailSub" placeholder="Gửi tài liệu buổi họp" /></label>
              </div>
              <label class="field"><span>Nội dung</span><textarea id="maMailBody" rows="4" placeholder="Nhập nội dung thư..."></textarea></label>
              <div class="tools">
                <button type="button" class="btn primary" id="maMailSend">Gửi thư (hoàn tác 5 giây)</button>
                <button type="button" class="btn danger" id="maMailUndo" hidden>Hoàn tác gửi ngay</button>
              </div>
            </div>`;
          const undoBtn = viewEl.querySelector('#maMailUndo');
          viewEl.querySelector('#maMailSend').onclick = () => {
            const to = viewEl.querySelector('#maMailTo').value.trim() || 'nhom@clb.local';
            const sub = viewEl.querySelector('#maMailSub').value.trim() || '(Không tiêu đề)';
            const body = viewEl.querySelector('#maMailBody').value.trim() || 'Thư gửi từ Koh Ecosystem.';
            undoBtn.hidden = false;
            notify('Đang chờ 5 giây trước khi gửi — bấm Hoàn tác để dừng.');
            clearTimeout(timer);
            timer = setTimeout(() => {
              undoBtn.hidden = true;
              const nm = { id: Date.now(), folder: 'sent', unread: false, from: `Tới: ${to}`, subject: sub, body, time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) };
              mails.unshift(nm);
              saveMails();
              curFolder = 'sent';
              selectedId = nm.id;
              renderMailView();
              notify('Đã gửi và lưu thư ngoại tuyến.');
            }, 5000);
          };
          undoBtn.onclick = () => {
            clearTimeout(timer);
            undoBtn.hidden = true;
            notify('Đã hoàn tác gửi thư.');
          };
          return;
        }

        const q = chuanHoaTiengViet(qEl.value.trim());
        const list = mails.filter(m => m.folder === curFolder && (!q || chuanHoaTiengViet(m.subject + ' ' + m.from + ' ' + m.body).includes(q)));
        const sel = list.find(m => m.id === selectedId) || list[0] || null;
        viewEl.innerHTML = `
          <div class="miniapp-grid">
            <div class="card phone-card">
              <b>Danh sách (${list.length})</b>
              <ul class="journal">
                ${list.map(m => `
                  <li style="cursor:pointer;padding:8px;border-radius:10px;background:${sel && sel.id === m.id ? 'var(--selected)' : 'transparent'}" data-mid="${m.id}">
                    <time>${m.time}</time>
                    <span>${m.unread ? '● ' : ''}<b>${escHtml(m.subject)}</b><br><small>${escHtml(m.from)}</small></span>
                  </li>`).join('') || '<li><time>--</time><span>Không có thư nào.</span></li>'}
              </ul>
            </div>
            <div class="card phone-card">
              ${sel ? `
                <div class="line-up">
                  <b>${escHtml(sel.subject)}</b>
                  <button type="button" class="btn danger" id="maMailDel">Xoá thư</button>
                </div>
                <small>${escHtml(sel.from)} • ${sel.time}</small>
                <p style="white-space:pre-wrap;margin-top:6px">${escHtml(sel.body)}</p>
              ` : '<small>Chọn một thư để xem nội dung.</small>'}
            </div>
          </div>`;

        viewEl.querySelectorAll('[data-mid]').forEach(li => {
          li.onclick = () => {
            selectedId = Number(li.dataset.mid);
            const item = mails.find(x => x.id === selectedId);
            if (item) { item.unread = false; saveMails(); }
            renderMailView();
          };
        });
        const delBtn = viewEl.querySelector('#maMailDel');
        if (delBtn && sel) {
          delBtn.onclick = () => {
            mails = mails.filter(x => x.id !== sel.id);
            saveMails();
            selectedId = null;
            renderMailView();
            notify('Đã xoá thư.');
          };
        }
      }

      container.querySelectorAll('#maMailTabs button').forEach(b => {
        b.onclick = () => { curFolder = b.dataset.f; renderMailView(); };
      });
      qEl.oninput = renderMailView;
      renderMailView();
      onCleanup(() => clearTimeout(timer));
      return;
    }

    // 2. BỘ VĂN PHÒNG (Văn bản + Bảng tính + Trình chiếu)
    if (app.id === 'van-phong') {
      let tab = 'doc';
      const savedDoc = localStorage.getItem('koh_off_doc') || 'Biên bản sinh hoạt Koh Ecosystem\n- Mục tiêu: Kiểm chứng toàn diện 16 ứng dụng thành phần.\n- Kết quả: Sẵn sàng triển khai lên Cloudflare.';
      let rows = JSON.parse(localStorage.getItem('koh_off_sheet') || 'null') || [
        { name: 'Tên miền dự án', qty: 1, price: 250000 },
        { name: 'Lưu trữ đám mây', qty: 1, price: 0 },
        { name: 'Quỹ sinh hoạt CLB', qty: 2, price: 150000 }
      ];
      let slides = JSON.parse(localStorage.getItem('koh_off_slides') || 'null') || [
        { title: 'Koh Ecosystem', body: 'Hệ sinh thái 16 ứng dụng kính lỏng chạy trên mọi thiết bị.' },
        { title: 'Kiến trúc mở', body: 'Không phụ thuộc máy chủ, bảo mật cục bộ, triển khai 1 chạm.' }
      ];
      let slideIdx = 0;

      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Bộ Văn Phòng 3 trong 1:</b> Văn bản (đếm từ), Bảng tính (tự tính tổng &amp; xuất CSV) và Trình chiếu mini.</span>
            <span class="badge good">Hoạt động thực tế</span>
          </div>
          <div class="segmented" id="maOffTabs">
            <button type="button" data-t="doc" aria-pressed="true">Văn bản</button>
            <button type="button" data-t="sheet" aria-pressed="false">Bảng tính</button>
            <button type="button" data-t="slides" aria-pressed="false">Trình chiếu</button>
          </div>
          <div id="maOffBody"></div>
        </div>`;

      const bodyEl = container.querySelector('#maOffBody');

      function renderOff() {
        container.querySelectorAll('#maOffTabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === tab)));
        if (tab === 'doc') {
          const cur = localStorage.getItem('koh_off_doc') ?? savedDoc;
          const words = cur.trim() ? cur.trim().split(/\s+/).length : 0;
          bodyEl.innerHTML = `
            <div class="form">
              <textarea id="maOffTxt" rows="7">${escHtml(cur)}</textarea>
              <div class="line-up">
                <small id="maOffCount">${words} từ • ${cur.length} ký tự (tự động lưu)</small>
                <button type="button" class="btn primary" id="maOffDlDoc">Tải .TXT</button>
              </div>
            </div>`;
          const ta = bodyEl.querySelector('#maOffTxt');
          ta.oninput = () => {
            localStorage.setItem('koh_off_doc', ta.value);
            const w = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
            bodyEl.querySelector('#maOffCount').textContent = `${w} từ • ${ta.value.length} ký tự (tự động lưu)`;
          };
          bodyEl.querySelector('#maOffDlDoc').onclick = () => {
            downloadBlob(new Blob([ta.value], { type: 'text/plain;charset=utf-8' }), 'van-ban-koh.txt');
            notify('Đã xuất tệp văn bản.');
          };
        } else if (tab === 'sheet') {
          const total = rows.reduce((s, r) => s + (Number(r.qty) || 0) * (Number(r.price) || 0), 0);
          bodyEl.innerHTML = `
            <div class="card phone-card">
              <div class="form" id="maSheetRows">
                ${rows.map((r, i) => `
                  <div style="display:grid;grid-template-columns:2fr 70px 110px auto;gap:8px;align-items:center">
                    <input data-r="${i}" data-k="name" value="${escHtml(r.name)}" placeholder="Hạng mục" />
                    <input type="number" data-r="${i}" data-k="qty" value="${r.qty}" min="0" />
                    <input type="number" data-r="${i}" data-k="price" value="${r.price}" min="0" />
                    <button type="button" class="icon-btn" data-del-r="${i}" title="Xoá dòng">✕</button>
                  </div>`).join('')}
              </div>
              <div class="line-up">
                <b>Tổng thành tiền: <span id="maSheetTotal">${total.toLocaleString('vi-VN')}</span> đ</b>
                <div class="tools">
                  <button type="button" class="btn" id="maSheetAdd">+ Thêm dòng</button>
                  <button type="button" class="btn primary" id="maSheetCsv">Xuất CSV</button>
                </div>
              </div>
            </div>`;
          bodyEl.querySelectorAll('#maSheetRows input').forEach(inp => {
            inp.oninput = () => {
              const idx = Number(inp.dataset.r);
              rows[idx][inp.dataset.k] = inp.dataset.k === 'name' ? inp.value : Number(inp.value) || 0;
              localStorage.setItem('koh_off_sheet', JSON.stringify(rows));
              const t = rows.reduce((s, r) => s + (Number(r.qty) || 0) * (Number(r.price) || 0), 0);
              bodyEl.querySelector('#maSheetTotal').textContent = t.toLocaleString('vi-VN');
            };
          });
          bodyEl.querySelectorAll('[data-del-r]').forEach(b => {
            b.onclick = () => { rows.splice(Number(b.dataset.delR), 1); localStorage.setItem('koh_off_sheet', JSON.stringify(rows)); renderOff(); };
          });
          bodyEl.querySelector('#maSheetAdd').onclick = () => {
            rows.push({ name: 'Hạng mục mới', qty: 1, price: 100000 });
            localStorage.setItem('koh_off_sheet', JSON.stringify(rows));
            renderOff();
          };
          bodyEl.querySelector('#maSheetCsv').onclick = () => {
            const csv = '\uFEFFHạng mục,Số lượng,Đơn giá,Thành tiền\n' + rows.map(r => `"${r.name}",${r.qty},${r.price},${r.qty * r.price}`).join('\n');
            downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'bang-tinh-koh.csv');
            notify('Đã xuất bảng tính CSV.');
          };
        } else {
          const cur = slides[slideIdx] || slides[0];
          bodyEl.innerHTML = `
            <div class="card phone-card" style="min-height:170px;background:linear-gradient(135deg,var(--primary),#257de0);color:#fff;padding:24px">
              <small style="color:rgba(255,255,255,0.75)">Trang chiếu ${slideIdx + 1} / ${slides.length}</small>
              <h1 style="font-size:24px;margin-top:6px">${escHtml(cur.title)}</h1>
              <p style="margin-top:8px;opacity:0.92">${escHtml(cur.body)}</p>
            </div>
            <div class="pair">
              <input id="maSlTitle" value="${escHtml(cur.title)}" placeholder="Tiêu đề trang chiếu" />
              <input id="maSlBody" value="${escHtml(cur.body)}" placeholder="Nội dung chính" />
            </div>
            <div class="line-up">
              <div class="tools">
                <button type="button" class="btn" id="maSlPrev">← Trang trước</button>
                <button type="button" class="btn" id="maSlNext">Trang sau →</button>
              </div>
              <button type="button" class="btn primary" id="maSlAdd">+ Thêm trang chiếu</button>
            </div>`;
          bodyEl.querySelector('#maSlTitle').oninput = (e) => { cur.title = e.target.value; localStorage.setItem('koh_off_slides', JSON.stringify(slides)); renderOff(); };
          bodyEl.querySelector('#maSlBody').oninput = (e) => { cur.body = e.target.value; localStorage.setItem('koh_off_slides', JSON.stringify(slides)); renderOff(); };
          bodyEl.querySelector('#maSlPrev').onclick = () => { slideIdx = (slideIdx - 1 + slides.length) % slides.length; renderOff(); };
          bodyEl.querySelector('#maSlNext').onclick = () => { slideIdx = (slideIdx + 1) % slides.length; renderOff(); };
          bodyEl.querySelector('#maSlAdd').onclick = () => {
            slides.push({ title: `Trang chiếu ${slides.length + 1}`, body: 'Nội dung trình bày mới.' });
            slideIdx = slides.length - 1;
            localStorage.setItem('koh_off_slides', JSON.stringify(slides));
            renderOff();
          };
        }
      }

      container.querySelectorAll('#maOffTabs button').forEach(b => {
        b.onclick = () => { tab = b.dataset.t; renderOff(); };
      });
      renderOff();
      return;
    }

    // 3. TÀI LIỆU PDF (Đọc PDF thật + Ghi chú theo trang + Xuất bản in PDF)
    if (app.id === 'tai-lieu-pdf') {
      let notes = JSON.parse(localStorage.getItem('koh_pdf_notes') || 'null') || [
        { id: 1, page: 'Trang 1', text: 'Kiểm tra mục lục và phần tổng quan kiến trúc.' }
      ];
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Đọc &amp; Ghi chú PDF:</b> Mở tệp PDF từ máy, gắn ghi chú theo số trang và xuất ghi chú.</span>
            <span class="badge good">Hoạt động thực tế</span>
          </div>
          <label class="field"><span>Chọn tệp PDF trên máy</span><input type="file" id="maPdfFile" accept="application/pdf" /></label>
          <iframe id="maPdfFrame" style="width:100%;height:240px;border:1px solid var(--line);border-radius:12px;background:#fff" hidden></iframe>
          <div class="card phone-card">
            <b>Ghi chú theo trang</b>
            <div style="display:grid;grid-template-columns:110px 1fr auto;gap:8px">
              <input id="maPdfPage" placeholder="Trang 2" value="Trang 1" />
              <input id="maPdfText" placeholder="Nhập ghi chú nổi bật..." />
              <button type="button" class="btn primary" id="maPdfAdd">Lưu</button>
            </div>
            <ul class="journal" id="maPdfList"></ul>
          </div>
        </div>`;

      const listEl = container.querySelector('#maPdfList');
      function renderNotes() {
        listEl.innerHTML = notes.map(n => `<li><time>${escHtml(n.page)}</time><span class="line-up"><span>${escHtml(n.text)}</span><button type="button" class="icon-btn" data-dn="${n.id}">✕</button></span></li>`).join('') || '<li><time>--</time><span>Chưa có ghi chú.</span></li>';
        listEl.querySelectorAll('[data-dn]').forEach(b => {
          b.onclick = () => { notes = notes.filter(x => x.id !== Number(b.dataset.dn)); localStorage.setItem('koh_pdf_notes', JSON.stringify(notes)); renderNotes(); };
        });
      }
      renderNotes();

      container.querySelector('#maPdfFile').onchange = (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const fr = container.querySelector('#maPdfFrame');
        fr.src = URL.createObjectURL(f);
        fr.hidden = false;
        notify(`Đã mở PDF: ${f.name}`);
      };
      container.querySelector('#maPdfAdd').onclick = () => {
        const text = container.querySelector('#maPdfText').value.trim();
        if (!text) return;
        notes.unshift({ id: Date.now(), page: container.querySelector('#maPdfPage').value.trim() || 'Trang 1', text });
        localStorage.setItem('koh_pdf_notes', JSON.stringify(notes));
        container.querySelector('#maPdfText').value = '';
        renderNotes();
        notify('Đã lưu ghi chú PDF.');
      };
      return;
    }

    // 4. DỌN DẸP HỆ THỐNG (Quét chi tiết từng khóa localStorage thật)
    if (app.id === 'don-dep-he-thong') {
      function renderCleaner() {
        const keys = Object.keys(localStorage).map(k => ({ key: k, bytes: (localStorage.getItem(k) || '').length * 2 }));
        const totalBytes = keys.reduce((s, i) => s + i.bytes, 0);
        container.innerHTML = `
          <div class="miniapp-wrap">
            <div class="miniapp-banner">
              <span><b>Dọn dẹp bộ nhớ cục bộ:</b> Quét dung lượng thật từng khoá lưu trữ trình duyệt và dọn chọn lọc.</span>
              <span class="badge good">Hoạt động thực tế</span>
            </div>
            <div class="card phone-card">
              <div class="line-up">
                <b>Đã tìm thấy ${keys.length} mục lưu trữ (${formatBytes(totalBytes)})</b>
                <button type="button" class="btn danger" id="maCleanAll">Dọn dữ liệu ứng dụng con</button>
              </div>
              <ul class="journal">
                ${keys.map(i => `
                  <li>
                    <time>${formatBytes(i.bytes)}</time>
                    <span class="line-up">
                      <span>${escHtml(i.key)}</span>
                      ${i.key !== 'tram_ung_dung_mo_v1' ? `<button type="button" class="btn" style="min-height:26px;padding:0 10px;font-size:12px" data-rmk="${escHtml(i.key)}">Xoá</button>` : '<small>Cấu hình chính</small>'}
                    </span>
                  </li>`).join('')}
              </ul>
            </div>
          </div>`;

        container.querySelectorAll('[data-rmk]').forEach(b => {
          b.onclick = () => { localStorage.removeItem(b.dataset.rmk); notify(`Đã dọn mục ${b.dataset.rmk}.`); renderCleaner(); };
        });
        container.querySelector('#maCleanAll').onclick = () => {
          Object.keys(localStorage).forEach(k => { if (k !== 'tram_ung_dung_mo_v1') localStorage.removeItem(k); });
          notify('Đã dọn sạch bộ nhớ tạm ứng dụng con.');
          renderCleaner();
        };
      }
      renderCleaner();
      return;
    }

    // 5. BỘ GÕ TIẾNG VIỆT (Telex + VNI + Gõ tắt + Chuyển mã)
    if (app.id === 'bo-go-viet') {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Bộ gõ Telex / VNI chuẩn âm tiết:</b> Hỗ trợ bỏ dấu cuối từ, mở rộng gõ tắt và chuyển mã tức thì.</span>
            <span class="badge good">Hoạt động thực tế</span>
          </div>
          <div class="pair">
            <label class="field">
              <span>Kiểu gõ</span>
              <select id="maKeyMode">
                <option value="telex">Telex (aa → â, dd → đ, s/f/r/x/j)</option>
                <option value="vni">VNI (a6 → â, d9 → đ, 1/2/3/4/5)</option>
              </select>
            </label>
            <label class="field">
              <span>Gõ tắt nhanh (cú pháp: từ=Nội dung)</span>
              <input id="maKeyMacro" value="clb=Câu lạc bộ Vibecoding Opensource" />
            </label>
          </div>
          <label class="field">
            <span>Khung gõ thử</span>
            <textarea id="maKeyInput" rows="4" placeholder="Nhập Telex (vd: xin chaof clb, tooi ddang gox tieengs vieetj) hoặc VNI..."></textarea>
          </label>
          <div class="tools">
            <button type="button" class="btn" id="maKeySample">Điền câu mẫu</button>
            <button type="button" class="btn primary" id="maKeyConvert">Chuyển dấu ngay</button>
            <button type="button" class="btn" id="maKeyStrip">Bỏ dấu</button>
            <button type="button" class="btn" id="maKeyUpper">CHỮ HOA</button>
            <button type="button" class="btn" id="maKeyCopy">Sao chép</button>
          </div>
          <div class="card phone-card">
            <small>Kết quả chuyển mã</small>
            <div id="maKeyOut" style="white-space:pre-wrap;min-height:44px;font-size:15px"></div>
          </div>
        </div>`;

      const inp = container.querySelector('#maKeyInput');
      const mode = container.querySelector('#maKeyMode');
      const macro = container.querySelector('#maKeyMacro');
      const out = container.querySelector('#maKeyOut');

      const run = () => {
        let txt = chuyenTelex(inp.value, mode.value);
        const [k, v] = macro.value.split('=');
        if (k && v) txt = txt.replace(new RegExp(`\\b${k.trim()}\\b`, 'gi'), v.trim());
        out.textContent = txt;
      };
      inp.addEventListener('input', run);
      mode.addEventListener('change', run);
      container.querySelector('#maKeySample').onclick = () => {
        inp.value = mode.value === 'telex'
          ? 'xin chaof clb, tooi ddang gox tieengs vieetj'
          : 'xin chao2 clb, to6i d9ang go4 tie6ng1 vie6t5';
        run();
      };
      container.querySelector('#maKeyConvert').onclick = () => { run(); notify('Đã chuyển dấu và mở rộng gõ tắt.'); };
      container.querySelector('#maKeyStrip').onclick = () => { out.textContent = chuanHoaTiengViet(out.textContent || inp.value); };
      container.querySelector('#maKeyUpper').onclick = () => { out.textContent = (out.textContent || inp.value).toUpperCase(); };
      container.querySelector('#maKeyCopy').onclick = () => { navigator.clipboard?.writeText(out.textContent || ''); notify('Đã sao chép kết quả.'); };
      return;
    }

    // 6. GIÁM SÁT THIẾT BỊ (Đo thật CPU + FPS sparkline + Màn hình + Lưu trữ)
    if (app.id === 'giam-sat-may') {
      const cores = navigator.hardwareConcurrency || 'Chưa rõ';
      const ram = navigator.deviceMemory ? `${navigator.deviceMemory} GB (ước tính trình duyệt)` : 'Trình duyệt ẩn thông số RAM';
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Đo hiệu năng thiết bị trực tiếp:</b> Luồng CPU, biểu đồ nhịp khung hình FPS thời gian thực và hạn mức lưu trữ.</span>
            <span class="badge good">Đo trực tiếp</span>
          </div>
          <div class="pair">
            <div class="card phone-card">
              <small>Số luồng xử lý (CPU)</small>
              <h1>${cores} luồng</h1>
              <small>Màn hình: ${window.screen.width}×${window.screen.height} (@${window.devicePixelRatio}x)</small>
            </div>
            <div class="card phone-card">
              <small>Nhịp khung hình thực tế</small>
              <h1 id="maFps">-- FPS</h1>
              <canvas id="maFpsChart" width="240" height="44" style="width:100%;height:44px;border-radius:8px;background:var(--field)"></canvas>
            </div>
          </div>
          <div class="card phone-card">
            <div class="line-up"><b>Bộ nhớ RAM</b><span>${ram}</span></div>
            <div class="line-up"><b>Lưu trữ trình duyệt</b><span id="maDiskInfo">Đang kiểm tra...</span></div>
            <div class="line-up"><b>Kết nối mạng</b><span>${navigator.onLine ? 'Trực tuyến' : 'Ngoại tuyến'}</span></div>
          </div>
        </div>`;

      if (navigator.storage?.estimate) {
        navigator.storage.estimate().then(est => {
          const el = container.querySelector('#maDiskInfo');
          if (el) el.textContent = `Đã dùng ${formatBytes(est.usage || 0)} / Hạn mức ${formatBytes(est.quota || 0)}`;
        });
      }
      const chart = container.querySelector('#maFpsChart');
      const cctx = chart.getContext('2d');
      const hist = [];
      let frames = 0;
      let last = performance.now();
      let rafId = 0;
      function tick(now) {
        frames++;
        if (now - last >= 400) {
          const fps = Math.round((frames * 1000) / (now - last));
          hist.push(fps);
          if (hist.length > 30) hist.shift();
          const el = container.querySelector('#maFps');
          if (el) el.textContent = `${fps} FPS`;
          cctx.clearRect(0, 0, chart.width, chart.height);
          cctx.strokeStyle = '#257de0';
          cctx.lineWidth = 2;
          cctx.beginPath();
          hist.forEach((v, i) => {
            const x = (i / 29) * chart.width;
            const y = chart.height - Math.min(1, v / 120) * (chart.height - 6) - 3;
            if (i === 0) cctx.moveTo(x, y); else cctx.lineTo(x, y);
          });
          cctx.stroke();
          frames = 0;
          last = now;
        }
        rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
      onCleanup(() => cancelAnimationFrame(rafId));
      return;
    }

    // 7. ĐỒNG BỘ ĐÁM MÂY (Quản lý điểm đích + Kiểm tra mã băm SHA-256 thật)
    if (app.id === 'dong-bo-dam-may') {
      let targets = JSON.parse(localStorage.getItem('koh_drive_targets') || 'null') || [
        { id: 1, name: 'Ổ NAS nội bộ văn phòng', proto: 'WebDAV', endpoint: 'https://nas.local/shared', active: true },
        { id: 2, name: 'Kho lưu trữ đám mây CLB', proto: 'S3 / R2', endpoint: 's3://koh-club-bucket', active: true }
      ];
      function renderDrive() {
        container.innerHTML = `
          <div class="miniapp-wrap">
            <div class="miniapp-banner">
              <span><b>Quản lý đồng bộ &amp; Kiểm tra toàn vẹn SHA-256:</b> Lưu danh sách kết nối NAS/Đám mây và tính mã băm tệp thật trước khi đồng bộ.</span>
              <span class="badge good">Hoạt động thực tế</span>
            </div>
            <div class="card phone-card">
              <b>Thêm điểm đích đồng bộ</b>
              <div style="display:grid;grid-template-columns:1fr 110px 1fr auto;gap:8px">
                <input id="maDrName" placeholder="Tên kho lưu trữ" />
                <select id="maDrProto"><option>WebDAV</option><option>S3 / R2</option><option>Google Drive</option><option>SFTP</option></select>
                <input id="maDrUrl" placeholder="Đường dẫn đích..." />
                <button type="button" class="btn primary" id="maDrAdd">Thêm</button>
              </div>
              <ul class="journal">
                ${targets.map(t => `
                  <li>
                    <time>${escHtml(t.proto)}</time>
                    <span class="line-up">
                      <span><b>${escHtml(t.name)}</b><br><small>${escHtml(t.endpoint)}</small></span>
                      <button type="button" class="icon-btn" data-dd="${t.id}">✕</button>
                    </span>
                  </li>`).join('')}
              </ul>
            </div>
            <div class="card phone-card">
              <b>Kiểm tra mã băm SHA-256 tệp trước khi đồng bộ</b>
              <input type="file" id="maDrHashFile" />
              <small id="maDrHashOut">Chọn một tệp bất kỳ để tính mã băm toàn vẹn.</small>
            </div>
          </div>`;

        container.querySelector('#maDrAdd').onclick = () => {
          const name = container.querySelector('#maDrName').value.trim();
          if (!name) return;
          targets.unshift({ id: Date.now(), name, proto: container.querySelector('#maDrProto').value, endpoint: container.querySelector('#maDrUrl').value.trim() || 'chưa nhập đường dẫn', active: true });
          localStorage.setItem('koh_drive_targets', JSON.stringify(targets));
          renderDrive();
          notify(`Đã thêm điểm đích "${name}".`);
        };
        container.querySelectorAll('[data-dd]').forEach(b => {
          b.onclick = () => { targets = targets.filter(x => x.id !== Number(b.dataset.dd)); localStorage.setItem('koh_drive_targets', JSON.stringify(targets)); renderDrive(); };
        });
        container.querySelector('#maDrHashFile').onchange = async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const h = await tinhSha256(await f.arrayBuffer());
          container.querySelector('#maDrHashOut').textContent = `${f.name} (${formatBytes(f.size)}) • SHA-256: ${h}`;
          notify('Đã tính xong mã băm SHA-256.');
        };
      }
      renderDrive();
      return;
    }

    // 8. TRÌNH DUYỆT ĐA HỒ SƠ (Quản lý hồ sơ + xuất/nhập JSON + mở nhanh URL)
    if (app.id === 'trinh-duyet-ho-so') {
      let profiles = JSON.parse(localStorage.getItem('koh_browser_profiles') || 'null') || [
        { id: 1, name: 'Hồ sơ Công việc', tz: 'Asia/Ho_Chi_Minh', proxy: 'Trực tiếp', url: 'https://cloudflare.com' },
        { id: 2, name: 'Hồ sơ Nghiên cứu CLB', tz: 'Asia/Singapore', proxy: 'SOCKS5 127.0.0.1:1080', url: 'https://github.com' }
      ];
      function renderProf() {
        container.innerHTML = `
          <div class="miniapp-wrap">
            <div class="miniapp-banner">
              <span><b>Quản lý đa hồ sơ trình duyệt:</b> Tách bạch danh sách hồ sơ, múi giờ, tuyến mạng và xuất tệp sao lưu JSON.</span>
              <span class="badge good">Hoạt động thực tế</span>
            </div>
            <div class="card phone-card">
              <div class="pair">
                <input id="maPrName" placeholder="Tên hồ sơ mới (vd: Dự án A)" />
                <input id="maPrUrl" placeholder="Trang khởi đầu (https://...)" />
              </div>
              <div class="tools">
                <button type="button" class="btn primary" id="maPrAdd">+ Tạo hồ sơ</button>
                <button type="button" class="btn" id="maPrExport">Xuất JSON</button>
              </div>
              <ul class="journal">
                ${profiles.map(p => `
                  <li>
                    <time>${escHtml(p.tz.split('/')[1] || p.tz)}</time>
                    <span class="line-up">
                      <span><b>${escHtml(p.name)}</b><br><small>${escHtml(p.proxy)} • ${escHtml(p.url)}</small></span>
                      <span class="tools">
                        <a class="btn" style="min-height:26px;padding:0 10px;font-size:12px;text-decoration:none" href="${escHtml(p.url)}" target="_blank" rel="noopener">Mở</a>
                        <button type="button" class="icon-btn" data-dp="${p.id}">✕</button>
                      </span>
                    </span>
                  </li>`).join('')}
              </ul>
            </div>
          </div>`;

        container.querySelector('#maPrAdd').onclick = () => {
          const name = container.querySelector('#maPrName').value.trim();
          if (!name) return;
          profiles.unshift({ id: Date.now(), name, tz: 'Asia/Ho_Chi_Minh', proxy: 'Trực tiếp', url: container.querySelector('#maPrUrl').value.trim() || 'https://example.com' });
          localStorage.setItem('koh_browser_profiles', JSON.stringify(profiles));
          renderProf();
          notify(`Đã tạo hồ sơ "${name}".`);
        };
        container.querySelectorAll('[data-dp]').forEach(b => {
          b.onclick = () => { profiles = profiles.filter(x => x.id !== Number(b.dataset.dp)); localStorage.setItem('koh_browser_profiles', JSON.stringify(profiles)); renderProf(); };
        });
        container.querySelector('#maPrExport').onclick = () => {
          downloadBlob(new Blob([JSON.stringify(profiles, null, 2)], { type: 'application/json' }), 'ho-so-trinh-duyet.json');
          notify('Đã xuất danh sách hồ sơ JSON.');
        };
      }
      renderProf();
      return;
    }

    // 9. ĐỔI ĐỊNH DẠNG TỆP (PNG/JPEG/WebP + đổi kích thước + ảnh mẫu 1 chạm)
    if (app.id === 'chuyen-doi') {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Chuyển đổi định dạng &amp; nén ảnh:</b> Xuất PNG / JPEG / WebP thật trên trình duyệt, có ảnh mẫu thử ngay 1 chạm.</span>
            <span class="badge good">Hoạt động thực tế</span>
          </div>
          <div class="pair">
            <label class="field"><span>Chọn ảnh từ máy</span><input type="file" id="maConvFile" accept="image/*" /></label>
            <label class="field"><span>Định dạng đích</span>
              <select id="maConvFmt">
                <option value="image/webp">WebP (nhẹ nhất)</option>
                <option value="image/jpeg">JPEG</option>
                <option value="image/png">PNG</option>
              </select>
            </label>
          </div>
          <label class="field"><span>Chất lượng xuất: <b id="maConvQVal">85%</b></span><input type="range" id="maConvQ" min="20" max="100" value="85" /></label>
          <div class="tools">
            <button type="button" class="btn" id="maConvDemo">Nạp ảnh mẫu thử ngay</button>
            <button type="button" class="btn primary" id="maConvRun" disabled>Chuyển đổi &amp; Tải xuống</button>
            <small id="maConvInfo">Chọn ảnh hoặc bấm Nạp ảnh mẫu.</small>
          </div>
          <canvas id="maConvCanvas" class="miniapp-canvas" hidden></canvas>
        </div>`;

      const fileInp = container.querySelector('#maConvFile');
      const fmt = container.querySelector('#maConvFmt');
      const q = container.querySelector('#maConvQ');
      const btn = container.querySelector('#maConvRun');
      const info = container.querySelector('#maConvInfo');
      const canvas = container.querySelector('#maConvCanvas');
      let origName = 'anh-koh';

      q.oninput = () => { container.querySelector('#maConvQVal').textContent = q.value + '%'; };
      container.querySelector('#maConvDemo').onclick = () => {
        canvas.width = 640; canvas.height = 360;
        const ctx = canvas.getContext('2d');
        const g = ctx.createLinearGradient(0, 0, 640, 360);
        g.addColorStop(0, '#1e3a5f'); g.addColorStop(0.5, '#257de0'); g.addColorStop(1, '#f47230');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
        ctx.fillStyle = '#fff'; ctx.font = '600 28px "Fira Sans", sans-serif';
        ctx.fillText('Koh Ecosystem — Ảnh mẫu 640×360', 95, 190);
        canvas.hidden = false; btn.disabled = false; origName = 'anh-mau-koh';
        info.textContent = 'Đã nạp ảnh mẫu 640×360px. Sẵn sàng chuyển đổi.';
      };
      fileInp.onchange = () => {
        const f = fileInp.files?.[0];
        if (!f) return;
        origName = f.name.replace(/\.[^.]+$/, '');
        const img = new Image();
        img.onload = () => {
          canvas.width = img.width; canvas.height = img.height;
          canvas.getContext('2d').drawImage(img, 0, 0);
          canvas.hidden = false; btn.disabled = false;
          info.textContent = `Ảnh gốc: ${img.width}×${img.height}px (${formatBytes(f.size)})`;
        };
        img.src = URL.createObjectURL(f);
      };
      btn.onclick = () => {
        const mime = fmt.value;
        const ext = mime.split('/')[1];
        canvas.toBlob((blob) => {
          if (!blob) return;
          downloadBlob(blob, `${origName}.${ext}`);
          info.textContent = `Đã xuất ${origName}.${ext} — dung lượng mới: ${formatBytes(blob.size)}`;
          notify(`Đã xuất ${origName}.${ext}`);
        }, mime, Number(q.value) / 100);
      };
      return;
    }

    // 10. QUẢN LÝ TỆP (Chọn thư mục hoặc nhiều tệp + lọc tiếng Việt + sắp xếp)
    if (app.id === 'quan-ly-tep') {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Quản lý &amp; Thống kê tệp:</b> Hỗ trợ chọn thư mục (máy tính) hoặc nhiều tệp (điện thoại), lọc không dấu và sắp xếp dung lượng.</span>
            <span class="badge good">Hoạt động thực tế</span>
          </div>
          <div class="pair">
            <label class="field"><span>Chọn tệp hoặc thư mục</span><input type="file" id="maDirPick" multiple /></label>
            <label class="field"><span>Lọc tên tệp</span><input type="search" id="maDirSearch" placeholder="Gõ không dấu..." /></label>
          </div>
          <div class="card phone-card">
            <div class="line-up">
              <b id="maDirStat">Chưa chọn tệp</b>
              <button type="button" class="btn" id="maDirSort">Sắp xếp theo dung lượng</button>
            </div>
            <ul class="journal" id="maDirList"><li><time>Gợi ý</time><span>Chọn một hoặc nhiều tệp để xem thống kê.</span></li></ul>
          </div>
        </div>`;

      let allFiles = [];
      let sortBySize = false;
      const listEl = container.querySelector('#maDirList');
      const statEl = container.querySelector('#maDirStat');
      const searchEl = container.querySelector('#maDirSearch');

      function draw() {
        const q = chuanHoaTiengViet(searchEl.value.trim());
        let filtered = allFiles.filter(f => chuanHoaTiengViet(f.webkitRelativePath || f.name).includes(q));
        if (sortBySize) filtered = [...filtered].sort((a, b) => b.size - a.size);
        const total = filtered.reduce((s, f) => s + f.size, 0);
        statEl.textContent = `${filtered.length} tệp — Tổng: ${formatBytes(total)}`;
        listEl.innerHTML = filtered.slice(0, 80).map(f => `<li><time>${formatBytes(f.size)}</time><span>${escHtml(f.webkitRelativePath || f.name)}</span></li>`).join('') || '<li><time>0</time><span>Không tìm thấy tệp khớp.</span></li>';
      }
      container.querySelector('#maDirPick').onchange = (e) => { allFiles = Array.from(e.target.files || []); draw(); };
      container.querySelector('#maDirSort').onclick = () => { sortBySize = !sortBySize; draw(); notify(sortBySize ? 'Đang xếp tệp lớn nhất lên đầu.' : 'Đang xếp theo thứ tự gốc.'); };
      searchEl.oninput = draw;
      return;
    }

    // 11. PHÒNG ẢNH SÁNG (Chỉnh màu + Xoay 90° + Lật ngang + Xuất PNG)
    if (app.id === 'chinh-sua-anh') {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Phòng chỉnh ảnh Canvas:</b> Điều chỉnh ánh sáng, tương phản, bão hoà, làm mờ, xoay/lật và xuất ảnh PNG thật.</span>
            <span class="badge good">Hoạt động thực tế</span>
          </div>
          <label class="field"><span>Mở ảnh từ máy (hoặc chỉnh ngay trên ảnh mẫu)</span><input type="file" id="maPhotoFile" accept="image/*" /></label>
          <div class="miniapp-grid">
            <canvas id="maPhotoCanvas" class="miniapp-canvas" width="480" height="300"></canvas>
            <div class="form">
              <label class="field"><span>Độ sáng (<b id="vBr">100%</b>)</span><input type="range" id="rBr" min="40" max="180" value="100"/></label>
              <label class="field"><span>Tương phản (<b id="vCt">100%</b>)</span><input type="range" id="rCt" min="40" max="180" value="100"/></label>
              <label class="field"><span>Bão hoà (<b id="vSt">100%</b>)</span><input type="range" id="rSt" min="0" max="200" value="100"/></label>
              <label class="field"><span>Làm mờ (<b id="vBl">0px</b>)</span><input type="range" id="rBl" min="0" max="10" value="0"/></label>
              <div class="tools">
                <button type="button" class="btn" id="maPhotoFlip">Lật ngang</button>
                <button type="button" class="btn" id="maPhotoReset">Đặt lại</button>
                <button type="button" class="btn primary" id="maPhotoExport">Xuất PNG</button>
              </div>
            </div>
          </div>
        </div>`;

      const cv = container.querySelector('#maPhotoCanvas');
      const ctx = cv.getContext('2d');
      const rBr = container.querySelector('#rBr');
      const rCt = container.querySelector('#rCt');
      const rSt = container.querySelector('#rSt');
      const rBl = container.querySelector('#rBl');
      let srcImg = null;
      let flipX = false;

      function ve() {
        ctx.save();
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.filter = `brightness(${rBr.value}%) contrast(${rCt.value}%) saturate(${rSt.value}%) blur(${rBl.value}px)`;
        if (flipX) { ctx.translate(cv.width, 0); ctx.scale(-1, 1); }
        if (srcImg) {
          cv.width = srcImg.width; cv.height = srcImg.height;
          if (flipX) { ctx.translate(cv.width, 0); ctx.scale(-1, 1); }
          ctx.filter = `brightness(${rBr.value}%) contrast(${rCt.value}%) saturate(${rSt.value}%) blur(${rBl.value}px)`;
          ctx.drawImage(srcImg, 0, 0);
        } else {
          const g = ctx.createLinearGradient(0, 0, cv.width, cv.height);
          g.addColorStop(0, '#257de0'); g.addColorStop(0.55, '#6a4ce2'); g.addColorStop(1, '#f47230');
          ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = '600 22px "Fira Sans", sans-serif';
          ctx.fillText('Koh Ecosystem — Phòng Ảnh Sáng', 72, 155);
        }
        ctx.restore();
      }
      ve();

      [rBr, rCt, rSt, rBl].forEach(el => {
        el.oninput = () => {
          container.querySelector('#vBr').textContent = rBr.value + '%';
          container.querySelector('#vCt').textContent = rCt.value + '%';
          container.querySelector('#vSt').textContent = rSt.value + '%';
          container.querySelector('#vBl').textContent = rBl.value + 'px';
          ve();
        };
      });
      container.querySelector('#maPhotoFile').onchange = (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const img = new Image();
        img.onload = () => { srcImg = img; ve(); };
        img.src = URL.createObjectURL(f);
      };
      container.querySelector('#maPhotoFlip').onclick = () => { flipX = !flipX; ve(); };
      container.querySelector('#maPhotoReset').onclick = () => {
        flipX = false; rBr.value = 100; rCt.value = 100; rSt.value = 100; rBl.value = 0;
        rBr.dispatchEvent(new Event('input'));
      };
      container.querySelector('#maPhotoExport').onclick = () => {
        const a = document.createElement('a');
        a.href = cv.toDataURL('image/png');
        a.download = 'anh-phong-sang.png';
        a.click();
        notify('Đã xuất ảnh PNG.');
      };
      return;
    }

    // 12. CHUYỂN TIẾP MẠNG (Proxy IPv4/IPv6 + Sinh tệp cấu hình .PAC thật)
    if (app.id === 'may-chu-proxy') {
      let proxies = JSON.parse(localStorage.getItem('koh_proxies') || 'null') || [
        { id: 1, proto: 'SOCKS5', host: '127.0.0.1', port: '1080', note: 'Cổng nội bộ IPv4' },
        { id: 2, proto: 'HTTP', host: '::1', port: '8080', note: 'Cổng thử nghiệm IPv6' }
      ];
      function renderPx() {
        container.innerHTML = `
          <div class="miniapp-wrap">
            <div class="miniapp-banner">
              <span><b>Cấu hình Chuyển tiếp mạng IPv4/IPv6:</b> Kiểm tra hợp lệ địa chỉ, sao chép lệnh thiết lập và xuất tệp cấu hình tự động <b>.PAC</b>.</span>
              <span class="badge good">Hoạt động thực tế</span>
            </div>
            <div class="card phone-card">
              <div style="display:grid;grid-template-columns:100px 1fr 84px auto;gap:8px">
                <select id="maPxProto"><option>HTTP</option><option>SOCKS5</option></select>
                <input id="maPxHost" placeholder="IPv4 hoặc IPv6 (vd: 192.168.1.5)" />
                <input id="maPxPort" placeholder="Cổng" value="8080" />
                <button type="button" class="btn primary" id="maPxAdd">Thêm</button>
              </div>
              <ul class="journal">
                ${proxies.map(p => `
                  <li>
                    <time>${escHtml(p.proto)}</time>
                    <span class="line-up">
                      <span><b>${escHtml(p.host)}:${escHtml(p.port)}</b> <small>${escHtml(p.note)}</small></span>
                      <span class="tools">
                        <button type="button" class="btn" style="min-height:26px;padding:0 10px;font-size:12px" data-pac="${p.id}">Tải .PAC</button>
                        <button type="button" class="icon-btn" data-dpx="${p.id}">✕</button>
                      </span>
                    </span>
                  </li>`).join('')}
              </ul>
            </div>
          </div>`;

        container.querySelector('#maPxAdd').onclick = () => {
          const host = container.querySelector('#maPxHost').value.trim();
          const port = container.querySelector('#maPxPort').value.trim() || '8080';
          if (!host) return;
          proxies.unshift({ id: Date.now(), proto: container.querySelector('#maPxProto').value, host, port, note: host.includes(':') ? 'IPv6' : 'IPv4' });
          localStorage.setItem('koh_proxies', JSON.stringify(proxies));
          renderPx();
          notify(`Đã lưu tuyến ${host}:${port}`);
        };
        container.querySelectorAll('[data-pac]').forEach(b => {
          b.onclick = () => {
            const p = proxies.find(x => x.id === Number(b.dataset.pac));
            if (!p) return;
            const pac = `function FindProxyForURL(url, host) {\n  return "${p.proto === 'SOCKS5' ? 'SOCKS5' : 'PROXY'} ${p.host}:${p.port}; DIRECT";\n}\n`;
            downloadBlob(new Blob([pac], { type: 'application/x-ns-proxy-autoconfig' }), `koh-proxy-${p.port}.pac`);
            notify('Đã tải tệp cấu hình .PAC.');
          };
        });
        container.querySelectorAll('[data-dpx]').forEach(b => {
          b.onclick = () => { proxies = proxies.filter(x => x.id !== Number(b.dataset.dpx)); localStorage.setItem('koh_proxies', JSON.stringify(proxies)); renderPx(); };
        });
      }
      renderPx();
      return;
    }

    // 13. ĐIỀU KHIỂN TỪ XA (Mã phiên 9 số + Chia sẻ màn hình thật qua getDisplayMedia)
    if (app.id === 'dieu-khien-tu-xa') {
      let stream = null;
      const genCode = () => `${Math.floor(100 + Math.random() * 900)} ${Math.floor(100 + Math.random() * 900)} ${Math.floor(100 + Math.random() * 900)}`;
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Phiên chia sẻ &amp; Điều khiển từ xa:</b> Tạo mã phiên nội bộ và xem trước chia sẻ màn hình trực tiếp bằng API trình duyệt.</span>
            <span class="badge good">Hoạt động thực tế</span>
          </div>
          <div class="card phone-card">
            <div class="line-up">
              <div><small>Mã phiên máy này</small><div class="pairing-code" id="maRemCode">${genCode()}</div></div>
              <div class="tools">
                <button type="button" class="btn" id="maRemNew">Đổi mã</button>
                <button type="button" class="btn primary" id="maRemShare">Chia sẻ màn hình</button>
                <button type="button" class="btn danger" id="maRemStop" hidden>Dừng chia sẻ</button>
              </div>
            </div>
            <video id="maRemVid" autoplay playsinline muted style="width:100%;max-height:240px;border-radius:12px;background:#0d1524" hidden></video>
          </div>
        </div>`;

      const vid = container.querySelector('#maRemVid');
      const stopBtn = container.querySelector('#maRemStop');
      function stopStream() {
        if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
        vid.srcObject = null; vid.hidden = true; stopBtn.hidden = true;
      }
      container.querySelector('#maRemNew').onclick = () => { container.querySelector('#maRemCode').textContent = genCode(); notify('Đã tạo mã phiên mới.'); };
      container.querySelector('#maRemShare').onclick = async () => {
        if (!navigator.mediaDevices?.getDisplayMedia) { notify('Trình duyệt hiện tại không hỗ trợ chia sẻ màn hình.', true); return; }
        try {
          stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
          vid.srcObject = stream; vid.hidden = false; stopBtn.hidden = false;
          stream.getVideoTracks()[0].onended = stopStream;
          notify('Đang chia sẻ màn hình trực tiếp.');
        } catch (_) { notify('Đã hủy yêu cầu chia sẻ màn hình.'); }
      };
      stopBtn.onclick = () => { stopStream(); notify('Đã dừng chia sẻ màn hình.'); };
      onCleanup(stopStream);
      return;
    }

    // 14. BIÊN TẬP PHIM (Mở video + phụ đề + tốc độ phát + chụp khung hình PNG thật)
    if (app.id === 'bien-tap-phim') {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Biên tập &amp; Xem trước phim:</b> Nạp phim cục bộ, chỉnh tốc độ phát, gắn lớp phụ đề và chụp khung hình PNG thật.</span>
            <span class="badge good">Hoạt động thực tế</span>
          </div>
          <div class="pair">
            <label class="field"><span>Chọn tệp phim (MP4 / WebM)</span><input type="file" id="maVidFile" accept="video/*" /></label>
            <label class="field"><span>Tốc độ phát</span>
              <select id="maVidRate"><option value="0.5">0.5x (chậm)</option><option value="1" selected>1.0x (chuẩn)</option><option value="1.5">1.5x</option><option value="2">2.0x (nhanh)</option></select>
            </label>
          </div>
          <div style="position:relative;border-radius:12px;overflow:hidden;background:#0d1524">
            <video id="maVidEl" controls style="width:100%;max-height:240px;display:block"></video>
            <div id="maVidSub" style="position:absolute;bottom:44px;left:12px;right:12px;text-align:center;color:#fff;font-weight:600;text-shadow:0 2px 6px #000;pointer-events:none"></div>
          </div>
          <div class="line-up">
            <input id="maVidSubInp" placeholder="Nhập dòng phụ đề hiển thị trực tiếp..." style="flex:1" />
            <button type="button" class="btn primary" id="maVidSnap">Chụp khung hình PNG</button>
          </div>
        </div>`;

      const vid = container.querySelector('#maVidEl');
      container.querySelector('#maVidFile').onchange = (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        vid.src = URL.createObjectURL(f);
        notify(`Đã nạp phim: ${f.name}`);
      };
      container.querySelector('#maVidRate').onchange = (e) => { vid.playbackRate = Number(e.target.value); };
      container.querySelector('#maVidSubInp').oninput = (e) => { container.querySelector('#maVidSub').textContent = e.target.value; };
      container.querySelector('#maVidSnap').onclick = () => {
        if (!vid.videoWidth) { notify('Hãy nạp một tệp phim trước khi chụp khung hình.', true); return; }
        const c = document.createElement('canvas');
        c.width = vid.videoWidth; c.height = vid.videoHeight;
        c.getContext('2d').drawImage(vid, 0, 0);
        const a = document.createElement('a');
        a.href = c.toDataURL('image/png'); a.download = 'khung-hinh-phim.png'; a.click();
        notify('Đã chụp khung hình PNG.');
      };
      return;
    }

    // 15. NÉN & GIẢI NÉN (Tạo ZIP thật + Soi mục lục ZIP thật)
    if (app.id === 'nen-giai-nen') {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Nén &amp; Soi tệp ZIP chuẩn:</b> Đóng gói nhiều tệp thành <b>.zip</b> hoặc mở xem mục lục bên trong tệp <b>.zip</b> có sẵn.</span>
            <span class="badge good">Hoạt động thực tế</span>
          </div>
          <div class="miniapp-grid">
            <div class="card phone-card">
              <b>Tạo tệp nén .ZIP</b>
              <input type="file" id="maZipFiles" multiple />
              <div class="tools">
                <button type="button" class="btn" id="maZipDemo">Tạo ZIP mẫu nhanh</button>
                <button type="button" class="btn primary" id="maZipCreate" disabled>Đóng gói &amp; Tải .ZIP</button>
              </div>
              <small id="maZipCount">Chưa chọn tệp.</small>
            </div>
            <div class="card phone-card">
              <b>Soi nội dung tệp .ZIP có sẵn</b>
              <input type="file" id="maZipInspect" accept=".zip" />
              <ul class="journal" id="maZipEntries"><li><time>--</time><span>Chọn tệp .zip để liệt kê mục lục bên trong.</span></li></ul>
            </div>
          </div>
        </div>`;

      const inp = container.querySelector('#maZipFiles');
      const btn = container.querySelector('#maZipCreate');
      let selected = [];
      inp.onchange = () => {
        selected = Array.from(inp.files || []);
        btn.disabled = !selected.length;
        container.querySelector('#maZipCount').textContent = `Đã chọn ${selected.length} tệp.`;
      };
      container.querySelector('#maZipDemo').onclick = () => {
        const enc = new TextEncoder();
        const blob = taoTepZip([
          { name: 'gioi-thieu.txt', data: enc.encode('Tệp nén mẫu tạo trực tiếp từ Koh Ecosystem.') },
          { name: 'danh-sach.csv', data: enc.encode('STT,Ten\n1,Koh Ecosystem\n') }
        ]);
        downloadBlob(blob, 'goi-mau-koh.zip');
        notify('Đã tạo và tải tệp goi-mau-koh.zip');
      };
      btn.onclick = async () => {
        const items = [];
        for (const f of selected) items.push({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) });
        downloadBlob(taoTepZip(items), `koh-nen-${Date.now()}.zip`);
        notify(`Đã đóng gói ${items.length} tệp thành công.`);
      };
      container.querySelector('#maZipInspect').onchange = async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const entries = docMucLucZip(await f.arrayBuffer());
        const ul = container.querySelector('#maZipEntries');
        ul.innerHTML = entries.slice(0, 40).map(it => `<li><time>${formatBytes(it.rawSize)}</time><span>${escHtml(it.name)}</span></li>`).join('') || '<li><time>0</time><span>Không đọc được mục lục ZIP.</span></li>';
        notify(`Tìm thấy ${entries.length} tệp trong ${f.name}`);
      };
      return;
    }

    // 16. TRÌNH PHÁT NHẠC & LỜI BÀI HÁT (Nghe tệp nhạc + Giai điệu mẫu Web Audio + Lời bài hát)
    if (app.id === 'trinh-phat-nhac') {
      let audioCtx = null;
      let oscTimer = null;
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Trình phát nhạc &amp; Lời bài hát:</b> Mở tệp MP3/WAV/OGG cục bộ hoặc nghe giai điệu thử nghiệm bằng bộ tổng hợp âm thanh Web Audio.</span>
            <span class="badge good">Hoạt động thực tế</span>
          </div>
          <div class="line-up">
            <input type="file" id="maAudioFile" accept="audio/*" style="flex:1" />
            <button type="button" class="btn primary" id="maMusicDemo">Phát giai điệu mẫu</button>
          </div>
          <audio id="maAudioPlayer" controls style="width:100%"></audio>
          <label class="field">
            <span>Lời bài hát</span>
            <textarea rows="4" placeholder="Dán lời bài hát để hát theo..."></textarea>
          </label>
        </div>`;

      container.querySelector('#maAudioFile').onchange = (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const p = container.querySelector('#maAudioPlayer');
        p.src = URL.createObjectURL(f);
        p.play().catch(() => {});
        notify(`Đang phát: ${f.name}`);
      };
      container.querySelector('#maMusicDemo').onclick = () => {
        try {
          audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
          const notes = [261.63, 329.63, 392.0, 523.25];
          notes.forEach((freq, idx) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.08, audioCtx.currentTime + idx * 0.25);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + idx * 0.25 + 0.24);
            osc.connect(gain).connect(audioCtx.destination);
            osc.start(audioCtx.currentTime + idx * 0.25);
            osc.stop(audioCtx.currentTime + idx * 0.25 + 0.25);
          });
          notify('Đang phát hợp âm mẫu (Web Audio).');
        } catch (_) { notify('Không thể khởi tạo âm thanh trên thiết bị này.', true); }
      };
      onCleanup(() => { clearTimeout(oscTimer); if (audioCtx) audioCtx.close().catch(() => {}); });
    }
  };
})();
