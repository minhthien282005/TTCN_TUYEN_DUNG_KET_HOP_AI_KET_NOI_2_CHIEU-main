(() => {
  const pathname = window.location.pathname;
  const onHome = pathname === '/' || pathname === '/index.html';
  const header = document.querySelector('header');
  if (!header) return;
  let renderedIdentity = '';

  const SESSION_BIND_KEY = 'kn_session_bind';
  function isBrowserSessionBound(user, sessionId) {
    if (!user?.id || !sessionId) return false;
    try { return localStorage.getItem(SESSION_BIND_KEY) === `${user.id}:${sessionId}`; }
    catch { return false; }
  }
  function clearBrowserSession() {
    try { localStorage.removeItem(SESSION_BIND_KEY); } catch {}
  }

  function userIdentity(user) { return user ? `${user.id || user.email}:${user.role || ''}` : ''; }
  function allowedForRole(role, path) {
    const publicPages = path === '/' || path === '/index.html' || path === '/jobs.html' || path === '/job.html' || path.startsWith('/jobs/');
    if (!role) return publicPages;
    const sharedAuth = publicPages || ['/matches.html', '/ai-tools.html', '/notifications.html', '/privacy.html', '/sprint9/privacy.html'].includes(path);
    if (role === 'student') return sharedAuth || ['/apply.html', '/cv.html', '/applications.html', '/my-jobs.html', '/network.html', '/interviews.html', '/sprint7/interviews.html', '/coach.html', '/sprint8/coach.html', '/recommendations.html', '/sprint10/recommendations.html'].includes(path);
    if (role === 'employer') return sharedAuth || ['/employer.html', '/employer-profile.html', '/ats.html', '/network.html', '/interviews.html', '/sprint7/interviews.html', '/recommendations.html', '/sprint10/recommendations.html'].includes(path);
    if (role === 'admin') return path === '/' || path === '/index.html' || ['/moderation.html', '/admin.html', '/sprint9/admin.html', '/privacy.html', '/sprint9/privacy.html', '/quality.html', '/sprint10/quality.html', '/notifications.html'].includes(path);
    return publicPages;
  }
  function roleHome(role) { return ({ student: '/jobs.html', employer: '/employer.html', admin: '/moderation.html' })[role] || '/'; }

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const LANG_KEY = 'kn_lang';
  function getLang() {
    try { return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'vi'; }
    catch { return 'vi'; }
  }
  function setLang(next) {
    const lang = next === 'en' ? 'en' : 'vi';
    try { localStorage.setItem(LANG_KEY, lang); } catch {}
    document.documentElement.lang = lang;
    return lang;
  }
  const enMap = {
    'Việc làm': 'Jobs', 'Tìm việc': 'Find Jobs', 'Việc đã lưu & lịch sử': 'Saved & History', 'Gợi ý phù hợp': 'Smart Matches',
    'Gợi ý AI cá nhân hóa': 'AI Recommendations', 'Hồ sơ đã ứng tuyển': 'My Applications', 'Phỏng vấn & offer': 'Interviews & Offers',
    'CV & công cụ': 'CV & AI Tools', 'CV & hồ sơ': 'CV & Profile', 'CV & hồ sơ năng lực': 'CV & Portfolio', 'AI hỗ trợ': 'AI Assistant',
    'Hồ sơ & AI': 'Profile & AI', 'AI Coach': 'AI Career Coach', 'Công cụ AI': 'AI Writing Tools', 'Quyền riêng tư & dữ liệu': 'Privacy & Data',
    'Nhà tuyển dụng': 'For Employers', 'Kết nối': 'Network & Chat', 'Thông báo': 'Notifications',
    'Tuyển dụng': 'Recruiting', 'Đăng tuyển & quản lý tin': 'Post & Manage Jobs', 'Ứng viên phù hợp': 'Matched Candidates',
    'Quản lý ứng viên': 'ATS Pipeline', 'Doanh nghiệp': 'Company', 'Hồ sơ doanh nghiệp': 'Company Profile',
    'Tìm ứng viên & kết nối': 'Sourcing & Chat', 'Quản trị & kiểm duyệt': 'Moderation', 'An toàn & tuân thủ': 'Trust & Safety',
    'Theo dõi gợi ý AI': 'AI Ranking Quality', 'Quyền riêng tư': 'Privacy',
    'Đăng nhập': 'Sign in', 'Bắt đầu': 'Get started', 'Đăng xuất': 'Sign out',
    'Xác nhận thao tác': 'Confirm action', 'Xác nhận': 'Confirm', 'Hủy': 'Cancel'
  };
  const tr = label => getLang() === 'en' ? (enMap[label] || label) : label;
  window.ketnoiI18n = { getLang, setLang, t: tr };
  document.documentElement.lang = getLang();
  let lastRenderedUser = null;

  const routesByRole = {
    guest: [
      { label: 'Việc làm', items: [['/jobs.html', 'Tìm việc'], ['/matches.html', 'Gợi ý phù hợp']] },
      { label: 'CV & công cụ', items: [['/cv.html', 'CV & hồ sơ'], ['/ai-tools.html', 'AI hỗ trợ']] },
      ['/employer.html', 'Nhà tuyển dụng']
    ],
    student: [
      { label: 'Việc làm', items: [['/jobs.html', 'Tìm việc'], ['/my-jobs.html', 'Việc đã lưu & lịch sử'], ['/matches.html', 'Gợi ý phù hợp'], ['/recommendations.html', 'Gợi ý AI cá nhân hóa'], ['/applications.html', 'Hồ sơ đã ứng tuyển'], ['/interviews.html', 'Phỏng vấn & offer']] },
      { label: 'Hồ sơ & AI', items: [['/cv.html', 'CV & hồ sơ năng lực'], ['/coach.html', 'AI Coach'], ['/ai-tools.html', 'Công cụ AI'], ['/privacy.html', 'Quyền riêng tư & dữ liệu']] },
      ['/network.html', 'Kết nối'],
      ['/notifications.html', 'Thông báo']
    ],
    employer: [
      { label: 'Tuyển dụng', items: [['/employer.html', 'Đăng tuyển & quản lý tin'], ['/matches.html', 'Ứng viên phù hợp'], ['/recommendations.html', 'Gợi ý AI cá nhân hóa'], ['/ats.html', 'Quản lý ứng viên'], ['/interviews.html', 'Phỏng vấn & offer']] },
      { label: 'Doanh nghiệp', items: [['/employer-profile.html', 'Hồ sơ doanh nghiệp'], ['/network.html', 'Tìm ứng viên & kết nối'], ['/ai-tools.html', 'Công cụ AI'], ['/privacy.html', 'Quyền riêng tư & dữ liệu']] },
      ['/notifications.html', 'Thông báo']
    ],
    admin: [
      ['/moderation.html', 'Quản trị & kiểm duyệt'],
      ['/admin.html', 'An toàn & tuân thủ'],
      ['/quality.html', 'Theo dõi gợi ý AI'],
      ['/privacy.html', 'Quyền riêng tư']
    ]
  };

  function activeHref(user) {
    if (pathname === '/jobs.html' || pathname === '/job.html' || pathname.startsWith('/jobs/') || pathname === '/apply.html') return '/jobs.html';
    if (pathname === '/matches.html') return '/matches.html';
    if (pathname === '/ai-tools.html') return '/ai-tools.html';
    if (pathname === '/cv.html') return '/cv.html';
    if (pathname === '/applications.html') return '/applications.html';
    if (pathname === '/interviews.html' || pathname === '/sprint7/interviews.html') return '/interviews.html';
    if (pathname === '/coach.html' || pathname === '/sprint8/coach.html') return '/coach.html';
    if (pathname === '/notifications.html') return '/notifications.html';
    if (pathname === '/network.html') return '/network.html';
    if (pathname === '/employer-profile.html') return user?.role === 'employer' ? '/employer-profile.html' : '';
    if (pathname === '/my-jobs.html') return user?.role === 'student' ? '/my-jobs.html' : '';
    if (pathname === '/employer.html') return user?.role === 'employer' ? '/employer.html' : '';
    if (pathname === '/ats.html') return '/ats.html';
    if (pathname === '/moderation.html') return '/moderation.html';
    if (pathname === '/admin.html' || pathname === '/sprint9/admin.html') return '/admin.html';
    if (pathname === '/privacy.html' || pathname === '/sprint9/privacy.html') return '/privacy.html';
    if (pathname === '/recommendations.html' || pathname === '/sprint10/recommendations.html') return '/recommendations.html';
    if (pathname === '/quality.html' || pathname === '/sprint10/quality.html') return '/quality.html';
    return '';
  }

  function refreshUnreadBadge(user) {
    if (!user) return;
    fetch('/api/sprint4/notifications', { credentials: 'same-origin', cache: 'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        const link = document.querySelector('#s4-notifications-link');
        if (!link) return;
        const count = Number(data?.unread) || 0;
        const baseLabel = escapeHtml(tr('Thông báo'));
        link.innerHTML = count > 0
          ? `${baseLabel} <span class="nav-unread-badge" aria-label="${count}">${Math.min(count, 99)}</span>`
          : baseLabel;
      })
      .catch(() => {});
  }

  function renderNavigation(user) {
    const nav = document.querySelector('#primary-nav');
    if (!nav) return;
    lastRenderedUser = user || null;
    renderedIdentity = userIdentity(user);
    const links = routesByRole[user?.role] || routesByRole.guest;
    const selected = activeHref(user);
    const langBtn = document.querySelector('#site-lang-toggle');
    if (langBtn) {
      const cur = getLang();
      langBtn.textContent = cur === 'en' ? 'EN · VI' : 'VI · EN';
      langBtn.setAttribute('aria-label', cur === 'en' ? 'Switch language to Vietnamese' : 'Chuyển ngôn ngữ sang Tiếng Anh');
    }
    const linkMarkup = ([href, label]) => `<a${href === '/notifications.html' ? ' id="s4-notifications-link"' : ''} href="${href}"${href === selected ? ' aria-current="page"' : ''}>${escapeHtml(tr(label))}</a>`;
    nav.innerHTML = links.map((item, index) => {
      if (Array.isArray(item)) return `<a class="nav-direct${item[0] === selected ? ' is-active' : ''}"${item[0] === '/notifications.html' ? ' id="s4-notifications-link"' : ''} href="${item[0]}"${item[0] === selected ? ' aria-current="page"' : ''}>${escapeHtml(tr(item[1]))}</a>`;
      const active = item.items.some(([href]) => href === selected);
      return `<div class="nav-group${active ? ' has-active' : ''}"><button class="nav-menu-toggle" type="button" aria-expanded="false" aria-controls="site-menu-${index}"><span>${escapeHtml(tr(item.label))}</span><svg aria-hidden="true" viewBox="0 0 12 12"><path d="m2.5 4.5 3.5 3 3.5-3"/></svg></button><div class="nav-dropdown" id="site-menu-${index}" aria-hidden="true" inert>${item.items.map(linkMarkup).join('')}</div></div>`;
    }).join('');
    refreshUnreadBadge(user);

    if (onHome) return; // Sprint 1 owns the homepage account controls.
    const actions = document.querySelector('#nav-actions');
    if (!actions) return;
    if (!user) {
      const next = `${pathname}${window.location.search}${window.location.hash}`;
      const loginUrl = `/?${new URLSearchParams({ open: 'login', next })}`;
      const registerUrl = `/?${new URLSearchParams({ open: 'register', next })}`;
      actions.innerHTML = `<a class="btn btn-quiet" href="${loginUrl}">${escapeHtml(tr('Đăng nhập'))}</a><a class="btn btn-primary btn-small" href="${registerUrl}">${escapeHtml(tr('Bắt đầu'))} <span aria-hidden="true">↗</span></a>`;
      return;
    }
    const name = user.profile?.fullName || user.email;
    const initial = String(name || 'U').trim().charAt(0).toUpperCase();
    actions.innerHTML = `<a class="btn btn-quiet nav-user-chip" href="/?open=account" aria-label="Tài khoản ${escapeHtml(name)}"><span class="nav-user-avatar" aria-hidden="true">${escapeHtml(initial)}</span><span class="nav-user-name">${escapeHtml(name)}</span></a><button class="btn btn-primary btn-small" id="site-logout" type="button">${escapeHtml(tr('Đăng xuất'))}</button>`;
  }

  header.className = 'topbar site-header';
  header.innerHTML = `
    <a class="brand" href="/" aria-label="KETNOI — Trang chủ">
      <span class="brand-mark"><img src="/logo-mark.svg" alt=""></span>
      <span class="brand-wordmark">KETNOI</span>
    </a>
    <nav class="desktop-nav site-nav" id="primary-nav" aria-label="Điều hướng chính"></nav>
    <button class="nav-lang-btn" id="site-lang-toggle" type="button">VI · EN</button>
    <div class="nav-actions site-actions" id="nav-actions"></div>
    <button class="mobile-menu" id="mobile-menu" aria-label="Mở menu" aria-expanded="false" aria-controls="primary-nav">☰</button>`;

  window.ketnoiDialog = function ketnoiDialog({ title = 'Xác nhận thao tác', description = '', fields = [], submitLabel = 'Xác nhận', cancelLabel = 'Hủy', danger = false } = {}) {
    return new Promise(resolve => {
      const dialog = document.createElement('dialog');
      dialog.className = 'kn-dialog';
      const fieldsMarkup = fields.map(field => {
        const type = field.type || 'text';
        const req = field.required ? 'required' : '';
        const minLen = field.minLength ? `minlength="${Number(field.minLength)}"` : '';
        const maxLen = field.maxLength ? `maxlength="${Number(field.maxLength)}"` : '';
        const min = field.min !== undefined ? `min="${escapeHtml(field.min)}"` : '';
        const max = field.max !== undefined ? `max="${escapeHtml(field.max)}"` : '';
        const step = field.step !== undefined ? `step="${escapeHtml(field.step)}"` : '';
        const val = field.value !== undefined ? escapeHtml(field.value) : '';
        const ph = field.placeholder ? `placeholder="${escapeHtml(field.placeholder)}"` : '';
        let control = '';
        if (type === 'textarea') {
          control = `<textarea name="${escapeHtml(field.name)}" rows="${Number(field.rows) || 3}" ${req} ${minLen} ${maxLen} ${ph}>${val}</textarea>`;
        } else if (type === 'select') {
          control = `<select name="${escapeHtml(field.name)}" ${req}>${(field.options || []).map(opt => `<option value="${escapeHtml(opt.value)}" ${opt.value === field.value ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`).join('')}</select>`;
        } else {
          control = `<input type="${escapeHtml(type)}" name="${escapeHtml(field.name)}" value="${val}" ${req} ${minLen} ${maxLen} ${min} ${max} ${step} ${ph}>`;
        }
        return `<label class="kn-dialog-field"><span>${escapeHtml(field.label)}</span>${control}</label>`;
      }).join('');
      dialog.innerHTML = `<form class="kn-dialog-form" method="dialog"><h3>${escapeHtml(title)}</h3>${description ? `<p class="kn-dialog-desc">${escapeHtml(description)}</p>` : ''}${fieldsMarkup}<div class="kn-dialog-actions"><button type="button" class="kn-dialog-cancel">${escapeHtml(cancelLabel)}</button><button type="submit" class="kn-dialog-submit${danger ? ' is-danger' : ''}">${escapeHtml(submitLabel)}</button></div></form>`;
      document.body.appendChild(dialog);
      let settled = false;
      const finish = value => {
        if (settled) return;
        settled = true;
        if (dialog.open) dialog.close();
        dialog.remove();
        resolve(value);
      };
      dialog.querySelector('.kn-dialog-cancel').addEventListener('click', () => finish(null));
      dialog.addEventListener('cancel', event => { event.preventDefault(); finish(null); });
      dialog.addEventListener('click', event => { if (event.target === dialog) finish(null); });
      dialog.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        finish(fields.length ? data : true);
      });
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      const firstInput = dialog.querySelector('input,select,textarea,.kn-dialog-submit');
      firstInput?.focus();
    });
  };

  function loginRedirectUrl() {
    const next = `${pathname}${window.location.search}${window.location.hash}`;
    return `/?${new URLSearchParams({ open: 'login', next })}`;
  }

  async function resolveVerifiedUser(data) {
    let user = data?.user || null;
    if (user && !isBrowserSessionBound(user, data?.sessionId)) {
      await fetch('/api/logout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ localOnly: true }) }).catch(() => {});
      clearBrowserSession();
      user = null;
    }
    return user;
  }

  window.ketnoiUpdateSiteNav = renderNavigation;
  window.addEventListener('ketnoi:auth-changed', event => renderNavigation(event.detail?.user || null));
  renderNavigation(null);
  if (!onHome) {
    fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(async data => {
        const user = await resolveVerifiedUser(data);
        if (!user && !allowedForRole(null, pathname)) {
          window.location.replace(loginRedirectUrl());
          return;
        }
        if (user && !allowedForRole(user.role, pathname)) {
          window.location.replace(roleHome(user.role));
          return;
        }
        renderNavigation(user);
      })
      .catch(() => {
        if (!allowedForRole(null, pathname)) window.location.replace(loginRedirectUrl());
        else renderNavigation(null);
      });
  }

  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(async data => {
        const user = await resolveVerifiedUser(data);
        if (!user && !allowedForRole(null, pathname)) { window.location.replace(loginRedirectUrl()); return; }
        if (user && !allowedForRole(user.role, pathname)) { window.location.replace(roleHome(user.role)); return; }
        if (userIdentity(user) === renderedIdentity) { renderNavigation(user); return; }
        window.location.reload();
      })
      .catch(() => window.location.reload());
  });

  function setDropdown(group, open) {
    group.classList.toggle('is-open', open);
    group.querySelector('.nav-menu-toggle')?.setAttribute('aria-expanded', String(open));
    const menu = group.querySelector('.nav-dropdown');
    if (menu) { menu.inert = !open; menu.setAttribute('aria-hidden', String(!open)); }
  }
  function closeDropdowns(except = null) {
    document.querySelectorAll('.nav-group.is-open').forEach(group => {
      if (group === except) return;
      setDropdown(group, false);
    });
  }
  function openDropdown(group) { closeDropdowns(group); setDropdown(group, true); }
  function scheduleDropdownClose(group) {
    window.setTimeout(() => {
      const focused = group.contains(document.activeElement) && !document.activeElement.matches('.nav-menu-toggle');
      if (group.matches(':hover') || focused) return;
      setDropdown(group, false);
    }, 140);
  }
  document.addEventListener('pointerover', event => {
    if (event.pointerType !== 'mouse') return;
    const group = event.target.closest('.nav-group');
    if (group && !group.contains(event.relatedTarget)) openDropdown(group);
  });
  document.addEventListener('pointerout', event => {
    if (event.pointerType !== 'mouse') return;
    const group = event.target.closest('.nav-group');
    if (group && !group.contains(event.relatedTarget)) scheduleDropdownClose(group);
  });
  document.addEventListener('focusin', event => {
    const group = event.target.closest('.nav-group'); if (group) openDropdown(group);
  });
  document.addEventListener('focusout', event => {
    const group = event.target.closest('.nav-group');
    if (group && !group.contains(event.relatedTarget)) scheduleDropdownClose(group);
  });
  document.addEventListener('click', event => {
    const langToggle = event.target.closest('#site-lang-toggle');
    if (langToggle) {
      const next = setLang(getLang() === 'en' ? 'vi' : 'en');
      renderNavigation(lastRenderedUser);
      window.dispatchEvent(new CustomEvent('ketnoi:lang-changed', { detail: { lang: next } }));
      return;
    }
    const toggle = event.target.closest('.nav-menu-toggle');
    if (toggle) {
      const group = toggle.closest('.nav-group'); const opening = !group.classList.contains('is-open') || (event.detail > 0 && group.matches(':hover'));
      closeDropdowns(group);
      setDropdown(group, opening);
      if (opening && event.detail === 0) group.querySelector('.nav-dropdown a')?.focus();
      return;
    }
    if (event.target.closest('.nav-dropdown a')) closeDropdowns();
    else if (!event.target.closest('.nav-group')) closeDropdowns();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      const openGroup = document.querySelector('.nav-group.is-open'); closeDropdowns();
      openGroup?.querySelector('.nav-menu-toggle')?.focus();
      const nav = document.querySelector('#primary-nav'); const button = document.querySelector('#mobile-menu');
      if (nav?.classList.contains('mobile-open')) { nav.classList.remove('mobile-open'); button?.setAttribute('aria-expanded', 'false'); }
    }
    if (event.key === 'ArrowDown' && event.target.matches('.nav-menu-toggle')) {
      event.preventDefault(); const group = event.target.closest('.nav-group');
      if (!group.classList.contains('is-open')) event.target.click();
      group.querySelector('.nav-dropdown a')?.focus();
    }
  });

  // The homepage account app handles its own mobile menu through delegated events.
  if (onHome) return;

  document.addEventListener('click', event => {
    const logout = event.target.closest('#site-logout');
    if (logout) {
      logout.disabled = true;
      fetch('/api/logout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' })
        .then(response => {
          if (!response.ok) throw new Error('Đăng xuất chưa thành công.');
          clearBrowserSession();
          if (!allowedForRole(null, pathname)) window.location.assign('/?open=login');
          else window.location.reload();
        })
        .catch(() => { logout.disabled = false; });
      return;
    }
    const nav = document.querySelector('#primary-nav');
    const button = document.querySelector('#mobile-menu');
    if (event.target.closest('#mobile-menu')) {
      const expanded = nav.classList.toggle('mobile-open');
      button.setAttribute('aria-expanded', String(expanded));
      button.setAttribute('aria-label', expanded ? 'Đóng menu' : 'Mở menu');
    } else if (event.target.closest('#primary-nav a')) {
      nav.classList.remove('mobile-open');
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-label', 'Mở menu');
    } else if (button?.getAttribute('aria-expanded') === 'true' && !event.target.closest('.site-header')) {
      nav.classList.remove('mobile-open');
      button.setAttribute('aria-expanded', 'false');
    }
  });
})();
