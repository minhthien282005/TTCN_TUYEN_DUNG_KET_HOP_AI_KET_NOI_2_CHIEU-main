const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const slugify = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const searchForm = $('#search-form');
const advancedFields = new Set(['skill', 'salaryMin', 'salaryMax', 'level', 'experience', 'workMode', 'companySize', 'postedWithin', 'language']);
let page = 1;
let pages = 1;
let activeRequest = 0;

const appliedLabels = {
  submitted: 'Đã ứng tuyển',
  viewed: 'Đã nộp · NTD đã xem',
  screening: 'Đã nộp · Đang sàng lọc',
  interview: 'Đã nộp · Phỏng vấn',
  offered: 'Đã nhận Offer',
  hired: 'Đã trúng tuyển',
  rejected: 'Đã ứng tuyển'
};

function readUrlState() {
  const params = new URLSearchParams(location.search);
  for (const field of searchForm.elements) {
    if (!field.name || !params.has(field.name)) continue;
    field.value = params.get(field.name);
  }
  page = Math.max(1, Number(params.get('page')) || 1);
  if ([...advancedFields].some(key => params.has(key))) $('.s2-advanced').open = true;
}

function makeSearchParams() {
  const params = new URLSearchParams();
  for (const [key, value] of new FormData(searchForm)) if (String(value).trim()) params.set(key, String(value).trim());
  params.set('page', String(page));
  return params;
}

function updateUrl(mode, params) {
  if (mode === 'none') return;
  const query = params.toString();
  const next = `${location.pathname}${query ? `?${query}` : ''}`;
  if (next === `${location.pathname}${location.search}`) return;
  history[mode === 'push' ? 'pushState' : 'replaceState']({ ketnoiSearch: true }, '', next);
}

function setBusy(busy) {
  $('#job-results').setAttribute('aria-busy', String(busy));
  const button = searchForm.querySelector('button[type="submit"],button:not([type])');
  if (button) { button.disabled = busy; button.setAttribute('aria-busy', String(busy)); }
  if (busy) $('#results-notice').textContent = 'Đang cập nhật kết quả…';
}

function renderJobCard(job) {
  const skills = (job.skills || []).slice(0, 4).map(item => {
    const label = typeof item === 'string' ? item : item.skill || item.name || '';
    return label ? `<span class="s2-job-chip">${escapeHtml(label)}</span>` : '';
  }).filter(Boolean).join('');
  const publishedAt = job.publishedAt && Number.isFinite(Date.parse(job.publishedAt)) ? new Date(job.publishedAt) : null;
  const salary = job.salaryMin || job.salaryMax
    ? `${job.salaryMin ? Number(job.salaryMin).toLocaleString('vi-VN') : 'Thỏa thuận'} – ${job.salaryMax ? Number(job.salaryMax).toLocaleString('vi-VN') : 'Thỏa thuận'} VNĐ/tháng`
    : 'Mức lương thỏa thuận';
  const href = `/jobs/${slugify(job.title)}--${encodeURIComponent(job.id)}`;
  const companyLink = job.companyId ? `<a href="/company.html?id=${encodeURIComponent(job.companyId)}" style="color:inherit;font-weight:600;text-decoration:underline">${escapeHtml(job.company)}</a>` : escapeHtml(job.company);
  const appliedText = job.appliedStatus ? (appliedLabels[job.appliedStatus] || 'Đã ứng tuyển') : '';
  const isSaved = Boolean(job.isSaved);

  return `<article class="s2-public-card s2-job-card${job.appliedStatus ? ' is-applied-card' : ''}">
    <div class="s2-job-card-content">
      <div class="s2-job-card-top">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <span class="s2-job-verified"><span aria-hidden="true">✓</span> Tin đã xác minh</span>
          ${appliedText ? `<span class="s2-applied-pill">✓ ${escapeHtml(appliedText)}</span>` : ''}
        </div>
        <time class="s2-job-date" datetime="${publishedAt ? publishedAt.toISOString() : ''}">${publishedAt ? `Đăng ${publishedAt.toLocaleDateString('vi-VN')}` : 'Cơ hội mới'}</time>
      </div>
      <h3><a href="${escapeHtml(href)}">${escapeHtml(job.title)}</a></h3>
      <p class="s2-meta s2-job-company">${companyLink} <span aria-hidden="true">·</span> ${escapeHtml(job.industry)} <span aria-hidden="true">·</span> ${escapeHtml(job.location)}</p>
      <p class="s2-description">${escapeHtml(job.description.slice(0, 260))}${job.description.length > 260 ? '…' : ''}</p>
      <div class="s2-job-tags"><span class="s2-job-chip s2-job-chip-primary">${escapeHtml(job.type || 'Linh hoạt')}</span><span class="s2-job-chip">${escapeHtml(job.workMode || job.location || 'Linh hoạt')}</span>${skills}</div>
      <p class="s2-salary"><span aria-hidden="true">↗</span> ${escapeHtml(salary)}</p>
      <div class="s2-actions">
        <a class="s2-detail-link" href="${escapeHtml(href)}">${job.appliedStatus ? 'Xem lại tin · Đã nộp' : 'Xem chi tiết'} <span aria-hidden="true">↗</span></a>
        <button class="s2-button s2-secondary s2-save-button${isSaved ? ' is-saved' : ''}" type="button" data-save="${escapeHtml(job.id)}" data-saved="${isSaved ? '1' : '0'}">${isSaved ? '♥ Đã lưu' : 'Lưu tin ♡'}</button>
      </div>
    </div>
  </article>`;
}

