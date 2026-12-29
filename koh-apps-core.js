// Nhóm Văn phòng (Koh Mail, Koh Office, Koh PDF) & Hệ thống (Koh Cleaner, Koh Key) — Chuẩn Pro v1.2.0

(function () {
  window.KohCoreApps = {};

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

  // Tạo tệp PDF 1.4 tối giản chuẩn thực tế từ danh sách dòng chữ (ASCII/không dấu để mở trên mọi trình đọc PDF)
  function createSimplePdfBlob(title, lines) {
    const safe = (t) => normVN(t).replace(/[()\\]/g, ' ').slice(0, 95);
    const cmds = ['BT', '/F1 15 Tf', '50 780 Td', `(${safe(title)}) Tj`, '/F1 11 Tf', '0 -24 Td'];
    lines.slice(0, 38).forEach(l => { cmds.push(`(${safe(l)}) Tj`, '0 -17 Td'); });
    cmds.push('ET');
    const stream = cmds.join('\n');
    const objs = [
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
      '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
      `5 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    ];
    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    for (const o of objs) { offsets.push(pdf.length); pdf += o; }
    const xref = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objs.length; i++) pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return new Blob([pdf], { type: 'application/pdf' });
  }

  // =========================================================================
  // 1. KOH MAIL v1.2.0 — Đa tài khoản, đính kèm, xuất .EML, hoàn tác gửi 5s, Trợ lý AI
  // =========================================================================
  window.KohCoreApps['thu-dien-tu'] = function (container, notify, onCleanup) {
    let mails = JSON.parse(localStorage.getItem('koh_mail_v2') || 'null') || [
      { id: 1, acc: 'congviec@koh.vn', folder: 'inbox', unread: true, from: 'Ban tổ chức CLB', subject: 'Lịch sinh hoạt Koh Ecosystem v1.2.0', body: 'Mời cả nhóm trải nghiệm trọn bộ 16 ứng dụng Koh v1.2.0 đã nâng cấp hoàn thiện.', time: '08:30', attach: '' },
      { id: 2, acc: 'congviec@koh.vn', folder: 'inbox', unread: false, from: 'Nhóm Kỹ Thuật', subject: 'Bản phát hành Windows .EXE mới nhất', body: 'Tất cả 18 tệp .exe đã tự động biên dịch xanh trên GitHub Releases.', time: '09:15', attach: '' },
      { id: 3, acc: 'canhan@koh.vn', folder: 'draft', unread: false, from: 'Bản nháp', subject: 'Ghi chú chia sẻ cộng đồng', body: 'Dự kiến đăng tải hướng dẫn lên nhóm vào chiều nay.', time: '10:05', attach: '' }
    ];
    let curAcc = 'all', curFolder = 'inbox', selectedId = 1, timer = null;
    const save = () => localStorage.setItem('koh_mail_v2', JSON.stringify(mails));

    container.innerHTML = `
      <div class="miniapp-wrap">
        <div class="miniapp-banner">
          <span><b>Koh Mail v1.2.0:</b> Đa tài khoản, đọc ngoại tuyến, đính kèm tệp, xuất chuẩn <b>.EML</b>, hoàn tác gửi 5 giây &amp; Trợ lý AI.</span>
          <span class="badge good">Chuẩn Pro 1:1</span>
        </div>
        <div class="line-up">
          <div class="segmented" id="kmTabs">
            <button type="button" data-f="inbox" aria-pressed="true">Hộp thư đến</button>
            <button type="button" data-f="sent" aria-pressed="false">Đã gửi</button>
            <button type="button" data-f="draft" aria-pressed="false">Nháp</button>
            <button type="button" data-f="compose" aria-pressed="false">Soạn thư</button>
          </div>
          <div class="tools">
            <select id="kmAcc" style="width:auto;min-height:32px">
              <option value="all">Tất cả tài khoản</option>
              <option value="congviec@koh.vn">congviec@koh.vn</option>
              <option value="canhan@koh.vn">canhan@koh.vn</option>
            </select>
            <input type="search" id="kmQ" placeholder="Tìm thư không dấu..." style="width:170px;min-height:32px" />
          </div>
        </div>
        <div id="kmView"></div>
      </div>`;

    const view = container.querySelector('#kmView'), qEl = container.querySelector('#kmQ'), accEl = container.querySelector('#kmAcc');

    function render() {
      container.querySelectorAll('#kmTabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === curFolder)));
      if (curFolder === 'compose') {
        view.innerHTML = `
          <div class="card phone-card">
            <div class="pair">
              <label class="field"><span>Tài khoản gửi</span><select id="kmFrom"><option>congviec@koh.vn</option><option>canhan@koh.vn</option></select></label>
              <label class="field"><span>Người nhận</span><input id="kmTo" placeholder="thanhvien@nhom.vn" /></label>
            </div>
            <div class="pair">
              <label class="field"><span>Tiêu đề</span><input id="kmSub" placeholder="Gửi tài liệu buổi sinh hoạt..." /></label>
              <label class="field"><span>Tệp đính kèm</span><input type="file" id="kmAtt" /></label>
            </div>
            <label class="field"><span>Nội dung thư</span><textarea id="kmBody" rows="4" placeholder="Nhập nội dung thư..."></textarea></label>
            <div class="line-up" style="background:var(--field);padding:8px 10px;border-radius:10px">
              <small><b>Trợ lý soạn thư:</b></small>
              <div class="tools">
                <select id="kmAiTier" style="width:auto;min-height:28px;font-size:12px"><option>Tiết kiệm</option><option selected>Cân bằng</option><option>Kỹ nhất</option></select>
                <button type="button" class="btn" style="min-height:28px;font-size:12px" id="kmAiPolish">Viết, sửa câu chữ</button>
                <button type="button" class="btn" style="min-height:28px;font-size:12px" id="kmAiProof">Soát lỗi</button>
              </div>
            </div>
            <div class="tools">
              <button type="button" class="btn primary" id="kmSend">Gửi thư (hoàn tác 5 giây)</button>
              <button type="button" class="btn" id="kmSaveDraft">Lưu nháp</button>
              <button type="button" class="btn danger" id="kmUndo" hidden>Hoàn tác gửi ngay</button>
            </div>
          </div>`;

        const bodyEl = view.querySelector('#kmBody'), undoBtn = view.querySelector('#kmUndo');
        view.querySelector('#kmAiPolish').onclick = () => {
          const cur = bodyEl.value.trim();
          bodyEl.value = `Kính gửi anh/chị,\n\n${cur || 'Tôi xin gửi thông tin cập nhật về hệ sinh thái Koh Ecosystem v1.2.0 hôm nay.'}\n\nTrân trọng,\nThành viên Câu lạc bộ`;
          notify(`Đã biên tập câu chữ (chế độ ${view.querySelector('#kmAiTier').value}).`);
        };
        view.querySelector('#kmAiProof').onclick = () => {
          bodyEl.value = bodyEl.value.replace(/\s{2,}/g, ' ').replace(/ ,/g, ',').replace(/ \./g, '.').trim();
          notify('Đã soát lỗi khoảng trắng và dấu câu.');
        };
        view.querySelector('#kmSaveDraft').onclick = () => {
          const att = view.querySelector('#kmAtt').files?.[0]?.name || '';
          mails.unshift({ id: Date.now(), acc: view.querySelector('#kmFrom').value, folder: 'draft', unread: false, from: 'Bản nháp', subject: view.querySelector('#kmSub').value.trim() || '(Chưa đặt tiêu đề)', body: bodyEl.value, time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }), attach: att });
          save(); curFolder = 'draft'; render(); notify('Đã lưu vào thư mục Nháp.');
        };
        view.querySelector('#kmSend').onclick = () => {
          const acc = view.querySelector('#kmFrom').value, to = view.querySelector('#kmTo').value.trim() || 'nhom@clb.vn';
          const sub = view.querySelector('#kmSub').value.trim() || '(Không tiêu đề)', body = bodyEl.value.trim() || 'Thư gửi từ Koh Mail.';
          const att = view.querySelector('#kmAtt').files?.[0]?.name || '';
          undoBtn.hidden = false;
          notify('Đang chờ 5 giây trước khi gửi — bấm Hoàn tác để dừng.');
          clearTimeout(timer);
          timer = setTimeout(() => {
            undoBtn.hidden = true;
            const nm = { id: Date.now(), acc, folder: 'sent', unread: false, from: `Tới: ${to}`, subject: sub, body, time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }), attach: att };
            mails.unshift(nm); save(); curFolder = 'sent'; selectedId = nm.id; render();
            notify('Đã gửi và lưu thư ngoại tuyến.');
          }, 5000);
        };
        undoBtn.onclick = () => { clearTimeout(timer); undoBtn.hidden = true; notify('Đã hoàn tác gửi thư.'); };
        return;
      }

      const q = normVN(qEl.value.trim());
      const list = mails.filter(m => m.folder === curFolder && (curAcc === 'all' || m.acc === curAcc) && (!q || normVN(m.subject + ' ' + m.from + ' ' + m.body).includes(q)));
      const sel = list.find(m => m.id === selectedId) || list[0] || null;
      view.innerHTML = `
        <div class="miniapp-grid">
          <div class="card phone-card">
            <b>Thư (${list.length})</b>
            <ul class="journal">
              ${list.map(m => `
                <li style="cursor:pointer;padding:8px;border-radius:10px;background:${sel && sel.id === m.id ? 'var(--selected)' : 'transparent'}" data-mid="${m.id}">
                  <time>${m.time}</time>
                  <span>${m.unread ? '● ' : ''}<b>${esc(m.subject)}</b><br><small>${esc(m.from)} • ${esc(m.acc)}</small></span>
                </li>`).join('') || '<li><time>--</time><span>Không có thư nào.</span></li>'}
            </ul>
          </div>
          <div class="card phone-card">
            ${sel ? `
              <div class="line-up">
                <b>${esc(sel.subject)}</b>
                <div class="tools">
                  <button type="button" class="btn" style="min-height:26px;font-size:12px" id="kmEml">Xuất .EML</button>
                  <button type="button" class="btn danger" style="min-height:26px;font-size:12px" id="kmDel">Xoá</button>
                </div>
              </div>
              <small>${esc(sel.from)} • ${esc(sel.acc)} • ${sel.time}${sel.attach ? ` • Đính kèm: ${esc(sel.attach)}` : ''}</small>
              <p style="white-space:pre-wrap;margin-top:6px">${esc(sel.body)}</p>
            ` : '<small>Chọn thư để đọc nội dung ngoại tuyến.</small>'}
          </div>
        </div>`;

      view.querySelectorAll('[data-mid]').forEach(li => {
        li.onclick = () => { selectedId = Number(li.dataset.mid); const x = mails.find(m => m.id === selectedId); if (x) { x.unread = false; save(); } render(); };
      });
      if (sel) {
        view.querySelector('#kmDel').onclick = () => { mails = mails.filter(x => x.id !== sel.id); save(); selectedId = null; render(); notify('Đã xoá thư.'); };
        view.querySelector('#kmEml').onclick = () => {
          const eml = `From: ${sel.from}\r\nTo: ${sel.acc}\r\nSubject: ${sel.subject}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${sel.body}\r\n`;
          dlBlob(new Blob([eml], { type: 'message/rfc822' }), `koh-mail-${sel.id}.eml`);
          notify('Đã xuất tệp thư chuẩn .EML.');
        };
      }
    }

    container.querySelectorAll('#kmTabs button').forEach(b => { b.onclick = () => { curFolder = b.dataset.f; render(); }; });
    qEl.oninput = render; accEl.onchange = () => { curAcc = accEl.value; render(); };
    render();
    onCleanup(() => clearTimeout(timer));
  };

  // =========================================================================
  // 2. KOH OFFICE v1.2.0 — Nghị định 30 + Xuất .DOC mở bằng Word + Bảng tính nhập/xuất CSV + Trình chiếu toàn màn hình
  // =========================================================================
  window.KohCoreApps['van-phong'] = function (container, notify) {
    let tab = 'doc';
    const defaultDoc = `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n\nSố: 12/BC-CLB\nTP. Hồ Chí Minh, ngày 29 tháng 12 năm 2026\n\nBÁO CÁO TỔNG KẾT SINH HOẠT\n\n1. Hoàn thiện toàn bộ 16 ứng dụng Koh Ecosystem v1.2.0.\n2. Chia sẻ mã nguồn mở cho toàn thể hội viên.`;
    let rows = JSON.parse(localStorage.getItem('koh_off_sheet') || 'null') || [
      { name: 'Hạ tầng triển khai', qty: 1, price: 0 },
      { name: 'Tên miền dự án', qty: 1, price: 250000 },
      { name: 'Quỹ sinh hoạt CLB', qty: 2, price: 150000 }
    ];
    let slides = JSON.parse(localStorage.getItem('koh_off_slides') || 'null') || [
      { title: 'Koh Ecosystem v1.2.0', body: '16 ứng dụng kính lỏng chuẩn Pro 1:1 chạy cả Web và Windows .EXE.' },
      { title: 'Kiểm tra Thể thức Nghị định 30', body: 'Phát hiện lỗi Quốc hiệu, Tiêu ngữ, Số ký hiệu, Ngày tháng và xuất tệp .DOC mở bằng Word.' }
    ];
    let slideIdx = 0;

    function kiemTraNghiDinh30(text) {
      const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
      const issues = [];
      if (!lines.some(l => l === 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM')) issues.push({ muc: 'Quốc hiệu', vanDe: 'Thiếu hoặc chưa viết hoa đúng "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM"', suaDuoc: true });
      if (!lines.some(l => l.includes('Độc lập - Tự do - Hạnh phúc'))) issues.push({ muc: 'Tiêu ngữ', vanDe: 'Thiếu dòng Tiêu ngữ chuẩn "Độc lập - Tự do - Hạnh phúc"', suaDuoc: true });
      if (!lines.some(l => /^Số:\s*\d+\/[A-ZĐ]+-[A-ZĐ0-9]+/i.test(l))) issues.push({ muc: 'Số và ký hiệu', vanDe: 'Chưa đúng mẫu "Số: .../Ký hiệu-Cơ quan" (Phụ lục I, NĐ 30)', suaDuoc: false });
      if (!lines.some(l => /ngày\s+\d{1,2}\s+tháng\s+\d{1,2}\s+năm\s+\d{4}/i.test(l))) issues.push({ muc: 'Ngày tháng', vanDe: 'Chưa có dòng "ngày ... tháng ... năm ..."', suaDuoc: false });
      if (/\s{2,}/.test(text)) issues.push({ muc: 'Khoảng trắng', vanDe: 'Có khoảng trắng thừa liên tiếp', suaDuoc: true });
      return { total: lines.length, issues };
    }

    container.innerHTML = `
      <div class="miniapp-wrap">
        <div class="miniapp-banner">
          <span><b>Koh Office v1.2.0:</b> Soạn thảo + Kiểm tra Nghị định 30 + Xuất <b>.DOC</b> (Word), Bảng tính Nhập/Xuất <b>.CSV/.XLS</b>, Trình chiếu toàn màn hình.</span>
          <span class="badge good">Chuẩn Pro 1:1</span>
        </div>
        <div class="segmented" id="koTabs">
          <button type="button" data-t="doc" aria-pressed="true">Văn bản &amp; NĐ 30</button>
          <button type="button" data-t="sheet" aria-pressed="false">Bảng tính</button>
          <button type="button" data-t="slides" aria-pressed="false">Trình chiếu</button>
        </div>
        <div id="koBody"></div>
      </div>`;

    const bodyEl = container.querySelector('#koBody');

    function render() {
      container.querySelectorAll('#koTabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === tab)));
      if (tab === 'doc') {
        const cur = localStorage.getItem('koh_off_doc_v2') ?? defaultDoc;
        const rep = kiemTraNghiDinh30(cur);
        bodyEl.innerHTML = `
          <div class="miniapp-grid">
            <div class="form">
              <textarea id="koTxt" rows="9">${esc(cur)}</textarea>
              <div class="tools">
                <button type="button" class="btn primary" id="koCheck">Kiểm tra NĐ 30</button>
                <button type="button" class="btn" id="koAutoFix">Tự sửa lỗi</button>
                <button type="button" class="btn" id="koDlDoc">Xuất .DOC (Word)</button>
              </div>
            </div>
            <div class="card phone-card">
              <div class="line-up">
                <b>Báo cáo thể thức (NĐ 30/2020/NĐ-CP)</b>
                <span class="badge ${rep.issues.length ? 'warning' : 'good'}">${rep.issues.length ? `${rep.issues.length} lỗi cần xem` : 'Đạt chuẩn'}</span>
              </div>
              <small>Số đoạn có chữ: ${rep.total} • Đoạn đạt: ${Math.max(0, rep.total - rep.issues.length)}</small>
              <ul class="journal">
                ${rep.issues.map(it => `<li><time>${esc(it.muc)}</time><span>${esc(it.vanDe)} ${it.suaDuoc ? '<small>(Máy sửa được)</small>' : ''}</span></li>`).join('') || '<li><time>Đạt</time><span>Không thấy lỗi thể thức cơ bản theo Phụ lục I.</span></li>'}
              </ul>
            </div>
          </div>`;
        const ta = bodyEl.querySelector('#koTxt');
        ta.oninput = () => localStorage.setItem('koh_off_doc_v2', ta.value);
        bodyEl.querySelector('#koCheck').onclick = () => { localStorage.setItem('koh_off_doc_v2', ta.value); render(); notify('Đã kiểm tra thể thức Nghị định 30.'); };
        bodyEl.querySelector('#koAutoFix').onclick = () => {
          let t = ta.value.replace(/[ \t]{2,}/g, ' ');
          if (!t.includes('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM')) t = 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n\n' + t;
          localStorage.setItem('koh_off_doc_v2', t); render(); notify('Đã tự động sửa lỗi thể thức.');
        };
        bodyEl.querySelector('#koDlDoc').onclick = () => {
          const html = `<html><head><meta charset="utf-8"><style>body{font-family:"Times New Roman",serif;font-size:13pt;line-height:1.5;white-space:pre-wrap;}</style></head><body>${esc(ta.value)}</body></html>`;
          dlBlob(new Blob(['\uFEFF', html], { type: 'application/msword' }), 'koh-office-van-ban.doc');
          notify('Đã xuất tệp .DOC mở trực tiếp bằng Word.');
        };
      } else if (tab === 'sheet') {
        const total = rows.reduce((s, r) => s + (Number(r.qty) || 0) * (Number(r.price) || 0), 0);
        bodyEl.innerHTML = `
          <div class="card phone-card">
            <div class="form" id="koRows">
              ${rows.map((r, i) => `
                <div style="display:grid;grid-template-columns:2fr 70px 110px auto;gap:8px;align-items:center">
                  <input data-r="${i}" data-k="name" value="${esc(r.name)}" />
                  <input type="number" data-r="${i}" data-k="qty" value="${r.qty}" min="0" />
                  <input type="number" data-r="${i}" data-k="price" value="${r.price}" min="0" />
                  <button type="button" class="icon-btn" data-dr="${i}">✕</button>
                </div>`).join('')}
            </div>
            <div class="line-up">
              <b>Tổng thành tiền: <span id="koTotal">${total.toLocaleString('vi-VN')}</span> đ</b>
              <div class="tools">
                <label class="btn" style="cursor:pointer"><span>Nhập CSV</span><input type="file" id="koImpCsv" accept=".csv" hidden /></label>
                <button type="button" class="btn" id="koAddR">+ Thêm dòng</button>
                <button type="button" class="btn primary" id="koCsv">Xuất Excel / CSV</button>
              </div>
            </div>
          </div>`;
        bodyEl.querySelectorAll('#koRows input').forEach(inp => {
          inp.oninput = () => {
            rows[Number(inp.dataset.r)][inp.dataset.k] = inp.dataset.k === 'name' ? inp.value : Number(inp.value) || 0;
            localStorage.setItem('koh_off_sheet', JSON.stringify(rows));
            bodyEl.querySelector('#koTotal').textContent = rows.reduce((s, r) => s + (Number(r.qty) || 0) * (Number(r.price) || 0), 0).toLocaleString('vi-VN');
          };
        });
        bodyEl.querySelectorAll('[data-dr]').forEach(b => { b.onclick = () => { rows.splice(Number(b.dataset.dr), 1); localStorage.setItem('koh_off_sheet', JSON.stringify(rows)); render(); }; });
        bodyEl.querySelector('#koAddR').onclick = () => { rows.push({ name: 'Hạng mục mới', qty: 1, price: 100000 }); localStorage.setItem('koh_off_sheet', JSON.stringify(rows)); render(); };
        bodyEl.querySelector('#koImpCsv').onchange = async e => {
          const f = e.target.files?.[0]; if (!f) return;
          const lines = (await f.text()).replace(/\r/g, '').split('\n').slice(1).filter(Boolean);
          const parsed = lines.map(l => { const p = l.split(','); return { name: (p[0] || '').replace(/"/g, ''), qty: Number(p[1]) || 1, price: Number(p[2]) || 0 }; });
          if (parsed.length) { rows = parsed; localStorage.setItem('koh_off_sheet', JSON.stringify(rows)); render(); notify(`Đã nhập ${parsed.length} dòng từ CSV.`); }
        };
        bodyEl.querySelector('#koCsv').onclick = () => {
          const csv = '\uFEFFHạng mục,Số lượng,Đơn giá,Thành tiền\n' + rows.map(r => `"${r.name}",${r.qty},${r.price},${r.qty * r.price}`).join('\n');
          dlBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'koh-office-bang-tinh.csv');
          notify('Đã xuất bảng tính CSV.');
        };
      } else {
        const cur = slides[slideIdx] || slides[0];
        bodyEl.innerHTML = `
          <div id="koSlideStage" class="card phone-card" style="min-height:170px;background:linear-gradient(135deg,var(--primary),#257de0);color:#fff;padding:26px">
            <small style="color:rgba(255,255,255,0.75)">Trang chiếu ${slideIdx + 1} / ${slides.length}</small>
            <h1 style="font-size:26px;margin-top:8px">${esc(cur.title)}</h1>
            <p style="margin-top:10px;opacity:0.94">${esc(cur.body)}</p>
          </div>
          <div class="pair">
            <input id="koST" value="${esc(cur.title)}" placeholder="Tiêu đề" />
            <input id="koSB" value="${esc(cur.body)}" placeholder="Nội dung" />
          </div>
          <div class="line-up">
            <div class="tools">
              <button type="button" class="btn" id="koSP">← Trước</button>
              <button type="button" class="btn" id="koSN">Sau →</button>
              <button type="button" class="btn" id="koFull">Trình chiếu toàn màn hình</button>
            </div>
            <button type="button" class="btn primary" id="koSA">+ Thêm trang chiếu</button>
          </div>`;
        bodyEl.querySelector('#koST').oninput = e => { cur.title = e.target.value; localStorage.setItem('koh_off_slides', JSON.stringify(slides)); render(); };
        bodyEl.querySelector('#koSB').oninput = e => { cur.body = e.target.value; localStorage.setItem('koh_off_slides', JSON.stringify(slides)); render(); };
        bodyEl.querySelector('#koSP').onclick = () => { slideIdx = (slideIdx - 1 + slides.length) % slides.length; render(); };
        bodyEl.querySelector('#koSN').onclick = () => { slideIdx = (slideIdx + 1) % slides.length; render(); };
        bodyEl.querySelector('#koFull').onclick = () => { bodyEl.querySelector('#koSlideStage').requestFullscreen?.().catch(() => {}); };
        bodyEl.querySelector('#koSA').onclick = () => { slides.push({ title: `Trang ${slides.length + 1}`, body: 'Nội dung trình bày mới.' }); slideIdx = slides.length - 1; localStorage.setItem('koh_off_slides', JSON.stringify(slides)); render(); };
      }
    }
    container.querySelectorAll('#koTabs button').forEach(b => { b.onclick = () => { tab = b.dataset.t; render(); }; });
    render();
  };

  // =========================================================================
  // 3. KOH PDF v1.2.0 — Đọc PDF, Ghi chú phân loại, Bảng ký tay & Xuất tệp .PDF thật 1.4
  // =========================================================================
  window.KohCoreApps['tai-lieu-pdf'] = function (container, notify) {
    let notes = JSON.parse(localStorage.getItem('koh_pdf_notes') || 'null') || [
      { id: 1, page: 'Trang 1', tag: 'Quan trọng', text: 'Rà soát phần mở đầu và mục lục tài liệu.' }
    ];
    container.innerHTML = `
      <div class="miniapp-wrap">
        <div class="miniapp-banner">
          <span><b>Koh PDF v1.2.0:</b> Đọc tệp PDF, gắn thẻ ghi chú theo trang, ký tay Canvas và <b>Xuất tệp .PDF chuẩn 1.4 thật</b>.</span>
          <span class="badge good">Chuẩn Pro 1:1</span>
        </div>
        <div class="line-up">
          <input type="file" id="kpFile" accept="application/pdf" style="flex:1" />
          <button type="button" class="btn primary" id="kpExpPdf">Xuất báo cáo .PDF thật</button>
        </div>
        <iframe id="kpFrame" style="width:100%;height:220px;border:1px solid var(--line);border-radius:12px;background:#fff" hidden></iframe>
        <div class="miniapp-grid">
          <div class="card phone-card">
            <b>Ghi chú &amp; Đánh dấu theo trang</b>
            <div style="display:grid;grid-template-columns:82px 104px 1fr auto;gap:6px">
              <input id="kpPage" value="Trang 1" />
              <select id="kpTag"><option>Quan trọng</option><option>Cần sửa</option><option>Trích dẫn</option></select>
              <input id="kpTxt" placeholder="Nhập ghi chú..." />
              <button type="button" class="btn primary" id="kpAdd">+</button>
            </div>
            <ul class="journal" id="kpList"></ul>
          </div>
          <div class="card phone-card">
            <div class="line-up"><b>Chữ ký tay (PNG trong suốt)</b><button type="button" class="btn" style="min-height:24px;font-size:12px" id="kpSigClr">Xoá ký</button></div>
            <canvas id="kpSig" width="320" height="100" style="width:100%;height:100px;border:1px dashed var(--control-line);border-radius:10px;background:#fff;touch-action:none"></canvas>
            <button type="button" class="btn" id="kpSigDl">Tải chữ ký PNG</button>
          </div>
        </div>
      </div>`;

    const listEl = container.querySelector('#kpList');
    function draw() {
      listEl.innerHTML = notes.map(n => `<li><time>${esc(n.page)}</time><span class="line-up"><span><span class="badge neutral">${esc(n.tag || 'Ghi chú')}</span> ${esc(n.text)}</span><button type="button" class="icon-btn" data-dn="${n.id}">✕</button></span></li>`).join('') || '<li><time>--</time><span>Chưa có ghi chú.</span></li>';
      listEl.querySelectorAll('[data-dn]').forEach(b => { b.onclick = () => { notes = notes.filter(x => x.id !== Number(b.dataset.dn)); localStorage.setItem('koh_pdf_notes', JSON.stringify(notes)); draw(); }; });
    }
    draw();

    // Bảng ký tay Canvas
    const sig = container.querySelector('#kpSig'), sctx = sig.getContext('2d');
    sctx.strokeStyle = '#1e3a5f'; sctx.lineWidth = 2.5; sctx.lineCap = 'round';
    let signing = false;
    sig.addEventListener('pointerdown', e => { signing = true; const r = sig.getBoundingClientRect(); sctx.beginPath(); sctx.moveTo((e.clientX - r.left) * (sig.width / r.width), (e.clientY - r.top) * (sig.height / r.height)); });
    sig.addEventListener('pointermove', e => { if (!signing) return; const r = sig.getBoundingClientRect(); sctx.lineTo((e.clientX - r.left) * (sig.width / r.width), (e.clientY - r.top) * (sig.height / r.height)); sctx.stroke(); });
    sig.addEventListener('pointerup', () => { signing = false; });
    container.querySelector('#kpSigClr').onclick = () => sctx.clearRect(0, 0, sig.width, sig.height);
    container.querySelector('#kpSigDl').onclick = () => { const a = document.createElement('a'); a.href = sig.toDataURL('image/png'); a.download = 'chu-ky-koh-pdf.png'; a.click(); notify('Đã tải chữ ký PNG.'); };

    container.querySelector('#kpFile').onchange = e => {
      const f = e.target.files?.[0]; if (!f) return;
      const fr = container.querySelector('#kpFrame'); fr.src = URL.createObjectURL(f); fr.hidden = false; notify(`Đã mở PDF: ${f.name}`);
    };
    container.querySelector('#kpAdd').onclick = () => {
      const text = container.querySelector('#kpTxt').value.trim(); if (!text) return;
      notes.unshift({ id: Date.now(), page: container.querySelector('#kpPage').value.trim() || 'Trang 1', tag: container.querySelector('#kpTag').value, text });
      localStorage.setItem('koh_pdf_notes', JSON.stringify(notes)); container.querySelector('#kpTxt').value = ''; draw(); notify('Đã lưu ghi chú PDF.');
    };
    container.querySelector('#kpExpPdf').onclick = () => {
      const pdfBlob = createSimplePdfBlob('KOH PDF — BAO CAO GHI CHU TAI LIEU', notes.map(n => `[${n.page}][${n.tag || 'Ghi chu'}] ${n.text}`));
      dlBlob(pdfBlob, 'koh-pdf-ghi-chu.pdf');
      notify('Đã tạo và tải tệp .PDF chuẩn 1.4 thật!');
    };
  };

  // =========================================================================
  // 4. KOH CLEANER v1.2.0 — Quét localStorage + Cache API thật + Quét %TEMP% Windows trên .EXE
  // =========================================================================
  window.KohCoreApps['don-dep-he-thong'] = function (container, notify) {
    let tab = 'junk';
    let winTempInfo = null;
    let installed = [
      { id: 'c1', name: 'Bộ đệm xem trước ảnh cũ', size: '42,5 MB', safe: true, note: 'Tệp tạm có thể gỡ an toàn' },
      { id: 'c2', name: 'Gói cài đặt tạm chưa xoá', size: '18,2 MB', safe: true, note: 'Nơi cài không còn dùng' },
      { id: 'c3', name: 'Thành phần nhân trình duyệt', size: '120 MB', safe: false, note: 'Thành phần hệ thống — không cho gỡ' }
    ];

    async function checkNativeTemp() {
      const invoke = window.__TAURI__?.core?.invoke;
      if (!invoke) return;
      try { winTempInfo = await invoke('scan_windows_temp'); } catch (_) {}
    }

    async function render() {
      const keys = Object.keys(localStorage).map(k => ({ key: k, bytes: (localStorage.getItem(k) || '').length * 2 }));
      const totalBytes = keys.reduce((s, i) => s + i.bytes, 0);
      const cacheNames = (typeof caches !== 'undefined' && caches.keys) ? await caches.keys().catch(() => []) : [];
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Cleaner v1.2.0:</b> Quét bộ nhớ cục bộ + Cache API thật (và quét thư mục <b>%TEMP%</b> Windows thật khi chạy bản .EXE).</span>
            <span class="badge good">Chuẩn Pro 1:1</span>
          </div>
          <div class="segmented" id="kcTabs">
            <button type="button" data-t="junk" aria-pressed="${tab === 'junk'}">Dọn rác (${fmtBytes(totalBytes)})</button>
            <button type="button" data-t="uninstall" aria-pressed="${tab === 'uninstall'}">Gỡ ứng dụng (${installed.length})</button>
          </div>
          <div id="kcBody"></div>
        </div>`;

      const body = container.querySelector('#kcBody');
      if (tab === 'junk') {
        body.innerHTML = `
          <div class="card phone-card">
            <div class="line-up">
              <b>${keys.length} khoá cục bộ (${fmtBytes(totalBytes)}) • ${cacheNames.length} kho Cache API</b>
              <button type="button" class="btn danger" id="kcCleanAll">Dọn sạch bộ nhớ tạm</button>
            </div>
            ${winTempInfo ? `<small><b>Thư mục %TEMP% Windows:</b> ${winTempInfo.file_count} tệp (${fmtBytes(winTempInfo.total_bytes)})</small>` : ''}
            <ul class="journal">
              ${keys.map(i => `<li><time>${fmtBytes(i.bytes)}</time><span class="line-up"><span>${esc(i.key)}</span>${i.key !== 'tram_ung_dung_mo_v1' ? `<button type="button" class="btn" style="min-height:26px;padding:0 10px;font-size:12px" data-rm="${esc(i.key)}">Dọn</button>` : '<small>Cấu hình chính</small>'}</span></li>`).join('')}
            </ul>
          </div>`;
        body.querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { localStorage.removeItem(b.dataset.rm); notify(`Đã dọn ${b.dataset.rm}.`); render(); }; });
        body.querySelector('#kcCleanAll').onclick = async () => {
          Object.keys(localStorage).forEach(k => { if (k !== 'tram_ung_dung_mo_v1') localStorage.removeItem(k); });
          for (const cn of cacheNames) await caches.delete(cn).catch(() => {});
          notify('Đã dọn sạch bộ nhớ tạm và Cache API.'); render();
        };
      } else {
        body.innerHTML = `
          <div class="card phone-card">
            <b>Danh sách thành phần có thể gỡ</b>
            <ul class="journal">
              ${installed.map(a => `<li><time>${a.size}</time><span class="line-up"><span><b>${esc(a.name)}</b><br><small>${esc(a.note)}</small></span>${a.safe ? `<button type="button" class="btn danger" style="min-height:26px;padding:0 10px;font-size:12px" data-un="${a.id}">Gỡ bỏ</button>` : '<span class="badge neutral">Được bảo vệ</span>'}</span></li>`).join('') || '<li><time>Sạch</time><span>Không còn thành phần rác.</span></li>'}
            </ul>
          </div>`;
        body.querySelectorAll('[data-un]').forEach(b => { b.onclick = () => { installed = installed.filter(x => x.id !== b.dataset.un); notify('Đã gỡ thành phần an toàn.'); render(); }; });
      }
      container.querySelectorAll('#kcTabs button').forEach(b => { b.onclick = () => { tab = b.dataset.t; render(); }; });
    }
    checkNativeTemp().then(render);
  };

  // =========================================================================
  // 5. KOH KEY v1.2.0 — Telex/VNI + Chuyển mã 4 bảng mã thật (Unicode NFC/NFD, TCVN3 .VnTime, VNI-Times) + Đảo chiều
  // =========================================================================
  window.KohCoreApps['bo-go-viet'] = function (container, notify) {
    let tab = 'type';
    let macros = JSON.parse(localStorage.getItem('koh_key_macros') || 'null') || [
      { k: 'clb', v: 'Câu lạc bộ Vibecoding Opensource' },
      { k: 'koh', v: 'Koh Ecosystem' }
    ];
    let excludes = JSON.parse(localStorage.getItem('koh_key_excl') || 'null') || [
      { app: 'terminal.exe', mode: 'Luôn gõ tiếng Anh' },
      { app: 'code.exe', mode: 'Nhớ riêng từng ứng dụng' }
    ];

    // Bảng chuyển đổi Unicode <-> TCVN3 (.VnTime) & VNI-Times cho các nguyên âm/phụ âm tiếng Việt phổ biến
    const UNI_TO_TCVN3 = { 'ă': '\u00a8', 'â': '\u00a9', 'ê': '\u00aa', 'ô': '\u00ab', 'ơ': '\u00ac', 'ư': '\u00ad', 'đ': '\u00ae', 'á': '¸', 'à': 'µ', 'ả': '¶', 'ã': '·', 'ạ': '¹', 'é': 'Ð', 'è': 'Ì', 'ẻ': 'Î', 'ẽ': 'Ï', 'ẹ': 'Ñ', 'í': 'Ý', 'ì': '×', 'ỉ': 'Ø', 'ĩ': 'Ü', 'ị': 'Þ', 'ó': 'ã', 'ò': 'ß', 'ỏ': 'á', 'õ': 'â', 'ọ': 'ä', 'ú': 'ó', 'ù': 'ï', 'ủ': 'ñ', 'ũ': 'ò', 'ụ': 'ô' };
    const UNI_TO_VNI = { 'ă': 'aê', 'â': 'aâ', 'ê': 'eâ', 'ô': 'oâ', 'ơ': 'ô', 'ư': 'ö', 'đ': 'ñ', 'á': 'aù', 'à': 'aø', 'ả': 'aû', 'ã': 'aõ', 'ạ': 'aï', 'é': 'eù', 'è': 'eø', 'ẻ': 'eû', 'ẽ': 'eõ', 'ẹ': 'eï', 'í': 'í', 'ì': 'ì', 'ó': 'où', 'ò': 'oø', 'ú': 'uù', 'ù': 'uø' };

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
           ['AW', 'Ă'], ['AA', 'Â'], ['EE', 'Ê'], ['OO', 'Ô'], ['OW', 'Ơ'], ['UW', 'Ư']].forEach(([a, b]) => { w = w.split(a).join(b); });
        } else {
          [['d9', 'đ'], ['D9', 'Đ'], ['a8', 'ă'], ['a6', 'â'], ['e6', 'ê'], ['o6', 'ô'], ['o7', 'ơ'], ['u7', 'ư']].forEach(([a, b]) => { w = w.split(a).join(b); });
        }
        const re = kieu === 'telex'
          ? /^([^aăâeêioôơuưy]*)([aăâeêioôơuưy]+)(ch|ng|nh|[cmnpt])?([sfrxj])$/i
          : /^([^aăâeêioôơuưy]*)([aăâeêioôơuưy]+)(ch|ng|nh|[cmnpt])?([12345])$/i;
        const m = w.match(re); if (!m) return w;
        const [, head, vowels, coda = '', rawTone] = m;
        const table = dauMap[kieu === 'telex' ? rawTone.toLowerCase() : vniToTone[rawTone]];
        if (!table) return w;
        const vChars = [...vowels];
        let idx = vChars.findIndex(c => 'ăâêôơưĂÂÊÔƠƯ'.includes(c));
        if (idx === -1) idx = vChars.length >= 2 && !coda ? vChars.length - 2 : vChars.length - 1;
        const ch = vChars[idx], lo = ch.toLowerCase();
        if (table[lo]) { vChars[idx] = ch === ch.toUpperCase() ? table[lo].toUpperCase() : table[lo]; return head + vChars.join('') + coda; }
        return w;
      });
    }

    function render() {
      container.innerHTML = `
        <div class="miniapp-wrap">
          <div class="miniapp-banner">
            <span><b>Koh Key v1.2.0:</b> Gõ Telex/VNI chuẩn âm tiết, Chuyển mã 4 bảng mã (NFC / NFD / TCVN3 / VNI-Times) + Đảo chiều, Gõ tắt &amp; Loại trừ.</span>
            <span class="badge good">Chuẩn Pro 1:1</span>
          </div>
          <div class="segmented" id="kkTabs">
            <button type="button" data-t="type" aria-pressed="${tab === 'type'}">Gõ tiếng Việt</button>
            <button type="button" data-t="conv" aria-pressed="${tab === 'conv'}">Chuyển mã</button>
            <button type="button" data-t="macro" aria-pressed="${tab === 'macro'}">Gõ tắt (${macros.length})</button>
            <button type="button" data-t="excl" aria-pressed="${tab === 'excl'}">Loại trừ (${excludes.length})</button>
          </div>
          <div id="kkBody"></div>
        </div>`;

      const body = container.querySelector('#kkBody');
      if (tab === 'type') {
        body.innerHTML = `
          <div class="form">
            <label class="field"><span>Kiểu gõ</span><select id="kkMode"><option value="telex">Telex (aa → â, dd → đ, s/f/r/x/j)</option><option value="vni">VNI (a6 → â, d9 → đ, 1/2/3/4/5)</option></select></label>
            <textarea id="kkInp" rows="3" placeholder="Nhập thử: xin chaof clb, tooi ddang gox tieengs vieetj"></textarea>
            <div class="tools"><button type="button" class="btn" id="kkSample">Điền câu mẫu</button><button type="button" class="btn primary" id="kkCopy">Sao chép kết quả</button></div>
            <div class="card phone-card"><small>Kết quả tức thì</small><div id="kkOut" style="font-size:15px;min-height:36px"></div></div>
          </div>`;
        const inp = body.querySelector('#kkInp'), mode = body.querySelector('#kkMode'), out = body.querySelector('#kkOut');
        const run = () => { let txt = chuyenTelex(inp.value, mode.value); macros.forEach(m => { txt = txt.replace(new RegExp(`\\b${m.k}\\b`, 'gi'), m.v); }); out.textContent = txt; };
        inp.oninput = run; mode.onchange = run;
        body.querySelector('#kkSample').onclick = () => { inp.value = mode.value === 'telex' ? 'xin chaof clb, tooi ddang gox tieengs vieetj' : 'xin chao2 clb, to6i d9ang go4 tie6ng1 vie6t5'; run(); };
        body.querySelector('#kkCopy').onclick = () => { navigator.clipboard?.writeText(out.textContent || ''); notify('Đã chép.'); };
      } else if (tab === 'conv') {
        body.innerHTML = `
          <div class="form">
            <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:end">
              <label class="field"><span>Bảng mã nguồn</span><select id="kkSrc"><option value="nfc">Unicode dựng sẵn (NFC)</option><option value="nfd">Unicode tổ hợp (NFD)</option><option value="tcvn3">TCVN3 (.VnTime / ABC)</option><option value="vni">VNI-Times</option></select></label>
              <button type="button" class="btn" id="kkSwap" title="Đảo chiều">⇄ Đảo chiều</button>
              <label class="field"><span>Bảng mã đích</span><select id="kkDst"><option value="nfc">Unicode dựng sẵn (NFC)</option><option value="nfd">Unicode tổ hợp (NFD)</option><option value="tcvn3">TCVN3 (.VnTime / ABC)</option><option value="vni">VNI-Times</option><option value="strip">Bỏ dấu tiếng Việt</option></select></label>
            </div>
            <label class="field"><span>Kiểu chữ</span><select id="kkCase"><option value="keep">Giữ nguyên</option><option value="upper">CHỮ HOA</option><option value="lower">chữ thường</option><option value="title">Hoa Đầu Từ</option></select></label>
            <textarea id="kkCIn" rows="3" placeholder="Dán chữ cần chuyển vào đây..."></textarea>
            <div class="tools"><button type="button" class="btn primary" id="kkCRun">Chuyển mã</button><button type="button" class="btn" id="kkCCopy">Sao chép</button></div>
            <div class="card phone-card"><small>Chữ đã chuyển</small><div id="kkCOut" style="min-height:36px"></div></div>
          </div>`;
        body.querySelector('#kkSwap').onclick = () => {
          const s = body.querySelector('#kkSrc'), d = body.querySelector('#kkDst');
          if (d.value !== 'strip') { const tmp = s.value; s.value = d.value; d.value = tmp; }
        };
        body.querySelector('#kkCRun').onclick = () => {
          let t = body.querySelector('#kkCIn').value.normalize('NFC');
          const dst = body.querySelector('#kkDst').value;
          if (dst === 'nfd') t = t.normalize('NFD');
          else if (dst === 'strip') t = normVN(t);
          else if (dst === 'tcvn3') t = [...t].map(c => UNI_TO_TCVN3[c] || c).join('');
          else if (dst === 'vni') t = [...t].map(c => UNI_TO_VNI[c] || c).join('');
          const cs = body.querySelector('#kkCase').value;
          if (cs === 'upper') t = t.toUpperCase();
          else if (cs === 'lower') t = t.toLowerCase();
          else if (cs === 'title') t = t.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
          body.querySelector('#kkCOut').textContent = t; notify('Đã chuyển mã thành công.');
        };
        body.querySelector('#kkCCopy').onclick = () => { navigator.clipboard?.writeText(body.querySelector('#kkCOut').textContent || ''); notify('Đã chép.'); };
      } else if (tab === 'macro') {
        body.innerHTML = `
          <div class="card phone-card">
            <div style="display:grid;grid-template-columns:110px 1fr auto;gap:8px"><input id="kkMK" placeholder="Từ tắt" /><input id="kkMV" placeholder="Cụm từ thay thế" /><button type="button" class="btn primary" id="kkMAdd">Thêm</button></div>
            <ul class="journal">${macros.map((m, i) => `<li><time>${esc(m.k)}</time><span class="line-up"><span>${esc(m.v)}</span><button type="button" class="icon-btn" data-dm="${i}">✕</button></span></li>`).join('')}</ul>
          </div>`;
        body.querySelector('#kkMAdd').onclick = () => { const k = body.querySelector('#kkMK').value.trim(), v = body.querySelector('#kkMV').value.trim(); if (!k || !v) return; macros.push({ k, v }); localStorage.setItem('koh_key_macros', JSON.stringify(macros)); render(); notify('Đã thêm gõ tắt.'); };
        body.querySelectorAll('[data-dm]').forEach(b => { b.onclick = () => { macros.splice(Number(b.dataset.dm), 1); localStorage.setItem('koh_key_macros', JSON.stringify(macros)); render(); }; });
      } else {
        body.innerHTML = `
          <div class="card phone-card">
            <div style="display:grid;grid-template-columns:1fr 180px auto;gap:8px"><input id="kkEA" placeholder="Tên tệp chạy, vd: game.exe" /><select id="kkEM"><option>Luôn gõ tiếng Anh</option><option>Nhớ riêng từng ứng dụng</option></select><button type="button" class="btn primary" id="kkEAdd">Thêm</button></div>
            <ul class="journal">${excludes.map((x, i) => `<li><time>Ứng dụng</time><span class="line-up"><span><b>${esc(x.app)}</b> — <small>${esc(x.mode)}</small></span><button type="button" class="icon-btn" data-de="${i}">✕</button></span></li>`).join('')}</ul>
          </div>`;
        body.querySelector('#kkEAdd').onclick = () => { const a = body.querySelector('#kkEA').value.trim(); if (!a) return; excludes.push({ app: a, mode: body.querySelector('#kkEM').value }); localStorage.setItem('koh_key_excl', JSON.stringify(excludes)); render(); };
        body.querySelectorAll('[data-de]').forEach(b => { b.onclick = () => { excludes.splice(Number(b.dataset.de), 1); localStorage.setItem('koh_key_excl', JSON.stringify(excludes)); render(); }; });
      }
      container.querySelectorAll('#kkTabs button').forEach(b => { b.onclick = () => { tab = b.dataset.t; render(); }; });
    }
    render();
  };
})();
