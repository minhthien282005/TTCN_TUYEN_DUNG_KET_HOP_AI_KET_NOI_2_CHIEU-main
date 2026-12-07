const $ = (selector, root = document) => root.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

async function api(path, options = {}) {
  const response = await fetch(path, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Có lỗi xảy ra.');
  return data;
}

function isoDatePlusDays(days) {
  const d = new Date(Date.now() + days * 86_400_000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function configureExpiryInput() {
  const input = $('#job-form')?.elements?.namedItem('expiresAt');
  if (!input) return;
  input.min = isoDatePlusDays(0);
  input.max = isoDatePlusDays(90);
  if (!input.value) input.value = isoDatePlusDays(30);
}

function notice(message, error = false, { scrollToForm = false } = {}) {
  const html = message ? `<p class="s2-notice ${error ? 'error' : 'ok'}">${escapeHtml(message)}</p>` : '';
  if ($('#notice')) $('#notice').innerHTML = html;
  if ($('#job-form-notice')) $('#job-form-notice').innerHTML = html;
  if (scrollToForm && $('#job-form-notice')) {
    $('#job-form-notice').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function fill(form, data) {
  for (const [key, value] of Object.entries(data || {})) {
    const field = form.elements.namedItem(key);
    if (field) field.value = value ?? '';
  }
}

function parseSkillsInput(raw) {
  const text = String(raw || '').trim();
  if (!text) return [];
  const rawLines = text.includes('|') || text.includes('\n')
    ? text.split('\n')
    : text.split(',');
  const parsed = rawLines.map(line => {
    const parts = line.split('|').map(v => v.trim());
    const skill = parts[0];
    if (!skill) return null;
    const rawImp = (parts[1] || 'required').toLowerCase();
    const importance = (rawImp === 'preferred' || rawImp.includes('uu tien') || rawImp.includes('ưu tiên')) ? 'preferred' : 'required';
    const weight = Math.max(1, Math.min(100, Number(parts[2]) || 20));
    return { skill, importance, weight };
  }).filter(Boolean);
  if (parsed.length && !parsed.some(item => item.importance === 'required')) {
    parsed[0].importance = 'required';
  }
  return parsed;
}

function updateWeightSummary() {
  const form = $('#job-form');
  const label = $('#weight-total-label');
  if (!form || !label) return 100;
  const keys = ['weightSkills', 'weightEducation', 'weightExperience', 'weightLanguages', 'weightProjects'];
  const total = keys.reduce((sum, key) => sum + (Number(form.elements.namedItem(key)?.value) || 0), 0);
  label.textContent = total === 100
    ? 'Tổng trọng số: 100% (hợp lệ)'
    : `Tổng trọng số hiện tại: ${total}% (cần đúng 100%)`;
  label.classList.toggle('s2-weight-invalid', total !== 100);
  return total;
}

function updateDescCounter() {
  const desc = $('#job-form')?.elements?.namedItem('description');
  const hint = $('#desc-counter');
  if (!desc || !hint) return;
  const len = desc.value.trim().length;
  hint.textContent = len >= 30 ? `(${len} ký tự · hợp lệ)` : `(${len}/30 ký tự tối thiểu)`;
  hint.classList.toggle('s2-weight-invalid', len > 0 && len < 30);
}

const labels = {
  draft: 'Bản nháp',
  pending_review: 'Chờ Admin duyệt',
  published: 'Đang hiển thị',
  paused: 'Tạm dừng',
  expired: 'Hết hạn',
  closed: 'Đã đóng',
  rejected: 'Bị từ chối · cần sửa',
  needs_changes: 'Admin yêu cầu bổ sung',
  archived: 'Đã lưu trữ'
};

let knownJobs = new Map();
let currentCompany = null;
let lastHighlightedJobId = null;

function renderCompanyStatus(company) {
  currentCompany = company || null;
  const box = $('#company-status');
  const publishBtn = $('#submit-publish-btn');
  if (!box) return;

  if (!company) {
    if (publishBtn) publishBtn.textContent = 'Lưu nháp (cần tạo hồ sơ công ty trước khi gửi duyệt)';
    box.innerHTML = `
      <div class="s2-notice error s2-company-setup-card">
        <strong>Bước bắt buộc trước khi đăng tuyển công khai: Tạo hồ sơ doanh nghiệp</strong>
        <p style="margin:6px 0 12px">Tài khoản nhà tuyển dụng mới chưa có thông tin công ty. Điền nhanh bên dưới (hoặc mở <a href="/employer-profile.html">Hồ sơ doanh nghiệp ↗</a>) để gửi Admin xác minh.</p>
        <form id="quick-company-form" class="s2-quick-company-grid">
          <input name="name" required minlength="2" maxlength="120" placeholder="Tên doanh nghiệp * (VD: Công ty TNHH ABC)">
          <input name="industry" maxlength="120" placeholder="Lĩnh vực (VD: Công nghệ thông tin)">
          <input name="location" maxlength="100" placeholder="Địa điểm (VD: Hà Nội)">
          <button class="s2-button" type="submit">Lưu &amp; gửi yêu cầu xác minh</button>
        </form>
      </div>`;
    return;
  }

  const status = company.verificationStatus || 'unverified';
  if (status === 'verified') {
    if (publishBtn) publishBtn.textContent = 'Đăng tuyển · gửi kiểm duyệt';
    box.innerHTML = `<div class="s2-notice ok">Doanh nghiệp <strong>${escapeHtml(company.name)}</strong> đã được xác minh. Tin đăng mới sẽ chuyển thẳng vào hàng đợi <strong>Chờ Admin duyệt</strong>. <a href="/employer-profile.html">Hồ sơ doanh nghiệp ↗</a></div>`;
    return;
  }

  if (publishBtn) publishBtn.textContent = 'Lưu bản nháp (chờ xác minh doanh nghiệp)';
  const statusMsg = {
    pending_review: `Doanh nghiệp "${company.name}" đang chờ Admin xác minh. Trong lúc chờ, tin bạn tạo sẽ được lưu an toàn ở mục Bản nháp; ngay khi Admin xác minh doanh nghiệp, bạn có thể bấm "Gửi kiểm duyệt" chỉ với 1 cú nhấp.`,
    needs_more: `Hồ sơ doanh nghiệp "${company.name}" cần bổ sung thông tin${company.verificationNote ? ` (${company.verificationNote})` : ''}.`,
    rejected: `Hồ sơ doanh nghiệp "${company.name}" chưa được duyệt${company.verificationNote ? ` (${company.verificationNote})` : ''}.`,
    unverified: `Doanh nghiệp "${company.name}" chưa gửi yêu cầu xác minh nên chưa thể đăng tin công khai (bạn vẫn lưu nháp bình thường).`
  }[status] || `Doanh nghiệp "${company.name}" chưa được xác minh.`;

  box.innerHTML = `
    <div class="s2-notice error">
      <div>${escapeHtml(statusMsg)}</div>
      <div class="s2-actions" style="margin-top:10px;flex-wrap:wrap">
        ${status !== 'pending_review' ? '<button class="s2-button" type="button" id="request-company-verify-btn">Gửi yêu cầu Admin xác minh doanh nghiệp ngay</button>' : ''}
        <a class="s2-button s2-secondary" style="text-decoration:none" href="/employer-profile.html">Mở hồ sơ &amp; giấy phép ↗</a>
      </div>
    </div>`;
}

async function loadJobs() {
  const { jobs, company } = await api('/api/employer/jobs');
  renderCompanyStatus(company);
  knownJobs = new Map(jobs.map(job => [job.id, job]));
  if ($('#my-jobs-heading')) $('#my-jobs-heading').textContent = `Tin tuyển dụng của tôi (${jobs.length})`;
  const canSubmitReview = company?.verificationStatus === 'verified';
  $('#my-jobs').innerHTML = jobs.length ? jobs.map(job => {
    const highlight = job.id === lastHighlightedJobId ? ' s2-job-highlight' : '';
    return `<article class="s2-job-row${highlight}" id="job-row-${escapeHtml(job.id)}">
      <div>
        <h3>${escapeHtml(job.title)}</h3>
        <p>${escapeHtml(job.location || 'Chưa ghi địa điểm')} · ${escapeHtml(job.type)} · ${escapeHtml(job.workMode)} · Hạn ${job.expiresAt ? new Date(job.expiresAt).toLocaleDateString('vi-VN') : 'chưa đặt'}</p>
        ${job.moderationNote ? `<p class="s2-note">Ghi chú từ Admin: ${escapeHtml(job.moderationNote)}</p>` : ''}
        ${job.status === 'pending_review' ? '<p class="s2-pending-hint">Tin đã nằm trong hàng đợi kiểm duyệt của Admin (/moderation.html và /admin.html).</p>' : ''}
        <p>Cập nhật ${job.updatedAt ? new Date(job.updatedAt).toLocaleString('vi-VN') : ''}</p>
        <div class="s2-actions" style="flex-wrap:wrap">
          ${job.status === 'published' ? `<a class="s2-button" style="text-decoration:none" href="/job.html?id=${encodeURIComponent(job.id)}">Xem tin công khai ↗</a>` : ''}
          ${['draft', 'needs_changes', 'rejected'].includes(job.status) && canSubmitReview ? `<button class="s2-button" type="button" data-submit-review="${escapeHtml(job.id)}">Gửi kiểm duyệt ngay</button>` : ''}
          <button class="s2-button s2-secondary" type="button" data-edit="${escapeHtml(job.id)}">Chỉnh sửa${job.status === 'draft' ? '' : ' / gửi duyệt lại'}</button>
          <button class="s2-button s2-secondary" type="button" data-clone="${escapeHtml(job.id)}">Nhân bản</button>
          ${job.status === 'published' ? `<button class="s2-button s2-secondary" type="button" data-pause="${escapeHtml(job.id)}">Tạm dừng</button>` : ''}
          ${job.status === 'paused' ? `<button class="s2-button" type="button" data-resume="${escapeHtml(job.id)}">Mở lại tin</button>` : ''}
          ${['paused', 'expired', 'closed'].includes(job.status) ? `<button class="s2-button s2-secondary" type="button" data-renew="${escapeHtml(job.id)}">Gia hạn</button>` : ''}
          ${!['closed', 'archived'].includes(job.status) ? `<button class="s2-button s2-secondary" type="button" data-close="${escapeHtml(job.id)}">Đóng tin</button>` : ''}
        </div>
      </div>
      <span class="s2-status ${escapeHtml(job.status)}">${labels[job.status] || escapeHtml(job.status)}</span>
    </article>`;
  }).join('') : '<p class="s2-muted">Chưa có tin tuyển dụng. Tạo tin đầu tiên ở biểu mẫu phía trên.</p>';
}

async function init() {
  configureExpiryInput();
  updateWeightSummary();
  updateDescCounter();
  const { user } = await api('/api/me');
  if (!user) { notice('Hãy đăng nhập bằng tài khoản nhà tuyển dụng để đăng tin.', true); return; }
  if (user.role !== 'employer') { notice('Tài khoản hiện tại không có quyền nhà tuyển dụng.', true); return; }
  api('/api/sprint5/status').then(st => {
    const wrap = $('#employer-ai-consent-wrap');
    const cb = $('#employer-ai-consent');
    if (wrap && cb && st.generativeAvailable) {
      wrap.hidden = false;
      cb.checked = st.externalAiRevoked ? false : true;
    }
  }).catch(() => {});
  await loadJobs();
}

$('#employer-ai-consent')?.addEventListener('change', async event => {
  const cb = event.currentTarget;
  cb.disabled = true;
  try {
    await api('/api/sprint5/consent', { method: 'POST', body: JSON.stringify({ granted: cb.checked }) });
  } catch (err) {
    cb.checked = !cb.checked;
    notice(err.message, true);
  } finally {
    cb.disabled = false;
  }
});

$('#job-form')?.addEventListener('input', event => {
  if (event.target?.name?.startsWith('weight')) updateWeightSummary();
  if (event.target?.name === 'description') updateDescCounter();
});

$('#balance-weights')?.addEventListener('click', () => {
  const form = $('#job-form');
  if (!form) return;
  fill(form, { weightSkills: 60, weightEducation: 15, weightExperience: 15, weightLanguages: 5, weightProjects: 5 });
  updateWeightSummary();
});

$('#ai-autofill-jd')?.addEventListener('click', async event => {
  const btn = event.currentTarget;
  const form = $('#job-form');
  if (!form) return;
  let title = form.elements.namedItem('title')?.value?.trim() || '';
  if (title.length < 2) {
    const promptRes = window.ketnoiDialog
      ? await window.ketnoiDialog({
          title: 'AI tự sinh tin tuyển dụng',
          description: 'Nhập chức danh vị trí cần tuyển (VD: Công nhân đào mỏ, Kế toán tổng hợp, Đầu bếp, Thực tập sinh Backend…)',
          submitLabel: 'Tạo nội dung JD',
          fields: [{ name: 'title', label: 'Chức danh công việc *', required: true, minLength: 2, maxLength: 120, placeholder: 'Ví dụ: Công nhân đào mỏ / Kỹ sư khai khoáng' }]
        })
      : { title: prompt('Nhập chức danh vị trí cần tuyển:') };
    if (!promptRes?.title) return;
    title = promptRes.title.trim();
    form.elements.namedItem('title').value = title;
  }
  btn.disabled = true;
  const origText = btn.textContent;
  btn.textContent = 'Đang tạo JD…';
  try {
    const externalConsent = $('#employer-ai-consent-wrap')?.hidden ? true : Boolean($('#employer-ai-consent')?.checked);
    const res = await api('/api/sprint5/assist', {
      method: 'POST',
      body: JSON.stringify({
        task: 'jd_autofill',
        title,
        industry: '',
        level: '',
        type: form.elements.namedItem('type')?.value || '',
        location: form.elements.namedItem('location')?.value || '',
        externalConsent
      })
    });
    const s = res.structured || {};
    for (const key of ['industry', 'level', 'experience', 'target', 'description', 'requirements', 'benefits', 'recruitmentProcess', 'skillCriteria']) {
      const el = form.elements.namedItem(key);
      if (el && s[key]) el.value = s[key];
    }
    configureExpiryInput();
    updateDescCounter();
    updateWeightSummary();
    const reviewBox = $('#ai-jd-review');
    if (reviewBox) {
      reviewBox.hidden = false;
      const modeLabel = res.mode === 'generative' ? 'Mô hình AI tạo sinh (LLM)' : 'AI chuyên ngành nội bộ';
      reviewBox.textContent = `✨ [${modeLabel}] Đã tự động sinh lĩnh vực (${s.industry || ''}), mô tả, yêu cầu, kỹ năng và quy trình tuyển dụng cho vị trí "${title}". Hãy rà soát lại cho sát thực tế doanh nghiệp trước khi gửi duyệt.`;
    }
  } catch (error) {
    notice(error.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = origText;
  }
});

$('#ai-check-jd')?.addEventListener('click', async event => {
  const btn = event.currentTarget;
  const form = $('#job-form');
  if (!form) return;
  const fd = Object.fromEntries(new FormData(form));
  const combined = [fd.description, fd.requirements, fd.benefits, fd.recruitmentProcess].filter(Boolean).join('\n');
  if (combined.trim().length < 15) {
    notice('Hãy nhập mô tả công việc (hoặc bấm "AI tự sinh JD & kỹ năng") trước khi rà soát.', true);
    return;
  }
  btn.disabled = true;
  try {
    const res = await api('/api/sprint5/assist', {
      method: 'POST',
      body: JSON.stringify({
        task: 'jd_check',
        title: fd.title || '',
        level: fd.level || '',
        salaryText: fd.salaryMin || fd.salaryMax ? `${fd.salaryMin || ''}-${fd.salaryMax || ''}` : '',
        content: combined
      })
    });
    const reviewBox = $('#ai-jd-review');
    if (reviewBox) {
      reviewBox.hidden = false;
      reviewBox.textContent = res.suggestion || 'Đã hoàn tất rà soát JD.';
      reviewBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  } catch (error) {
    notice(error.message, true);
  } finally {
    btn.disabled = false;
  }
});

$('#company-status')?.addEventListener('submit', async event => {
  if (event.target.id !== 'quick-company-form') return;
  event.preventDefault();
  const fd = new FormData(event.target);
  const payload = Object.fromEntries(fd);
  try {
    await api('/api/employer/company', { method: 'PUT', body: JSON.stringify({ company: payload }) });
    await api('/api/employer/company/request-verification', { method: 'POST', body: '{}' });
    await loadJobs();
    notice('Đã tạo hồ sơ doanh nghiệp và gửi yêu cầu xác minh tới Admin! Admin có thể xác minh doanh nghiệp tại trang Quản trị.', false, { scrollToForm: false });
  } catch (error) {
    notice(error.message, true);
  }
});

$('#company-status')?.addEventListener('click', async event => {
  const btn = event.target.closest('#request-company-verify-btn');
  if (!btn) return;
  btn.disabled = true;
  try {
    await api('/api/employer/company/request-verification', { method: 'POST', body: '{}' });
    await loadJobs();
    notice('Đã gửi yêu cầu xác minh doanh nghiệp tới Admin.');
  } catch (error) {
    notice(error.message, true);
  } finally {
    btn.disabled = false;
  }
});

$('#job-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = event.submitter || $('#submit-publish-btn');
  if (!currentCompany) {
    notice('Bạn cần tạo Hồ sơ doanh nghiệp ở khung phía trên trước khi lưu hoặc đăng tin tuyển dụng.', true, { scrollToForm: true });
    $('#company-status')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const weightSum = updateWeightSummary();
  if (weightSum !== 100) {
    notice(`Tổng trọng số tiêu chí hiện là ${weightSum}% — vui lòng điều chỉnh về đúng 100% (hoặc bấm "Đặt lại mặc định 100%").`, true, { scrollToForm: true });
    return;
  }

  const source = Object.fromEntries(new FormData(form));
  if (String(source.title || '').trim().length < 4) {
    notice('Chức danh công việc cần có ít nhất 4 ký tự.', true, { scrollToForm: true });
    return;
  }
  if (String(source.description || '').trim().length < 30) {
    notice('Mô tả công việc cần có ít nhất 30 ký tự để ứng viên và AI nắm rõ yêu cầu.', true, { scrollToForm: true });
    return;
  }

  source.skillCriteria = parseSkillsInput(source.skillCriteria);
  source.criteriaWeights = {
    skills: source.weightSkills,
    education: source.weightEducation,
    experience: source.weightExperience,
    languages: source.weightLanguages,
    projects: source.weightProjects
  };

  const wantsDraft = button?.name === 'draft';
  const companyVerified = currentCompany.verificationStatus === 'verified';
  const autoDowngradedToDraft = !wantsDraft && !companyVerified;
  source.status = (wantsDraft || autoDowngradedToDraft) ? 'draft' : 'pending_review';

  if (source.status !== 'draft' && !source.expiresAt) {
    source.expiresAt = isoDatePlusDays(30);
  }

  button.disabled = true;
  const editingId = form.dataset.editing;
  try {
    const result = await api(editingId ? `/api/employer/jobs/${encodeURIComponent(editingId)}` : '/api/employer/jobs', {
      method: editingId ? 'PATCH' : 'POST',
      body: JSON.stringify({ job: source })
    });
    lastHighlightedJobId = result.job?.id || null;
    form.reset();
    delete form.dataset.editing;
    configureExpiryInput();
    updateWeightSummary();
    updateDescCounter();
    await loadJobs();
    if (autoDowngradedToDraft) {
      notice('Doanh nghiệp của bạn đang chờ Admin xác minh nên tin đã được lưu thành Bản nháp (không mất dữ liệu). Sau khi Admin xác minh công ty, hãy bấm "Gửi kiểm duyệt ngay" ở danh sách bên dưới!', false, { scrollToForm: true });
    } else if (source.status === 'draft') {
      notice('Đã lưu bản nháp thành công. Bạn có thể bấm "Gửi kiểm duyệt ngay" bất kỳ lúc nào.', false, { scrollToForm: true });
    } else {
      notice(editingId ? 'Đã cập nhật tin và gửi lại vào hàng đợi kiểm duyệt của Admin!' : 'Đã tạo tin và gửi vào hàng đợi kiểm duyệt của Admin thành công! Mở trang Quản trị Admin để duyệt tin.', false, { scrollToForm: true });
    }
  } catch (error) {
    notice(error.message, true, { scrollToForm: true });
  } finally {
    button.disabled = false;
  }
});

$('#reload').addEventListener('click', async () => {
  try { await loadJobs(); notice('Đã làm mới danh sách tin tuyển dụng.'); }
  catch (error) { notice(error.message, true); }
});

$('#my-jobs').addEventListener('click', async event => {
  const edit = event.target.closest('[data-edit]');
  const action = event.target.closest('[data-clone],[data-pause],[data-resume],[data-submit-review],[data-close],[data-renew]');
  if (edit) {
    const job = knownJobs.get(edit.dataset.edit);
    if (!job) return;
    const form = $('#job-form');
    fill(form, {
      ...job,
      expiresAt: job.expiresAt ? job.expiresAt.slice(0, 10) : isoDatePlusDays(30),
      skillCriteria: (job.skillCriteria || job.skills || []).map(item => `${item.skill || item} | ${item.importance || 'required'} | ${item.weight || 1}`).join('\n'),
      weightSkills: job.criteriaWeights?.skills ?? 60,
      weightEducation: job.criteriaWeights?.education ?? 15,
      weightExperience: job.criteriaWeights?.experience ?? 15,
      weightLanguages: job.criteriaWeights?.languages ?? 5,
      weightProjects: job.criteriaWeights?.projects ?? 5
    });
    form.dataset.editing = job.id;
    updateWeightSummary();
    updateDescCounter();
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    form.elements.namedItem('title').focus();
    notice(`Đang chỉnh sửa tin "${job.title}". Bấm "Đăng tuyển · gửi kiểm duyệt" để gửi Admin duyệt.`);
  }
  if (action) {
    const kind = ['clone', 'pause', 'resume', 'submit-review', 'close', 'renew'].find(key => action.hasAttribute(`data-${key}`));
    const attrKey = kind.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    const id = action.dataset[attrKey];
    try {
      if (kind === 'clone') {
        const res = await api(`/api/employer/jobs/${encodeURIComponent(id)}/clone`, { method: 'POST', body: '{}' });
        lastHighlightedJobId = res.job?.id || null;
        notice('Đã nhân bản tin tuyển dụng thành bản nháp mới.');
      } else if (kind === 'renew') {
        const defaultDate = isoDatePlusDays(30);
        const form = window.ketnoiDialog
          ? await window.ketnoiDialog({
              title: 'Gia hạn tin tuyển dụng',
              description: 'Chọn hạn đăng mới (tối đa 90 ngày tới). Tin sẽ được gửi kiểm duyệt lại.',
              submitLabel: 'Gia hạn & gửi duyệt',
              fields: [{ name: 'expiresAt', label: 'Ngày hết hạn mới *', type: 'date', value: defaultDate, required: true }]
            })
          : { expiresAt: prompt('Nhập ngày hết hạn mới (YYYY-MM-DD):', defaultDate) };
        if (!form?.expiresAt) return;
        await api(`/api/employer/jobs/${encodeURIComponent(id)}/renew`, { method: 'POST', body: JSON.stringify({ expiresAt: form.expiresAt }) });
        lastHighlightedJobId = id;
        notice('Đã gia hạn và gửi tin vào hàng đợi kiểm duyệt của Admin.');
      } else if (kind === 'submit-review') {
        await api(`/api/employer/jobs/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'pending_review' }) });
        lastHighlightedJobId = id;
        notice('Đã gửi tin vào hàng đợi kiểm duyệt của Admin!');
      } else if (kind === 'resume') {
        await api(`/api/employer/jobs/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'published' }) });
        lastHighlightedJobId = id;
        notice('Đã mở lại tin tuyển dụng công khai.');
      } else {
        await api(`/api/employer/jobs/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status: kind === 'pause' ? 'paused' : 'closed' }) });
        lastHighlightedJobId = id;
        notice(kind === 'pause' ? 'Đã tạm dừng hiển thị tin tuyển dụng.' : 'Đã đóng tin tuyển dụng.');
      }
      await loadJobs();
    } catch (error) {
      notice(error.message, true, { scrollToForm: false });
    }
  }
});

init().catch(error => notice(error.message, true));
