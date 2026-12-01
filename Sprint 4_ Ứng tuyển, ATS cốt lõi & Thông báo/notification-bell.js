(() => {
  fetch('/api/sprint4/notifications', { credentials: 'same-origin', cache: 'no-store' }).then(response => response.ok ? response.json() : null).then(data => {
    if (!data || !data.unread) return;
    const link = document.querySelector('#s4-notifications-link');
    if (!link) return;
    const label = window.ketnoiI18n?.t ? window.ketnoiI18n.t('Thông báo') : 'Thông báo';
    link.innerHTML = `${label} <span class="nav-unread-badge" aria-label="${data.unread} thông báo chưa đọc">${Math.min(data.unread, 99)}</span>`;
  }).catch(() => {});
})();
