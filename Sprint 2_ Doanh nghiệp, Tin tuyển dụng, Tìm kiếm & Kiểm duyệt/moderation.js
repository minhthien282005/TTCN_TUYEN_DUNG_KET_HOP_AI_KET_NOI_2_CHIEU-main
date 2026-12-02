const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

async function api(path, options = {}) {
  const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...options });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'Không thể xử lý yêu cầu.');
  return body;
}

function message(value, error = false) {
  if (!$('#notice')) return;
  $('#notice').innerHTML = value ? `<p class="s2-notice ${error ? 'error' : 'ok'}">${esc(value)}</p>` : '';
  if (value) $('#notice').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

const statusLabels = {
  published: 'Đang hiển thị công khai',
  pending_review: 'Chờ duyệt',
  draft: 'Bản nháp (NTD chưa gửi duyệt)',
  needs_changes: 'Yêu cầu chỉnh sửa',
  rejected: 'Đã từ chối',
  paused: 'Tạm dừng',
  expired: 'Hết hạn',
  closed: 'Đã đóng',
  archived: 'Đã lưu trữ'
};

const companyStatusLabels = {
  pending_review: 'Chờ xác minh',
  unverified: 'Mới tạo · chưa tải giấy tờ',
  needs_more: 'Cần bổ sung giấy tờ',
  rejected: 'Đã từ chối',
  verified: 'Đã xác minh'
};

async function loadMetrics() {
  const metrics = await api('/api/admin/metrics');
  const values = [
    ['Tin chờ duyệt', metrics.jobsPending],
    ['Doanh nghiệp chờ xác minh', metrics.companiesPending],
    ['Tin đang đăng', metrics.publishedJobs],
    ['Báo cáo chờ xử lý', metrics.reportsPending],
    ['Tài khoản', metrics.users],
    ['Tài khoản mới hôm nay', metrics.newUsersToday],
    ['Hoạt động hôm nay', metrics.activeToday],
    ['Hoạt động 30 ngày', metrics.activeMonth],
    ['Tin hết hạn', metrics.jobsExpired],
    ['Tin đã lưu', metrics.savedJobs],
    ['Lượt xem ghi nhận', metrics.jobViews]
  ];
  $('#metrics').innerHTML = values.map(([label, value]) => `<article class="s2-metric"><strong>${Number(value || 0).toLocaleString('vi-VN')}</strong><span>${esc(label)}</span></article>`).join('');
}

async function loadCompanies() {
  const { companies } = await api('/api/moderation/companies');
  if ($('#companies-count')) $('#companies-count').textContent = String(companies.length);
  $('#companies').innerHTML = companies.length ? companies.map(company => {
    const hasCleanDoc = (company.documents || []).some(item => item.scanStatus === 'clean');
    return `<article class="s2-public-card" data-company="${esc(company.id)}">
      <div style="width:100%">
        <h3>${esc(company.name)} <span class="s2-status ${esc(company.verificationStatus)}">${esc(companyStatusLabels[company.verificationStatus] || company.verificationStatus)}</span></h3>
        <p class="s2-meta">${esc(company.owner?.name || 'Nhà tuyển dụng')} · ${esc(company.owner?.email || '')}${company.taxId ? ` · MST ${esc(company.taxId)}` : ''}</p>
        <p>${esc(company.industry || 'Chưa ghi ngành')} · ${esc(company.location || 'Chưa ghi địa điểm')}${company.size ? ` · ${esc(company.size)}` : ''}</p>
        ${company.description ? `<p>${esc(company.description)}</p>` : ''}
        <div class="s2-documents">${(company.documents || []).map(document => `<a href="${esc(document.downloadUrl)}" target="_blank" rel="noopener noreferrer">Xem ${esc(document.fileName)} · ${esc(document.scanStatus)}</a>`).join('') || '<span class="s2-meta">Chưa đính kèm tệp giấy phép (Admin vẫn có thể xác minh trực tiếp bên dưới).</span>'}</div>
        <label class="s2-moderation-note">Ghi chú / lý do (bắt buộc nếu yêu cầu bổ sung hoặc từ chối)<input name="note" maxlength="500" placeholder="Nhập ít nhất 5 ký tự nếu không duyệt"></label>
        <div class="s2-actions" style="flex-wrap:wrap;margin-top:8px">
          ${hasCleanDoc
            ? '<button class="s2-button" type="button" data-company-action="approve">Xác minh doanh nghiệp</button>'
            : '<button class="s2-button" type="button" data-company-action="approve_manual">Xác minh trực tiếp (Admin)</button>'}
          <button class="s2-button s2-secondary" type="button" data-company-action="request_more">Yêu cầu bổ sung</button>
          <button class="s2-button s2-secondary" type="button" data-company-action="reject">Từ chối</button>
        </div>
      </div>
    </article>`;
  }).join('') : '<p class="s2-muted">Tất cả doanh nghiệp hiện tại đã được xác minh.</p>';
}

async function loadJobs() {
  const { jobs, recentJobs = [] } = await api('/api/moderation/jobs');
  if ($('#queue-count')) $('#queue-count').textContent = String(jobs.length);
  $('#queue').innerHTML = jobs.length ? jobs.map(job => {
    const validExpiry = job.expiresAt && Date.parse(job.expiresAt) > Date.now();
    const assessment = job.moderationAssessment;
    const riskBadge = assessment?.score >= 70
      ? `<span class="s2-status rejected">Cảnh báo rủi ro cao (${assessment.score}/100)</span>`
      : assessment?.score >= 40
        ? `<span class="s2-status pending_review">Cần xem kỹ (${assessment.score}/100)</span>`
        : '<span class="s2-status verified">Sàng lọc tự động: An toàn</span>';
    return `<article class="s2-public-card" data-job="${esc(job.id)}" data-company-id="${esc(job.companyId || '')}">
      <div style="width:100%">
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
          <h3 style="margin:0">${esc(job.title)}</h3>
          ${riskBadge}
        </div>
        <p class="s2-meta">${esc(job.company)} · ${esc(job.industry || 'Đa ngành')} · ${esc(job.location || 'Toàn quốc')} · ${esc(job.type)} · ${job.companyVerified ? 'Doanh nghiệp đã xác minh' : 'Doanh nghiệp chưa xác minh'} · Hạn ${job.expiresAt ? new Date(job.expiresAt).toLocaleDateString('vi-VN') : 'chưa đặt'}</p>
        <p class="s2-description">${esc(job.description)}</p>
        ${(job.skillCriteria || job.skills || []).length ? `<p><strong>Kỹ năng:</strong> ${(job.skillCriteria || job.skills || []).map(item => `${esc(item.skill || item)} (${esc(item.importance || 'required')})`).join(', ')}</p>` : ''}
        ${assessment?.reasons?.length ? `<p class="s2-note">Lưu ý tự động: ${assessment.reasons.map(esc).join(' · ')}</p>` : ''}
        <label class="s2-moderation-note">Lý do / yêu cầu chỉnh sửa gửi nhà tuyển dụng<input name="note" maxlength="500" placeholder="Bắt buộc (ít nhất 5 ký tự) nếu yêu cầu sửa hoặc từ chối"></label>
        <div class="s2-actions" style="flex-wrap:wrap;margin-top:8px">
          ${job.companyVerified
            ? `<button class="s2-button" type="button" data-job-action="approve" ${validExpiry ? '' : 'disabled'}>Duyệt đăng công khai</button>`
            : `<button class="s2-button" type="button" data-job-action="verify_and_approve" ${validExpiry ? '' : 'disabled'}>Xác minh công ty &amp; Duyệt tin</button>`}
          <button class="s2-button s2-secondary" type="button" data-job-action="request_changes">Yêu cầu sửa</button>
          <button class="s2-button s2-secondary" type="button" data-job-action="reject">Từ chối</button>
        </div>
      </div>
      <span class="s2-meta">Gửi lúc ${new Date(job.updatedAt || job.createdAt).toLocaleString('vi-VN')}</span>
    </article>`;
  }).join('') : '<p class="s2-muted">Hiện không có tin nào đang chờ kiểm duyệt. Khi nhà tuyển dụng bấm "Đăng tuyển · gửi kiểm duyệt", tin sẽ xuất hiện ngay tại đây.</p>';

  if ($('#recent-jobs')) {
    $('#recent-jobs').innerHTML = recentJobs.slice(0, 12).map(job => `
      <article class="s2-job-row">
        <div>
          <h3>${esc(job.title)}</h3>
          <p>${esc(job.company)} · ${esc(job.location || 'Toàn quốc')} · ${esc(job.type)} · Cập nhật ${new Date(job.updatedAt || job.createdAt).toLocaleString('vi-VN')}</p>
          ${job.moderationNote ? `<p class="s2-note">Ghi chú kiểm duyệt: ${esc(job.moderationNote)}</p>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span class="s2-status ${esc(job.status)}">${esc(statusLabels[job.status] || job.status)}</span>
          ${job.status === 'published' ? `<a class="s2-button s2-secondary" style="text-decoration:none;padding:7px 12px;font-size:12.5px" href="/job.html?id=${encodeURIComponent(job.id)}">Xem tin ↗</a>` : ''}
        </div>
      </article>
    `).join('') || '<p class="s2-muted">Chưa có lịch sử tin tuyển dụng.</p>';
  }
}

async function loadReports() {
  const { reports } = await api('/api/moderation/reports');
  $('#reports').innerHTML = reports.length ? reports.map(report => `<article class="s2-job-row" data-report="${esc(report.id)}"><div><h3>${esc(report.job?.title || 'Tin đã gỡ')}</h3><p>${esc(report.reason)}</p><p class="s2-meta">${new Date(report.createdAt).toLocaleString('vi-VN')}</p><div class="s2-actions"><button class="s2-button s2-secondary" type="button" data-report-action="dismiss">Bỏ qua</button><button class="s2-button" type="button" data-report-action="remove_job">Gỡ tin</button></div></div></article>`).join('') : '<p class="s2-muted">Không có báo cáo đang chờ.</p>';
}

async function loadUsers(query = '') {
  const { users } = await api(`/api/admin/users?q=${encodeURIComponent(query)}`);
  $('#users').innerHTML = users.length ? users.map(account => `<article class="s2-user-row" data-user="${esc(account.id)}"><div><strong>${esc(account.name)}</strong><p>${esc(account.email)} · ${esc(account.role)} · ${account.verified ? 'Đã xác minh' : 'Chưa xác minh'} · ${account.locked ? 'Đang khóa' : 'Đang hoạt động'}</p><small>${account.recentAudit.map(event => esc(event.action)).join(' · ')}</small></div><div class="s2-actions"><select aria-label="Vai trò" data-role><option value="student" ${account.role === 'student' ? 'selected' : ''}>Sinh viên</option><option value="employer" ${account.role === 'employer' ? 'selected' : ''}>Nhà tuyển dụng</option><option value="admin" ${account.role === 'admin' ? 'selected' : ''}>Admin</option></select><button class="s2-button s2-secondary" type="button" data-user-action="role">Lưu vai trò</button><button class="s2-button s2-secondary" type="button" data-user-action="${account.locked ? 'unlock' : 'lock'}">${account.locked ? 'Mở khóa' : 'Khóa'}</button><button class="s2-button s2-secondary" type="button" data-user-action="reset">Đặt lại mật khẩu</button></div></article>`).join('') : '<p class="s2-muted">Không tìm thấy tài khoản.</p>';
}

async function loadAll(preserveNotice = false) {
  try {
    await Promise.all([loadMetrics(), loadCompanies(), loadJobs(), loadReports(), loadUsers()]);
    if (!preserveNotice) $('#notice').innerHTML = '';
  } catch (error) {
    message(`${error.message} Tài khoản cần vai trò admin.`, true);
  }
}

$('#reload').addEventListener('click', () => loadAll(false).then(() => message('Đã làm mới dữ liệu kiểm duyệt.')));
$('#user-search').addEventListener('submit', event => {
  event.preventDefault();
  loadUsers(new FormData(event.currentTarget).get('q')).catch(error => message(error.message, true));
});

document.addEventListener('click', async event => {
  const companyButton = event.target.closest('[data-company-action]');
  const jobButton = event.target.closest('[data-job-action]');
  const reportButton = event.target.closest('[data-report-action]');
  const userButton = event.target.closest('[data-user-action]');
  try {
    if (companyButton) {
      const card = companyButton.closest('[data-company]');
      const rawAction = companyButton.dataset.companyAction;
      const action = rawAction === 'approve_manual' ? 'approve' : rawAction;
      const manualOverride = rawAction === 'approve_manual';
      await api('/api/moderation/companies', {
        method: 'POST',
        body: JSON.stringify({ companyId: card.dataset.company, action, manualOverride, note: card.querySelector('[name="note"]')?.value || '' })
      });
      await Promise.all([loadCompanies(), loadJobs(), loadMetrics()]);
      message(action === 'approve' ? 'Đã xác minh doanh nghiệp thành công!' : 'Đã cập nhật trạng thái xác minh doanh nghiệp.');
    }
    if (jobButton) {
      const card = jobButton.closest('[data-job]');
      const rawAction = jobButton.dataset.jobAction;
      const note = card.querySelector('[name="note"]')?.value || '';
      if (rawAction === 'verify_and_approve' && card.dataset.companyId) {
        await api('/api/moderation/companies', {
          method: 'POST',
          body: JSON.stringify({ companyId: card.dataset.companyId, action: 'approve', manualOverride: true, note: '' })
        });
      }
      const action = rawAction === 'verify_and_approve' ? 'approve' : rawAction;
      await api(`/api/moderation/jobs/${encodeURIComponent(card.dataset.job)}`, {
        method: 'POST',
        body: JSON.stringify({ action, note })
      });
      await Promise.all([loadJobs(), loadCompanies(), loadMetrics()]);
      message(action === 'approve' ? 'Đã duyệt tin tuyển dụng! Tin đã hiển thị công khai trên bảng việc làm.' : 'Đã cập nhật kết quả kiểm duyệt và gửi thông báo cho nhà tuyển dụng.');
    }
    if (reportButton) {
      const card = reportButton.closest('[data-report]');
      await api(`/api/moderation/reports/${encodeURIComponent(card.dataset.report)}`, {
        method: 'POST',
        body: JSON.stringify({ action: reportButton.dataset.reportAction })
      });
      await Promise.all([loadReports(), loadJobs(), loadMetrics()]);
      message('Đã xử lý báo cáo tin tuyển dụng.');
    }
    if (userButton) {
      const card = userButton.closest('[data-user]');
      const role = card.querySelector('[data-role]').value;
      const action = userButton.dataset.userAction;
      if (action === 'reset') {
        const result = await api(`/api/admin/users/${encodeURIComponent(card.dataset.user)}/reset-password`, { method: 'POST', body: '{}' });
        message(result.devResetUrl ? `Liên kết đặt lại mật khẩu (dev): ${result.devResetUrl}` : result.message);
      } else {
        const body = action === 'role' ? { role } : { locked: action === 'lock' };
        await api(`/api/admin/users/${encodeURIComponent(card.dataset.user)}`, { method: 'PATCH', body: JSON.stringify(body) });
        await Promise.all([loadUsers(new FormData($('#user-search')).get('q')), loadMetrics()]);
        message('Đã cập nhật tài khoản người dùng.');
      }
    }
  } catch (error) {
    message(error.message, true);
  }
});

loadAll();
