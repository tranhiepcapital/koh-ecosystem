// Bộ định tuyến 16 ứng dụng Koh Ecosystem (koh-light.js + koh-apps-core.js + koh-apps-tools.js)

(function () {
  window.renderMiniApp = function renderMiniApp(app, container, notify, onCleanup) {
    container.innerHTML = '';
    if (app.id === 'chinh-sua-anh' && typeof window.renderKohLight === 'function') {
      window.renderKohLight(container, notify, onCleanup);
      return;
    }
    if (app.id === 'bien-tap-phim' && typeof window.renderKohVideo === 'function') {
      window.renderKohVideo(container, notify, onCleanup);
      return;
    }
    if (app.id === 'nen-giai-nen' && typeof window.renderKohZip === 'function') {
      window.renderKohZip(container, notify, onCleanup);
      return;
    }
    if (app.id === 'giam-sat-may' && typeof window.renderKohPCMonitor === 'function') {
      window.renderKohPCMonitor(container, notify, onCleanup);
      return;
    }
    if (window.KohCoreApps && typeof window.KohCoreApps[app.id] === 'function') {
      window.KohCoreApps[app.id](container, notify, onCleanup);
      return;
    }
    if (window.KohToolApps && typeof window.KohToolApps[app.id] === 'function') {
      window.KohToolApps[app.id](container, notify, onCleanup);
      return;
    }
    container.innerHTML = `
      <div class="card phone-card">
        <h3>${app.name}</h3>
        <p class="hint">${app.about || 'Ứng dụng do thành viên tự thêm vào Koh Ecosystem.'}</p>
      </div>`;
  };
})();
