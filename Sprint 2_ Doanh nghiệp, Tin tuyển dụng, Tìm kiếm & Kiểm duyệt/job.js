const root = document.querySelector('#job-detail');
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function buildMiniRadar(match) {
  const b = match.breakdown || { skills: match.score || 60, role: 60, evidence: 65, location: 70, type: 70 };
  const axes = [
    { short: 'Kỹ năng', label: 'Kỹ năng (55%)', val: Math.max(0, Math.min(100, Number(b.skills) || 0)) },
    { short: 'Định hướng', label: 'Định hướng (20%)', val: Math.max(0, Math.min(100, Number(b.role) || 0)) },
    { short: 'Dự án/CV', label: 'Dự án & CV (10%)', val: Math.max(0, Math.min(100, Number(b.evidence) || 0)) },
    { short: 'Địa điểm', label: 'Địa điểm (10%)', val: Math.max(0, Math.min(100, Number(b.location) || 0)) },
    { short: 'Loại hình', label: 'Loại hình (5%)', val: Math.max(0, Math.min(100, Number(b.type) || 0)) }
  ];
  const cx = 100, cy = 94, R = 56;
  const pt = (i, r) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return `${(cx + Math.cos(a) * R * r).toFixed(1)},${(cy + Math.sin(a) * R * r).toFixed(1)}`;
  };
  const rings = [0.35, 0.7, 1].map(r => `<polygon points="${axes.map((_, i) => pt(i, r)).join(' ')}" fill="none" stroke="#d1fae5" stroke-width="1"/>`).join('');
  const spokes = axes.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${pt(i, 1).split(',')[0]}" y2="${pt(i, 1).split(',')[1]}" stroke="#e2e8f0" stroke-width="1"/>`).join('');
  const poly = axes.map((a, i) => pt(i, Math.max(0.14, a.val / 100))).join(' ');
  const labels = axes.map((a, i) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return `<text x="${(cx + Math.cos(ang) * (R + 22)).toFixed(1)}" y="${(cy + Math.sin(ang) * (R + 14) + 3).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="600" fill="#334155">${escapeHtml(a.short)}</text>`;
  }).join('');
  return `
    <section class="s2-detail-section s2-xai-box">
      <div class="s2-xai-head">
        <div>
          <span class="s2-eyebrow">EXPLAINABLE AI · ĐỘ PHÙ HỢP CÁ NHÂN</span>
          <h2>Hồ sơ của bạn phù hợp ${Number(match.score) || 0}% với vị trí này</h2>
        </div>
        <a class="s2-button s2-secondary" style="text-decoration:none" href="/coach.html">🎯 Luyện phỏng vấn &amp; bù kỹ năng ↗</a>
      </div>
      <div class="s2-xai-body">
        <svg viewBox="0 0 200 185" width="190" height="175" aria-hidden="true">
          ${rings}${spokes}
          <polygon points="${poly}" fill="rgba(35,84,60,0.18)" stroke="#23543c" stroke-width="2"/>
          ${labels}
        </svg>
        <div class="s2-xai-bars">
          ${axes.map(a => `<div class="s2-xai-bar-row"><div><span>${escapeHtml(a.label)}</span><strong>${a.val}%</strong></div><div class="s2-xai-track"><i style="width:${a.val}%"></i></div></div>`).join('')}
          ${(match.matchedSkills || []).length ? `<p class="s2-xai-note ok">✓ Kỹ năng đã có: <strong>${match.matchedSkills.map(escapeHtml).join(', ')}</strong></p>` : ''}
          ${(match.missingSkills || []).length ? `<p class="s2-xai-note warn">⚡ Kỹ năng nên bổ sung: <strong>${match.missingSkills.map(escapeHtml).join(', ')}</strong></p>` : ''}
        </div>
      </div>
    </section>`;
}

