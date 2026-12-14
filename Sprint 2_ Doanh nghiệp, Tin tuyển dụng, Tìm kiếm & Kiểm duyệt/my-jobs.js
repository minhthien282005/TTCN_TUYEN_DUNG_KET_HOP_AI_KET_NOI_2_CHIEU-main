const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
async function api(path, options = {}) {
  const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...options });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'Không thể tải dữ liệu.');
  return body;
}
function message(value, error = false) {
  $('#my-notice').innerHTML = value ? `<p class="s2-notice ${error ? 'error' : 'ok'}">${esc(value)}</p>` : '';
}

async function saved() {
  const { savedJobs } = await api('/api/student/saved-jobs');
  $('#my-content').innerHTML = savedJobs.length
    ? savedJobs.map(item => `<article class="s2-public-card"><div><h3><a href="/job.html?id=${encodeURIComponent(item.jobId)}">${esc(item.job.title)}</a></h3><p class="s2-meta">${esc(item.job.company)} · ${esc(item.job.location)} · ${esc(item.job.type)}</p><label>Nhóm<input data-group="${esc(item.jobId)}" value="${esc(item.group)}" maxlength="60" placeholder="Ví dụ: Ưu tiên tuần này"></label><label>Ghi chú<textarea data-note="${esc(item.jobId)}" maxlength="500" rows="2">${esc(item.note)}</textarea></label><div class="s2-actions"><button class="s2-button s2-secondary" data-update="${esc(item.jobId)}">Lưu ghi chú</button><button class="s2-button s2-secondary" data-unsave="${esc(item.jobId)}">Bỏ lưu</button></div></div><span class="s2-meta">Lưu ${new Date(item.savedAt).toLocaleDateString('vi-VN')}</span></article>`).join('')
    : '<div class="s2-panel"><p class="s2-muted">Chưa lưu tin nào.</p><a class="s2-detail-link" href="/jobs.html">Tìm việc ↗</a></div>';
}

async function alerts() {
  const { alerts: items = [] } = await api('/api/student/job-alerts');
  if (!items.length) {
    $('#my-content').innerHTML = '<div class="s2-panel"><p class="s2-muted">Bạn chưa lưu bộ lọc báo việc mới nào. Hãy mở trang Tìm việc, chọn từ khóa/địa điểm/mức lương rồi bấm "🔔 Báo khi có việc mới" để nhận thông báo tự động khi có tin mới được duyệt.</p><a class="s2-detail-link" href="/jobs.html">Mở trang Tìm việc ↗</a></div>';
    return;
  }
  $('#my-content').innerHTML = items.map(item => {
    const qp = new URLSearchParams();
    for (const k of ['q', 'location', 'type', 'industry', 'skill', 'workMode']) if (item[k]) qp.set(k, item[k]);
    if (item.salaryMin) qp.set('salaryMin', String(item.salaryMin));
    const chips = [
      item.q && `Từ khóa: ${item.q}`,
      item.location && `Địa điểm: ${item.location}`,
      item.type && `Loại hình: ${item.type}`,
      item.industry && `Ngành: ${item.industry}`,
      item.skill && `Kỹ năng: ${item.skill}`,
      item.workMode && `Hình thức: ${item.workMode}`,
      item.salaryMin ? `Lương ≥ ${Number(item.salaryMin).toLocaleString('vi-VN')}đ` : ''
    ].filter(Boolean);
    return `<article class="s2-public-card">
      <div>
        <h3>🔔 ${esc(item.name)}</h3>
        <p class="s2-meta">${chips.map(esc).join(' · ')}</p>
        <div class="s2-actions" style="margin-top:10px">
          <a class="s2-button" style="text-decoration:none" href="/jobs.html?${esc(qp.toString())}">Xem việc khớp hiện tại ↗</a>
          <button class="s2-button s2-secondary" type="button" data-delete-alert="${esc(item.id)}">Xóa thông báo</button>
        </div>
      </div>
      <span class="s2-meta">Tạo ${new Date(item.createdAt).toLocaleDateString('vi-VN')}</span>
    </article>`;
  }).join('');
}

