(() => {
  const $ = selector => document.querySelector(selector);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const api = async path => {
    const response = await fetch(path, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || 'Không tải được gợi ý.');
      error.status = response.status;
      throw error;
    }
    return data;
  };
  const percent = value => Math.max(0, Math.min(100, Number(value) || 0));
  const applyMeters = () => {
    document.querySelectorAll('[data-meter-width]').forEach(bar => {
      bar.style.width = `${percent(bar.dataset.meterWidth)}%`;
    });
  };

  function renderRadarExplain(item, isStudent = true) {
    const b = item.breakdown || { skills: item.score || 60, role: 60, evidence: 65, location: 70, type: 70 };
    const axes = [
      { key: 'skills', short: 'Kỹ năng', full: 'Kỹ năng chuyên môn (55%)', val: percent(b.skills) },
      { key: 'role', short: 'Định hướng', full: 'Định hướng vị trí (20%)', val: percent(b.role) },
      { key: 'evidence', short: 'Dự án/CV', full: 'Hồ sơ & dự án (10%)', val: percent(b.evidence) },
      { key: 'location', short: 'Địa điểm', full: 'Địa điểm & hình thức (10%)', val: percent(b.location) },
      { key: 'type', short: 'Loại hình', full: 'Loại công việc (5%)', val: percent(b.type) }
    ];
    const cx = 110, cy = 102, R = 62;
    const pt = (idx, ratio) => {
      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
      return `${(cx + Math.cos(angle) * R * ratio).toFixed(1)},${(cy + Math.sin(angle) * R * ratio).toFixed(1)}`;
    };
    const rings = [0.35, 0.7, 1].map(r => `<polygon points="${axes.map((_, i) => pt(i, r)).join(' ')}" fill="none" stroke="#dbeafe" stroke-width="1"/>`).join('');
    const spokes = axes.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${pt(i, 1).split(',')[0]}" y2="${pt(i, 1).split(',')[1]}" stroke="#e2e8f0" stroke-width="1"/>`).join('');
    const dataPoly = axes.map((a, i) => pt(i, Math.max(0.14, a.val / 100))).join(' ');
    const dots = axes.map((a, i) => {
      const [x, y] = pt(i, Math.max(0.14, a.val / 100)).split(',');
      return `<circle cx="${x}" cy="${y}" r="3.5" fill="#1d4ed8"/>`;
    }).join('');
    const labels = axes.map((a, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      const lx = (cx + Math.cos(angle) * (R + 24)).toFixed(1);
      const ly = (cy + Math.sin(angle) * (R + 16) + 4).toFixed(1);
      return `<text x="${lx}" y="${ly}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#475569">${escape(a.short)}</text>`;
    }).join('');

    const bars = axes.map(a => `
      <div class="s5-axis-row">
        <div class="s5-axis-head"><span>${escape(a.full)}</span><strong>${a.val}%</strong></div>
        <div class="s5-axis-track"><i data-meter-width="${a.val}"></i></div>
      </div>`).join('');

    const missingHtml = isStudent && (item.missingSkills || []).length
      ? `<div class="s5-gap-cta">
           <span>Cần bổ sung: <strong>${item.missingSkills.slice(0, 4).map(escape).join(', ')}</strong></span>
           <a class="s5-coach-btn" href="/coach.html">🎯 Học bù với AI Coach ↗</a>
         </div>`
      : !isStudent
        ? `<div class="s5-gap-cta">
             <span>Ứng viên bật hồ sơ công khai · Phù hợp vị trí <strong>${escape(item.job?.title || '')}</strong></span>
             <a class="s5-coach-btn" href="/network.html">💬 Tìm &amp; gửi lời mời kết nối ↗</a>
           </div>`
        : '';

    return `
      <div class="s5-xai-grid">
        <div class="s5-radar-box" aria-hidden="true">
          <svg viewBox="0 0 220 200" width="210" height="190">
            ${rings}${spokes}
            <polygon points="${dataPoly}" fill="rgba(29,78,216,0.18)" stroke="#1d4ed8" stroke-width="2"/>
            ${dots}${labels}
          </svg>
        </div>
        <div class="s5-xai-bars">
          ${bars}
          <ul>${(item.reasons || []).map(reason => `<li>${escape(reason)}</li>`).join('')}</ul>
          ${missingHtml}
        </div>
      </div>`;
  }

  const renderJobs = matches => {
    $('#s5-title').textContent = 'Cơ hội dành cho bạn';
    $('#s5-subtitle').textContent = `${matches.length} công việc được đối chiếu đa chiều với kỹ năng, dự án và định hướng của bạn.`;
    if (!matches.length) {
      $('#s5-list').innerHTML = '<article class="s5-empty"><span>✦</span><h3>Chưa có gợi ý nổi bật</h3><p>Thêm kỹ năng, vị trí mong muốn và địa điểm vào hồ sơ để AI hiểu rõ hơn điều bạn đang tìm.</p><a href="/cv.html" class="s5-button">Cập nhật hồ sơ</a><a href="/jobs.html" class="s5-text-link">Tự tìm việc →</a></article>';
      return;
    }
    $('#s5-list').innerHTML = matches.map((item, idx) => {
      const matchedSet = new Set((item.matchedSkills || []).map(s => s.toLowerCase()));
      const companyHref = item.companyId ? `/company.html?id=${encodeURIComponent(item.companyId)}` : '';
      return `<article class="s5-card">
        <div class="s5-card-main">
          <div class="s5-job-content">
            <div class="s5-company-icon" aria-hidden="true">${escape((item.company || 'K').slice(0, 1).toUpperCase())}</div>
            <div class="s5-kicker">${escape(item.type || 'Cơ hội nghề nghiệp')} · ${escape(item.workMode || item.location || 'Linh hoạt')}</div>
            <h3><a href="${escape(item.href)}">${escape(item.title)}</a></h3>
            <p class="s5-company">${companyHref ? `<a class="s5-company-link" href="${escape(companyHref)}">${escape(item.company)}</a>` : escape(item.company)}${item.companyVerified ? ' <span class="s5-verified">✓ Đã xác minh</span>' : ''}</p>
            <div class="s5-tags">${(item.skills || []).slice(0, 7).map(skill => `<span class="${matchedSet.has(String(skill).toLowerCase()) ? 'matched' : 'missing-tag'}">${matchedSet.has(String(skill).toLowerCase()) ? '✓ ' : ''}${escape(skill)}</span>`).join('') || '<span>Thông tin kỹ năng đang được cập nhật</span>'}</div>
          </div>
          <div class="s5-score">
            <strong>${percent(item.score)}%</strong>
            <span>phù hợp</span>
            <div class="s5-meter"><i data-meter-width="${percent(item.score)}"></i></div>
          </div>
        </div>
        <details class="s5-reasons" ${idx === 0 ? 'open' : ''}>
          <summary>Biểu đồ phân tích độ khớp 5 chiều (Explainable AI)</summary>
          ${renderRadarExplain(item, true)}
        </details>
        <div class="s5-card-foot">
          <span>${escape(item.location || 'Địa điểm linh hoạt')}${item.salaryMin ? ` · ${Number(item.salaryMin).toLocaleString('vi-VN')}–${Number(item.salaryMax || item.salaryMin).toLocaleString('vi-VN')} đ/tháng` : ''}</span>
          <a class="s5-button" href="${escape(item.href)}">Xem công việc <span>↗</span></a>
        </div>
      </article>`;
    }).join('');
    applyMeters();
  };

  const renderCandidates = matches => {
    $('#s5-title').textContent = 'Ứng viên được gợi ý';
    $('#s5-subtitle').textContent = `${matches.length} gợi ý ghép theo tin đã công khai và hồ sơ sinh viên bật chế độ công khai.`;
    $('#s5-profile-link').href = '/employer.html';
    $('#s5-profile-link').textContent = 'Quản lý tin tuyển dụng ↗';
    if (!matches.length) {
      $('#s5-list').innerHTML = '<article class="s5-empty"><span>✦</span><h3>Chưa có ứng viên phù hợp</h3><p>Hãy kiểm tra tin đang ở trạng thái công khai, nêu kỹ năng bắt buộc cụ thể và ứng viên đã bật chế độ công khai hồ sơ.</p><a href="/employer.html" class="s5-button">Quản lý tin tuyển dụng</a></article>';
      return;
    }
    $('#s5-list').innerHTML = matches.map((item, idx) => {
      const matchedSet = new Set((item.matchedSkills || []).map(s => s.toLowerCase()));
      return `<article class="s5-card">
        <div class="s5-card-main">
          <div class="s5-job-content">
            <div class="s5-company-icon s5-avatar" aria-hidden="true">${escape((item.candidate.name || 'Ứ').slice(0, 1).toUpperCase())}</div>
            <div class="s5-kicker">Gợi ý cho tin: ${escape(item.job.title)}</div>
            <h3>${escape(item.candidate.name)}</h3>
            <p class="s5-company">${escape([item.candidate.major, item.candidate.school, item.candidate.location].filter(Boolean).join(' · ') || 'Hồ sơ sinh viên công khai')}</p>
            <div class="s5-tags">${(item.candidate.skills || []).slice(0, 8).map(skill => `<span class="${matchedSet.has(String(skill).toLowerCase()) ? 'matched' : ''}">${escape(skill)}</span>`).join('')}</div>
          </div>
          <div class="s5-score">
            <strong>${percent(item.score)}%</strong>
            <span>phù hợp</span>
            <div class="s5-meter"><i data-meter-width="${percent(item.score)}"></i></div>
          </div>
        </div>
        <details class="s5-reasons" ${idx === 0 ? 'open' : ''}>
          <summary>Biểu đồ phân tích độ khớp 5 chiều (Explainable AI)</summary>
          ${renderRadarExplain(item, false)}
          <p class="s5-private-note">Thông tin liên hệ và tệp CV riêng tư không được hiển thị qua gợi ý này cho tới khi hai bên kết nối.</p>
        </details>
      </article>`;
    }).join('');
    applyMeters();
  };

  api('/api/sprint5/matches').then(data => {
    $('#s5-notice')?.remove();
    if (data.role === 'student') {
      renderJobs(data.matches);
      if (!data.profileComplete) {
        const note = document.createElement('p');
        note.className = 's5-inline-note';
        note.textContent = 'Hồ sơ chưa công khai hoặc còn thiếu kỹ năng; bật hiển thị công khai nếu bạn muốn nhà tuyển dụng tìm thấy mình.';
        $('.s5-intro')?.append(note);
      }
    } else if (data.role === 'employer') {
      if (!data.hasCompany) {
        $('#s5-list').innerHTML = '<article class="s5-empty"><h3>Hoàn thiện hồ sơ doanh nghiệp</h3><p>Tạo hồ sơ doanh nghiệp và đăng tin công khai để nhận gợi ý ứng viên.</p><a href="/employer-profile.html" class="s5-button">Hồ sơ doanh nghiệp</a></article>';
        return;
      }
      renderCandidates(data.matches);
    }
  }).catch(error => {
    if ($('#s5-notice')) $('#s5-notice').innerHTML = error.status === 401 ? 'Đăng nhập để xem gợi ý riêng theo tài khoản. <a href="/?open=login&amp;next=%2Fmatches.html">Đăng nhập</a>' : escape(error.message);
    $('#s5-list').innerHTML = error.status === 401 ? '<article class="s5-empty"><span>✦</span><h3>Gợi ý hai chiều, cá nhân hóa</h3><p>Sinh viên xem công việc khớp với CV. Nhà tuyển dụng tìm hồ sơ công khai phù hợp với tin đang tuyển.</p><a href="/?open=login&amp;next=%2Fmatches.html" class="s5-button">Đăng nhập để tiếp tục</a></article>' : '';
  });
})();
