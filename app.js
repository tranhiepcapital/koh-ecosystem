// Bộ điều khiển chính của Trạm Ứng Dụng Mở (Tái dựng sạch 1:1 theo đặc tả REA)

(function () {
  const STORAGE_KEY = 'tram_ung_dung_mo_v1';

  // Thứ tự 5 nhóm chuẩn
  const GROUP_ORDER = ['Văn phòng', 'Hệ thống', 'Internet', 'Công cụ', 'Giải trí'];
  const OTHER_GROUP = 'Ứng dụng khác';

  // Biểu tượng SVG tối giản theo nhóm và ứng dụng
  const GROUP_ICONS = {
    '': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/></svg>',
    'Văn phòng': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg>',
    'Hệ thống': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/></svg>',
    'Internet': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>',
    'Công cụ': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/></svg>',
    'Giải trí': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>'
  };

  // Danh sách 16 ứng dụng đồng bộ tiền tố Koh — Phiên bản Pro v1.2.0
  const DEFAULT_APPS = [
    { id: 'thu-dien-tu', name: 'Koh Mail', group: 'Văn phòng', about: 'Đa tài khoản, đọc ngoại tuyến, đính kèm, xuất .EML, hoàn tác gửi 5s & Trợ lý AI', version: '1.2.0', color: '#257de0', pinned: true, fresh: 'updated', icon: 'mail' },
    { id: 'van-phong', name: 'Koh Office', group: 'Văn phòng', about: 'Soạn thảo + NĐ 30 + Xuất .DOC Word, Bảng tính Nhập/Xuất CSV, Trình chiếu toàn màn hình', version: '1.2.0', color: '#1e3a5f', pinned: true, fresh: 'updated', icon: 'doc' },
    { id: 'tai-lieu-pdf', name: 'Koh PDF', group: 'Văn phòng', about: 'Đọc PDF, ghi chú phân loại theo trang, ký tay PNG và Xuất tệp .PDF chuẩn 1.4 thật', version: '1.2.0', color: '#ec4647', pinned: false, fresh: 'updated', icon: 'pdf' },

    { id: 'don-dep-he-thong', name: 'Koh Cleaner', group: 'Hệ thống', about: 'Quét bộ nhớ cục bộ + Cache API thật (và %TEMP% Windows trên .EXE), gỡ ứng dụng an toàn', version: '1.2.0', color: '#00b894', pinned: false, fresh: 'updated', icon: 'clean' },
    { id: 'bo-go-viet', name: 'Koh Key', group: 'Hệ thống', about: 'Gõ Telex/VNI chuẩn âm tiết, Chuyển mã 4 bảng mã (NFC/NFD/TCVN3/VNI) + Đảo chiều, Gõ tắt', version: '1.2.0', color: '#6a4ce2', pinned: true, fresh: 'updated', icon: 'key' },
    { id: 'giam-sat-may', name: 'Koh PC Monitor', group: 'Hệ thống', about: 'Biểu đồ CPU/FPS 60 giây, tiến trình & tài nguyên, sức khỏe ổ đĩa và đọc số liệu Windows thật', version: '1.2.0', color: '#008a17', pinned: true, fresh: 'updated', icon: 'cpu' },

    { id: 'dong-bo-dam-may', name: 'Koh Drive', group: 'Internet', about: 'Kết nối Drive/NAS/SSH/S3, hàng đợi chép tệp và kiểm tra toàn vẹn SHA-256 hàng loạt', version: '1.2.0', color: '#257de0', pinned: false, fresh: 'updated', icon: 'cloud' },
    { id: 'trinh-duyet-ho-so', name: 'Koh Internet', group: 'Internet', about: 'Hồ sơ trình duyệt tách biệt, nhân bản, Xuất/Nhập JSON và mở hồ sơ độc lập trên .EXE', version: '1.2.0', color: '#f47230', pinned: false, fresh: 'updated', icon: 'globe' },

    { id: 'chuyen-doi', name: 'Koh Convert', group: 'Công cụ', about: 'Chuyển đổi hàng loạt nhiều ảnh sang PNG/JPEG/WebP, đổi chiều rộng và nén chất lượng', version: '1.2.0', color: '#f2a600', pinned: false, fresh: 'updated', icon: 'convert' },
    { id: 'quan-ly-tep', name: 'Koh Files', group: 'Công cụ', about: 'Tạo thư mục, cắt/chép/dán, đổi tên, thùng rác, hoàn tác và tìm tệp không dấu', version: '1.2.0', color: '#257de0', pinned: false, fresh: 'updated', icon: 'folder' },
    { id: 'chinh-sua-anh', name: 'Koh Light', group: 'Công cụ', about: 'Đọc ảnh & RAW/EXIF thật, 8 kênh HSL đầy đủ, vẽ Mặt nạ cọ, biểu đồ RGB, AI API và Xuất ảnh', version: '1.2.0', color: '#ee7fac', pinned: true, fresh: 'updated', icon: 'photo' },
    { id: 'may-chu-proxy', name: 'Koh Proxy', group: 'Công cụ', about: 'Cổng IPv4/IPv6 (HTTP & SOCKS5), xuất .PAC, chép lệnh curl và xác thực 6 số OTP', version: '1.2.0', color: '#46546a', pinned: false, fresh: 'updated', icon: 'network' },
    { id: 'dieu-khien-tu-xa', name: 'Koh Remote', group: 'Công cụ', about: 'Mã phiên 9 số, sổ địa chỉ máy đã lưu, truyền màn hình trực tiếp và chụp PNG', version: '1.2.0', color: '#6a4ce2', pinned: false, fresh: 'updated', icon: 'remote' },
    { id: 'bien-tap-phim', name: 'Koh Video', group: 'Công cụ', about: 'Dòng thời gian đa đoạn có vạch phát, cắt/bỏ trước-sau, phụ đề .SRT, đứng hình PNG và xuất phim thật', version: '1.2.0', color: '#f47230', pinned: true, fresh: 'updated', icon: 'video' },
    { id: 'nen-giai-nen', name: 'Koh Zip', group: 'Công cụ', about: 'Nén DEFLATE thật (.ZIP) / .TAR, giải nén từng tệp thật, kiểm tra an toàn đường dẫn và lịch sử', version: '1.2.0', color: '#00b894', pinned: true, fresh: 'updated', icon: 'zip' },

    { id: 'trinh-phat-nhac', name: 'Koh Music', group: 'Giải trí', about: 'Danh sách phát nhiều bài, bộ chỉnh âm 5 băng tần Web Audio thật, sóng nhạc & hẹn giờ tắt', version: '1.2.0', color: '#ec4647', pinned: false, fresh: 'updated', icon: 'music' }
  ];

  const ICON_PATHS = {
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    doc: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 13H8M16 17H8M16 13h-2"/>',
    pdf: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M9 15h6M9 11h3"/>',
    clean: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    key: '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M8 13h8"/>',
    cpu: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/>',
    cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"/>',
    convert: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>',
    photo: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    network: '<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M12 12V8"/>',
    remote: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
    video: '<path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2"/>',
    zip: '<path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    custom: '<rect width="18" height="18" x="3" y="3" rx="3"/><path d="M12 8v8M8 12h8"/>'
  };

  // Trạng thái ứng dụng (lưu tự động trên localStorage)
  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (raw && Array.isArray(raw.apps)) {
        // Đồng bộ tên tiền tố Koh & mô tả v1.1.0 cho cả 16 ứng dụng mặc định
        const defMap = new Map(DEFAULT_APPS.map(d => [d.id, d]));
        raw.apps.forEach(a => {
          const d = defMap.get(a.id);
          if (d) { a.name = d.name; a.about = d.about; a.version = d.version; }
        });
        return raw;
      }
    } catch (_) {}
    return {
      apps: DEFAULT_APPS.map(a => ({ ...a, note: '', hidden: false, running: false, lastOpened: null })),
      settings: {
        theme: 'light',
        reduceTransparency: false,
        startup: false,
        rootPath: '~/UngDungMo',
        phoneEnabled: true
      },
      updates: [
        { id: 'upd-1', name: 'Bộ Gõ Tiếng Việt', version: '1.0.6', notes: 'Tối ưu tốc độ chuyển dấu Telex/VNI và bổ sung gõ tắt.', installed: false },
        { id: 'upd-2', name: 'Đổi Định Dạng Tệp', version: '1.0.4', notes: 'Hỗ trợ kéo thả ảnh WebP hàng loạt.', installed: false }
      ],
      phone: {
        tab: 'devices',
        code: '482 915',
        devices: [
          {
            id: 'dev-1',
            name: 'iPhone 15 Pro Max (Nội bộ)',
            connected: true,
            perms: { share: true, monitor: true, control: true, assistant: true }
          }
        ],
        shares: [
          { id: 'sh-1', dir: 'in', device: 'iPhone 15 Pro Max', type: 'Văn bản', content: 'Danh sách ý tưởng mở rộng buổi sinh hoạt sáng nay', time: '10:42' }
        ],
        tasks: [
          { id: 'tk-1', title: 'Kiểm tra dung lượng thư mục tải xuống', status: 'Đã xong', log: '[10:30] Bắt đầu quét thư mục...\n[10:31] Tìm thấy 18 tệp, tổng 142 MB.\n[10:31] Hoàn tất.' }
        ],
        approvals: [
          { id: 'ap-1', title: 'Bài chia sẻ tổng kết tuần', content: 'Chia sẻ mã nguồn mở Trạm Ứng Dụng Mở cho toàn câu lạc bộ.', status: 'Chờ duyệt' }
        ],
        journal: [
          { time: '10:45', text: 'Đã bật kết nối nội bộ với điện thoại trong mạng riêng.' },
          { time: '10:42', text: 'Nhận 1 ghi chú văn bản từ iPhone 15 Pro Max.' }
        ]
      }
    };
  }

  let state = loadState();
  let searchQuery = '';
  let activeGroup = '';
  let activeCleanup = null;

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  // Chuẩn hoá tiếng Việt: Đ/đ -> d trước khi bỏ dấu
  function normVN(str) {
    return (str || '')
      .replace(/Đ/g, 'D')
      .replace(/đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  // Thông báo nổi (Toast)
  function notify(msg, isError) {
    const box = document.getElementById('toasts');
    const div = document.createElement('div');
    div.className = 'toast' + (isError ? ' error' : '');
    div.textContent = msg;
    box.appendChild(div);
    setTimeout(() => div.remove(), 3400);
  }

  function addJournal(text) {
    const time = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    state.phone.journal.unshift({ time, text });
    if (state.phone.journal.length > 40) state.phone.journal.pop();
    saveState();
  }

  // Áp dụng giao diện sáng / tối / giảm trong suốt
  function applyTheme() {
    const root = document.documentElement;
    let theme = state.settings.theme;
    if (theme === 'system') {
      theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    root.dataset.theme = theme;
    root.classList.toggle('solid', !!state.settings.reduceTransparency);

    const btn = document.getElementById('btnTheme');
    const icon = document.getElementById('iconTheme');
    const isDark = theme === 'dark';
    btn.title = isDark ? 'Dùng giao diện sáng' : 'Dùng giao diện tối';
    icon.innerHTML = isDark
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>'
      : '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>';
  }

  function formatLastOpened(ts) {
    if (!ts) return 'Chưa mở từ đây';
    const mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 1) return 'Vừa mở';
    if (mins < 60) return `${mins} phút trước`;
    return `${Math.floor(mins / 60)} giờ trước`;
  }

  // Lọc và nhóm ứng dụng
  function getVisibleApps() {
    const tokens = normVN(searchQuery).split(/\s+/).filter(Boolean);
    return state.apps.filter(a => {
      if (a.hidden) return false;
      if (activeGroup && a.group !== activeGroup) return false;
      if (!tokens.length) return true;
      const hay = normVN([a.name, a.group, a.note || a.about, a.version].join(' '));
      return tokens.every(t => hay.includes(t));
    });
  }

  function renderDock() {
    const visibleAll = state.apps.filter(a => !a.hidden);
    const counts = new Map();
    visibleAll.forEach(a => counts.set(a.group, (counts.get(a.group) || 0) + 1));

    const groups = [...counts.keys()].sort((a, b) => {
      const ia = GROUP_ORDER.includes(a) ? GROUP_ORDER.indexOf(a) : (a === OTHER_GROUP ? 99 : 50);
      const ib = GROUP_ORDER.includes(b) ? GROUP_ORDER.indexOf(b) : (b === OTHER_GROUP ? 99 : 50);
      return ia - ib || a.localeCompare(b, 'vi');
    });

    const items = [
      { id: '', label: 'Tất cả', count: visibleAll.length },
      ...groups.map(g => ({ id: g, label: g, count: counts.get(g) }))
    ];

    const dockEl = document.getElementById('dockButtons');
    dockEl.innerHTML = items.map(it => `
      <button type="button" data-group="${it.id}" aria-pressed="${activeGroup === it.id}" title="${it.count} ứng dụng">
        ${GROUP_ICONS[it.id] || GROUP_ICONS['']}
        <span>${it.label}</span>
      </button>
    `).join('');

    dockEl.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => {
        activeGroup = btn.dataset.group;
        searchQuery = '';
        document.getElementById('searchInput').value = '';
        renderAll();
        document.getElementById('shelf').scrollTo({ top: 0, behavior: 'smooth' });
      };
    });
  }

  function renderBadges() {
    const pendingUpdates = state.updates.filter(u => !u.installed).length;
    const dot = document.getElementById('updateDot');
    dot.hidden = pendingUpdates === 0;
    document.getElementById('btnUpdates').title = pendingUpdates ? `Cập nhật (${pendingUpdates} mục mới)` : 'Cập nhật';

    const pendingApprovals = state.phone.approvals.filter(a => a.status === 'Chờ duyệt').length;
    const badge = document.getElementById('phoneBadge');
    badge.hidden = pendingApprovals === 0;
    badge.textContent = String(pendingApprovals);

    const liveBar = document.getElementById('liveBar');
    const connected = state.settings.phoneEnabled && state.phone.devices.find(d => d.connected);
    if (connected && pendingApprovals > 0) {
      liveBar.hidden = false;
      document.getElementById('liveBarText').textContent = `Đang nối với ${connected.name} • Có ${pendingApprovals} mục chờ duyệt`;
    } else {
      liveBar.hidden = true;
    }
  }

  function renderShelf() {
    const shelf = document.getElementById('shelf');
    const list = getVisibleApps();
    const runningCount = state.apps.filter(a => a.running && !a.hidden).length;

    const statusEl = document.getElementById('statusHint');
    if (searchQuery.trim() && list.length) {
      statusEl.textContent = `Nhấn Enter để mở ${list[0].name}`;
    } else if (runningCount > 0) {
      statusEl.textContent = `${runningCount} ứng dụng đang chạy`;
    } else {
      statusEl.textContent = `${list.length} ứng dụng sẵn sàng`;
    }

    if (!list.length) {
      shelf.innerHTML = `
        <div class="none">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <h1>Không thấy “${searchQuery.trim() || activeGroup}”</h1>
          <p>Thử đổi từ khoá tìm kiếm (hỗ trợ gõ không dấu) hoặc kéo tệp ứng dụng vào đây để thêm mới.</p>
          <button type="button" class="btn" id="btnResetFilter">Xem tất cả</button>
        </div>`;
      shelf.querySelector('#btnResetFilter').onclick = () => {
        searchQuery = '';
        activeGroup = '';
        document.getElementById('searchInput').value = '';
        renderAll();
      };
      return;
    }

    // Gom nhóm theo thứ tự chuẩn, ưu tiên ứng dụng đã ghim lên đầu mỗi nhóm
    const grouped = new Map();
    list.forEach(a => {
      const g = a.group || OTHER_GROUP;
      if (!grouped.has(g)) grouped.set(g, []);
      grouped.get(g).push(a);
    });

    const sortedGroups = [...grouped.keys()].sort((a, b) => {
      const ia = GROUP_ORDER.includes(a) ? GROUP_ORDER.indexOf(a) : (a === OTHER_GROUP ? 99 : 50);
      const ib = GROUP_ORDER.includes(b) ? GROUP_ORDER.indexOf(b) : (b === OTHER_GROUP ? 99 : 50);
      return ia - ib || a.localeCompare(b, 'vi');
    });

    shelf.innerHTML = sortedGroups.map(groupName => {
      const items = grouped.get(groupName).sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name, 'vi'));
      return `
        <section class="shelf-group">
          <h2><span>${groupName}</span></h2>
          <div class="grid">
            ${items.map(app => `
              <article class="tile" data-id="${app.id}">
                <button type="button" class="launch" data-launch="${app.id}" title="Mở ${app.name}">
                  <span class="app-icon-box" style="background:linear-gradient(145deg, ${app.color}, ${app.color}cc)">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[app.icon] || ICON_PATHS.custom}</svg>
                  </span>
                  <span class="what">
                    <b>
                      <span>${app.name}</span>
                      ${app.pinned ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-label="Đã ghim"><path d="M16 3H8v2l2 2v5l-3 3v2h4v4l1 1 1-1v-4h4v-2l-3-3V7l2-2V3z"/></svg>' : ''}
                    </b>
                    <small class="line">${app.note || app.about}</small>
                    <small class="state">
                      <span>v${app.version}</span>
                      ${app.fresh === 'new' ? '<span class="fresh">Mới cài</span>' : ''}
                      ${app.fresh === 'updated' ? '<span class="fresh">Vừa cập nhật</span>' : ''}
                      ${app.running ? '<span class="live">Đang chạy</span>' : ''}
                    </small>
                  </span>
                </button>
                <button type="button" class="icon-btn" data-manage="${app.id}" title="Quản lý ${app.name}" aria-label="Quản lý ${app.name}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>
                </button>
              </article>
            `).join('')}
          </div>
        </section>`;
    }).join('');

    // Hiệu ứng ánh sáng kính bám theo con trỏ trên từng thẻ
    shelf.querySelectorAll('.tile').forEach(tile => {
      tile.addEventListener('pointermove', (e) => {
        const r = tile.getBoundingClientRect();
        tile.style.setProperty('--gx', `${e.clientX - r.left}px`);
        tile.style.setProperty('--gy', `${e.clientY - r.top}px`);
      });
    });

    shelf.querySelectorAll('[data-launch]').forEach(btn => {
      btn.onclick = () => launchApp(btn.dataset.launch);
    });
    shelf.querySelectorAll('[data-manage]').forEach(btn => {
      btn.onclick = (e) => { e.stopPropagation(); openManageSheet(btn.dataset.manage); };
    });
  }

  function renderAll() {
    applyTheme();
    renderBadges();
    renderDock();
    renderShelf();
  }

  // Quản lý hộp thoại chung (Sheet)
  const dialog = document.getElementById('modalSheet');
  const sheetTitle = document.getElementById('sheetTitle');
  const sheetBody = document.getElementById('sheetBody');
  const sheetActions = document.getElementById('sheetActions');

  function closeSheet() {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    if (dialog.open) dialog.close();
  }

  function openSheet(title, { wide = false, appWindow = false } = {}) {
    if (activeCleanup) { activeCleanup(); activeCleanup = null; }
    dialog.className = 'sheet' + (wide ? ' wide' : '') + (appWindow ? ' app-window' : '');
    sheetTitle.textContent = title;
    sheetBody.innerHTML = '';
    sheetActions.innerHTML = '';
    if (!dialog.open) dialog.showModal();
  }

  document.getElementById('btnSheetClose').onclick = closeSheet;
  dialog.addEventListener('cancel', () => {
    if (activeCleanup) { activeCleanup(); activeCleanup = null; }
  });

  // Mở ứng dụng con chạy thật
  function launchApp(id) {
    const app = state.apps.find(a => a.id === id);
    if (!app) return;
    app.running = true;
    app.lastOpened = Date.now();
    app.fresh = 'no';
    saveState();
    renderAll();

    openSheet(`${app.name} — v${app.version}`, { appWindow: true });
    window.renderMiniApp(app, sheetBody, notify, (fn) => { activeCleanup = fn; });

    const btnStop = document.createElement('button');
    btnStop.className = 'btn danger';
    btnStop.textContent = 'Đóng ứng dụng';
    btnStop.onclick = () => {
      app.running = false;
      saveState();
      renderAll();
      closeSheet();
      notify(`Đã đóng ${app.name}.`);
    };

    const btnHide = document.createElement('button');
    btnHide.className = 'btn primary';
    btnHide.textContent = 'Thu về nền (giữ đang chạy)';
    btnHide.onclick = closeSheet;

    sheetActions.append(btnStop, btnHide);
  }

  // Hộp thoại 1: Quản lý chi tiết ứng dụng
  function openManageSheet(id) {
    const app = state.apps.find(a => a.id === id);
    if (!app) return;
    openSheet(`Quản lý ${app.name}`);

    sheetBody.innerHTML = `
      <div class="facts">
        <span class="app-icon-box" style="background:linear-gradient(145deg, ${app.color}, ${app.color}cc)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${ICON_PATHS[app.icon] || ICON_PATHS.custom}</svg>
        </span>
        <dl>
          <dt>Phiên bản</dt><dd>v${app.version}</dd>
          <dt>Nhóm</dt><dd>${app.group}</dd>
          <dt>Mở gần nhất</dt><dd>${formatLastOpened(app.lastOpened)}</dd>
          <dt>Trạng thái</dt><dd>${app.running ? 'Đang chạy' : 'Đã dừng'}</dd>
        </dl>
      </div>
      <div class="tools" style="margin-bottom:16px">
        <button type="button" class="btn primary" id="mgOpen">${app.running ? 'Mở lại cửa sổ' : 'Khởi chạy'}</button>
        <a class="btn" style="text-decoration:none" href="https://github.com/tranhiepcapital/koh-ecosystem/releases/latest/download/${encodeURIComponent(app.name.replace(/\s+/g, '-'))}.exe" target="_blank" rel="noopener">Tải ${app.name}.exe</a>
        <button type="button" class="btn" id="mgPin">${app.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}</button>
        ${app.running ? '<button type="button" class="btn danger" id="mgClose">Đóng ứng dụng</button>' : ''}
        <button type="button" class="btn danger" id="mgHide">Ẩn ứng dụng</button>
      </div>
      <div class="form">
        <label class="field"><span>Tên hiển thị</span><input id="mgName" value="${app.name}" /></label>
        <label class="field">
          <span>Nhóm</span>
          <select id="mgGroup">
            ${[...GROUP_ORDER, OTHER_GROUP].map(g => `<option value="${g}" ${app.group === g ? 'selected' : ''}>${g}</option>`).join('')}
          </select>
        </label>
        <label class="field"><span>Ghi chú mô tả</span><textarea id="mgNote" rows="2" placeholder="${app.about}">${app.note || ''}</textarea></label>
      </div>`;

    sheetBody.querySelector('#mgOpen').onclick = () => launchApp(app.id);
    sheetBody.querySelector('#mgPin').onclick = () => {
      app.pinned = !app.pinned;
      saveState();
      renderAll();
      openManageSheet(app.id);
      notify(app.pinned ? `Đã ghim ${app.name}.` : `Đã bỏ ghim ${app.name}.`);
    };
    const closeBtn = sheetBody.querySelector('#mgClose');
    if (closeBtn) {
      closeBtn.onclick = () => {
        app.running = false;
        saveState();
        renderAll();
        openManageSheet(app.id);
        notify(`Đã đóng ${app.name}.`);
      };
    }
    sheetBody.querySelector('#mgHide').onclick = () => {
      app.hidden = true;
      app.running = false;
      saveState();
      renderAll();
      closeSheet();
      notify(`Đã ẩn ${app.name}. Có thể hiện lại trong Cài đặt.`);
    };

    const btnCancel = document.createElement('button');
    btnCancel.className = 'btn';
    btnCancel.textContent = 'Hủy';
    btnCancel.onclick = closeSheet;

    const btnSave = document.createElement('button');
    btnSave.className = 'btn primary';
    btnSave.textContent = 'Lưu thay đổi';
    btnSave.onclick = () => {
      const newName = sheetBody.querySelector('#mgName').value.trim();
      if (newName) app.name = newName;
      app.group = sheetBody.querySelector('#mgGroup').value;
      app.note = sheetBody.querySelector('#mgNote').value.trim();
      saveState();
      renderAll();
      closeSheet();
      notify('Đã lưu thông tin ứng dụng.');
    };
    sheetActions.append(btnCancel, btnSave);
  }

  // Hộp thoại 2: Thêm ứng dụng mới
  function openAddAppSheet(prefillName) {
    openSheet('Thêm ứng dụng mới');
    sheetBody.innerHTML = `
      <div class="form">
        <label class="field"><span>Tên ứng dụng</span><input id="addName" value="${prefillName || ''}" placeholder="Ví dụ: Ghi chú nhanh" /></label>
        <label class="field">
          <span>Nhóm</span>
          <select id="addGroup">
            ${[...GROUP_ORDER, OTHER_GROUP].map(g => `<option value="${g}">${g}</option>`).join('')}
          </select>
        </label>
        <label class="field"><span>Mô tả ngắn</span><input id="addAbout" placeholder="Công dụng chính của ứng dụng..." /></label>
        <label class="field"><span>Màu biểu tượng</span><input id="addColor" type="color" value="#257de0" style="height:40px;padding:4px" /></label>
      </div>`;

    const btnCancel = document.createElement('button');
    btnCancel.className = 'btn';
    btnCancel.textContent = 'Hủy';
    btnCancel.onclick = closeSheet;

    const btnOk = document.createElement('button');
    btnOk.className = 'btn primary';
    btnOk.textContent = 'Thêm vào kệ';
    btnOk.onclick = () => {
      const name = sheetBody.querySelector('#addName').value.trim();
      if (!name) { notify('Vui lòng nhập tên ứng dụng.', true); return; }
      state.apps.push({
        id: 'app-' + Date.now(),
        name,
        group: sheetBody.querySelector('#addGroup').value,
        about: sheetBody.querySelector('#addAbout').value.trim() || 'Ứng dụng thành viên tự thêm',
        version: '1.0.0',
        color: sheetBody.querySelector('#addColor').value,
        pinned: false,
        fresh: 'new',
        icon: 'custom',
        note: '',
        hidden: false,
        running: false,
        lastOpened: null
      });
      saveState();
      renderAll();
      closeSheet();
      notify(`Đã thêm "${name}" vào kệ ứng dụng.`);
    };
    sheetActions.append(btnCancel, btnOk);
  }

  // Hộp thoại 3: Cài đặt
  function openSettingsSheet() {
    openSheet('Cài đặt');
    const hiddenApps = state.apps.filter(a => a.hidden);
    sheetBody.innerHTML = `
      <div class="parts">
        <section>
          <h3>Giao diện</h3>
          <div class="segmented" id="setThemeSeg">
            ${[['system', 'Hệ thống'], ['light', 'Sáng'], ['dark', 'Tối']].map(([id, txt]) =>
              `<button type="button" data-theme-val="${id}" aria-pressed="${state.settings.theme === id}">${txt}</button>`
            ).join('')}
          </div>
          <label class="check">
            <input type="checkbox" role="switch" id="setSolid" ${state.settings.reduceTransparency ? 'checked' : ''} />
            <span>Giảm trong suốt (nền đặc tiết kiệm pin)</span>
          </label>
        </section>

        <section>
          <h3>Khởi động &amp; Thư mục bộ ứng dụng</h3>
          <label class="check">
            <input type="checkbox" role="switch" id="setStartup" ${state.settings.startup ? 'checked' : ''} />
            <span>Tự mở khi khởi động hệ thống</span>
          </label>
          <div class="line-up">
            <span class="hint">${state.settings.rootPath}</span>
            <button type="button" class="btn" id="setPickRoot">Đổi thư mục</button>
          </div>
        </section>

        ${hiddenApps.length ? `
          <section>
            <h3>Ứng dụng đã ẩn (${hiddenApps.length})</h3>
            <button type="button" class="btn" id="setRestoreAll">Hiện lại ${hiddenApps.length} ứng dụng</button>
          </section>` : ''}

        <section>
          <div class="line-up">
            <span class="hint">Phiên bản tái dựng sạch 1.0.0</span>
            <button type="button" class="btn" id="setAbout">Giới thiệu</button>
          </div>
        </section>
      </div>`;

    sheetBody.querySelectorAll('[data-theme-val]').forEach(b => {
      b.onclick = () => {
        state.settings.theme = b.dataset.themeVal;
        saveState();
        renderAll();
        openSettingsSheet();
      };
    });
    sheetBody.querySelector('#setSolid').onchange = (e) => {
      state.settings.reduceTransparency = e.target.checked;
      saveState();
      applyTheme();
    };
    sheetBody.querySelector('#setStartup').onchange = (e) => {
      state.settings.startup = e.target.checked;
      saveState();
      notify(e.target.checked ? 'Đã bật tự khởi động.' : 'Đã tắt tự khởi động.');
    };
    sheetBody.querySelector('#setPickRoot').onclick = () => {
      const p = prompt('Nhập đường dẫn thư mục ứng dụng:', state.settings.rootPath);
      if (p && p.trim()) {
        state.settings.rootPath = p.trim();
        saveState();
        openSettingsSheet();
      }
    };
    const restoreBtn = sheetBody.querySelector('#setRestoreAll');
    if (restoreBtn) {
      restoreBtn.onclick = () => {
        state.apps.forEach(a => { a.hidden = false; });
        saveState();
        renderAll();
        openSettingsSheet();
        notify('Đã hiện lại toàn bộ ứng dụng đã ẩn.');
      };
    }
    sheetBody.querySelector('#setAbout').onclick = openAboutSheet;

    const btnDone = document.createElement('button');
    btnDone.className = 'btn primary';
    btnDone.textContent = 'Đóng';
    btnDone.onclick = closeSheet;
    sheetActions.append(btnDone);
  }

  // Hộp thoại 4: Cập nhật
  function openUpdatesSheet() {
    openSheet('Cập nhật ứng dụng', { wide: true });
    const pending = state.updates.filter(u => !u.installed);

    sheetBody.innerHTML = pending.length ? `
      <ul class="offers">
        ${pending.map(u => `
          <li>
            <span class="app-icon-box" style="width:40px;height:40px;border-radius:11px;background:var(--primary)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 15V3M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5"/></svg>
            </span>
            <div class="what">
              <b>${u.name} <small>→ v${u.version}</small></b>
              <p class="hint">${u.notes}</p>
              <div class="meter" id="prog-${u.id}" hidden><i style="width:0%"></i></div>
            </div>
            <div class="tools">
              <button type="button" class="btn" data-skip="${u.id}">Không cần</button>
              <button type="button" class="btn primary" data-inst="${u.id}">Cập nhật</button>
            </div>
          </li>`).join('')}
      </ul>` : `
      <div class="none" style="padding:36px 12px">
        <svg viewBox="0 0 24 24" fill="none" stroke="var(--good)" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>
        <h2>Tất cả ứng dụng đều là bản mới nhất</h2>
        <p>Hệ thống đã kiểm tra xong và không có bản cập nhật nào đang chờ.</p>
      </div>`;

    sheetBody.querySelectorAll('[data-skip]').forEach(b => {
      b.onclick = () => {
        const item = state.updates.find(u => u.id === b.dataset.skip);
        if (item) item.installed = true;
        saveState();
        renderBadges();
        openUpdatesSheet();
      };
    });

    sheetBody.querySelectorAll('[data-inst]').forEach(b => {
      b.onclick = () => {
        const item = state.updates.find(u => u.id === b.dataset.inst);
        if (!item) return;
        b.disabled = true;
        b.textContent = 'Đang xử lý...';
        const bar = sheetBody.querySelector(`#prog-${item.id}`);
        bar.hidden = false;
        let pct = 15;
        const iv = setInterval(() => {
          pct += 25;
          bar.firstElementChild.style.width = Math.min(100, pct) + '%';
          if (pct >= 100) {
            clearInterval(iv);
            item.installed = true;
            const targetApp = state.apps.find(a => a.name === item.name);
            if (targetApp) { targetApp.version = item.version; targetApp.fresh = 'updated'; }
            saveState();
            renderAll();
            openUpdatesSheet();
            notify(`Đã cập nhật ${item.name} lên v${item.version}.`);
          }
        }, 220);
      };
    });

    const btnCheck = document.createElement('button');
    btnCheck.className = 'btn';
    btnCheck.textContent = 'Kiểm tra lại';
    btnCheck.onclick = () => notify('Đã kiểm tra cập nhật mới nhất.');
    const btnClose = document.createElement('button');
    btnClose.className = 'btn primary';
    btnClose.textContent = 'Đóng';
    btnClose.onclick = closeSheet;
    sheetActions.append(btnCheck, btnClose);
  }

  // Hộp thoại 5: Kết nối Điện thoại (5 tab chuẩn 1:1)
  function openPhoneSheet() {
    openSheet('Kết nối Điện thoại (Mạng nội bộ)', { wide: true });
    const tabs = [
      ['devices', 'Thiết bị'],
      ['share', 'Chia sẻ'],
      ['tasks', 'Tác vụ'],
      ['approve', 'Duyệt'],
      ['journal', 'Lịch sử']
    ];

    const curTab = state.phone.tab;
    let bodyHtml = `
      <div class="phone">
        <div class="line-up">
          <div class="segmented phone-tabs">
            ${tabs.map(([id, txt]) => `<button type="button" data-ptab="${id}" aria-pressed="${curTab === id}">${txt}</button>`).join('')}
          </div>
          <label class="check">
            <input type="checkbox" role="switch" id="phPower" ${state.settings.phoneEnabled ? 'checked' : ''} />
            <span>Bật kết nối</span>
          </label>
        </div>
        <div id="phTabContent"></div>
      </div>`;

    sheetBody.innerHTML = bodyHtml;
    const content = sheetBody.querySelector('#phTabContent');

    sheetBody.querySelectorAll('[data-ptab]').forEach(b => {
      b.onclick = () => {
        state.phone.tab = b.dataset.ptab;
        saveState();
        openPhoneSheet();
      };
    });
    sheetBody.querySelector('#phPower').onchange = (e) => {
      state.settings.phoneEnabled = e.target.checked;
      addJournal(e.target.checked ? 'Đã bật kết nối điện thoại nội bộ.' : 'Đã tạm tắt kết nối điện thoại.');
      renderBadges();
      openPhoneSheet();
    };

    if (curTab === 'devices') {
      const dev = state.phone.devices[0];
      content.innerHTML = `
        <div class="parts">
          <section class="card phone-card pairing-grid">
            <div class="qr-box" aria-label="Mã QR ghép nối nội bộ">
              <svg viewBox="0 0 100 100" width="136" height="136">
                <rect width="100" height="100" fill="#fff"/>
                <rect x="6" y="6" width="26" height="26" rx="4" fill="#17212f"/><rect x="11" y="11" width="16" height="16" rx="2" fill="#fff"/><rect x="15" y="15" width="8" height="8" fill="#17212f"/>
                <rect x="68" y="6" width="26" height="26" rx="4" fill="#17212f"/><rect x="73" y="11" width="16" height="16" rx="2" fill="#fff"/><rect x="77" y="15" width="8" height="8" fill="#17212f"/>
                <rect x="6" y="68" width="26" height="26" rx="4" fill="#17212f"/><rect x="11" y="73" width="16" height="16" rx="2" fill="#fff"/><rect x="15" y="77" width="8" height="8" fill="#17212f"/>
                <path d="M40 10h8v8h-8zm14 0h8v14h-8zm-14 16h12v8H40zm0 16h20v8H40zm28 0h10v10H68zm-28 14h10v12H40zm16 4h14v8H56zm18 8h18v18H74zm-34 12h24v10H40z" fill="#17212f"/>
              </svg>
            </div>
            <div class="form">
              <b>Ghép điện thoại trong mạng riêng</b>
              <small>Quét mã hoặc nhập tay mã xác nhận 6 số trên thiết bị di động.</small>
              <div class="pairing-code">${state.phone.code}</div>
              <div class="tools">
                <button type="button" class="btn" id="phNewCode">Tạo mã mới</button>
              </div>
            </div>
          </section>

          <section class="card phone-card">
            <div class="line-up">
              <b>${dev.name}</b>
              <span class="badge ${state.settings.phoneEnabled ? 'good' : 'neutral'}">${state.settings.phoneEnabled ? 'Đã ghép nối' : 'Đang tắt'}</span>
            </div>
            <div class="perms">
              ${[
                ['share', 'Chia sẻ', 'Gửi và nhận tệp, văn bản'],
                ['monitor', 'Theo dõi', 'Xem tình trạng máy'],
                ['control', 'Điều khiển', 'Phát nhạc, âm lượng, trang chiếu'],
                ['assistant', 'Trợ lý', 'Giao việc có sẵn, duyệt nội dung']
              ].map(([k, t, d]) => `
                <label class="check">
                  <input type="checkbox" role="switch" data-perm="${k}" ${dev.perms[k] ? 'checked' : ''} />
                  <span><b>${t}</b><small>${d}</small></span>
                </label>`).join('')}
            </div>
          </section>
        </div>`;

      content.querySelector('#phNewCode').onclick = () => {
        const n = Math.floor(100000 + Math.random() * 900000).toString();
        state.phone.code = n.slice(0, 3) + ' ' + n.slice(3);
        addJournal('Đã tạo mã ghép nối điện thoại mới.');
        openPhoneSheet();
      };
      content.querySelectorAll('[data-perm]').forEach(sw => {
        sw.onchange = () => {
          dev.perms[sw.dataset.perm] = sw.checked;
          saveState();
          notify('Đã cập nhật phân quyền thiết bị.');
        };
      });
    } else if (curTab === 'share') {
      content.innerHTML = `
        <div class="parts">
          <section class="card phone-card">
            <b>Gửi văn bản / liên kết tới điện thoại</b>
            <textarea id="phShareTxt" rows="2" placeholder="Nhập văn bản hoặc đường dẫn cần gửi nhanh..."></textarea>
            <div class="tools">
              <button type="button" class="btn primary" id="phSendBtn">Gửi tới iPhone 15 Pro Max</button>
            </div>
          </section>
          <section class="card phone-card">
            <b>Hộp gửi và nhận (${state.phone.shares.length})</b>
            <ul class="journal">
              ${state.phone.shares.map(s => `<li><time>${s.time}</time><span><b>${s.dir === 'in' ? 'Đã nhận' : 'Đã gửi'}</b> (${s.type}): ${s.content}</span></li>`).join('')}
            </ul>
          </section>
        </div>`;

      content.querySelector('#phSendBtn').onclick = () => {
        const txt = content.querySelector('#phShareTxt').value.trim();
        if (!txt) return;
        const time = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        state.phone.shares.unshift({ id: 'sh-' + Date.now(), dir: 'out', device: 'iPhone 15 Pro Max', type: 'Văn bản', content: txt, time });
        addJournal(`Đã gửi văn bản tới điện thoại: "${txt.slice(0, 40)}"`);
        openPhoneSheet();
        notify('Đã gửi văn bản sang điện thoại.');
      };
    } else if (curTab === 'tasks') {
      content.innerHTML = `
        <div class="parts">
          ${state.phone.tasks.map(t => `
            <section class="card phone-card">
              <div class="line-up">
                <b>${t.title}</b>
                <span class="badge good">${t.status}</span>
              </div>
              <pre class="log">${t.log}</pre>
            </section>`).join('')}
        </div>`;
    } else if (curTab === 'approve') {
      content.innerHTML = `
        <div class="parts">
          <section class="card phone-card">
            <b>Tạo nội dung gửi duyệt</b>
            <input id="phApTitle" placeholder="Tên nội dung..." />
            <textarea id="phApBody" rows="2" placeholder="Lời đăng hoặc ghi chú..."></textarea>
            <div class="tools"><button type="button" class="btn primary" id="phApSend">Gửi duyệt</button></div>
          </section>
          ${state.phone.approvals.map(a => `
            <section class="card phone-card">
              <div class="line-up">
                <b>${a.title}</b>
                <span class="badge ${a.status === 'Đã duyệt' ? 'good' : a.status === 'Từ chối' ? 'critical' : 'warning'}">${a.status}</span>
              </div>
              <p class="hint">${a.content}</p>
              <div class="tools">
                <button type="button" class="btn" data-ap-act="Đã duyệt" data-ap-id="${a.id}">Duyệt</button>
                <button type="button" class="btn" data-ap-act="Cần sửa" data-ap-id="${a.id}">Cần sửa</button>
                <button type="button" class="btn danger" data-ap-act="Từ chối" data-ap-id="${a.id}">Từ chối</button>
              </div>
            </section>`).join('')}
        </div>`;

      content.querySelector('#phApSend').onclick = () => {
        const title = content.querySelector('#phApTitle').value.trim();
        if (!title) return;
        state.phone.approvals.unshift({ id: 'ap-' + Date.now(), title, content: content.querySelector('#phApBody').value.trim() || 'Không có ghi chú', status: 'Chờ duyệt' });
        addJournal(`Đã gửi duyệt: "${title}"`);
        renderBadges();
        openPhoneSheet();
        notify('Đã gửi mục duyệt mới.');
      };
      content.querySelectorAll('[data-ap-act]').forEach(b => {
        b.onclick = () => {
          const item = state.phone.approvals.find(x => x.id === b.dataset.apId);
          if (item) item.status = b.dataset.apAct;
          addJournal(`Cập nhật duyệt "${item?.title}": ${b.dataset.apAct}`);
          renderBadges();
          openPhoneSheet();
        };
      });
    } else {
      content.innerHTML = `
        <section class="card phone-card">
          <div class="line-up">
            <b>Nhật ký hoạt động</b>
            <button type="button" class="btn danger" id="phClearLog">Xoá lịch sử</button>
          </div>
          <ul class="journal">
            ${state.phone.journal.map(j => `<li><time>${j.time}</time><span>${j.text}</span></li>`).join('') || '<li><time>--</time><span>Chưa có nhật ký.</span></li>'}
          </ul>
        </section>`;
      content.querySelector('#phClearLog').onclick = () => {
        state.phone.journal = [];
        saveState();
        openPhoneSheet();
      };
    }

    const btnClose = document.createElement('button');
    btnClose.className = 'btn primary';
    btnClose.textContent = 'Đóng';
    btnClose.onclick = closeSheet;
    sheetActions.append(btnClose);
  }

  // Hộp thoại 6: Giới thiệu
  function openAboutSheet() {
    openSheet('Giới thiệu');
    sheetBody.innerHTML = `
      <div class="about">
        <svg viewBox="0 0 64 64" width="60" height="60">
          <defs><linearGradient id="abG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#257de0"/><stop offset="100%" stop-color="#f47230"/></linearGradient></defs>
          <rect width="64" height="64" rx="16" fill="url(#abG)"/>
          <rect x="14" y="14" width="15" height="15" rx="4" fill="#fff" fill-opacity=".95"/>
          <rect x="35" y="14" width="15" height="15" rx="4" fill="#fff" fill-opacity=".72"/>
          <rect x="14" y="35" width="15" height="15" rx="4" fill="#fff" fill-opacity=".72"/>
          <rect x="35" y="35" width="15" height="15" rx="4" fill="#fff" fill-opacity=".95"/>
        </svg>
        <h3>Koh Ecosystem</h3>
        <p class="hint">Hệ sinh thái 16 ứng dụng kính lỏng mã nguồn mở, tương thích điện thoại, máy tính bảng và máy tính.</p>
        <dl>
          <dt>Phiên bản</dt><dd>1.0.0 (Web đa thiết bị)</dd>
          <dt>Số ứng dụng tích hợp</dt><dd>${state.apps.length} ứng dụng</dd>
          <dt>Phông chữ</dt><dd>Fira Sans (Giấy phép OFL-1.1)</dd>
        </dl>
        <p class="hint" style="margin-top:8px">Lưu ý độ chính xác: Các công cụ xử lý tệp chạy trực tiếp trên trình duyệt; các mô-đun liên quan tầng hệ điều hành máy tính hoạt động ở chế độ lưu cấu hình mô phỏng.</p>
      </div>`;

    const btnClose = document.createElement('button');
    btnClose.className = 'btn primary';
    btnClose.textContent = 'Đóng';
    btnClose.onclick = closeSheet;
    sheetActions.append(btnClose);
  }

  // Gắn sự kiện thanh tiêu đề & thanh thao tác
  document.getElementById('btnRefresh').onclick = () => {
    renderAll();
    notify('Đã quét và làm mới danh sách ứng dụng.');
  };
  document.getElementById('btnTheme').onclick = () => {
    const cur = document.documentElement.dataset.theme;
    state.settings.theme = cur === 'dark' ? 'light' : 'dark';
    saveState();
    applyTheme();
  };
  // Hộp thoại Tải bản Windows (.exe) — kết nối trực tiếp GitHub Releases
  function openDownloadExeSheet() {
    openSheet('Tải bản Windows (.exe) — Koh Ecosystem', { wide: true });
    const repo = 'tranhiepcapital/koh-ecosystem';
    const base = `https://github.com/${repo}/releases/latest/download`;
    sheetBody.innerHTML = `
      <div class="parts">
        <section class="card phone-card">
          <div class="line-up">
            <div>
              <b>Bộ cài đặt trọn gói Windows (NSIS Setup)</b>
              <small>Gồm Koh OS.exe + đủ 16 ứng dụng Koh *.exe + trình gỡ Go-cai-dat.exe</small>
            </div>
            <a class="btn primary" style="text-decoration:none" href="${base}/Koh-Ecosystem-Setup-1.2.0.exe" target="_blank" rel="noopener">Tải Koh-Ecosystem-Setup-1.2.0.exe</a>
          </div>
          <small id="exeReleaseStatus">Đang kiểm tra trạng thái bản phát hành trên GitHub Releases...</small>
        </section>

        <section class="card phone-card">
          <b>Tải riêng từng ứng dụng (.exe độc lập)</b>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px">
            ${DEFAULT_APPS.map(a => `
              <a class="btn" style="justify-content:space-between;text-decoration:none" href="${base}/${encodeURIComponent(a.name.replace(/\s+/g, '-'))}.exe" target="_blank" rel="noopener">
                <span>${a.name}</span>
                <small>.exe</small>
              </a>`).join('')}
          </div>
        </section>
      </div>`;

    fetch(`https://api.github.com/repos/${repo}/releases/latest`)
      .then(r => r.ok ? r.json() : null)
      .then(rel => {
        const st = sheetBody.querySelector('#exeReleaseStatus');
        if (!st) return;
        if (rel && Array.isArray(rel.assets) && rel.assets.length) {
          st.innerHTML = `Đã sẵn sàng bản phát hành <b>${rel.tag_name}</b> (${rel.assets.length} tệp .exe biên dịch trực tiếp từ GitHub Actions).`;
        } else {
          st.innerHTML = `Đang biên dịch bản Windows .exe tự động trên <a href="https://github.com/${repo}/actions" target="_blank" rel="noopener">GitHub Actions</a> — sau vài phút các nút tải sẽ kích hoạt ngay.`;
        }
      })
      .catch(() => {
        const st = sheetBody.querySelector('#exeReleaseStatus');
        if (st) st.textContent = 'Mở trực tiếp trang GitHub Releases để tải các tệp .exe.';
      });

    const btnRel = document.createElement('a');
    btnRel.className = 'btn';
    btnRel.style.textDecoration = 'none';
    btnRel.href = `https://github.com/${repo}/releases`;
    btnRel.target = '_blank';
    btnRel.rel = 'noopener';
    btnRel.textContent = 'Mở trang GitHub Releases';

    const btnClose = document.createElement('button');
    btnClose.className = 'btn primary';
    btnClose.textContent = 'Đóng';
    btnClose.onclick = closeSheet;
    sheetActions.append(btnRel, btnClose);
  }

  document.getElementById('btnDownloadExe').onclick = openDownloadExeSheet;
  document.getElementById('btnUpdates').onclick = openUpdatesSheet;
  document.getElementById('btnSettings').onclick = openSettingsSheet;
  document.getElementById('btnPhone').onclick = openPhoneSheet;
  document.getElementById('btnOpenLivePhone').onclick = openPhoneSheet;
  document.getElementById('btnAddApp').onclick = () => openAddAppSheet('');

  // Ba nút đèn cửa sổ
  document.getElementById('btnWinClose').onclick = () => {
    state.apps.forEach(a => { a.running = false; });
    saveState();
    renderAll();
    notify('Đã đóng toàn bộ ứng dụng đang chạy.');
  };
  document.getElementById('btnWinMin').onclick = () => {
    activeGroup = '';
    searchQuery = '';
    document.getElementById('searchInput').value = '';
    renderAll();
  };
  document.getElementById('btnWinMax').onclick = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };

  // Tìm kiếm & phím tắt (Ctrl+F, F5, Enter mở ứng dụng đầu tiên, Esc xoá)
  const searchInp = document.getElementById('searchInput');
  searchInp.addEventListener('input', () => {
    searchQuery = searchInp.value;
    activeGroup = '';
    renderAll();
  });
  searchInp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      const first = getVisibleApps()[0];
      if (first) launchApp(first.id);
    } else if (e.key === 'Escape') {
      searchQuery = '';
      searchInp.value = '';
      renderAll();
    }
  });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      searchInp.focus();
      searchInp.select();
    } else if (e.key === 'F5') {
      e.preventDefault();
      renderAll();
      notify('Đã làm mới danh sách ứng dụng.');
    }
  });

  // Kéo thả tệp vào cửa sổ để thêm nhanh ứng dụng
  const dropHint = document.getElementById('dropHint');
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    dropHint.hidden = false;
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropHint.hidden = true;
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropHint.hidden = true;
    const f = e.dataTransfer?.files?.[0];
    const name = f ? f.name.replace(/\.[^.]+$/, '') : '';
    openAddAppSheet(name);
  });

  // Khởi tạo lần đầu & hỗ trợ mở trực tiếp 1 app khi chạy tệp Koh *.exe độc lập
  renderAll();
  const urlApp = new URLSearchParams(window.location.search).get('app');
  const standaloneApp = window.__KOH_STANDALONE_APP__ || urlApp;
  if (standaloneApp && state.apps.some(a => a.id === standaloneApp)) {
    setTimeout(() => launchApp(standaloneApp), 80);
  }
})();
