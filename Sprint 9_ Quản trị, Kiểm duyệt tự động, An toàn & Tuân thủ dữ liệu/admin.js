'use strict';
const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const date = value => value ? new Date(value).toLocaleString('vi-VN') : '—';

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Lỗi ${response.status}`);
  return data;
}

function notice(message, error = false) {
  $('#notice').textContent = message;
  $('#notice').classList.toggle('error', error);
}

const catLabels = { skills: 'Kỹ năng', industries: 'Ngành nghề', schools: 'Trường học', locations: 'Địa điểm' };

function renderCategories(payload) {
  const box = $('#category-summary');
  if (!box || !payload?.categories) return;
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

function renderPendingModeration(data) {
  const pendingJobs = data.pendingJobs || [];
  const pendingCompanies = data.pendingCompanies || [];
  if ($('#s9-pending-count')) $('#s9-pending-count').textContent = String(pendingJobs.length);

  $('#pending-jobs').innerHTML = pendingJobs.length
    ? pendingJobs.map(job => {
        const badgeClass = job.level === 'high' ? 'high' : job.score >= 40 ? '' : 'safe';
        const badgeLabel = job.level === 'high' ? `${job.score}/100 · Rủi ro cao` : job.score >= 40 ? `${job.score}/100 · Cần xem` : 'Sàng lọc: An toàn';
        return `<article class="s9-job" data-mod-job="${esc(job.id)}" data-company-id="${esc(job.companyId || '')}">
          <div>
            <h3>${esc(job.title)}</h3>
            <p>${esc(job.company)} · ${esc(job.location || 'Toàn quốc')} · ${esc(job.type || '')} · ${job.companyVerified ? 'Công ty đã xác minh' : 'Công ty chưa xác minh'} · Gửi ${date(job.updatedAt || job.createdAt)}</p>
            <p style="margin-top:6px;color:#334155">${esc(job.description)}</p>
          </div>
          <span class="s9-badge ${badgeClass}">${esc(badgeLabel)}</span>
          ${job.reasons?.length ? `<ul>${job.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
          <div class="s9-mod-bar">
            <input type="text" name="modNote" maxlength="500" placeholder="Ghi chú / lý do gửi nhà tuyển dụng (bắt buộc nếu yêu cầu sửa hoặc từ chối)">
            <div class="s9-mod-actions">
              ${job.companyVerified
                ? '<button class="s9-button" type="button" data-s9-job-action="approve">Duyệt đăng công khai</button>'
                : '<button class="s9-button" type="button" data-s9-job-action="verify_and_approve">Xác minh công ty &amp; Duyệt tin</button>'}
              <button class="s9-button s9-secondary" type="button" data-s9-job-action="request_changes">Yêu cầu sửa</button>
              <button class="s9-button s9-secondary" type="button" data-s9-job-action="reject">Từ chối</button>
            </div>
          </div>
        </article>`;
      }).join('')
    : '<p class="s9-empty">Hiện không có tin tuyển dụng nào đang chờ kiểm duyệt.</p>';

  const compWrap = $('#pending-companies-wrap');
  if (compWrap) {
    compWrap.hidden = pendingCompanies.length === 0;
    $('#pending-companies').innerHTML = pendingCompanies.map(comp => `
      <article class="s9-job" data-mod-company="${esc(comp.id)}">
        <div>
          <h3>${esc(comp.name)}</h3>
          <p>${esc(comp.ownerName || '')} (${esc(comp.ownerEmail || '')}) · ${esc(comp.industry || 'Chưa ghi ngành')} · ${esc(comp.location || 'Chưa ghi địa điểm')} · Trạng thái: ${esc(comp.verificationStatus)}</p>
        </div>
        <div class="s9-mod-actions">
          <button class="s9-button" type="button" data-s9-comp-approve="${esc(comp.id)}" data-has-doc="${comp.hasCleanDoc ? '1' : '0'}">Xác minh doanh nghiệp</button>
        </div>
      </article>
    `).join('');
  }
}