async function loadJobs({ historyMode = 'replace' } = {}) {
  const requestId = ++activeRequest;
  const params = makeSearchParams();
  updateUrl(historyMode, params);
  setBusy(true);
  try {
    const response = await fetch(`/api/jobs?${params}`, { credentials: 'same-origin', cache: 'no-store' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Không thể tải danh sách việc làm.');
    if (requestId !== activeRequest) return;
    pages = result.pages;
    if (page > pages && pages > 0) { page = pages; return loadJobs({ historyMode: 'replace' }); }
    $('#result-count').textContent = `${result.total} việc làm phù hợp`;
    $('#job-results').innerHTML = result.jobs.length ? result.jobs.map(renderJobCard).join('') : '<div class="s2-job-empty"><span aria-hidden="true">⌕</span><h3>Chưa có tin phù hợp</h3><p>Thử thay đổi bộ lọc, xóa điều kiện tìm kiếm hoặc bấm "🔔 Báo khi có việc mới" để nhận thông báo tự động khi có tin mới.</p></div>';
    $('#pagination').innerHTML = pages > 1 ? Array.from({ length: pages }, (_, index) => index + 1).map(value => `<button type="button" data-page="${value}" ${value === page ? 'aria-current="page"' : ''}>${value}</button>`).join('') : '';
    $('#results-notice').textContent = '';
  } catch (error) {
    if (requestId !== activeRequest) return;
    $('#results-notice').innerHTML = `<p class="s2-notice error">${escapeHtml(error.message)} <button type="button" id="retry-search">Thử lại</button></p>`;
  } finally {
    if (requestId === activeRequest) setBusy(false);
  }
}

searchForm.addEventListener('submit', event => { event.preventDefault(); page = 1; loadJobs({ historyMode: 'push' }); });
$('#clear-search').addEventListener('click', () => { searchForm.reset(); $('.s2-advanced').open = false; page = 1; loadJobs({ historyMode: 'push' }); });

$('#save-job-alert')?.addEventListener('click', async event => {
  const btn = event.currentTarget;
  const fd = Object.fromEntries(new FormData(searchForm));
  if (!fd.q?.trim() && !fd.location?.trim() && !fd.type?.trim() && !fd.industry?.trim() && !fd.skill?.trim() && !fd.workMode?.trim() && !fd.salaryMin?.trim()) {
    $('#results-notice').innerHTML = '<p class="s2-notice error">Hãy nhập ít nhất 1 tiêu chí ở ô tìm kiếm (Từ khóa, Địa điểm, Loại công việc, Lĩnh vực, Kỹ năng hoặc Lương tối thiểu) rồi bấm "🔔 Báo khi có việc mới".</p>';
    searchForm.elements.namedItem('q')?.focus();
    return;
  }
  btn.disabled = true;
  try {
    const response = await fetch('/api/student/job-alerts', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fd)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || 'Không lưu được thông báo việc làm.');
      error.status = response.status;
      throw error;
    }
    $('#results-notice').innerHTML = `<p class="s2-notice ok">${data.existed ? 'Bộ lọc này đã được lưu từ trước.' : `🔔 Đã lưu bộ lọc "${escapeHtml(data.alert?.name || 'Việc mới')}"!`} Khi có tin mới được duyệt khớp tiêu chí, hệ thống sẽ báo ngay trên chuông thông báo. <a href="/my-jobs.html?tab=alerts" style="font-weight:700">Quản lý bộ lọc đã lưu →</a></p>`;
  } catch (error) {
    if (error.status === 401) {
      $('#results-notice').innerHTML = `<p class="s2-notice error">Đăng nhập tài khoản sinh viên để nhận thông báo việc mới tự động. <a class="s2-button s2-secondary" href="/?${new URLSearchParams({ open: 'login', next: `${location.pathname}${location.search}` })}">Đăng nhập</a></p>`;
    } else {
      $('#results-notice').innerHTML = `<p class="s2-notice error">${escapeHtml(error.message)}</p>`;
    }
  } finally {
    btn.disabled = false;
  }
});