async function history() {
  const { history: items } = await api('/api/student/job-history');
  $('#my-content').innerHTML = items.length
    ? items.map(item => `<article class="s2-public-card"><div><h3><a href="/job.html?id=${encodeURIComponent(item.jobId)}">${esc(item.job.title)}</a></h3><p class="s2-meta">${esc(item.job.company)} · ${esc(item.job.location)} · ${esc(item.job.type)}</p></div><span class="s2-meta">${new Date(item.viewedAt).toLocaleString('vi-VN')}</span></article>`).join('')
    : '<div class="s2-panel"><p class="s2-muted">Tin bạn mở sẽ xuất hiện ở đây.</p></div>';
}

async function privacy() {
  const [{ visibility, blockedCompanies }, { companies }] = await Promise.all([api('/api/student/privacy'), api('/api/companies')]);
  const selected = new Set(blockedCompanies.map(item => item.id));
  $('#my-content').innerHTML = `<form id="privacy-form" class="s2-panel"><label>Chế độ hiển thị hồ sơ<select name="visibility"><option value="private" ${visibility === 'private' ? 'selected' : ''}>Ẩn hồ sơ</option><option value="invited" ${visibility === 'invited' ? 'selected' : ''}>Chỉ nhà tuyển dụng được mời</option><option value="public" ${visibility === 'public' ? 'selected' : ''}>Công khai</option></select></label><h2>Chặn doanh nghiệp</h2><p class="s2-muted">Tin tuyển dụng của doanh nghiệp bạn chặn sẽ được ẩn khỏi kết quả tìm việc của bạn. Chế độ hiển thị hồ sơ được lưu để dùng trong luồng khám phá ứng viên.</p><div class="s2-company-checks">${companies.map(company => `<label><input type="checkbox" name="blockedCompanyIds" value="${esc(company.id)}" ${selected.has(company.id) ? 'checked' : ''}> ${esc(company.name)}</label>`).join('') || '<p class="s2-muted">Chưa có doanh nghiệp đã xác minh.</p>'}</div><button class="s2-button">Lưu quyền riêng tư</button></form>`;
}

const urlTab = new URLSearchParams(location.search).get('tab');
let current = ['saved', 'alerts', 'history', 'privacy'].includes(urlTab) ? urlTab : 'saved';

async function show(tab) {
  current = tab;
  document.querySelectorAll('[data-tab]').forEach(button => button.setAttribute('aria-selected', String(button.dataset.tab === tab)));
  try {
    if (tab === 'saved') await saved();
    else if (tab === 'alerts') await alerts();
    else if (tab === 'history') await history();
    else await privacy();
  } catch (error) {
    message(`${error.message} Hãy đăng nhập tài khoản sinh viên.`, true);
    $('#my-content').innerHTML = '<div class="s2-panel"><a class="s2-detail-link" href="/?open=login&amp;next=%2Fmy-jobs.html">Đăng nhập hoặc tạo tài khoản sinh viên ↗</a></div>';
  }
}

document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => show(button.dataset.tab)));
$('#my-content').addEventListener('submit', async event => {
  if (event.target.id !== 'privacy-form') return;
  event.preventDefault();
  const form = new FormData(event.target);
  const blockedCompanyIds = form.getAll('blockedCompanyIds');
  try {
    await api('/api/student/privacy', { method: 'PATCH', body: JSON.stringify({ visibility: form.get('visibility'), blockedCompanyIds }) });
    message('Đã lưu cài đặt quyền riêng tư.');
  } catch (error) { message(error.message, true); }
});
$('#my-content').addEventListener('click', async event => {
  const alertDel = event.target.closest('[data-delete-alert]');
  if (alertDel) {
    try {
      await api(`/api/student/job-alerts/${encodeURIComponent(alertDel.dataset.deleteAlert)}`, { method: 'DELETE' });
      message('Đã xóa bộ lọc thông báo việc mới.');
      await alerts();
    } catch (error) { message(error.message, true); }
    return;
  }
  const button = event.target.closest('[data-update],[data-unsave]');
  if (!button) return;
  const id = button.dataset.update || button.dataset.unsave;
  try {
    if (button.dataset.update) await api('/api/student/saved-jobs', { method: 'POST', body: JSON.stringify({ jobId: id, group: $(`[data-group="${CSS.escape(id)}"]`).value, note: $(`[data-note="${CSS.escape(id)}"]`).value }) });
    else await api(`/api/student/saved-jobs/${encodeURIComponent(id)}`, { method: 'DELETE' });
    message(button.dataset.update ? 'Đã cập nhật ghi chú.' : 'Đã bỏ lưu tin.');
    await saved();
  } catch (error) { message(error.message, true); }
});
show(current);