async function load(customMessage = '') {
  try {
    const me = await api('/api/me');
    if (me.user?.role !== 'admin') {
      notice('Trang này chỉ dành cho admin.', true);
      $('#metrics').innerHTML = '';
      return;
    }
    const [data, catData] = await Promise.all([api('/api/sprint9/admin/overview'), api('/api/admin/categories')]);
    const metrics = [
      ['Tin chờ kiểm duyệt', data.metrics.pendingModerationJobs ?? 0],
      ['Tin rủi ro cao', data.metrics.highRiskJobs],
      ['Hoạt động 24 giờ', data.metrics.newAuditEvents24h],
      ['Đồng ý AI bật / đã rút', `${data.metrics.aiConsentGranted} / ${data.metrics.aiConsentRevoked}`]
    ];
    $('#metrics').innerHTML = metrics.map(([label, value]) => `<article class="s9-metric"><strong>${typeof value === 'number' ? value.toLocaleString('vi-VN') : esc(value)}</strong><span>${esc(label)}</span></article>`).join('');
    renderPendingModeration(data);
    $('#risk-jobs').innerHTML = data.flaggedJobs.length
      ? data.flaggedJobs.map(job => `<article class="s9-job"><div><h3>${esc(job.title)}</h3><p>${esc(job.company)} · Trạng thái: ${esc(job.status)} · Quét ${date(job.analyzedAt)}</p></div><span class="s9-badge ${job.level === 'high' ? 'high' : ''}">${job.score}/100 · ${job.level === 'high' ? 'Rủi ro cao' : 'Cần xem'}</span><ul>${job.reasons.map(reason => `<li>${esc(reason)}</li>`).join('')}</ul></article>`).join('')
      : '<p class="s9-empty">Chưa phát hiện tin có dấu hiệu rủi ro lừa đảo.</p>';
    renderCategories(catData);
    $('#audit-log').innerHTML = data.recentAudit.length
      ? data.recentAudit.map(item => `<tr><td>${date(item.at)}</td><td>${esc(item.actor)}</td><td>${esc(item.action)}</td><td>${esc(item.entity)}</td></tr>`).join('')
      : '<tr><td colspan="4">Chưa có sự kiện.</td></tr>';
    notice(customMessage || 'Dữ liệu đã được cập nhật. Bạn có thể duyệt tin trực tiếp tại đây hoặc mở trang Quản trị & kiểm duyệt.');
  } catch (error) {
    notice(`${error.message} Hãy đăng nhập bằng tài khoản admin.`, true);
  }
}

document.addEventListener('click', async event => {
  const jobBtn = event.target.closest('[data-s9-job-action]');
  const compBtn = event.target.closest('[data-s9-comp-approve]');
  try {
    if (jobBtn) {
      const card = jobBtn.closest('[data-mod-job]');
      const rawAction = jobBtn.dataset.s9JobAction;
      const note = card.querySelector('[name="modNote"]')?.value?.trim() || '';
      if (rawAction === 'verify_and_approve' && card.dataset.companyId) {
        await api('/api/moderation/companies', {
          method: 'POST',
          body: JSON.stringify({ companyId: card.dataset.companyId, action: 'approve', manualOverride: true, note: '' })
        });
      }
      const action = rawAction === 'verify_and_approve' ? 'approve' : rawAction;
      await api(`/api/moderation/jobs/${encodeURIComponent(card.dataset.modJob)}`, {
        method: 'POST',
        body: JSON.stringify({ action, note })
      });
      await load(action === 'approve' ? 'Đã duyệt tin tuyển dụng thành công! Tin đã hiển thị trên bảng việc làm.' : 'Đã cập nhật kết quả kiểm duyệt tin.');
    }
    if (compBtn) {
      const manualOverride = compBtn.dataset.hasDoc !== '1';
      await api('/api/moderation/companies', {
        method: 'POST',
        body: JSON.stringify({ companyId: compBtn.dataset.s9CompApprove, action: 'approve', manualOverride, note: '' })
      });
      await load('Đã xác minh doanh nghiệp thành công!');
    }
  } catch (error) {
    notice(error.message, true);
  }
});

$('#category-form')?.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const fd = new FormData(form);
  const type = String(fd.get('type') || 'skills');
  const value = String(fd.get('value') || '').trim();
  const aliases = String(fd.get('aliases') || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!value) return;
  try {
    const updated = await api('/api/admin/categories', { method: 'POST', body: JSON.stringify({ type, value, aliases }) });
    renderCategories(updated);
    form.reset();
    notice(`Đã thêm "${value}" vào danh mục ${catLabels[type] || type}.`);
  } catch (error) {
    notice(error.message, true);
  }
});

$('#category-summary')?.addEventListener('click', async event => {
  const btn = event.target.closest('[data-remove-cat]');
  if (!btn) return;
  try {
    const updated = await api('/api/admin/categories', { method: 'DELETE', body: JSON.stringify({ type: btn.dataset.removeCat, value: btn.dataset.val }) });
    renderCategories(updated);
    notice(`Đã gỡ "${btn.dataset.val}" khỏi danh mục mở rộng.`);
  } catch (error) {
    notice(error.message, true);
  }
});

$('#refresh').addEventListener('click', () => load('Đã làm mới dữ liệu trung tâm quản trị.'));
load();