async function loadJob() {
  const id = new URLSearchParams(location.search).get('id') || location.pathname.match(/--([\da-f-]{36})$/i)?.[1];
  if (!id) throw new Error('Đường dẫn chưa có mã tin tuyển dụng.');
  const response = await fetch(`/api/jobs/${encodeURIComponent(id)}`);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Không thể tải tin tuyển dụng.');
  const { job } = result;
  const company = job.company;
  const companyUrl = company?.id ? `/company.html?id=${encodeURIComponent(company.id)}` : '';
  document.title = `${job.title} — ${company?.name || 'Ketnoi'}`;
  root.innerHTML = `<section class="s2-detail-main">
    <p class="s2-eyebrow">${escapeHtml(job.industry || 'CƠ HỘI NGHỀ NGHIỆP')}</p>
    <h1>${escapeHtml(job.title)}</h1>
    <p class="s2-detail-company">${companyUrl ? `<a href="${escapeHtml(companyUrl)}" style="color:inherit;font-weight:700;text-decoration:underline">${escapeHtml(company?.name || 'Doanh nghiệp')}</a>` : escapeHtml(company?.name || 'Doanh nghiệp')} · ${escapeHtml(job.location)}</p>
    <div class="s2-detail-tags"><span>${escapeHtml(job.type)}</span><span>${escapeHtml(job.workMode)}</span>${job.level ? `<span>${escapeHtml(job.level)}</span>` : ''}${(job.skills || []).map(skill => `<span>${escapeHtml(skill.skill || skill)}${skill.importance === 'required' ? ' · Bắt buộc' : ' · Ưu tiên'}</span>`).join('')}</div>
    ${job.salaryMin || job.salaryMax ? `<p class="s2-salary s2-detail-salary">${job.salaryMin ? Number(job.salaryMin).toLocaleString('vi-VN') : 'Thỏa thuận'} – ${job.salaryMax ? Number(job.salaryMax).toLocaleString('vi-VN') : 'Thỏa thuận'} VNĐ/tháng</p>` : ''}
    <div class="s2-actions s2-detail-actions">
      <a class="s2-button" data-apply-job href="${job.appliedStatus ? '/applications.html' : `/apply.html?job=${encodeURIComponent(job.id)}`}">${job.appliedStatus ? '✓ Đã ứng tuyển · Xem tiến trình' : 'Ứng tuyển'}</a>
      <button class="s2-button s2-secondary" data-save-job="${escapeHtml(job.id)}">${job.isSaved ? 'Đã lưu ✓' : 'Lưu tin ♡'}</button>
      <button class="s2-button s2-secondary" data-block-company="${escapeHtml(company?.id || '')}">Chặn doanh nghiệp</button>
      <button class="s2-button s2-secondary" data-report-job="${escapeHtml(job.id)}">Báo cáo tin</button>
    </div>
    <div id="student-xai-slot"></div>
    <section class="s2-detail-section"><h2>Mô tả công việc</h2><p>${escapeHtml(job.description)}</p></section>
    ${job.requirements ? `<section class="s2-detail-section"><h2>Yêu cầu</h2><p>${escapeHtml(job.requirements)}</p></section>` : ''}
    ${job.benefits ? `<section class="s2-detail-section"><h2>Quyền lợi</h2><p>${escapeHtml(job.benefits)}</p></section>` : ''}
    ${job.recruitmentProcess ? `<section class="s2-detail-section"><h2>Quy trình tuyển dụng</h2><p>${escapeHtml(job.recruitmentProcess)}</p></section>` : ''}
    <p class="s2-meta">${job.headcount} vị trí · ${job.expiresAt ? `Hạn ${new Date(job.expiresAt).toLocaleDateString('vi-VN')}` : ''} · Đăng ngày ${new Date(job.publishedAt).toLocaleDateString('vi-VN')}</p>
  </section>
  <aside class="s2-company-card">
    <p class="s2-eyebrow">VỀ DOANH NGHIỆP ${company?.verified ? '· ĐÃ XÁC MINH' : ''}</p>
    <h2>${companyUrl ? `<a href="${escapeHtml(companyUrl)}" style="color:inherit;text-decoration:none;margin:0">${escapeHtml(company?.name || 'Doanh nghiệp')}</a>` : escapeHtml(company?.name || 'Doanh nghiệp')}</h2>
    ${company?.industry ? `<p>${escapeHtml(company.industry)}</p>` : ''}
    ${company?.location ? `<p>${escapeHtml(company.location)}${company.size ? ` · ${escapeHtml(company.size)}` : ''}</p>` : ''}
    ${company?.description ? `<p class="s2-description">${escapeHtml(company.description)}</p>` : ''}
    ${company?.culture ? `<p class="s2-description">${escapeHtml(company.culture)}</p>` : ''}
    ${(company?.benefits || []).map(item => `<p>• ${escapeHtml(item)}</p>`).join('')}
    ${companyUrl ? `<a href="${escapeHtml(companyUrl)}">Xem trang doanh nghiệp &amp; tin đang tuyển →</a><br>` : ''}
    ${company?.website ? `<a href="${escapeHtml(company.website)}" target="_blank" rel="noopener noreferrer">Truy cập website ↗</a>` : ''}
    ${(company?.branches || []).map(branch => { const line = typeof branch === 'string' ? branch : [branch?.name, branch?.address].filter(Boolean).join(' · '); return line ? `<p>Chi nhánh: ${escapeHtml(line)}</p>` : ''; }).join('')}
  </aside>`;

  const { user } = await fetch('/api/me', { credentials: 'same-origin' }).then(response => response.json());
  for (const button of root.querySelectorAll('[data-apply-job],[data-save-job],[data-block-company],[data-report-job]')) {
    if (!user || user.role !== 'student') button.hidden = true;
  }
  if (user?.role === 'student') {
    fetch(`/api/sprint5/job-match/${encodeURIComponent(job.id)}`, { credentials: 'same-origin' })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.match && root.querySelector('#student-xai-slot')) {
          root.querySelector('#student-xai-slot').innerHTML = buildMiniRadar(data.match);
        }
      })
      .catch(() => {});
  }

  const showStatus = (msg, isError = false) => {
    let box = root.querySelector('#job-action-notice');
    if (!box) { box = document.createElement('div'); box.id = 'job-action-notice'; box.setAttribute('role', 'status'); root.querySelector('.s2-detail-main')?.prepend(box); }
    box.className = `s2-notice ${isError ? 'error' : 'ok'}`;
    box.textContent = msg;
  };
  root.addEventListener('click', async event => {
    const save = event.target.closest('[data-save-job]'); const block = event.target.closest('[data-block-company]'); const report = event.target.closest('[data-report-job]');
    try {
      if (save) { await fetch('/api/student/saved-jobs', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jobId: save.dataset.saveJob }) }).then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error); }); save.textContent = 'Đã lưu ✓'; showStatus('Đã lưu tin vào danh sách của bạn.'); }
      if (block) {
        const ok = window.ketnoiDialog ? await window.ketnoiDialog({ title: 'Chặn doanh nghiệp', description: `Ẩn các tin tuyển dụng từ ${company?.name || 'doanh nghiệp này'} khỏi kết quả tìm việc và gợi ý của bạn?`, submitLabel: 'Chặn doanh nghiệp', danger: true }) : confirm(`Ẩn tin từ ${company?.name} khỏi kết quả tìm việc?`);
        if (ok) { const privacy = await fetch('/api/student/privacy', { credentials: 'same-origin' }).then(response => response.json()); const ids = [...new Set([...(privacy.blockedCompanies || []).map(item => item.id), block.dataset.blockCompany])]; const response = await fetch('/api/student/privacy', { method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ blockedCompanyIds: ids }) }); if (!response.ok) throw new Error('Không lưu được danh sách chặn.'); block.textContent = 'Đã chặn doanh nghiệp'; showStatus('Đã thêm doanh nghiệp vào danh sách chặn.'); }
      }
      if (report) {
        const form = window.ketnoiDialog ? await window.ketnoiDialog({ title: 'Báo cáo tin tuyển dụng', description: 'Mô tả dấu hiệu vi phạm để quản trị viên kiểm tra.', submitLabel: 'Gửi báo cáo', danger: true, fields: [{ name: 'reason', label: 'Lý do báo cáo *', type: 'textarea', required: true, minLength: 5, maxLength: 500, placeholder: 'Ví dụ: Yêu cầu đóng phí trước, thông tin sai sự thật…' }] }) : { reason: prompt('Lý do báo cáo tin tuyển dụng:') };
        if (form?.reason) { const response = await fetch(`/api/jobs/${encodeURIComponent(report.dataset.reportJob)}/report`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: form.reason }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); report.textContent = 'Đã gửi báo cáo'; showStatus('Đã gửi báo cáo để quản trị viên xem xét.'); }
      }
    } catch (error) { showStatus(error.message || 'Hãy đăng nhập bằng tài khoản sinh viên.', true); }
  });
}
loadJob().catch(error => { root.innerHTML = `<div class="s2-notice error">${escapeHtml(error.message)}</div>`; });
