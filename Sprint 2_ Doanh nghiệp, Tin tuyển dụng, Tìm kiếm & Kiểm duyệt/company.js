'use strict';
(() => {
  const root = document.querySelector('#company-page');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const slugify = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  async function loadCompanyPage() {
    const params = new URLSearchParams(location.search);
    const idOrSlug = params.get('id') || params.get('slug') || '';
    if (!idOrSlug) throw new Error('Chưa có mã hoặc đường dẫn doanh nghiệp.');
    const res = await fetch(`/api/companies/${encodeURIComponent(idOrSlug)}`, { credentials: 'same-origin' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Không tìm thấy doanh nghiệp.');
    const { company, jobs = [] } = data;
    document.title = `${company.name} — Tuyển dụng | Ketnoi`;

    const branches = (company.branches || []).map(b => typeof b === 'string' ? b : [b?.name, b?.address].filter(Boolean).join(' · ')).filter(Boolean);
    const benefits = company.benefits || [];

    const jobsHtml = jobs.length ? jobs.map(job => {
      const href = `/jobs/${slugify(job.title)}--${encodeURIComponent(job.id)}`;
      const salary = job.salaryMin || job.salaryMax
        ? `${job.salaryMin ? Number(job.salaryMin).toLocaleString('vi-VN') : 'Thỏa thuận'} – ${job.salaryMax ? Number(job.salaryMax).toLocaleString('vi-VN') : 'Thỏa thuận'} VNĐ/tháng`
        : 'Mức lương thỏa thuận';
      const skills = (job.skills || []).slice(0, 5).map(s => `<span class="s2-job-chip">${esc(typeof s === 'string' ? s : s.skill || '')}</span>`).join('');
      return `<article class="s2-public-card s2-job-card">
        <div class="s2-job-card-content">
          <div class="s2-job-card-top">
            <span class="s2-job-verified">✓ Đang tuyển dụng</span>
            <span class="s2-job-date">${job.expiresAt ? `Hạn ${new Date(job.expiresAt).toLocaleDateString('vi-VN')}` : ''}</span>
          </div>
          <h3><a href="${esc(href)}">${esc(job.title)}</a></h3>
          <p class="s2-meta">${esc(job.location || company.location || 'Toàn quốc')} · ${esc(job.type)} · ${esc(job.workMode)}</p>
          <p class="s2-description">${esc((job.description || '').slice(0, 220))}${(job.description || '').length > 220 ? '…' : ''}</p>
          <div class="s2-job-tags">${skills}</div>
          <p class="s2-salary">↗ ${esc(salary)}</p>
          <div class="s2-actions"><a class="s2-detail-link" href="${esc(href)}">Xem chi tiết &amp; ứng tuyển ↗</a></div>
        </div>
      </article>`;
    }).join('') : '<p class="s2-muted">Hiện doanh nghiệp chưa có vị trí nào đang mở công khai.</p>';

    root.innerHTML = `
      <section class="s2-panel" style="margin-top:0">
        <p class="s2-eyebrow">THƯƠNG HIỆU TUYỂN DỤNG ${company.verified ? '· ✓ ĐÃ XÁC MINH' : ''}</p>
        <h1 style="margin:8px 0 10px;font-size:clamp(28px,4.5vw,42px)">${esc(company.name)}</h1>
        <p class="s2-detail-company">${esc([company.industry, company.location, company.size].filter(Boolean).join(' · '))}</p>
        ${company.website ? `<p style="margin-top:8px"><a href="${esc(company.website)}" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8;font-weight:600">🌐 ${esc(company.website)} ↗</a></p>` : ''}
        ${company.description ? `<section class="s2-detail-section"><h2>Giới thiệu doanh nghiệp</h2><p>${esc(company.description)}</p></section>` : ''}
        ${company.culture ? `<section class="s2-detail-section"><h2>Văn hóa &amp; môi trường làm việc</h2><p>${esc(company.culture)}</p></section>` : ''}
        ${benefits.length ? `<section class="s2-detail-section"><h2>Phúc lợi nổi bật</h2><div class="s2-detail-tags" style="margin:12px 0 0">${benefits.map(b => `<span>✓ ${esc(b)}</span>`).join('')}</div></section>` : ''}
        ${branches.length ? `<section class="s2-detail-section"><h2>Văn phòng &amp; chi nhánh</h2>${branches.map(b => `<p>📍 ${esc(b)}</p>`).join('')}</section>` : ''}
      </section>
      <section class="s2-panel">
        <div class="s2-panel-title">
          <div><h2>Vị trí đang mở tuyển <span class="s2-badge-count">${jobs.length}</span></h2></div>
        </div>
        <div class="s2-public-jobs" style="margin-top:16px">${jobsHtml}</div>
      </section>`;
  }

  loadCompanyPage().catch(err => {
    root.innerHTML = `<div class="s2-notice error">${esc(err.message)}</div>`;
  });
})();