$('#pagination').addEventListener('click', event => {
  const button = event.target.closest('[data-page]');
  if (button) { page = Number(button.dataset.page); loadJobs({ historyMode: 'push' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
});

$('#job-results').addEventListener('click', async event => {
  const button = event.target.closest('[data-save]');
  if (!button) return;
  const currentlySaved = button.dataset.saved === '1';
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  try {
    if (currentlySaved) {
      const response = await fetch(`/api/student/saved-jobs/${encodeURIComponent(button.dataset.save)}`, { method: 'DELETE', credentials: 'same-origin' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { const error = new Error(data.error || 'Không thể bỏ lưu.'); error.status = response.status; throw error; }
      button.dataset.saved = '0';
      button.textContent = 'Lưu tin ♡';
      button.classList.remove('is-saved');
      $('#results-notice').innerHTML = '<p class="s2-notice ok">Đã bỏ lưu tin tuyển dụng.</p>';
    } else {
      const response = await fetch('/api/student/saved-jobs', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: button.dataset.save })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { const error = new Error(data.error || 'Không thể lưu tin.'); error.status = response.status; throw error; }
      button.dataset.saved = '1';
      button.textContent = '♥ Đã lưu';
      button.classList.add('is-saved');
      $('#results-notice').innerHTML = '<p class="s2-notice ok">Đã lưu tin. Mở mục <a href="/my-jobs.html">Việc đã lưu &amp; lịch sử</a> để xem lại.</p>';
    }
  } catch (error) {
    if (error.status === 401) $('#results-notice').innerHTML = `<p class="s2-notice error">Đăng nhập bằng tài khoản sinh viên để lưu tin. <a class="s2-button s2-secondary" href="/?${new URLSearchParams({ open: 'login', next: `${location.pathname}${location.search}` })}">Đăng nhập</a></p>`;
    else if (error.status === 403) $('#results-notice').innerHTML = '<p class="s2-notice error">Tính năng lưu tin dành cho tài khoản sinh viên.</p>';
    else $('#results-notice').innerHTML = `<p class="s2-notice error">${escapeHtml(error.message)}</p>`;
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
});
$('#results-notice').addEventListener('click', event => { if (event.target.id === 'retry-search') loadJobs({ historyMode: 'none' }); });
window.addEventListener('popstate', () => { readUrlState(); loadJobs({ historyMode: 'none' }); });
readUrlState();
loadJobs();
