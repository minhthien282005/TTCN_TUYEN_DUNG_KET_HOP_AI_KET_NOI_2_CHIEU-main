const modal = document.querySelector('#auth-modal');
const modalContent = document.querySelector('#modal-content');
const toast = document.querySelector('#toast');
let currentUser = null;
let categoryData = { industries: [], schools: [], locations: [], skills: [] };
let authReturnPath = '';
let toastTimer;
let focusBeforeModal = null;

const SESSION_BIND_KEY = 'kn_session_bind';

function bindBrowserSession(user, sessionId) {
  try {
    if (user?.id && sessionId) localStorage.setItem(SESSION_BIND_KEY, `${user.id}:${sessionId}`);
    else localStorage.removeItem(SESSION_BIND_KEY);
  } catch {}
}
function clearBrowserSession() {
  try { localStorage.removeItem(SESSION_BIND_KEY); } catch {}
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Đã có lỗi xảy ra.');
    error.status = response.status;
    error.payload = data;
    throw error;
  }
  return data;
}

function inferredDefaultRole() {
  if (/^\/(employer|employer-profile|ats)\.html/i.test(authReturnPath)) return 'employer';
  return 'student';
}

function postLoginDestination(user, requestedPath) {
  if (!requestedPath) return '';
  const path = new URL(requestedPath, window.location.origin).pathname;
  const publicPages = path === '/' || path === '/index.html' || path === '/jobs.html' || path === '/job.html' || path === '/company.html' || path.startsWith('/jobs/');
  const common = publicPages || ['/matches.html', '/ai-tools.html', '/notifications.html'].includes(path);
  const allowedByRole = {
    student: common || ['/apply.html', '/cv.html', '/applications.html', '/my-jobs.html', '/network.html', '/interviews.html', '/sprint7/interviews.html', '/coach.html', '/sprint8/coach.html', '/privacy.html', '/sprint9/privacy.html', '/recommendations.html', '/sprint10/recommendations.html'].includes(path),
    employer: common || ['/employer.html', '/employer-profile.html', '/ats.html', '/network.html', '/interviews.html', '/sprint7/interviews.html', '/privacy.html', '/sprint9/privacy.html', '/recommendations.html', '/sprint10/recommendations.html'].includes(path),
    admin: publicPages || ['/moderation.html', '/admin.html', '/sprint9/admin.html', '/privacy.html', '/sprint9/privacy.html', '/quality.html', '/sprint10/quality.html', '/notifications.html'].includes(path)
  };
  if (allowedByRole[user?.role]) return requestedPath;
  return ({ student: '/jobs.html', employer: '/employer.html', admin: '/moderation.html' })[user?.role] || '/';
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}
function openModal() {
  if (modal.hidden) focusBeforeModal = document.activeElement;
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  modal.querySelector('.modal-close')?.focus();
}
function closeModal() {
  modal.hidden = true;
  document.body.style.overflow = '';
  focusBeforeModal?.focus?.();
  focusBeforeModal = null;
}
function escapeHtml(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function errorBox(message) {
  return `<div class="form-error" role="alert">${escapeHtml(message)}</div>`;
}
function setContent(html) {
  modalContent.innerHTML = html;
  openModal();
}

function verificationResendForm(email, label = 'Gửi lại liên kết xác minh') {
  return `<form id="resend-verification-form" style="margin-top:10px"><input type="hidden" name="email" value="${escapeHtml(email)}"><button type="submit" class="auth-tab">${escapeHtml(label)}</button></form>`;
}

function loginView(error = '', opts = {}) {
  const emailVal = opts.email || '';
  const needsVerification = Boolean(opts.needsVerification && emailVal);
  const studentDemoNames = ['Nguyễn Minh Anh', 'Trần Gia Bảo', 'Lê Thảo Nhi', 'Phạm Quốc Huy', 'Võ Khánh Linh', 'Đặng Hoàng Nam', 'Bùi Ngọc Mai', 'Ngô Đức Long', 'Phan Hà My', 'Đỗ Tuấn Kiệt', 'Vũ Yến Nhi', 'Đinh Minh Khang', 'Lý Thanh Trúc', 'Nguyễn Nhật Quang', 'Trương Bảo Châu'];
  const employerDemoNames = ['Aurora Tech', 'GreenMetrics', 'Northstar Labs', 'Lumina Studio', 'Mekong AI', 'BlueOak Security', 'Chạm Media', 'Vina Embedded', 'Horizon Consulting', 'JavaWorks', 'Mây Creative', 'Delta Insight', 'Sông Việt Commerce', 'Sunbeam Mobile', 'Lotus Data Lab'];
  setContent(`<h2 id="modal-title">Chào mừng bạn trở lại</h2><p class="modal-intro">Đăng nhập để tiếp tục hành trình tìm kiếm cơ hội phù hợp.</p>
    <label class="demo-login-picker"><span>Tài khoản mẫu · điền nhanh</span><select id="demo-account"><option value="">Chọn tài khoản mẫu</option><optgroup label="Sinh viên">${studentDemoNames.map((name, i) => `<option value="student${String(i + 1).padStart(2, '0')}@example.test">${name}</option>`).join('')}</optgroup><optgroup label="Nhà tuyển dụng">${employerDemoNames.map((name, i) => `<option value="employer${String(i + 1).padStart(2, '0')}@example.test">${name}</option>`).join('')}</optgroup><optgroup label="Quản trị viên"><option value="admin01@example.test">Quản trị viên Ketnoi</option></optgroup></select><small>Tài khoản mẫu dùng chung mật khẩu: KetnoiDemo2026!</small></label>
    <form id="login-form"><label class="field"><span>Email</span><input type="email" name="email" value="${escapeHtml(emailVal)}" autocomplete="email" placeholder="ban@email.com" required maxlength="254"></label>
    <label class="field"><span>Mật khẩu</span><input type="password" name="password" autocomplete="current-password" placeholder="Nhập mật khẩu" required maxlength="128"></label><p class="modal-switch forgot-back"><button type="button" data-view="forgot">Quên mật khẩu?</button></p>
    ${error ? errorBox(error) : ''}<button class="btn btn-primary btn-large modal-submit" type="submit">Đăng nhập <span>↗</span></button></form>
    ${needsVerification ? verificationResendForm(emailVal, '✓ Lấy liên kết xác minh email ngay') : ''}
    <p class="modal-switch">Chưa có tài khoản? <button type="button" data-view="register">Tạo tài khoản</button></p>`);
}

function forgotView(error = '', success = '') {
  setContent(`<h2 id="modal-title">Đặt lại mật khẩu</h2><p class="modal-intro">Nhập email tài khoản. Liên kết đặt lại có hiệu lực trong 15 phút.</p>${success ? `<div class="form-success">${success}</div>` : ''}<form id="forgot-form"><label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required maxlength="254" placeholder="ban@email.com"></label>${error ? errorBox(error) : ''}<button class="btn btn-primary btn-large modal-submit" type="submit">Gửi hướng dẫn <span>↗</span></button></form><p class="modal-switch"><button type="button" data-view="login">Quay lại đăng nhập</button></p>`);
}

function resetView(token, error = '') {
  setContent(`<h2 id="modal-title">Tạo mật khẩu mới</h2><p class="modal-intro">Chọn mật khẩu mới có ít nhất 8 ký tự.</p><form id="reset-form"><input type="hidden" name="token" value="${escapeHtml(token)}"><label class="field"><span>Mật khẩu mới</span><input type="password" name="password" minlength="8" maxlength="128" autocomplete="new-password" required></label>${error ? errorBox(error) : ''}<button class="btn btn-primary btn-large modal-submit" type="submit">Cập nhật mật khẩu <span>↗</span></button></form>`);
}

function registerView(error = '', success = '', initialRole = '', values = {}) {
  const role = values.role === 'employer' || initialRole === 'employer' ? 'employer' : (values.role === 'student' || initialRole === 'student' ? 'student' : inferredDefaultRole());
  const isEmployer = role === 'employer';
  const unverifiedEmail = values.unverifiedEmail || '';
  const industryOptions = categoryData.industries.map(item => `<option value="${escapeHtml(item)}" ${values.companyIndustry === item ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('');
  const locationOptions = categoryData.locations.map(item => `<option value="${escapeHtml(item)}" ${values.companyLocation === item ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('');

  setContent(`<h2 id="modal-title">Bắt đầu kết nối</h2><p class="modal-intro">Tạo tài khoản miễn phí cho Sinh viên hoặc Doanh nghiệp tuyển dụng.</p>
    ${success ? `<div class="form-success">${success}</div>` : ''}
    <form id="register-form">
      <label class="field"><span>Bạn tham gia với vai trò</span>
        <select name="role" id="register-role-select">
          <option value="student" ${!isEmployer ? 'selected' : ''}>Sinh viên / Người tìm việc</option>
          <option value="employer" ${isEmployer ? 'selected' : ''}>Nhà tuyển dụng / Doanh nghiệp</option>
        </select>
      </label>
      <label class="field"><span id="register-name-label">${isEmployer ? 'Họ tên người phụ trách *' : 'Họ và tên *'}</span><input name="name" value="${escapeHtml(values.name || '')}" autocomplete="name" placeholder="${isEmployer ? 'Nguyễn Văn A (HR / Quản lý)' : 'Nguyễn Minh Anh'}" required maxlength="100"></label>
      <div id="register-employer-fields" ${isEmployer ? '' : 'hidden'}>
        <label class="field"><span>Tên doanh nghiệp / tổ chức *</span><input name="companyName" value="${escapeHtml(values.companyName || '')}" ${isEmployer ? 'required minlength="2"' : ''} maxlength="120" placeholder="VD: Công ty TNHH Công nghệ Aurora"></label>
        <div class="profile-form-grid" style="margin-bottom:10px">
          <label class="field"><span>Lĩnh vực hoạt động</span><select name="companyIndustry"><option value="">Chọn hoặc cập nhật sau</option>${industryOptions}</select></label>
          <label class="field"><span>Địa điểm trụ sở</span><select name="companyLocation"><option value="">Chọn địa điểm</option>${locationOptions}</select></label>
        </div>
      </div>
      <label class="field"><span>Email đăng nhập *</span><input type="email" name="email" value="${escapeHtml(values.email || '')}" autocomplete="email" placeholder="ban@email.com" required maxlength="254"></label>
      <label class="field"><span>Mật khẩu *</span><input type="password" name="password" autocomplete="new-password" minlength="8" maxlength="128" placeholder="Tối thiểu 8 ký tự" required></label>
      <label class="check-row"><input type="checkbox" name="consent" ${values.consent ? 'checked' : ''} required><span>Tôi đồng ý cho phép xử lý thông tin để tạo tài khoản và hồ sơ. Tôi có thể yêu cầu xóa tài khoản sau này.</span></label>
      ${error ? errorBox(error) : ''}
      <button class="btn btn-primary btn-large modal-submit" type="submit">${isEmployer ? 'Tạo tài khoản Doanh nghiệp' : 'Tạo tài khoản Sinh viên'} <span>↗</span></button>
    </form>
    ${unverifiedEmail ? verificationResendForm(unverifiedEmail, '✓ Tài khoản chưa xác minh? Lấy liên kết xác minh ngay') : ''}
    <p class="modal-switch">Đã có tài khoản? <button type="button" data-view="login">Đăng nhập</button></p>`);
}

function verifyPendingView({ email = '', role = 'student', verifyToken = '', devVerifyUrl = '', message = '' } = {}) {
  let token = verifyToken;
  if (!token && devVerifyUrl) {
    try { token = new URL(devVerifyUrl, window.location.origin).searchParams.get('verify') || ''; } catch {}
  }
  const roleText = role === 'employer' ? 'Nhà tuyển dụng / Doanh nghiệp' : 'Sinh viên / Người tìm việc';
  setContent(`<h2 id="modal-title">Xác minh tài khoản</h2>
    <div class="form-success">
      <strong>${escapeHtml(message || 'Tài khoản đã được tạo thành công!')}</strong><br>
      Vai trò: <b>${escapeHtml(roleText)}</b> · Email: <b>${escapeHtml(email)}</b>
    </div>
    ${token
      ? `<p class="modal-intro">Hệ thống đang chạy ở chế độ Local/Demo — bấm nút bên dưới để xác minh email và vào thẳng không gian làm việc ngay lập tức:</p>
         <button type="button" class="btn btn-primary btn-large modal-submit" data-instant-verify="${escapeHtml(token)}">✓ Xác minh email &amp; Bắt đầu ngay <span>↗</span></button>`
      : `<p class="modal-intro">Vui lòng mở hộp thư <b>${escapeHtml(email)}</b> và nhấn vào liên kết xác minh (hiệu lực 15 phút) trước khi đăng nhập.</p>`}
    <div class="onboarding-actions" style="margin-top:14px">
      ${email ? verificationResendForm(email, 'Gửi lại liên kết xác minh') : ''}
      <button type="button" class="auth-tab" data-view="login">Chuyển sang Đăng nhập</button>
    </div>`);
}

function employerSetupView(user, error = '', values = {}) {
  const industryOptions = categoryData.industries.map(item => `<option value="${escapeHtml(item)}" ${values.industry === item ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('');
  const locationOptions = categoryData.locations.map(item => `<option value="${escapeHtml(item)}" ${values.location === item ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('');
  setContent(`<h2 id="modal-title">Thiết lập Hồ sơ Doanh nghiệp</h2>
    <p class="modal-intro">Bước duy nhất trước khi đăng tin tuyển dụng: nhập thông tin công ty để gửi Admin xác minh.</p>
    <form id="employer-onboarding-form">
      <label class="field"><span>Tên doanh nghiệp / tổ chức *</span><input name="name" required minlength="2" maxlength="120" value="${escapeHtml(values.name || '')}" placeholder="VD: Công ty TNHH Công nghệ Aurora"></label>
      <label class="field"><span>Lĩnh vực hoạt động</span><select name="industry"><option value="">Chọn lĩnh vực</option>${industryOptions}</select></label>
      <label class="field"><span>Địa điểm trụ sở</span><select name="location"><option value="">Chọn địa điểm</option>${locationOptions}</select></label>
      <label class="field"><span>Website (không bắt buộc)</span><input name="website" type="url" maxlength="300" value="${escapeHtml(values.website || '')}" placeholder="https://congty.vn"></label>
      ${error ? errorBox(error) : ''}
      <div class="onboarding-actions">
        <a class="auth-tab" href="/employer.html">Để sau · Vào trang Đăng tuyển</a>
        <button class="btn btn-primary btn-large" type="submit">Lưu &amp; Vào không gian tuyển dụng <span>↗</span></button>
      </div>
    </form>`);
}

function handleAuthenticatedEntry(user, toastMsg = '') {
  currentUser = user;
  updateNav();
  if (toastMsg) showToast(toastMsg);
  const destination = postLoginDestination(currentUser, authReturnPath);
  if (destination && !(currentUser.role === 'student' && destination === '/jobs.html' && !currentUser.profile?.onboardingCompleted)) {
    authReturnPath = '';
    window.location.assign(destination);
    return;
  }
  authReturnPath = '';
  if (currentUser.role === 'student' && !currentUser.profile?.onboardingCompleted) {
    onboardingView(currentUser.profile || {});
    return;
  }
  if (currentUser.role === 'employer' && !currentUser.hasCompany) {
    employerSetupView(currentUser);
    return;
  }
  openDashboard(currentUser);
}

function formatItemLine(item) {
  if (typeof item === 'string') return item;
  if (!item || typeof item !== 'object') return '';
  return [item.school || item.name || item.title, item.major || item.level || item.description, item.gradYear ? `(${item.gradYear})` : ''].filter(Boolean).join(' — ');
}

function openDashboard(user) {
  if (!user || user.role !== 'student') {
    if (user?.role === 'employer' && !user.hasCompany) {
      employerSetupView(user);
      return;
    }
    const roleLabel = user?.role === 'employer' ? 'Nhà tuyển dụng' : user?.role === 'admin' ? 'Quản trị viên' : 'Tài khoản';
    const roleBanner = user?.role === 'employer' ? 'Tài khoản nhà tuyển dụng đã sẵn sàng.' : user?.role === 'admin' ? 'Tài khoản quản trị viên đã sẵn sàng.' : 'Tài khoản đã sẵn sàng.';
    const roleLinks = user?.role === 'employer'
      ? '<div class="onboarding-actions"><a class="btn btn-primary btn-small" style="text-decoration:none" href="/employer.html">Đăng tin &amp; quản lý ↗</a><a class="auth-tab" href="/ats.html">Bảng ATS Kanban</a><a class="auth-tab" href="/employer-profile.html">Hồ sơ doanh nghiệp</a></div>'
      : user?.role === 'admin'
        ? '<div class="onboarding-actions"><a class="btn btn-primary btn-small" style="text-decoration:none" href="/moderation.html">Quản trị &amp; kiểm duyệt ↗</a><a class="auth-tab" href="/admin.html">An toàn &amp; danh mục</a><a class="auth-tab" href="/quality.html">Chất lượng AI</a></div>'
        : '';
    setContent(`<div class="dashboard-head"><div><h2 id="modal-title">Tài khoản của bạn</h2><span class="dashboard-role">${roleLabel}</span></div><button class="auth-tab" type="button" data-logout-btn>Đăng xuất</button></div><div class="form-success">${roleBanner}</div>${roleLinks}<label class="field"><span>Email đã xác minh</span><input value="${escapeHtml(user?.email || '')}" disabled></label><form id="change-email-form"><label class="field"><span>Email mới</span><input type="email" name="email" required maxlength="254" placeholder="email-moi@example.com"></label><label class="field"><span>Xác nhận bằng mật khẩu</span><input type="password" name="password" required autocomplete="current-password"></label><div id="email-change-result"></div><button class="auth-tab" type="submit">Đổi email</button></form><form id="change-password-form"><label class="field"><span>Mật khẩu hiện tại</span><input type="password" name="currentPassword" required autocomplete="current-password"></label><label class="field"><span>Mật khẩu mới</span><input type="password" name="password" required minlength="8" maxlength="128" autocomplete="new-password"></label><div id="password-change-result"></div><button class="auth-tab" type="submit">Đổi mật khẩu</button></form><button class="auth-tab danger-button" id="delete-account-button" type="button">Xóa tài khoản</button>`);
    return;
  }
  profileView(user.profile || {});
}

function collectOnboardingDraft(form, baseProfile = {}) {
  if (!form) return { ...baseProfile };
  const formData = new FormData(form);
  const values = Object.fromEntries(formData);
  const step = Number(form.dataset.step);
  const draft = { ...baseProfile, ...values };
  if (step === 2) {
    draft.availableWorkHours = formData.getAll('availableWorkHours');
    draft.preferredWorkModes = formData.getAll('preferredWorkModes');
  }
  if (values.desiredRoles !== undefined) {
    draft.desiredRoles = String(values.desiredRoles).split('\n').map(v => v.trim()).filter(Boolean);
  }
  if (values.jobType) {
    draft.jobTypes = [...new Set([...(baseProfile.jobTypes || []), values.jobType])];
  }
  delete draft.jobType;
  return draft;
}

function onboardingView(profile = {}, step = 0, error = '') {
  const vis = ['public', 'invited', 'private'].includes(profile.visibility) ? profile.visibility : 'public';
  const fields = [
    `<label class="field"><span>Lĩnh vực quan tâm</span><select name="industry"><option value="">Chọn lĩnh vực</option>${categoryData.industries.map(item => `<option value="${escapeHtml(item)}" ${profile.industry === item ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('')}</select></label><label class="field"><span>Ngành học</span><input name="major" value="${escapeHtml(profile.major || '')}" maxlength="120" placeholder="Ví dụ: Công nghệ thông tin, Kế toán, Cơ khí..."></label><label class="field"><span>Trường</span><select name="school"><option value="">Chọn trường</option>${categoryData.schools.map(item => `<option value="${escapeHtml(item)}" ${profile.school === item ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('')}</select></label>`,
    `<label class="field"><span>Vị trí mong muốn (mỗi dòng một vị trí)</span><textarea name="desiredRoles" placeholder="Ví dụ: Thực tập sinh Backend&#10;Kế toán tổng hợp">${escapeHtml((profile.desiredRoles || []).join('\n'))}</textarea></label><label class="field"><span>Loại hình công việc</span><select name="jobType"><option value="">Chọn loại hình</option>${['Thực tập', 'Toàn thời gian', 'Bán thời gian', 'Freelance'].map(item => `<option value="${item}" ${profile.jobTypes?.includes(item) ? 'selected' : ''}>${item}</option>`).join('')}</select></label>`,
    `<label class="field"><span>Địa điểm mong muốn</span><select name="location"><option value="">Chọn địa điểm</option>${categoryData.locations.map(item => `<option value="${escapeHtml(item)}" ${profile.location === item ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('')}</select></label><label class="field"><span>Mức lương tối thiểu mong muốn (VND/tháng)</span><input name="minimumSalary" type="number" min="0" step="500000" value="${escapeHtml(profile.minimumSalary ?? '')}" placeholder="8000000"></label><label class="field span-two"><span>Chế độ hiển thị hồ sơ với Nhà tuyển dụng</span><select name="visibility"><option value="public" ${vis === 'public' ? 'selected' : ''}>Công khai — Nhà tuyển dụng &amp; AI gợi ý hai chiều có thể tìm thấy bạn</option><option value="invited" ${vis === 'invited' ? 'selected' : ''}>Chỉ nhà tuyển dụng được mời</option><option value="private" ${vis === 'private' ? 'selected' : ''}>Riêng tư (chỉ dùng khi bạn chủ động nộp CV)</option></select></label><fieldset class="field"><legend>Giờ làm việc khả dụng</legend><label><input type="checkbox" name="availableWorkHours" value="morning" ${(profile.availableWorkHours || []).includes('morning') ? 'checked' : ''}> Sáng</label> <label><input type="checkbox" name="availableWorkHours" value="afternoon" ${(profile.availableWorkHours || []).includes('afternoon') ? 'checked' : ''}> Chiều</label></fieldset><fieldset class="field span-two"><legend>Hình thức có thể làm</legend>${['remote', 'hybrid', 'onsite'].map(mode => `<label><input type="checkbox" name="preferredWorkModes" value="${mode}" ${(profile.preferredWorkModes || []).includes(mode) ? 'checked' : ''}> ${{ remote: 'Remote', hybrid: 'Hybrid', onsite: 'Onsite' }[mode]}</label> `).join('')}</fieldset><p class="modal-intro span-two">Bạn có thể bổ sung CV, kỹ năng và dự án bất cứ lúc nào sau bước này.</p>`
  ];
  setContent(`<h2 id="modal-title">Bắt đầu hồ sơ · ${step + 1}/3</h2><p class="modal-intro">Chọn thông tin giúp hệ thống gợi ý đúng cơ hội nghề nghiệp. Bạn có thể bỏ qua và cập nhật sau.</p><form id="onboarding-form" data-step="${step}">${fields[step]}${error ? errorBox(error) : ''}<div class="onboarding-actions">${step ? '<button type="button" class="auth-tab" data-onboarding-back>Quay lại</button>' : ''}<button type="button" class="auth-tab" data-onboarding-skip>Bỏ qua</button><button class="btn btn-primary btn-large" type="submit">${step === 2 ? 'Hoàn tất hồ sơ' : 'Tiếp tục'}</button></div></form>`);
}

function profileView(profile = {}, message = '') {
  const selected = new Set(profile.skills || []);
  const chips = categoryData.skills.map(skill => `<button class="tag-option${selected.has(skill) ? ' selected' : ''}" type="button" data-skill="${escapeHtml(skill)}" aria-pressed="${selected.has(skill)}">${escapeHtml(skill)}</button>`).join('');
  const completeFields = [profile.fullName, profile.industry, profile.school, profile.major, profile.gradYear, profile.location, profile.bio, (profile.skills || []).length ? 'yes' : '', (profile.desiredRoles || []).length ? 'yes' : '', (profile.education || []).length ? 'yes' : '', (profile.experiences || []).length ? 'yes' : '', (profile.projects || []).length ? 'yes' : '', (profile.languages || []).length ? 'yes' : ''];
  const percent = Math.round(completeFields.filter(Boolean).length / completeFields.length * 100);
  const completionTips = [[profile.fullName, 'Thêm họ tên'], [profile.industry, 'Chọn lĩnh vực'], [profile.school, 'Thêm trường học'], [profile.major, 'Thêm chuyên ngành'], [profile.location, 'Chọn địa điểm'], [(profile.skills || []).length, 'Thêm kỹ năng'], [(profile.desiredRoles || []).length, 'Chọn vị trí mong muốn'], [(profile.experiences || []).length, 'Bổ sung kinh nghiệm'], [(profile.projects || []).length, 'Thêm dự án'], [(profile.languages || []).length, 'Thêm ngoại ngữ']].filter(([value]) => !value).map(([, tip]) => tip);
  const schoolOptions = categoryData.schools.map(item => `<option value="${escapeHtml(item)}" ${profile.school === item ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('');
  const locationOptions = categoryData.locations.map(item => `<option value="${escapeHtml(item)}" ${profile.location === item ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('');
  setContent(`<div class="dashboard-head"><div><h2 id="modal-title">Hồ sơ của bạn</h2><span class="dashboard-role">${escapeHtml(currentUser?.email || '')}</span></div><button class="auth-tab" type="button" data-logout-btn>Đăng xuất</button></div>
    <div class="onboarding-actions" style="margin-bottom:12px"><a class="btn btn-primary btn-small" style="text-decoration:none" href="/jobs.html">Tìm việc ngay ↗</a><a class="auth-tab" href="/cv.html">Quản lý &amp; Tạo CV PDF</a><a class="auth-tab" href="/matches.html">Gợi ý AI phù hợp</a></div>
    <div class="profile-completion"><div class="completion-top"><strong>Mức độ hoàn thiện</strong><span>${percent}%</span></div><div class="completion-track"><i></i></div>${completionTips.length ? `<small class="completion-tips">Gợi ý tiếp theo: ${completionTips.slice(0, 3).map(escapeHtml).join(' · ')}</small>` : '<small class="completion-tips">Hồ sơ đã có các thông tin cốt lõi.</small>'}</div>
    ${message ? `<div class="form-success">${escapeHtml(message)}</div>` : ''}
    <form id="profile-form"><details class="profile-section" open><summary>Thông tin cá nhân và học vấn</summary><div class="profile-form-grid">
    <label class="field span-two"><span>Họ và tên *</span><input name="fullName" value="${escapeHtml(profile.fullName || '')}" required maxlength="100"></label>
    <label class="field span-two"><span>Lĩnh vực quan tâm</span><select name="industry"><option value="">Chọn lĩnh vực</option>${categoryData.industries.map(item => `<option value="${escapeHtml(item)}" ${profile.industry === item ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('')}</select></label>
    <label class="field"><span>Số điện thoại</span><input name="phone" type="tel" value="${escapeHtml(profile.phone || '')}" placeholder="0912345678" maxlength="20"></label>
    <label class="field"><span>Năm tốt nghiệp</span><input name="gradYear" inputmode="numeric" value="${escapeHtml(profile.gradYear || '')}" placeholder="2027" maxlength="4"></label>
    <label class="field span-two"><span>Trường</span><select name="school"><option value="">Chọn trường</option>${schoolOptions}</select></label>
    <label class="field"><span>Chuyên ngành</span><input name="major" value="${escapeHtml(profile.major || '')}" placeholder="Ví dụ: Công nghệ thông tin" maxlength="120"></label>
    <label class="field"><span>GPA (thang 4 hoặc 10)</span><input name="gpa" value="${escapeHtml(profile.gpa || '')}" placeholder="VD: 3.50 hoặc 8.2" maxlength="12"></label>
    <label class="field span-two"><span>Địa điểm mong muốn</span><select name="location"><option value="">Chọn địa điểm</option>${locationOptions}</select></label></div></details>
    <details class="profile-section" open><summary>Định hướng công việc</summary><div class="profile-form-grid">
    <label class="field span-two"><span>Giới thiệu ngắn</span><textarea name="bio" maxlength="1000" placeholder="Chia sẻ về định hướng và điều bạn muốn theo đuổi">${escapeHtml(profile.bio || '')}</textarea></label>
    <label class="field span-two"><span>Vị trí mong muốn (mỗi dòng một vị trí)</span><textarea name="desiredRoles" placeholder="Frontend Developer&#10;Thực tập sinh UI/UX">${escapeHtml((profile.desiredRoles || []).join('\n'))}</textarea></label>
    <label class="field span-two"><span>Loại hình công việc (mỗi dòng một loại)</span><textarea name="jobTypes" placeholder="Thực tập&#10;Toàn thời gian">${escapeHtml((profile.jobTypes || []).join('\n'))}</textarea></label>
    <label class="field"><span>Lương tối thiểu (VND/tháng)</span><input name="minimumSalary" type="number" min="0" step="500000" value="${escapeHtml(profile.minimumSalary ?? '')}" placeholder="8000000"></label>
    <fieldset class="field"><legend>Giờ khả dụng</legend><label><input type="checkbox" name="availableWorkHours" value="morning" ${(profile.availableWorkHours || []).includes('morning') ? 'checked' : ''}> Sáng</label> <label><input type="checkbox" name="availableWorkHours" value="afternoon" ${(profile.availableWorkHours || []).includes('afternoon') ? 'checked' : ''}> Chiều</label></fieldset>
    <fieldset class="field span-two"><legend>Hình thức có thể làm</legend>${['remote', 'hybrid', 'onsite'].map(mode => `<label><input type="checkbox" name="preferredWorkModes" value="${mode}" ${(profile.preferredWorkModes || []).includes(mode) ? 'checked' : ''}> ${{ remote: 'Remote', hybrid: 'Hybrid', onsite: 'Onsite' }[mode]}</label> `).join('')}</fieldset>
    </div></details><details class="profile-section"><summary>Năng lực và kinh nghiệm</summary><div class="profile-form-grid">
    <label class="field span-two"><span>Học vấn (mỗi dòng một chương trình)</span><textarea name="education" placeholder="Chương trình · Trường · Thời gian">${escapeHtml((profile.education || []).map(formatItemLine).filter(Boolean).join('\n'))}</textarea></label>
    <label class="field"><span>Kinh nghiệm</span><textarea name="experiences" placeholder="Mỗi dòng một kinh nghiệm">${escapeHtml((profile.experiences || []).map(formatItemLine).filter(Boolean).join('\n'))}</textarea></label>
    <label class="field"><span>Dự án</span><textarea name="projects" placeholder="Mỗi dòng một dự án">${escapeHtml((profile.projects || []).map(formatItemLine).filter(Boolean).join('\n'))}</textarea></label>
    <label class="field span-two"><span>Ngoại ngữ</span><input name="languages" value="${escapeHtml((profile.languages || []).map(formatItemLine).filter(Boolean).join(', '))}" placeholder="Tiếng Anh, Tiếng Nhật"></label>
    <label class="field"><span>GitHub</span><input name="githubUrl" type="url" inputmode="url" value="${escapeHtml(profile.portfolioLinks?.github || '')}" placeholder="https://github.com/ten-ban"></label>
    <label class="field"><span>Behance / Figma</span><input name="designUrl" type="url" inputmode="url" value="${escapeHtml(profile.portfolioLinks?.design || '')}" placeholder="https://www.behance.net/... hoặc https://www.figma.com/..."></label>
    <label class="field span-two"><span>Dự án đã triển khai</span><input name="projectUrl" type="url" inputmode="url" value="${escapeHtml(profile.portfolioLinks?.project || '')}" placeholder="https://ten-du-an.com"></label>
    <div class="field span-two"><span>Kỹ năng</span><div class="tag-list" id="skill-list">${chips || '<small>Danh mục kỹ năng chưa có.</small>'}</div></div>
    </div></details><details class="profile-section" open><summary>Quyền riêng tư hồ sơ</summary><div class="profile-form-grid">
    <label class="field span-two"><span>Chế độ hiển thị hồ sơ</span><select name="visibility"><option value="private" ${profile.visibility === 'private' ? 'selected' : ''}>Ẩn hồ sơ</option><option value="invited" ${profile.visibility === 'invited' ? 'selected' : ''}>Chỉ nhà tuyển dụng đã mời</option><option value="public" ${profile.visibility === 'public' ? 'selected' : ''}>Công khai (nhận gợi ý hai chiều)</option></select></label>
    </div></details><div id="profile-error"></div><button class="btn btn-primary btn-large modal-submit" type="submit">Lưu hồ sơ <span>↗</span></button></form><button class="auth-tab danger-button" id="delete-account-button" type="button">Xóa tài khoản</button>`);
  modalContent.querySelector('.completion-track i').style.width = `${percent}%`;
}

document.addEventListener('click', async event => {
  const instantVerify = event.target.closest('[data-instant-verify]');
  if (instantVerify) {
    instantVerify.disabled = true;
    const orig = instantVerify.innerHTML;
    instantVerify.textContent = 'Đang xác minh…';
    try {
      const result = await request(`/api/verify?token=${encodeURIComponent(instantVerify.dataset.instantVerify)}&autoLogin=1`);
      if (result.user) {
        bindBrowserSession(result.user, result.sessionId);
        handleAuthenticatedEntry(result.user, 'Đã xác minh email và đăng nhập thành công!');
      } else {
        loginView();
        showToast('Email đã xác minh. Bạn có thể đăng nhập.');
      }
    } catch (error) {
      instantVerify.disabled = false;
      instantVerify.innerHTML = orig;
      loginView(error.message);
    }
    return;
  }

  const open = event.target.closest('[data-open]');
  if (open) {
    if (open.dataset.open === 'student' || open.dataset.open === 'employer') {
      const role = open.dataset.open;
      if (currentUser) {
        if (currentUser.role !== role) {
          const roleName = { student: 'sinh viên', employer: 'nhà tuyển dụng', admin: 'quản trị viên' }[currentUser.role] || 'người dùng';
          showToast(`Bạn đang đăng nhập bằng tài khoản ${roleName}.`);
          return;
        }
        openDashboard(currentUser);
      } else registerView('', '', role);
      return;
    }
    if (open.dataset.open === 'register') registerView();
    else loginView();
    return;
  }
  const view = event.target.closest('[data-view]');
  if (view) {
    if (view.dataset.view === 'register') registerView();
    else if (view.dataset.view === 'forgot') forgotView();
    else loginView();
    return;
  }
  if (event.target.closest('#modal-close') || event.target === modal) { closeModal(); return; }
  const skill = event.target.closest('[data-skill]');
  if (skill) { skill.classList.toggle('selected'); skill.setAttribute('aria-pressed', skill.classList.contains('selected')); return; }
  if (event.target.closest('[data-logout-btn]')) {
    try {
      await request('/api/logout', { method: 'POST', body: '{}' });
      clearBrowserSession();
      currentUser = null;
      closeModal();
      updateNav();
      showToast('Bạn đã đăng xuất.');
    } catch (error) { showToast(error.message); }
    return;
  }
  if (event.target.closest('#delete-account-button')) {
    if (!window.confirm('Bạn muốn xóa tài khoản? Hồ sơ sẽ bị ẩn và phiên đăng nhập bị kết thúc.')) return;
    try {
      await request('/api/account', { method: 'DELETE', body: JSON.stringify({ confirm: true }) });
      clearBrowserSession();
      currentUser = null;
      updateNav();
      closeModal();
      showToast('Tài khoản đã được xóa.');
    } catch (error) { showToast(error.message); }
    return;
  }
  if (event.target.closest('#mobile-menu')) {
    const nav = document.querySelector('.desktop-nav');
    const expanded = nav.classList.toggle('mobile-open');
    const button = document.querySelector('#mobile-menu');
    button.setAttribute('aria-expanded', String(expanded));
    button.setAttribute('aria-label', expanded ? 'Đóng menu' : 'Mở menu');
  }
  if (event.target.closest('.desktop-nav a')) {
    document.querySelector('.desktop-nav')?.classList.remove('mobile-open');
    document.querySelector('#mobile-menu')?.setAttribute('aria-expanded', 'false');
  }
  if (event.target.closest('[data-onboarding-skip]')) {
    try {
      const result = await request('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ profile: { ...currentUser.profile, visibility: currentUser.profile?.visibility || 'public', onboardingCompleted: true } })
      });
      currentUser.profile = result.profile;
      profileView(result.profile, 'Hồ sơ của bạn đã sẵn sàng. Bạn có thể tìm việc hoặc tải CV ngay!');
    } catch (error) { showToast(error.message); }
  }
  if (event.target.closest('[data-onboarding-back]')) {
    const form = document.querySelector('#onboarding-form');
    const draft = collectOnboardingDraft(form, currentUser.profile || {});
    currentUser.profile = draft;
    onboardingView(draft, Math.max(0, Number(form.dataset.step) - 1));
  }
});

document.addEventListener('change', event => {
  if (event.target.id === 'register-role-select') {
    const form = document.querySelector('#register-form');
    if (!form) return;
    const isEmployer = event.target.value === 'employer';
    const empBox = document.querySelector('#register-employer-fields');
    const compInput = form.elements.namedItem('companyName');
    const nameLabel = document.querySelector('#register-name-label');
    const nameInput = form.elements.namedItem('name');
    const submitBtn = form.querySelector('.modal-submit');
    if (empBox) empBox.hidden = !isEmployer;
    if (compInput) {
      compInput.required = isEmployer;
      if (isEmployer) compInput.setAttribute('minlength', '2');
      else compInput.removeAttribute('minlength');
    }
    if (nameLabel) nameLabel.textContent = isEmployer ? 'Họ tên người phụ trách *' : 'Họ và tên *';
    if (nameInput) nameInput.placeholder = isEmployer ? 'Nguyễn Văn A (HR / Quản lý)' : 'Nguyễn Minh Anh';
    if (submitBtn) submitBtn.innerHTML = `${isEmployer ? 'Tạo tài khoản Doanh nghiệp' : 'Tạo tài khoản Sinh viên'} <span>↗</span>`;
    return;
  }
  if (event.target.id !== 'demo-account' || !event.target.value) return;
  const form = document.querySelector('#login-form');
  if (!form) return;
  form.elements.email.value = event.target.value;
  form.elements.password.value = 'KetnoiDemo2026!';
  form.elements.email.focus();
});

document.addEventListener('keydown', event => {
  if (modal.hidden) return;
  if (event.key === 'Escape') { closeModal(); return; }
  if (event.key !== 'Tab') return;
  const focusable = [...modal.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(el => !el.closest('[hidden]'));
  if (!focusable.length) return;
  if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1).focus(); }
  else if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0].focus(); }
});

document.addEventListener('submit', async event => {
  const submitButton = event.submitter || event.target.querySelector('button[type="submit"],button:not([type])');
  const originalButtonMarkup = submitButton?.innerHTML;
  if (submitButton) { submitButton.disabled = true; submitButton.innerHTML = 'Đang xử lý…'; }

  if (event.target.id === 'employer-onboarding-form') {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.target));
    try {
      await request('/api/employer/company', { method: 'PUT', body: JSON.stringify({ company: values }) });
      await request('/api/employer/company/request-verification', { method: 'POST', body: '{}' }).catch(() => {});
      currentUser.hasCompany = true;
      showToast('Đã tạo hồ sơ doanh nghiệp và gửi yêu cầu xác minh!');
      window.location.assign('/employer.html');
      return;
    } catch (error) {
      employerSetupView(currentUser, error.message, values);
    }
  }

  if (event.target.id === 'onboarding-form') {
    event.preventDefault();
    const form = event.target;
    const step = Number(form.dataset.step);
    const profile = collectOnboardingDraft(form, currentUser.profile || {});
    if (step === 2) profile.onboardingCompleted = true;
    try {
      const result = await request('/api/profile', { method: 'PUT', body: JSON.stringify({ profile }) });
      currentUser.profile = result.profile;
      if (step < 2) onboardingView(result.profile, step + 1);
      else profileView(result.profile, 'Thiết lập định hướng hoàn tất! Bạn có thể tìm việc hoặc tải CV lên ngay.');
    } catch (error) {
      onboardingView(profile, step, error.message);
    }
  }

  if (event.target.id === 'login-form') {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    try {
      const result = await request('/api/login', { method: 'POST', body: JSON.stringify(data) });
      bindBrowserSession(result.user, result.sessionId);
      handleAuthenticatedEntry(result.user, 'Đăng nhập thành công.');
    } catch (error) {
      loginView(error.message, {
        email: data.email || '',
        needsVerification: Boolean(error.payload?.needsVerification)
      });
    }
  }

  if (event.target.id === 'forgot-form') {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    try {
      const result = await request('/api/forgot-password', { method: 'POST', body: JSON.stringify(data) });
      const link = result.devResetUrl ? `<br><a href="${escapeHtml(result.devResetUrl)}">Mở liên kết đặt lại mật khẩu (local)</a>` : '';
      forgotView('', `${escapeHtml(result.message)}${link}`);
    } catch (error) { forgotView(error.message); }
  }

  if (event.target.id === 'resend-verification-form') {
    event.preventDefault();
    const email = String(new FormData(event.target).get('email') || '');
    try {
      const result = await request('/api/resend-verification', { method: 'POST', body: JSON.stringify({ email }) });
      verifyPendingView({
        email,
        verifyToken: result.verifyToken || '',
        devVerifyUrl: result.devVerifyUrl || '',
        message: result.message
      });
    } catch (error) {
      loginView(error.message, { email, needsVerification: true });
    }
  }

  if (event.target.id === 'reset-form') {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    try {
      await request('/api/reset-password', { method: 'POST', body: JSON.stringify(data) });
      history.replaceState({}, '', '/');
      loginView();
      showToast('Mật khẩu đã đổi. Hãy đăng nhập lại.');
    } catch (error) { resetView(data.token, error.message); }
  }

  if (event.target.id === 'register-form') {
    event.preventDefault();
    const formEl = event.target;
    const data = Object.fromEntries(new FormData(formEl));
    data.consent = Boolean(formEl.elements.consent?.checked);
    if (data.role !== 'employer') {
      delete data.companyName;
      delete data.companyIndustry;
      delete data.companyLocation;
    }
    try {
      const result = await request('/api/register', { method: 'POST', body: JSON.stringify(data) });
      verifyPendingView({
        email: data.email,
        role: data.role,
        verifyToken: result.verifyToken || '',
        devVerifyUrl: result.devVerifyUrl || '',
        message: result.message
      });
    } catch (error) {
      registerView(error.message, '', data.role, {
        ...data,
        unverifiedEmail: error.payload?.unverified ? data.email : ''
      });
    }
  }

  if (event.target.id === 'profile-form') {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);
    const profile = Object.fromEntries(formData);
    profile.availableWorkHours = formData.getAll('availableWorkHours');
    profile.preferredWorkModes = formData.getAll('preferredWorkModes');
    profile.portfolioLinks = { github: profile.githubUrl, design: profile.designUrl, project: profile.projectUrl };
    delete profile.githubUrl; delete profile.designUrl; delete profile.projectUrl;
    profile.skills = [...document.querySelectorAll('[data-skill].selected')].map(item => item.dataset.skill);
    profile.onboardingCompleted = Boolean(currentUser.profile?.onboardingCompleted);
    for (const key of ['desiredRoles', 'jobTypes', 'education', 'experiences', 'projects']) {
      profile[key] = String(profile[key] || '').split('\n').map(value => value.trim()).filter(Boolean);
    }
    profile.languages = String(profile.languages || '').split(',').map(value => value.trim()).filter(Boolean);
    try {
      const result = await request('/api/profile', { method: 'PUT', body: JSON.stringify({ profile }) });
      currentUser.profile = result.profile;
      profileView(result.profile, 'Hồ sơ đã được lưu.');
      showToast('Đã lưu hồ sơ của bạn.');
    } catch (error) {
      const errNode = document.querySelector('#profile-error');
      if (errNode) {
        errNode.innerHTML = errorBox(error.message);
        errNode.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      showToast(error.message);
    }
  }

  if (event.target.id === 'change-email-form') {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    try {
      const result = await request('/api/change-email', { method: 'POST', body: JSON.stringify(data) });
      clearBrowserSession();
      currentUser = null;
      updateNav();
      verifyPendingView({
        email: data.email,
        devVerifyUrl: result.devVerifyUrl || '',
        message: result.message
      });
    } catch (error) { document.querySelector('#email-change-result').innerHTML = errorBox(error.message); }
  }

  if (event.target.id === 'change-password-form') {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    try {
      await request('/api/change-password', { method: 'POST', body: JSON.stringify(data) });
      clearBrowserSession();
      currentUser = null;
      updateNav();
      loginView();
      showToast('Đã đổi mật khẩu. Vui lòng đăng nhập lại.');
    } catch (error) { document.querySelector('#password-change-result').innerHTML = errorBox(error.message); }
  }

  if (submitButton?.isConnected) { submitButton.disabled = false; submitButton.innerHTML = originalButtonMarkup; }
});

function updateNav() {
  const actions = document.querySelector('#nav-actions');
  if (!actions) return;
  if (!currentUser) {
    actions.innerHTML = '<button class="btn btn-quiet" data-open="login">Đăng nhập</button><button class="btn btn-primary btn-small" data-open="register">Tạo tài khoản <span aria-hidden="true">↗</span></button>';
    window.ketnoiUpdateSiteNav?.(null);
    return;
  }
  const displayName = currentUser.profile?.fullName || currentUser.name || currentUser.email;
  const initial = String(displayName || 'U').trim().charAt(0).toUpperCase();
  actions.innerHTML = `<button class="btn btn-quiet nav-user-chip" id="account-button" type="button"><span class="nav-user-avatar" aria-hidden="true">${escapeHtml(initial)}</span><span class="nav-user-name">${escapeHtml(displayName)}</span></button><button class="btn btn-primary btn-small" data-logout-btn type="button">Đăng xuất</button>`;
  actions.querySelector('#account-button').addEventListener('click', () => openDashboard(currentUser));
  window.ketnoiUpdateSiteNav?.(currentUser);
}

async function init() {
  const initialParams = new URLSearchParams(location.search);
  const nextPath = initialParams.get('next') || '';
  if (nextPath) {
    try {
      const returnUrl = new URL(nextPath, location.origin);
      if (returnUrl.origin === location.origin) authReturnPath = `${returnUrl.pathname}${returnUrl.search}${returnUrl.hash}`;
    } catch { authReturnPath = ''; }
  }

  try { categoryData = await request('/api/categories'); } catch { /* offline HTML */ }
  try {
    const result = await request('/api/me');
    currentUser = result.user || null;
    if (currentUser && result.sessionId) bindBrowserSession(currentUser, result.sessionId);
    else if (!currentUser) clearBrowserSession();
    updateNav();
  } catch { /* signed out */ }

  const verifyToken = initialParams.get('verify');
  if (verifyToken) {
    try {
      const result = await request(`/api/verify?token=${encodeURIComponent(verifyToken)}&autoLogin=1`);
      history.replaceState({}, '', '/');
      if (result.user) {
        bindBrowserSession(result.user, result.sessionId);
        handleAuthenticatedEntry(result.user, 'Email đã xác minh và đăng nhập thành công!');
      } else {
        loginView();
        showToast('Email đã xác minh. Bạn có thể đăng nhập.');
      }
    } catch (error) {
      history.replaceState({}, '', '/');
      registerView(error.message);
    }
    return;
  }

  const resetToken = initialParams.get('reset');
  if (resetToken) {
    history.replaceState({}, '', '/');
    resetView(resetToken);
    return;
  }

  const openView = initialParams.get('open');
  const requestedRole = initialParams.get('role') || '';
  if (openView === 'login' || openView === 'register') {
    history.replaceState({}, '', '/');
    if (openView === 'register') registerView('', '', requestedRole);
    else loginView();
  } else if (openView === 'account') {
    history.replaceState({}, '', '/');
    if (currentUser) openDashboard(currentUser);
    else loginView();
  }
}
init();
