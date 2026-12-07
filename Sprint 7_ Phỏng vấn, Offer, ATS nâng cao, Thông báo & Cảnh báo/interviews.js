(() => {
  const $ = selector => document.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const labels = { proposed: 'Chờ xác nhận', confirmed: 'Đã xác nhận', declined: 'Đã từ chối', cancelled: 'Đã hủy', completed: 'Đã hoàn tất', pending: 'Chờ phản hồi', accepted: 'Đã chấp nhận', hired: 'Đã tuyển dụng' };
  const api = async (url, options = {}) => { const response = await fetch(url, { credentials: 'same-origin', ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) } }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || `Yêu cầu lỗi (${response.status}).`); return data; };
  const alert = message => { const node = $('#s7-alert'); node.textContent = message; node.hidden = !message; };
  const button = (label, action, id, klass = '') => `<button class="s7-btn ${klass}" data-action="${action}" data-id="${esc(id)}">${label}</button>`;
  const empty = text => `<div class="s7-empty">${text}</div>`;
  let cachedInterviews = [];
  const toIcsUtc = iso => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const icsEscape = v => String(v ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');
  function downloadInterviewIcs(item) {
    const startMs = Date.parse(item.startsAt);
    if (!Number.isFinite(startMs)) return;
    const endMs = startMs + (Number(item.durationMinutes) || 60) * 60_000;
    const title = `Phỏng vấn: ${item.application?.jobTitle || 'Ketnoi'}${item.application?.candidateName ? ` — ${item.application.candidateName}` : ''}`;
    const loc = item.meetingUrl || item.location || 'Trực tuyến';
    const desc = [item.notes, item.meetingUrl ? `Liên kết họp: ${item.meetingUrl}` : ''].filter(Boolean).join('\n');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Ketnoi//Interview Scheduler//VI',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${item.id}@ketnoi.local`,
      `DTSTAMP:${toIcsUtc(new Date().toISOString())}`,
      `DTSTART:${toIcsUtc(new Date(startMs).toISOString())}`,
      `DTEND:${toIcsUtc(new Date(endMs).toISOString())}`,
      `SUMMARY:${icsEscape(title)}`,
      `LOCATION:${icsEscape(loc)}`,
      `DESCRIPTION:${icsEscape(desc)}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ketnoi-phong-van-${item.id.slice(0, 8)}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  function render(data, role) {
    cachedInterviews = data.interviews || [];
    $('#s7-applications-panel').hidden = role !== 'employer';
    const topLink = document.querySelector('.s7-link');
    if (topLink && role === 'employer') { topLink.href = '/ats.html'; topLink.textContent = 'Quản lý ATS →'; }
    if (role === 'employer') $('#s7-applications').innerHTML = data.applications.length ? data.applications.filter(app => !['rejected', 'withdrawn', 'hired'].includes(app.status)).map(app => `<div class="s7-item"><h3>${esc(app.jobTitle)} · ${esc(app.candidateName)}</h3><p>Trạng thái: ${esc(labels[app.status] || app.status)}</p><div class="s7-actions">${button('Lên lịch phỏng vấn', 'schedule', app.id)}${button('Gửi offer', 'send-offer', app.id, 'secondary')}</div></div>`).join('') : empty('Chưa có hồ sơ cần xử lý.');
    const upcoming = data.interviews.filter(item => item.status === 'confirmed' && Date.parse(item.startsAt) > Date.now()).length;
    $('#s7-metrics').innerHTML = `<div class="s7-metric"><strong>${upcoming}</strong><span>Lịch sắp diễn ra</span></div><div class="s7-metric"><strong>${data.alerts.pendingConfirmations}</strong><span>Lời mời phỏng vấn chờ phản hồi</span></div><div class="s7-metric"><strong>${data.alerts.pendingOffers}</strong><span>Offer đang chờ phản hồi</span></div><div class="s7-metric"><strong>${data.alerts.staleApplications}</strong><span>Hồ sơ quá 7 ngày chưa cập nhật</span></div>`;
    $('#s7-interviews').innerHTML = data.interviews.length ? data.interviews.map(item => {
      const date = new Date(item.startsAt).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
      const mode = { online: 'Trực tuyến', onsite: 'Tại văn phòng', phone: 'Điện thoại' }[item.mode] || item.mode;
      const icsBtn = ['proposed', 'confirmed', 'completed'].includes(item.status) ? button('📅 Tải lịch .ics', 'ics', item.id, 'secondary') : '';
      const actions = (item.status === 'proposed' && role === 'student' ? button('Xác nhận', 'confirm', item.id) + button('Từ chối', 'decline', item.id, 'danger') : item.status === 'proposed' && role === 'employer' ? button('Hủy lịch', 'cancel', item.id, 'danger') : item.status === 'confirmed' && role === 'employer' ? button('Đánh dấu hoàn tất', 'complete', item.id, 'secondary') + button('Hủy lịch', 'cancel', item.id, 'danger') : '') + icsBtn;
      return `<div class="s7-item"><h3>${esc(item.application?.jobTitle || 'Phỏng vấn')} <span class="s7-badge">${esc(labels[item.status] || item.status)}</span></h3><p>${esc(date)} · ${esc(mode)} · ${item.durationMinutes} phút</p>${item.application?.candidateName ? `<p>Ứng viên: ${esc(item.application.candidateName)}</p>` : ''}${item.location ? `<p>Địa điểm: ${esc(item.location)}</p>` : ''}${item.meetingUrl ? `<p><a href="${esc(item.meetingUrl)}" target="_blank" rel="noopener noreferrer">Mở liên kết cuộc họp</a></p>` : ''}${item.notes ? `<p>${esc(item.notes)}</p>` : ''}<div class="s7-actions">${actions}</div></div>`;
    }).join('') : empty('Chưa có lịch phỏng vấn nào.');
    $('#s7-offers').innerHTML = data.offers.length ? data.offers.map(item => `<div class="s7-item"><h3>${esc(item.application?.jobTitle || 'Offer')} <span class="s7-badge">${esc(labels[item.status] || item.status)}</span></h3><p>Mức lương: ${Number(item.salaryMin).toLocaleString('vi-VN')} – ${Number(item.salaryMax).toLocaleString('vi-VN')} ${esc(item.currency)}</p><p>Hạn phản hồi: ${esc(new Date(item.expiresAt).toLocaleDateString('vi-VN'))}</p>${item.terms ? `<p>${esc(item.terms)}</p>` : ''}<div class="s7-actions">${item.status === 'pending' && role === 'student' ? button('Chấp nhận offer', 'accept', item.id) + button('Từ chối', 'decline-offer', item.id, 'danger') : ''}</div></div>`).join('') : empty('Chưa có thư mời làm việc.');
    $('#s7-events').innerHTML = data.events.length ? data.events.map(item => `<div class="s7-event"><span class="s7-dot"></span><div><strong>${esc(item.jobTitle)} · ${esc(item.type.replaceAll('.', ' '))}</strong><p>${esc(new Date(item.createdAt).toLocaleString('vi-VN'))}${item.detail?.note ? ` · ${esc(item.detail.note)}` : ''}</p></div></div>`).join('') : empty('Các cập nhật ATS sẽ được ghi lại tại đây.');
    if (data.alerts.upcomingInterviews) alert(`Bạn có ${data.alerts.upcomingInterviews} lịch phỏng vấn trong 24 giờ tới.`);
  }
  document.addEventListener('click', async event => {
    const target = event.target.closest('[data-action]'); if (!target) return;
    const { action, id } = target.dataset;
    if (action === 'ics') {
      const found = cachedInterviews.find(i => i.id === id);
      if (found) { downloadInterviewIcs(found); alert('Đã tải tệp lịch .ics (mở bằng Google Calendar / Outlook).'); }
      return;
    }
    if (action === 'schedule') {
      const defaultDate = new Date(Date.now() + 24 * 3600_000);
      defaultDate.setMinutes(0, 0, 0);
      const localIso = new Date(defaultDate.getTime() - defaultDate.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
      const form = await window.ketnoiDialog({
        title: 'Lên lịch phỏng vấn',
        description: 'Chọn thời gian, hình thức và liên kết hoặc địa điểm phỏng vấn cho ứng viên.',
        submitLabel: 'Gửi lời mời phỏng vấn',
        fields: [
          { name: 'startsAt', label: 'Thời gian phỏng vấn *', type: 'datetime-local', value: localIso, required: true },
          { name: 'durationMinutes', label: 'Thời lượng (phút) *', type: 'number', min: 15, max: 240, step: 15, value: '60', required: true },
          { name: 'mode', label: 'Hình thức *', type: 'select', value: 'online', required: true, options: [{ value: 'online', label: 'Trực tuyến (Online)' }, { value: 'onsite', label: 'Tại văn phòng (Onsite)' }, { value: 'phone', label: 'Điện thoại (Phone)' }] },
          { name: 'place', label: 'Liên kết họp (https://...) hoặc địa điểm *', type: 'text', placeholder: 'https://meet.google.com/... hoặc địa chỉ văn phòng', required: true, maxLength: 500 },
          { name: 'notes', label: 'Ghi chú chuẩn bị cho ứng viên', type: 'textarea', placeholder: 'Nội dung trao đổi, người phỏng vấn…', maxLength: 1000 }
        ]
      });
      if (!form) return;
      const parsedTime = Date.parse(form.startsAt);
      if (!Number.isFinite(parsedTime)) { alert('Thời gian không hợp lệ.'); return; }
      const body = { startsAt: new Date(parsedTime).toISOString(), mode: form.mode, durationMinutes: Number(form.durationMinutes) || 60, notes: form.notes || '', ...(form.mode === 'online' && /^https?:\/\//i.test(form.place.trim()) ? { meetingUrl: form.place.trim() } : form.mode === 'online' ? { meetingUrl: form.place.trim() } : { location: form.place.trim() }) };
      target.disabled = true;
      try { await api(`/api/sprint7/applications/${encodeURIComponent(id)}/interviews`, { method: 'POST', body: JSON.stringify(body) }); await load(); alert('Đã gửi lời mời phỏng vấn thành công.'); } catch (error) { alert(error.message); target.disabled = false; }
      return;
    }
    if (action === 'send-offer') {
      const defaultExpiry = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
      const form = await window.ketnoiDialog({
        title: 'Gửi thư mời làm việc (Offer)',
        description: 'Nhập mức đãi ngộ và hạn phản hồi cho ứng viên.',
        submitLabel: 'Gửi Offer',
        fields: [
          { name: 'salaryMin', label: 'Mức lương tối thiểu (VND/tháng) *', type: 'number', min: 0, step: 500000, value: '10000000', required: true },
          { name: 'salaryMax', label: 'Mức lương tối đa (VND/tháng) *', type: 'number', min: 0, step: 500000, value: '15000000', required: true },
          { name: 'expiresAt', label: 'Hạn phản hồi *', type: 'date', value: defaultExpiry, required: true },
          { name: 'terms', label: 'Chế độ & điều khoản chính', type: 'textarea', placeholder: 'Thời gian thử việc, phụ cấp, ngày bắt đầu dự kiến…', maxLength: 3000 }
        ]
      });
      if (!form) return;
      const body = { salaryMin: Number(form.salaryMin), salaryMax: Number(form.salaryMax), currency: 'VND', expiresAt: new Date(`${form.expiresAt}T23:59:59`).toISOString(), terms: form.terms || '' };
      target.disabled = true;
      try { await api(`/api/sprint7/applications/${encodeURIComponent(id)}/offers`, { method: 'POST', body: JSON.stringify(body) }); await load(); alert('Đã gửi offer thành công.'); } catch (error) { alert(error.message); target.disabled = false; }
      return;
    }
    let notePayload = {};
    if (['decline', 'cancel', 'decline-offer'].includes(action)) {
      const form = await window.ketnoiDialog({
        title: action === 'cancel' ? 'Hủy lịch phỏng vấn' : action === 'decline-offer' ? 'Từ chối Offer' : 'Từ chối lịch phỏng vấn',
        description: 'Bạn có thể để lại ghi chú ngắn để phía bên kia nắm thông tin.',
        submitLabel: 'Xác nhận',
        danger: true,
        fields: [{ name: 'note', label: 'Ghi chú (không bắt buộc)', type: 'textarea', maxLength: 500, placeholder: 'Lý do hoặc đề xuất khung giờ khác…' }]
      });
      if (!form) return;
      notePayload = { note: form.note || '' };
    }
    const route = action === 'accept' || action === 'decline-offer' ? `/api/sprint7/offers/${encodeURIComponent(id)}/${action === 'accept' ? 'accept' : 'decline'}` : `/api/sprint7/interviews/${encodeURIComponent(id)}/${action}`;
    target.disabled = true;
    try { await api(route, { method: 'POST', body: JSON.stringify(notePayload) }); await load(); alert('Đã cập nhật thành công.'); } catch (error) { alert(error.message); target.disabled = false; }
  });
  async function load() { try { const me = await api('/api/me'); if (!me.user) { alert('Đăng nhập để quản lý lịch phỏng vấn và offer.'); return; } const data = await api('/api/sprint7/dashboard'); render(data, me.user.role); } catch (error) { alert(error.message); } }
  load();
})();
