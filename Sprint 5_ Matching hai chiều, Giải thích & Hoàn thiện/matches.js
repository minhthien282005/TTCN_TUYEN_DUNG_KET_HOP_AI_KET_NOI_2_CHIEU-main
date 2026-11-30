(() => {
  const $ = selector => document.querySelector(selector);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const api = async path => { const response = await fetch(path, { credentials: 'same-origin', headers: { Accept: 'application/json' } }); const data = await response.json().catch(() => ({})); if (!response.ok) { const error = new Error(data.error || 'Không tải được gợi ý.'); error.status = response.status; throw error; } return data; };
  const percent = value => Math.max(0, Math.min(100, Number(value) || 0));
  const applyMeters = () => {
    document.querySelectorAll('[data-meter-width]').forEach(bar => {
      bar.style.width = `${percent(bar.dataset.meterWidth)}%`;
    });
  };
  const renderJobs = matches => {
    $('#s5-title').textContent = 'Cơ hội dành cho bạn';
    $('#s5-subtitle').textContent = `${matches.length} công việc được đối chiếu với kỹ năng và định hướng của bạn.`;
    if (!matches.length) { $('#s5-list').innerHTML = '<article class="s5-empty"><span>✦</span><h3>Chưa có gợi ý nổi bật</h3><p>Thêm kỹ năng, vị trí mong muốn và địa điểm vào hồ sơ để AI hiểu rõ hơn điều bạn đang tìm.</p><a href="/cv.html" class="s5-button">Cập nhật hồ sơ</a><a href="/jobs.html" class="s5-text-link">Tự tìm việc →</a></article>'; return; }
    $('#s5-list').innerHTML = matches.map(item => `<article class="s5-card"><div class="s5-card-main"><div class="s5-company-icon" aria-hidden="true">${escape((item.company || 'K').slice(0, 1).toUpperCase())}</div><div class="s5-job-content"><div class="s5-kicker">${escape(item.type || 'Cơ hội nghề nghiệp')} · ${escape(item.workMode || item.location || 'Linh hoạt')}</div><h3><a href="${escape(item.href)}">${escape(item.title)}</a></h3><p class="s5-company">${escape(item.company)}${item.companyVerified ? ' <span class="s5-verified">✓ Đã xác minh</span>' : ''}</p><div class="s5-tags">${(item.skills || []).slice(0, 6).map(skill => `<span class="${(item.matchedSkills || []).includes(skill) ? 'matched' : ''}">${escape(skill)}</span>`).join('') || '<span>Thông tin kỹ năng đang được cập nhật</span>'}</div></div><div class="s5-score"><strong>${percent(item.score)}%</strong><span>phù hợp</span><div class="s5-meter"><i data-meter-width="${percent(item.score)}"></i></div></div></div><details class="s5-reasons"><summary>Vì sao được gợi ý?</summary><ul>${(item.reasons || []).map(reason => `<li>${escape(reason)}</li>`).join('')}</ul></details><div class="s5-card-foot"><span>${escape(item.location || 'Địa điểm linh hoạt')}${item.salaryMin ? ` · ${Number(item.salaryMin).toLocaleString('vi-VN')}–${Number(item.salaryMax || item.salaryMin).toLocaleString('vi-VN')} đ/tháng` : ''}</span><a class="s5-button" href="${escape(item.href)}">Xem công việc <span>↗</span></a></div></article>`).join('');
    applyMeters();
  };
  const renderCandidates = matches => {
    $('#s5-title').textContent = 'Ứng viên được gợi ý';
    $('#s5-subtitle').textContent = `${matches.length} gợi ý ghép theo tin đã công khai và hồ sơ sinh viên bật chế độ công khai.`;
    $('#s5-profile-link').href = '/employer.html'; $('#s5-profile-link').textContent = 'Quản lý tin tuyển dụng ↗';
    if (!matches.length) { $('#s5-list').innerHTML = '<article class="s5-empty"><span>✦</span><h3>Chưa có ứng viên phù hợp</h3><p>Hãy kiểm tra tin đang ở trạng thái công khai, nêu kỹ năng bắt buộc cụ thể và ứng viên đã bật chế độ công khai hồ sơ.</p><a href="/employer.html" class="s5-button">Quản lý tin tuyển dụng</a></article>'; return; }
    $('#s5-list').innerHTML = matches.map(item => `<article class="s5-card"><div class="s5-card-main"><div class="s5-company-icon s5-avatar" aria-hidden="true">${escape((item.candidate.name || 'Ứ').slice(0, 1).toUpperCase())}</div><div class="s5-job-content"><div class="s5-kicker">Gợi ý cho tin: ${escape(item.job.title)}</div><h3>${escape(item.candidate.name)}</h3><p class="s5-company">${escape([item.candidate.major, item.candidate.school, item.candidate.location].filter(Boolean).join(' · ') || 'Hồ sơ sinh viên công khai')}</p><div class="s5-tags">${(item.candidate.skills || []).slice(0, 8).map(skill => `<span class="${(item.matchedSkills || []).includes(skill) ? 'matched' : ''}">${escape(skill)}</span>`).join('')}</div></div><div class="s5-score"><strong>${percent(item.score)}%</strong><span>phù hợp</span><div class="s5-meter"><i data-meter-width="${percent(item.score)}"></i></div></div></div><details class="s5-reasons"><summary>Vì sao được gợi ý?</summary><ul>${(item.reasons || []).map(reason => `<li>${escape(reason)}</li>`).join('')}</ul><p class="s5-private-note">Thông tin liên hệ và tệp CV riêng tư không được hiển thị qua gợi ý này.</p></details></article>`).join('');
    applyMeters();
  };
  api('/api/sprint5/matches').then(data => {
    $('#s5-notice').remove();
    if (data.role === 'student') { renderJobs(data.matches); if (!data.profileComplete) { const note = document.createElement('p'); note.className = 's5-inline-note'; note.textContent = 'Hồ sơ chưa công khai hoặc còn thiếu kỹ năng; bật hiển thị công khai nếu bạn muốn nhà tuyển dụng tìm thấy mình.'; $('.s5-intro').append(note); } }
    else if (data.role === 'employer') { if (!data.hasCompany) { $('#s5-list').innerHTML = '<article class="s5-empty"><h3>Hoàn thiện hồ sơ doanh nghiệp</h3><p>Tạo hồ sơ doanh nghiệp và đăng tin công khai để nhận gợi ý ứng viên.</p><a href="/employer-profile.html" class="s5-button">Hồ sơ doanh nghiệp</a></article>'; return; } renderCandidates(data.matches); }
  }).catch(error => {
    $('#s5-notice').innerHTML = error.status === 401 ? 'Đăng nhập để xem gợi ý riêng theo tài khoản. <a href="/?open=login&amp;next=%2Fmatches.html">Đăng nhập</a>' : escape(error.message);
    $('#s5-list').innerHTML = error.status === 401 ? '<article class="s5-empty"><span>✦</span><h3>Gợi ý hai chiều, cá nhân hóa</h3><p>Sinh viên xem công việc khớp với CV. Nhà tuyển dụng tìm hồ sơ công khai phù hợp với tin đang tuyển.</p><a href="/?open=login&amp;next=%2Fmatches.html" class="s5-button">Đăng nhập để tiếp tục</a></article>' : '';
  });
})();
// Note: Sprint 5 update date 10/11/2026.
