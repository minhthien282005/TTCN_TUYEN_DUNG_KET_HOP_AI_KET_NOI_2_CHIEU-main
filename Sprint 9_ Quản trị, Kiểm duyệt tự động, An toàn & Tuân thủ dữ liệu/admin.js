'use strict';
const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const date = value => value ? new Date(value).toLocaleString('vi-VN') : '—';
async function api(url, options = {}) { const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) } }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || `Lỗi ${response.status}`); return data; }
function notice(message, error = false) { $('#notice').textContent = message; $('#notice').classList.toggle('error', error); }
const catLabels = { skills: 'Kỹ năng', industries: 'Ngành nghề', schools: 'Trường học', locations: 'Địa điểm' };
function renderCategories(payload) {
  const box = $('#category-summary'); if (!box || !payload?.categories) return;
  const custom = payload.customCategories || {};
  box.innerHTML = ['skills', 'industries', 'schools', 'locations'].map(type => {
    const total = (payload.categories[type] || []).length;
    const customItems = (custom[type] || []).map(item => typeof item === 'string' ? item : item.name).filter(Boolean);
    const chips = customItems.length
      ? customItems.map(val => `<span class="s9-chip">${esc(val)} <button type="button" data-remove-cat="${esc(type)}" data-val="${esc(val)}" aria-label="Xóa ${esc(val)}">×</button></span>`).join('')
      : '<span class="s9-muted-inline">Chưa có mục tùy chỉnh mới</span>';
    return `<div class="s9-cat-group"><strong>${esc(catLabels[type])} (${total})</strong><div class="s9-chip-row">${chips}</div></div>`;
  }).join('');
}
async function load() {
  try {
    const me = await api('/api/me');
    if (me.user?.role !== 'admin') { notice('Trang này chỉ dành cho admin.', true); $('#metrics').innerHTML = ''; return; }
    const [data, catData] = await Promise.all([api('/api/sprint9/admin/overview'), api('/api/admin/categories')]);
    const metrics = [
      ['Tin rủi ro cao', data.metrics.highRiskJobs], ['Tin cần xem lại', data.metrics.reviewJobs],
      ['Hoạt động 24 giờ', data.metrics.newAuditEvents24h], ['Đồng ý AI bật / đã rút', `${data.metrics.aiConsentGranted} / ${data.metrics.aiConsentRevoked}`]
    ];
    $('#metrics').innerHTML = metrics.map(([label, value]) => `<article class="s9-metric"><strong>${typeof value === 'number' ? value.toLocaleString('vi-VN') : esc(value)}</strong><span>${esc(label)}</span></article>`).join('');
    $('#risk-jobs').innerHTML = data.flaggedJobs.length ? data.flaggedJobs.map(job => `<article class="s9-job"><div><h3>${esc(job.title)}</h3><p>${esc(job.company)} · ${esc(job.status)} · Quét ${date(job.analyzedAt)}</p></div><span class="s9-badge ${job.level === 'high' ? 'high' : ''}">${job.score}/100 · ${job.level === 'high' ? 'Rủi ro cao' : 'Cần xem'}</span><ul>${job.reasons.map(reason => `<li>${esc(reason)}</li>`).join('')}</ul></article>`).join('') : '<p class="s9-empty">Chưa phát hiện tin cần ưu tiên kiểm tra.</p>';
    renderCategories(catData);
    $('#audit-log').innerHTML = data.recentAudit.length ? data.recentAudit.map(item => `<tr><td>${date(item.at)}</td><td>${esc(item.actor)}</td><td>${esc(item.action)}</td><td>${esc(item.entity)}</td></tr>`).join('') : '<tr><td colspan="4">Chưa có sự kiện.</td></tr>';
    notice('Dữ liệu đã được cập nhật. Gắn cờ tự động không thay thế quyết định kiểm duyệt của admin.');
  } catch (error) { notice(`${error.message} Hãy đăng nhập bằng tài khoản admin.`, true); }
}
$('#category-form')?.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget; const fd = new FormData(form);
  const type = String(fd.get('type') || 'skills'); const value = String(fd.get('value') || '').trim();
  const aliases = String(fd.get('aliases') || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!value) return;
  try {
    const updated = await api('/api/admin/categories', { method: 'POST', body: JSON.stringify({ type, value, aliases }) });
    renderCategories(updated); form.reset(); notice(`Đã thêm "${value}" vào danh mục ${catLabels[type] || type}.`);
  } catch (error) { notice(error.message, true); }
});
$('#category-summary')?.addEventListener('click', async event => {
  const btn = event.target.closest('[data-remove-cat]'); if (!btn) return;
  try {
    const updated = await api('/api/admin/categories', { method: 'DELETE', body: JSON.stringify({ type: btn.dataset.removeCat, value: btn.dataset.val }) });
    renderCategories(updated); notice(`Đã gỡ "${btn.dataset.val}" khỏi danh mục mở rộng.`);
  } catch (error) { notice(error.message, true); }
});
$('#refresh').addEventListener('click', load);
load();
