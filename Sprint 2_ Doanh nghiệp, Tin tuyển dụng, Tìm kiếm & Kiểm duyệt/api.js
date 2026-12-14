const crypto = require('node:crypto');
const { activeApplicationCounts, hasOpenPositions } = require('./job-capacity');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const execFileAsync = promisify(execFile);

const text = (value, max = 3000) => String(value ?? '').trim().slice(0, max);
const list = (value, max = 20, length = 60) => Array.isArray(value) ? [...new Set(value.map(item => text(item, length)).filter(Boolean))].slice(0, max) : [];
const respond = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
const slug = value => text(value, 100).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const jobTypes = ['Thực tập', 'Toàn thời gian', 'Bán thời gian', 'Freelance', 'Hợp đồng'];
const workModes = ['Tại văn phòng', 'Kết hợp', 'Từ xa'];
const skillImportance = ['required', 'preferred'];
const normalizeSearch = value => text(value, 200).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('vi').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
const synonyms = new Map([
  ['developer', ['developer', 'dev', 'engineer', 'lap trinh', 'programmer']],
  ['dev', ['developer', 'dev', 'engineer', 'lap trinh', 'programmer']],
  ['marketing', ['marketing', 'tiep thi', 'seo', 'content']],
  ['designer', ['designer', 'design', 'thiet ke', 'ux', 'ui']],
  ['data', ['data', 'du lieu', 'analyst', 'bi']],
  ['qa', ['qa', 'qc', 'tester', 'kiem thu', 'playwright']],
  ['intern', ['intern', 'thuc tap']]
]);
const phraseSynonyms = [
  ['lap trinh vien', ['developer', 'engineer', 'dev', 'lap trinh']],
  ['lap trinh', ['developer', 'engineer', 'dev', 'software', 'frontend', 'backend']],
  ['thiet ke', ['designer', 'design', 'ux', 'ui', 'graphic', 'thiet ke']],
  ['du lieu', ['data', 'analyst', 'bi', 'du lieu']],
  ['kiem thu', ['qa', 'qc', 'tester', 'testing', 'playwright', 'kiem thu']],
  ['bao mat', ['security', 'cybersecurity', 'soc', 'an toan thong tin', 'bao mat']],
  ['tri tue nhan tao', ['ai', 'machine learning', 'ml', 'tri tue nhan tao']],
  ['hoc may', ['machine learning', 'ai', 'ml', 'hoc may']],
  ['tiep thi', ['marketing', 'seo', 'content', 'tiep thi']],
  ['di dong', ['mobile', 'android', 'flutter', 'kotlin', 'di dong']],
  ['thuc tap sinh', ['intern', 'thuc tap']],
  ['thuc tap', ['intern', 'thuc tap']]
];
function matchesQuery(q, haystack) {
  if (!q) return true;
  let remaining = q;
  for (const [phrase, alts] of phraseSynonyms) {
    if (remaining.includes(phrase)) {
      if (!alts.some(alt => haystack.includes(alt))) return false;
      remaining = remaining.split(phrase).join(' ').trim();
    }
  }
  const tokens = remaining.split(' ').filter(Boolean);
  return tokens.every(token => {
    const choices = synonyms.get(token) || [token];
    return choices.some(choice => fuzzyTokenMatch(choice, haystack));
  });
}
function fuzzyTokenMatch(token, haystack) {
  if (haystack.includes(token)) return true;
  if (token.length < 5) return false;
  const words = haystack.split(' ');
  return words.some(word => {
    if (Math.abs(word.length - token.length) > 1) return false;
    let i = 0, j = 0, edits = 0;
    while (i < token.length && j < word.length) { if (token[i] === word[j]) { i++; j++; continue; } if (++edits > 1) return false; if (token.length > word.length) i++; else if (word.length > token.length) j++; else { i++; j++; } }
    return edits + (i < token.length || j < word.length ? 1 : 0) <= 1;
  });
}
function publicCompany(company) { return company ? ({ id: company.id, name: company.name, slug: company.slug, website: company.website, description: company.description, industry: company.industry, location: company.location, size: company.size, verified: company.verificationStatus === 'verified', branches: company.branches || [], culture: company.culture || '', benefits: company.benefits || [], socials: company.socials || [], mediaUrls: company.mediaUrls || [] }) : null; }
const publicJob = (job, company, includeCompany = false) => ({ id: job.id, companyId: job.companyId, title: job.title, description: job.description, requirements: job.requirements || '', benefits: job.benefits || '', recruitmentProcess: job.recruitmentProcess || '', industry: job.industry, location: job.location, type: job.type, level: job.level || '', experience: job.experience || '', target: job.target || '', headcount: job.headcount || 1, workMode: job.workMode, salaryMin: job.salaryMin, salaryMax: job.salaryMax, skills: job.skillCriteria || job.skills || [], criteriaWeights: job.criteriaWeights || {}, publishedAt: job.publishedAt, expiresAt: job.expiresAt, company: includeCompany ? publicCompany(company) : (company?.name || 'Doanh nghiệp') });
function jobSkills(value) {
  const entries = Array.isArray(value) ? value.slice(0, 30) : [];
  return entries.map(item => {
    const skill = text(typeof item === 'string' ? item : item?.skill, 80);
    const importance = item?.importance === 'preferred' ? 'preferred' : 'required';
    const weight = Math.max(1, Math.min(100, Number(item?.weight) || 1));
    return skill ? { skill, importance, weight } : null;
  }).filter(Boolean);
}
function parseExpiryIso(raw) {
  const s = text(raw, 60);
  if (!s) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T23:59:59.999Z` : s;
  const ts = Date.parse(normalized);
  if (!Number.isFinite(ts) || ts <= Date.now() || ts > Date.now() + 90 * 86_400_000) return false;
  return new Date(ts).toISOString();
}
function pushNotification(db, userId, type, title, message, href) {
  if (!userId) return;
  db.notifications ||= [];
  db.notifications.push({ id: crypto.randomUUID(), userId, type, title: text(title, 140), message: text(message, 500), href: text(href, 240), readAt: null, createdAt: new Date().toISOString() });
}
function notifyAdmins(db, type, title, message, href) {
  for (const admin of (db.users || []).filter(u => u.role === 'admin' && !u.lockedAt && !u.deletedAt)) {
    pushNotification(db, admin.id, type, title, message, href);
  }
}
function notifyMatchingJobAlerts(db, job, company) {
  const alerts = db.jobAlerts || [];
  if (!alerts.length) return;
  const haystack = normalizeSearch([job.title, job.description, job.requirements, job.industry, job.type, job.level, job.location, job.workMode, ...(job.skills || []).map(item => item.skill || item), company?.name].join(' '));
  const skills = (job.skills || []).map(item => normalizeSearch(item.skill || item));
  const notifiedUsers = new Set();
  for (const alert of alerts) {
    if (notifiedUsers.has(alert.userId)) continue;
    const student = (db.users || []).find(u => u.id === alert.userId && u.role === 'student' && !u.deletedAt && !u.lockedAt);
    if (!student || (student.blockedCompanyIds || []).includes(job.companyId)) continue;
    const aq = normalizeSearch(alert.q);
    const aloc = normalizeSearch(alert.location);
    const atype = normalizeSearch(alert.type);
    const aind = normalizeSearch(alert.industry);
    const askill = normalizeSearch(alert.skill);
    const amode = text(alert.workMode, 40);
    const asal = Math.max(0, Number(alert.salaryMin) || 0);
    if (aq && !matchesQuery(aq, haystack)) continue;
    if (aloc && !normalizeSearch(job.location).includes(aloc)) continue;
    if (atype && normalizeSearch(job.type) !== atype) continue;
    if (aind && !normalizeSearch(job.industry).includes(aind)) continue;
    if (askill && !skills.some(v => v.includes(askill))) continue;
    if (amode && job.workMode !== amode) continue;
    if (asal && (job.salaryMax || job.salaryMin || 0) < asal) continue;
    alert.matchCount = (alert.matchCount || 0) + 1;
    alert.lastMatchedAt = new Date().toISOString();
    if (notifiedUsers.has(alert.userId)) continue;
    notifiedUsers.add(alert.userId);
    pushNotification(
      db,
      alert.userId,
      'job_alert',
      `🔔 Việc mới khớp bộ lọc "${alert.name || 'Tìm việc'}"`,
      `${job.title} tại ${company?.name || 'Doanh nghiệp'} (${job.location || job.workMode || 'Linh hoạt'}) vừa được đăng tuyển.`,
      `/job.html?id=${encodeURIComponent(job.id)}`
    );
  }
}

module.exports = async function sprint2Api(req, res, url, user, { db, save, audit, tokenHash, sendMail, appBaseUrl, onJobChanged = () => {} }) {
  db.companies ||= [];
  db.jobs ||= [];
  db.savedJobs ||= [];
  db.jobViews ||= [];
  db.reports ||= [];
  db.jobAlerts ||= [];
  const companiesById = new Map(db.companies.map(company => [company.id, company]));
  let jobsExpired = false;
  for (const job of db.jobs) if (job.status === 'published' && job.expiresAt && Date.parse(job.expiresAt) <= Date.now()) { job.status = 'expired'; job.updatedAt = new Date().toISOString(); jobsExpired = true; }
  if (jobsExpired) save();
  const pathname = url.pathname;
  const companyFor = account => db.companies.find(company => company.ownerId === account.id);
  const failAuth = () => respond(res, 401, { error: 'Vui lòng đăng nhập để tiếp tục.' });
  const failRole = () => respond(res, 403, { error: 'Chức năng này dành cho nhà tuyển dụng.' });
  const read = async () => {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 100_000) { respond(res, 413, { error: 'Dữ liệu gửi lên quá lớn.' }); return null; }
    }
    try { return raw ? JSON.parse(raw) : {}; } catch { respond(res, 400, { error: 'Dữ liệu JSON không hợp lệ.' }); return null; }
  };
  const readUpload = async () => {
    let raw = '';
    for await (const chunk of req) { raw += chunk; if (raw.length > 7_200_000) { respond(res, 413, { error: 'Tệp tải lên vượt quá giới hạn 5 MB.' }); return null; } }
    try { return raw ? JSON.parse(raw) : {}; } catch { respond(res, 400, { error: 'Dữ liệu tải tệp không hợp lệ.' }); return null; }
  };
  const employer = () => user && !user.deletedAt && user.role === 'employer';
  if (req.method === 'GET' && pathname === '/api/companies') return respond(res, 200, { companies: db.companies.filter(company => company.verificationStatus === 'verified').map(publicCompany) });
  if (req.method === 'GET' && pathname === '/api/jobs') {
    const q = normalizeSearch(url.searchParams.get('q'));
    const location = normalizeSearch(url.searchParams.get('location'));
    const type = normalizeSearch(url.searchParams.get('type'));
    const industry = normalizeSearch(url.searchParams.get('industry'));
    const skill = normalizeSearch(url.searchParams.get('skill'));
    const sort = ['newest', 'salary', 'deadline', 'relevance'].includes(url.searchParams.get('sort')) ? url.searchParams.get('sort') : 'newest';
    const salaryMin = Number(url.searchParams.get('salaryMin')) || 0;
    const salaryMax = Number(url.searchParams.get('salaryMax')) || 0;
    const postedWithin = Math.max(0, Math.min(365, Number(url.searchParams.get('postedWithin')) || 0));
    const page = Math.max(1, Math.min(10000, Number(url.searchParams.get('page')) || 1));
    const pageSize = Math.max(1, Math.min(30, Number(url.searchParams.get('pageSize')) || 10));
    const applicationCounts = activeApplicationCounts(db);
    let jobs = db.jobs.filter(job => job.status === 'published' && hasOpenPositions(db, job, applicationCounts) && companiesById.get(job.companyId)?.verificationStatus === 'verified' && (!job.expiresAt || Date.parse(job.expiresAt) > Date.now()));
    const blocked = user?.role === 'student' ? new Set(user.blockedCompanyIds || []) : new Set();
    const tokens = q.split(' ').filter(Boolean);
    jobs = jobs.filter(job => {
      const company = companiesById.get(job.companyId);
      const haystack = normalizeSearch([job.title, job.description, job.requirements, job.industry, job.type, job.level, job.location, job.workMode, ...(job.skills || []).map(item => item.skill || item), company?.name].join(' '));
      const queryMatches = matchesQuery(q, haystack);
      const skills = (job.skills || []).map(item => normalizeSearch(item.skill || item));
      const nowMinusDays = Date.now() - postedWithin * 86_400_000;
      const experience = normalizeSearch(url.searchParams.get('experience'));
      const languages = normalizeSearch(url.searchParams.get('language'));
      return !blocked.has(job.companyId) && queryMatches && (!location || normalizeSearch(job.location).includes(location)) && (!type || normalizeSearch(job.type) === type) && (!industry || normalizeSearch(job.industry).includes(industry)) && (!skill || skills.some(value => value.includes(skill))) && (!salaryMin || (job.salaryMax || 0) >= salaryMin) && (!salaryMax || !job.salaryMin || job.salaryMin <= salaryMax) && (!postedWithin || Date.parse(job.publishedAt || job.createdAt) >= nowMinusDays) && (!url.searchParams.get('workMode') || job.workMode === url.searchParams.get('workMode')) && (!url.searchParams.get('level') || normalizeSearch(job.level).includes(normalizeSearch(url.searchParams.get('level')))) && (!experience || normalizeSearch(job.experience).includes(experience)) && (!languages || normalizeSearch(job.languages).includes(languages)) && (!url.searchParams.get('companySize') || company?.size === url.searchParams.get('companySize'));
    });
    if (sort === 'salary') jobs.sort((a, b) => (b.salaryMax || b.salaryMin || 0) - (a.salaryMax || a.salaryMin || 0));
    else if (sort === 'deadline') jobs.sort((a, b) => (Date.parse(a.expiresAt) || Infinity) - (Date.parse(b.expiresAt) || Infinity));
    else if (sort === 'relevance' && tokens.length) jobs.sort((a, b) => Number(normalizeSearch(b.title).includes(q)) - Number(normalizeSearch(a.title).includes(q)));
    else jobs.sort((a, b) => (b.publishedAt || b.createdAt || '').localeCompare(a.publishedAt || a.createdAt || ''));
    const total = jobs.length;
    const savedSet = user?.role === 'student' ? new Set(db.savedJobs.filter(s => s.userId === user.id).map(s => s.jobId)) : null;
    const appliedMap = user?.role === 'student' ? new Map((db.applications || []).filter(a => a.studentId === user.id && a.status !== 'withdrawn').map(a => [a.jobId, a.status])) : null;
    jobs = jobs.slice((page - 1) * pageSize, page * pageSize).map(job => {
      const pub = publicJob(job, companiesById.get(job.companyId));
      if (savedSet) { pub.isSaved = savedSet.has(job.id); pub.appliedStatus = appliedMap.get(job.id) || null; }
      return pub;
    });
    return respond(res, 200, { jobs, page, pageSize, total, pages: Math.ceil(total / pageSize) });
  }
  const detail = pathname.match(/^\/api\/jobs\/([\w-]+)$/);
  if (req.method === 'GET' && detail) {
    const job = db.jobs.find(item => item.id === detail[1] && item.status === 'published' && hasOpenPositions(db, item) && db.companies.some(company => company.id === item.companyId && company.verificationStatus === 'verified') && (!item.expiresAt || Date.parse(item.expiresAt) > Date.now()) && !(user?.role === 'student' && (user.blockedCompanyIds || []).includes(item.companyId)));
    if (!job) return respond(res, 404, { error: 'Không tìm thấy tin tuyển dụng.' });
    if (user?.role === 'student') {
      const current = db.jobViews.filter(item => item.userId === user.id && item.jobId !== job.id);
      const other = db.jobViews.filter(item => item.userId !== user.id);
      current.push({ userId: user.id, jobId: job.id, companyId: job.companyId, viewedAt: new Date().toISOString() });
      db.jobViews = [...other, ...current.sort((a, b) => b.viewedAt.localeCompare(a.viewedAt)).slice(0, 50)]; save();
    }
    const pubDetail = publicJob(job, db.companies.find(item => item.id === job.companyId), true);
    if (user?.role === 'student') {
      pubDetail.isSaved = db.savedJobs.some(s => s.userId === user.id && s.jobId === job.id);
      pubDetail.appliedStatus = (db.applications || []).find(a => a.studentId === user.id && a.jobId === job.id && a.status !== 'withdrawn')?.status || null;
    }
    return respond(res, 200, { job: pubDetail });
  }
  const publicCompanyRoute = pathname.match(/^\/api\/companies\/([\w-]+)$/);
  if (req.method === 'GET' && publicCompanyRoute) {
    const key = publicCompanyRoute[1];
    const company = db.companies.find(item => (item.id === key || item.slug === key) && item.verificationStatus === 'verified');
    if (!company || (user?.role === 'student' && (user.blockedCompanyIds || []).includes(company.id))) {
      return respond(res, 404, { error: 'Không tìm thấy hồ sơ doanh nghiệp công khai.' });
    }
    const counts = activeApplicationCounts(db);
    const jobs = db.jobs
      .filter(j => j.companyId === company.id && j.status === 'published' && hasOpenPositions(db, j, counts) && (!j.expiresAt || Date.parse(j.expiresAt) > Date.now()))
      .sort((a, b) => (b.publishedAt || b.createdAt || '').localeCompare(a.publishedAt || a.createdAt || ''))
      .map(j => publicJob(j, company));
    return respond(res, 200, { company: publicCompany(company), jobs });
  }
  if (pathname === '/api/employer/company' && req.method === 'GET') {
    if (!user) return failAuth(); if (!employer()) return failRole();
    return respond(res, 200, { company: companyFor(user) || null });
  }
  if (pathname === '/api/employer/company' && ['PUT', 'PATCH'].includes(req.method)) {
    if (!user) return failAuth(); if (!employer()) return failRole();
    const body = await read(); if (!body) return;
    const source = body.company || body;
    const name = text(source.name, 120); const website = text(source.website, 300); const description = text(source.description, 2000);
    if (name.length < 2) return respond(res, 400, { error: 'Tên doanh nghiệp cần có ít nhất 2 ký tự.' });
    if (website && !/^https?:\/\//i.test(website)) return respond(res, 400, { error: 'Website cần bắt đầu bằng http:// hoặc https://.' });
    let company = companyFor(user);
    if (!company) { company = { id: crypto.randomUUID(), ownerId: user.id, createdAt: new Date().toISOString() }; db.companies.push(company); }
    const branches = Array.isArray(source.branches) ? source.branches.slice(0, 30).map(branch => ({ name: text(branch.name, 100), address: text(branch.address, 250) })).filter(branch => branch.address) : company.branches || [];
    const benefits = Array.isArray(source.benefits) ? list(source.benefits, 20, 100) : company.benefits || [];
    const socials = Array.isArray(source.socials) ? source.socials.slice(0, 10).map(item => ({ label: text(item.label, 60), url: text(item.url, 300) })).filter(item => item.label && /^https?:\/\//i.test(item.url)) : company.socials || [];
    const mediaUrls = Array.isArray(source.mediaUrls) ? source.mediaUrls.slice(0, 10).map(item => text(item, 500)).filter(item => /^https:\/\//i.test(item)) : company.mediaUrls || [];
    Object.assign(company, { name, slug: slug(name), website, description, taxId: text(source.taxId ?? company.taxId, 30), industry: text(source.industry, 120), location: text(source.location, 100), size: text(source.size, 40), branches, culture: text(source.culture ?? company.culture, 1500), benefits, socials, mediaUrls, verificationStatus: company.verificationStatus || 'unverified', updatedAt: new Date().toISOString() });
    audit(user.id, 'company.update', 'company'); save();
    return respond(res, 200, { company });
  }
  if (pathname === '/api/employer/company/documents' && req.method === 'POST') {
    if (!user) return failAuth(); if (!employer()) return failRole();
    const company = companyFor(user); if (!company) return respond(res, 409, { error: 'Lưu hồ sơ doanh nghiệp trước khi tải giấy tờ.' });
    const body = await readUpload(); if (!body) return;
    const input = body.document || body; const originalName = path.basename(text(input.fileName, 160));
    const typeInfo = { 'application/pdf': { extension: '.pdf', signature: bytes => bytes.subarray(0, 5).toString() === '%PDF-' }, 'image/png': { extension: '.png', signature: bytes => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) }, 'image/jpeg': { extension: '.jpg', signature: bytes => bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 } }[text(input.mimeType, 80)];
    if (!typeInfo || !originalName || path.extname(originalName).toLowerCase() !== typeInfo.extension && !(typeInfo.extension === '.jpg' && path.extname(originalName).toLowerCase() === '.jpeg')) return respond(res, 400, { error: 'Chỉ nhận giấy phép dạng PDF, PNG hoặc JPEG.' });
    if (typeof input.dataBase64 !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input.dataBase64)) return respond(res, 400, { error: 'Nội dung tệp không hợp lệ.' });
    const bytes = Buffer.from(input.dataBase64, 'base64');
    if (!bytes.length || bytes.length > 5 * 1024 * 1024 || !typeInfo.signature(bytes)) return respond(res, 400, { error: 'Tệp rỗng, vượt 5 MB hoặc không khớp định dạng khai báo.' });
    const scanner = process.env.CLAMSCAN_PATH || 'clamscan';
    const privateRoot = path.join(process.env.DATA_DIR || path.resolve(__dirname, '..', 'data'), 'company-documents');
    const tempDir = await fsp.mkdtemp(path.join(privateRoot, '.scan-')).catch(async error => { if (error.code !== 'ENOENT') throw error; await fsp.mkdir(privateRoot, { recursive: true, mode: 0o700 }); return fsp.mkdtemp(path.join(privateRoot, '.scan-')); });
    const tempFile = path.join(tempDir, `upload${typeInfo.extension}`);
    try {
      await fsp.writeFile(tempFile, bytes, { flag: 'wx', mode: 0o600 });
      let scanEngine = 'clamav';
      try { await execFileAsync(scanner, ['--no-summary', tempFile], { timeout: 30_000, windowsHide: true, maxBuffer: 1024 * 1024 }); }
      catch (error) {
        if (error.code === 1) return respond(res, 400, { error: 'Máy quét phát hiện nội dung độc hại; tệp đã bị loại bỏ.' });
        const allowDevBypass = process.env.NODE_ENV !== 'production' && (process.env.ALLOW_UNSCANNED_DEV_UPLOADS === 'true' || (process.env.NODE_ENV !== 'test' && !process.env.CLAMSCAN_PATH && process.env.ALLOW_UNSCANNED_DEV_UPLOADS !== 'false'));
        if (!allowDevBypass) {
          console.error(JSON.stringify({ event: 'company_document.scan_unavailable', code: error.code || null }));
          return respond(res, 503, { error: 'Chưa có ClamAV hoạt động. Cấu hình CLAMSCAN_PATH để tải giấy tờ an toàn.' });
        }
        scanEngine = 'signature-dev-fallback';
        console.warn(JSON.stringify({ event: 'company_document.scan_dev_bypass', fileName: originalName }));
      }
      const id = crypto.randomUUID(); const fileName = `${id}${typeInfo.extension}`;
      await fsp.rename(tempFile, path.join(privateRoot, fileName));
      const document = { id, fileName: originalName, mimeType: input.mimeType, bytes: bytes.length, storageName: fileName, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), scanStatus: 'clean', scanEngine, uploadedAt: new Date().toISOString() };
      company.documents ||= []; company.documents.push(document); company.verificationStatus = 'pending_review'; company.updatedAt = new Date().toISOString(); audit(user.id, 'company.document_upload', company.id); save();
      return respond(res, 201, { document: { id, fileName: originalName, bytes: bytes.length, scanStatus: 'clean', uploadedAt: document.uploadedAt }, verificationStatus: company.verificationStatus });
    } finally { await fsp.rm(tempDir, { recursive: true, force: true }); }
  }
  if (pathname === '/api/employer/company/request-verification' && req.method === 'POST') {
    if (!user) return failAuth(); if (!employer()) return failRole();
    const company = companyFor(user); if (!company) return respond(res, 409, { error: 'Hãy lưu hồ sơ doanh nghiệp trước khi gửi yêu cầu xác minh.' });
    if (company.verificationStatus === 'verified') return respond(res, 200, { company, verificationStatus: 'verified' });
    company.verificationStatus = 'pending_review';
    company.updatedAt = new Date().toISOString();
    audit(user.id, 'company.request_verification', company.id);
    notifyAdmins(db, 'moderation_company', 'Doanh nghiệp gửi yêu cầu xác minh', `${company.name} vừa gửi yêu cầu xác minh hồ sơ doanh nghiệp.`, '/moderation.html');
    save();
    return respond(res, 200, { company, verificationStatus: company.verificationStatus });
  }
  if (pathname === '/api/employer/jobs' && req.method === 'GET') {
    if (!user) return failAuth(); if (!employer()) return failRole();
    const company = companyFor(user);
    return respond(res, 200, { jobs: db.jobs.filter(job => job.ownerId === user.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), company });
  }
  if (pathname === '/api/employer/jobs' && req.method === 'POST') {
    if (!user) return failAuth(); if (!employer()) return failRole();
    const company = companyFor(user); if (!company) return respond(res, 409, { error: 'Hãy lưu hồ sơ doanh nghiệp trước khi đăng tin.' });
    const body = await read(); if (!body) return;
    const source = body.job || body;
    const title = text(source.title, 120); const description = text(source.description, 10000);
    if (title.length < 4 || description.length < 30) return respond(res, 400, { error: 'Tiêu đề cần ít nhất 4 ký tự và mô tả ít nhất 30 ký tự.' });
    const type = text(source.type, 50);
    if (!jobTypes.includes(type)) return respond(res, 400, { error: 'Loại công việc không hợp lệ.' });
    const validSalary = value => value === undefined || value === null || value === '' || (Number.isFinite(Number(value)) && Number(value) >= 0);
    if (!validSalary(source.salaryMin) || !validSalary(source.salaryMax)) return respond(res, 400, { error: 'Mức lương cần là số không âm.' });
    const parsedExpiry = parseExpiryIso(source.expiresAt);
    if (parsedExpiry === false) return respond(res, 400, { error: 'Ngày hết hạn cần trong tương lai và không quá 90 ngày.' });
    const status = source.status === 'draft' ? 'draft' : 'pending_review';
    if (status !== 'draft' && company.verificationStatus !== 'verified') return respond(res, 403, { error: 'Doanh nghiệp cần được xác minh trước khi gửi tin để đăng công khai.' });
    if (status !== 'draft' && !parsedExpiry) return respond(res, 400, { error: 'Tin gửi duyệt cần có hạn đăng trong 90 ngày tới.' });
    const skillCriteria = jobSkills(source.skillCriteria || source.skills);
    if (skillCriteria.length && !skillCriteria.some(item => item.importance === 'required')) return respond(res, 400, { error: 'Cần có ít nhất một kỹ năng bắt buộc.' });
    const defaults = { skills: 60, education: 15, experience: 15, languages: 5, projects: 5 };
    const criteriaWeights = Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [key, Math.max(0, Math.min(100, source.criteriaWeights?.[key] === undefined ? fallback : Number(source.criteriaWeights[key]) || 0))]));
    if (Object.values(criteriaWeights).reduce((sum, value) => sum + value, 0) !== 100) return respond(res, 400, { error: 'Tổng trọng số tiêu chí phải bằng 100%.' });
    const job = { id: crypto.randomUUID(), companyId: company.id, ownerId: user.id, title, slug: slug(title), description, requirements: text(source.requirements, 6000), benefits: text(source.benefits, 4000), recruitmentProcess: text(source.recruitmentProcess, 2000), industry: text(source.industry, 120), location: text(source.location, 100), type, level: text(source.level, 60), experience: text(source.experience, 100), languages: text(source.languages, 200), target: text(source.target, 100), headcount: Math.max(1, Math.min(1000, Number(source.headcount) || 1)), workMode: workModes.includes(source.workMode) ? source.workMode : 'Tại văn phòng', salaryMin: validSalary(source.salaryMin) && source.salaryMin !== '' && source.salaryMin !== null ? Number(source.salaryMin) : null, salaryMax: validSalary(source.salaryMax) && source.salaryMax !== '' && source.salaryMax !== null ? Number(source.salaryMax) : null, skillCriteria, skills: skillCriteria, criteriaWeights, status, moderationNote: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), publishedAt: null, expiresAt: parsedExpiry };
    if (job.salaryMin !== null && job.salaryMax !== null && job.salaryMin > job.salaryMax) return respond(res, 400, { error: 'Mức lương tối thiểu không thể cao hơn tối đa.' });
    db.jobs.push(job); audit(user.id, `job.${job.status === 'draft' ? 'create_draft' : 'submit_review'}`, job.id);
    if (job.status === 'pending_review') notifyAdmins(db, 'moderation_job', 'Tin tuyển dụng mới chờ duyệt', `${company.name} vừa gửi tin "${job.title}" chờ kiểm duyệt.`, '/moderation.html');
    save(); onJobChanged(job);
    return respond(res, 201, { job });
  }
  const edit = pathname.match(/^\/api\/employer\/jobs\/([\w-]+)$/);
  if (req.method === 'PATCH' && edit) {
    if (!user) return failAuth(); if (!employer()) return failRole();
    const job = db.jobs.find(item => item.id === edit[1] && item.ownerId === user.id);
    if (!job) return respond(res, 404, { error: 'Không tìm thấy tin của bạn.' });
    const body = await read(); if (!body) return;
    const source = body.job || body; const updated = { ...job };
    for (const [key, max] of Object.entries({ title: 120, description: 10000, industry: 120, location: 100, type: 50, workMode: 30 })) if (source[key] !== undefined) updated[key] = text(source[key], max);
    if (source.skills !== undefined || source.skillCriteria !== undefined) { updated.skillCriteria = jobSkills(source.skillCriteria || source.skills); updated.skills = updated.skillCriteria; }
    const validSalary = value => value === undefined || value === null || value === '' || (Number.isFinite(Number(value)) && Number(value) >= 0);
    if (!validSalary(source.salaryMin) || !validSalary(source.salaryMax)) return respond(res, 400, { error: 'Mức lương cần là số không âm.' });
    if (source.salaryMin !== undefined) updated.salaryMin = source.salaryMin === '' || source.salaryMin === null ? null : Number(source.salaryMin);
    if (source.salaryMax !== undefined) updated.salaryMax = source.salaryMax === '' || source.salaryMax === null ? null : Number(source.salaryMax);
    if (source.title !== undefined) updated.slug = slug(updated.title);
    if (source.expiresAt !== undefined) {
      const parsedExpiry = parseExpiryIso(source.expiresAt);
      if (parsedExpiry === false || (source.status !== 'draft' && !parsedExpiry)) return respond(res, 400, { error: 'Ngày hết hạn cần trong tương lai và không quá 90 ngày.' });
      updated.expiresAt = parsedExpiry;
    }
    for (const [key, max] of Object.entries({ requirements: 6000, benefits: 4000, recruitmentProcess: 2000, level: 60, experience: 100, languages: 200, target: 100 })) if (source[key] !== undefined) updated[key] = text(source[key], max);
    if (source.headcount !== undefined) updated.headcount = Math.max(1, Math.min(1000, Number(source.headcount) || 1));
    if (source.criteriaWeights !== undefined) {
      const defaults = updated.criteriaWeights || { skills: 60, education: 15, experience: 15, languages: 5, projects: 5 };
      updated.criteriaWeights = Object.fromEntries(Object.keys(defaults).map(key => [key, Math.max(0, Math.min(100, Number(source.criteriaWeights[key] ?? defaults[key]) || 0))]));
      if (Object.values(updated.criteriaWeights).reduce((sum, value) => sum + value, 0) !== 100) return respond(res, 400, { error: 'Tổng trọng số tiêu chí phải bằng 100%.' });
    }
    if ((updated.skillCriteria || []).length && !updated.skillCriteria.some(item => item.importance === 'required')) return respond(res, 400, { error: 'Cần có ít nhất một kỹ năng bắt buộc.' });
    if (updated.title.length < 4 || updated.description.length < 30 || !jobTypes.includes(updated.type) || !workModes.includes(updated.workMode) || (updated.salaryMin !== null && updated.salaryMax !== null && updated.salaryMin > updated.salaryMax)) return respond(res, 400, { error: 'Thông tin tin tuyển dụng chưa hợp lệ.' });
    const company = db.companies.find(company => company.id === job.companyId);
    if (source.status !== 'draft' && company?.verificationStatus !== 'verified') return respond(res, 403, { error: 'Doanh nghiệp cần được xác minh trước khi gửi tin để đăng công khai.' });
    if (source.status !== 'draft' && (!updated.expiresAt || Date.parse(updated.expiresAt) <= Date.now())) return respond(res, 400, { error: 'Tin gửi duyệt cần có hạn đăng trong tương lai.' });
    Object.assign(job, updated, { status: source.status === 'draft' ? 'draft' : 'pending_review', moderationNote: '', updatedAt: new Date().toISOString(), publishedAt: null });
    audit(user.id, 'job.update_submit_review', job.id);
    if (job.status === 'pending_review') notifyAdmins(db, 'moderation_job', 'Tin tuyển dụng cập nhật chờ duyệt', `${company?.name || 'Doanh nghiệp'} vừa gửi lại tin "${job.title}" chờ kiểm duyệt.`, '/moderation.html');
    save(); onJobChanged(job); return respond(res, 200, { job });
  }
  const jobAction = pathname.match(/^\/api\/employer\/jobs\/([\w-]+)\/(clone|renew|status)$/);
  if (jobAction && ['POST', 'PATCH'].includes(req.method)) {
    if (!user) return failAuth(); if (!employer()) return failRole();
    const sourceJob = db.jobs.find(item => item.id === jobAction[1] && item.ownerId === user.id);
    if (!sourceJob) return respond(res, 404, { error: 'Không tìm thấy tin của bạn.' });
    const company = db.companies.find(item => item.id === sourceJob.companyId);
    if (jobAction[2] === 'clone') {
      const clone = { ...sourceJob, id: crypto.randomUUID(), title: `${sourceJob.title} (bản sao)`.slice(0, 120), slug: slug(`${sourceJob.title} bản sao`), status: 'draft', moderationNote: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), publishedAt: null, expiresAt: null };
      db.jobs.push(clone); audit(user.id, 'job.clone', sourceJob.id); save(); onJobChanged(clone); return respond(res, 201, { job: clone });
    }
    const body = await read(); if (!body) return;
    if (jobAction[2] === 'renew') {
      if (company?.verificationStatus !== 'verified') return respond(res, 403, { error: 'Doanh nghiệp cần xác minh trước khi gia hạn tin.' });
      const parsedExpiry = parseExpiryIso(body.expiresAt);
      if (!parsedExpiry) return respond(res, 400, { error: 'Hạn mới cần trong tương lai và không quá 90 ngày.' });
      sourceJob.expiresAt = parsedExpiry; sourceJob.status = 'pending_review'; sourceJob.publishedAt = null; sourceJob.moderationNote = ''; sourceJob.updatedAt = new Date().toISOString();
      audit(user.id, 'job.renew_submit_review', sourceJob.id);
      notifyAdmins(db, 'moderation_job', 'Tin gia hạn chờ duyệt', `${company?.name || 'Doanh nghiệp'} gia hạn tin "${sourceJob.title}" chờ kiểm duyệt.`, '/moderation.html');
      save(); onJobChanged(sourceJob); return respond(res, 200, { job: sourceJob });
    }
    const next = body.status === 'resume' ? 'published' : body.status;
    if (next === 'paused' && sourceJob.status !== 'published') return respond(res, 409, { error: 'Chỉ có thể tạm dừng tin đang công khai.' });
    if (next === 'published') {
      if (sourceJob.status !== 'paused') return respond(res, 409, { error: 'Chỉ có thể mở lại tin đang tạm dừng.' });
      if (company?.verificationStatus !== 'verified') return respond(res, 403, { error: 'Doanh nghiệp cần được xác minh trước khi mở lại tin.' });
      if (!sourceJob.expiresAt || Date.parse(sourceJob.expiresAt) <= Date.now()) return respond(res, 400, { error: 'Tin đã hết hạn, vui lòng chọn Gia hạn.' });
    }
    if (next === 'pending_review') {
      if (!['draft', 'needs_changes', 'rejected', 'paused'].includes(sourceJob.status)) return respond(res, 409, { error: 'Trạng thái tin hiện tại không thể gửi duyệt.' });
      if (company?.verificationStatus !== 'verified') return respond(res, 403, { error: 'Doanh nghiệp cần được xác minh trước khi gửi tin để đăng công khai.' });
      if (!sourceJob.expiresAt || Date.parse(sourceJob.expiresAt) <= Date.now()) sourceJob.expiresAt = new Date(Date.now() + 30 * 86_400_000).toISOString();
      sourceJob.publishedAt = null; sourceJob.moderationNote = '';
    }
    if (next === 'closed' && !['published', 'paused', 'expired', 'pending_review', 'draft', 'needs_changes', 'rejected'].includes(sourceJob.status)) return respond(res, 409, { error: 'Trạng thái tin hiện tại không thể đóng.' });
    if (!['paused', 'closed', 'published', 'pending_review'].includes(next)) return respond(res, 400, { error: 'Chọn trạng thái hợp lệ (paused, published, pending_review hoặc closed).' });
    sourceJob.status = next; sourceJob.updatedAt = new Date().toISOString();
    if (next === 'pending_review') notifyAdmins(db, 'moderation_job', 'Tin tuyển dụng mới chờ duyệt', `${company?.name || 'Doanh nghiệp'} vừa gửi tin "${sourceJob.title}" chờ kiểm duyệt.`, '/moderation.html');
    audit(user.id, `job.${next}`, sourceJob.id); save(); onJobChanged(sourceJob); return respond(res, 200, { job: sourceJob });
  }
  if (req.method === 'DELETE' && edit) {
    if (!user) return failAuth(); if (!employer()) return failRole();
    const job = db.jobs.find(item => item.id === edit[1] && item.ownerId === user.id);
    if (!job) return respond(res, 404, { error: 'Không tìm thấy tin của bạn.' });
    job.status = 'archived'; job.updatedAt = new Date().toISOString(); audit(user.id, 'job.archive', job.id); save(); onJobChanged(job); return respond(res, 200, { job });
  }
  if (pathname === '/api/student/saved-jobs' && req.method === 'GET') {
    if (!user) return failAuth(); if (user.role !== 'student') return respond(res, 403, { error: 'Chức năng này dành cho sinh viên.' });
    const saved = db.savedJobs.filter(item => item.userId === user.id).sort((a, b) => b.savedAt.localeCompare(a.savedAt)).map(item => ({ ...item, job: publicJob(db.jobs.find(job => job.id === item.jobId) || {}, db.companies.find(company => company.id === item.companyId)) }));
    return respond(res, 200, { savedJobs: saved });
  }
  if (pathname === '/api/student/saved-jobs' && req.method === 'POST') {
    if (!user) return failAuth(); if (user.role !== 'student') return respond(res, 403, { error: 'Chức năng này dành cho sinh viên.' });
    const body = await read(); if (!body) return;
    const job = db.jobs.find(item => item.id === body.jobId && item.status === 'published' && (!item.expiresAt || Date.parse(item.expiresAt) > Date.now()));
    if (!job) return respond(res, 404, { error: 'Tin không còn mở để lưu.' });
    let saved = db.savedJobs.find(item => item.userId === user.id && item.jobId === job.id);
    if (!saved && db.savedJobs.filter(item => item.userId === user.id).length >= 100) return respond(res, 409, { error: 'Bạn đã đạt giới hạn 100 tin đã lưu.' });
    if (!saved) { saved = { id: crypto.randomUUID(), userId: user.id, jobId: job.id, companyId: job.companyId, savedAt: new Date().toISOString() }; db.savedJobs.push(saved); }
    saved.group = text(body.group, 60); saved.note = text(body.note, 500); audit(user.id, 'job.save', job.id); save(); return respond(res, 200, { savedJob: saved });
  }
  const unsave = pathname.match(/^\/api\/student\/saved-jobs\/([\w-]+)$/);
  if (req.method === 'DELETE' && unsave) {
    if (!user) return failAuth(); if (user.role !== 'student') return respond(res, 403, { error: 'Chức năng này dành cho sinh viên.' });
    const before = db.savedJobs.length; db.savedJobs = db.savedJobs.filter(item => !(item.userId === user.id && item.jobId === unsave[1]));
    if (db.savedJobs.length !== before) { audit(user.id, 'job.unsave', unsave[1]); save(); }
    return respond(res, 200, { message: 'Đã cập nhật tin đã lưu.' });
  }
  if (pathname === '/api/student/job-history' && req.method === 'GET') {
    if (!user) return failAuth(); if (user.role !== 'student') return respond(res, 403, { error: 'Chức năng này dành cho sinh viên.' });
    const history = db.jobViews.filter(item => item.userId === user.id).sort((a, b) => b.viewedAt.localeCompare(a.viewedAt)).slice(0, 50).map(item => ({ ...item, job: publicJob(db.jobs.find(job => job.id === item.jobId) || {}, db.companies.find(company => company.id === item.companyId)) }));
    return respond(res, 200, { history });
  }
  if (pathname === '/api/student/job-alerts' && req.method === 'GET') {
    if (!user) return failAuth(); if (user.role !== 'student') return respond(res, 403, { error: 'Chức năng thông báo việc làm dành cho sinh viên.' });
    const alerts = db.jobAlerts.filter(item => item.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return respond(res, 200, { alerts });
  }
  if (pathname === '/api/student/job-alerts' && req.method === 'POST') {
    if (!user) return failAuth(); if (user.role !== 'student') return respond(res, 403, { error: 'Chức năng thông báo việc làm dành cho sinh viên.' });
    const body = await read(); if (!body) return;
    const qVal = text(body.q, 120);
    const locVal = text(body.location, 100);
    const typeVal = jobTypes.includes(text(body.type, 50)) ? text(body.type, 50) : '';
    const indVal = text(body.industry, 120);
    const skillVal = text(body.skill, 80);
    const modeVal = workModes.includes(text(body.workMode, 30)) ? text(body.workMode, 30) : '';
    const salVal = Math.max(0, Number(body.salaryMin) || 0);
    if (!qVal && !locVal && !typeVal && !indVal && !skillVal && !modeVal && !salVal) {
      return respond(res, 400, { error: 'Hãy chọn ít nhất 1 tiêu chí lọc (từ khóa, địa điểm, ngành, loại hình hoặc mức lương) trước khi lưu thông báo việc mới.' });
    }
    const ownAlerts = db.jobAlerts.filter(item => item.userId === user.id);
    if (ownAlerts.length >= 20) return respond(res, 409, { error: 'Bạn đã lưu tối đa 20 bộ lọc thông báo việc làm.' });
    const summaryParts = [qVal, skillVal, indVal, typeVal, locVal, modeVal, salVal ? `≥ ${salVal.toLocaleString('vi-VN')}đ` : ''].filter(Boolean);
    const autoName = text(body.name, 100) || summaryParts.slice(0, 3).join(' · ') || 'Bộ lọc việc làm';
    const sig = [qVal, locVal, typeVal, indVal, skillVal, modeVal, salVal].map(v => String(v ?? '').toLowerCase()).join('|');
    const existing = ownAlerts.find(a => [a.q || '', a.location || '', a.type || '', a.industry || '', a.skill || '', a.workMode || '', Number(a.salaryMin) || 0].map(v => String(v ?? '').toLowerCase()).join('|') === sig);
    if (existing) return respond(res, 200, { alert: existing, existed: true });
    const alert = {
      id: crypto.randomUUID(),
      userId: user.id,
      name: autoName,
      q: qVal,
      location: locVal,
      type: typeVal,
      industry: indVal,
      skill: skillVal,
      workMode: modeVal,
      salaryMin: salVal,
      createdAt: new Date().toISOString()
    };
    db.jobAlerts.push(alert);
    audit(user.id, 'student.job_alert.create', alert.id);
    save();
    return respond(res, 201, { alert });
  }
  const deleteAlert = pathname.match(/^\/api\/student\/job-alerts\/([\w-]+)$/);
  if (req.method === 'DELETE' && deleteAlert) {
    if (!user) return failAuth(); if (user.role !== 'student') return respond(res, 403, { error: 'Chức năng thông báo việc làm dành cho sinh viên.' });
    const before = db.jobAlerts.length;
    db.jobAlerts = db.jobAlerts.filter(item => !(item.userId === user.id && item.id === deleteAlert[1]));
    if (db.jobAlerts.length === before) return respond(res, 404, { error: 'Không tìm thấy bộ lọc đã lưu.' });
    audit(user.id, 'student.job_alert.delete', deleteAlert[1]);
    save();
    return respond(res, 200, { message: 'Đã xóa bộ lọc thông báo việc mới.' });
  }
  if (pathname === '/api/student/privacy' && req.method === 'GET') {
    if (!user) return failAuth(); if (user.role !== 'student') return respond(res, 403, { error: 'Chức năng này dành cho sinh viên.' });
    const blocked = new Set(user.blockedCompanyIds || []);
    return respond(res, 200, { visibility: ['public', 'invited', 'private'].includes(user.profile?.visibility) ? user.profile.visibility : 'private', blockedCompanies: db.companies.filter(company => blocked.has(company.id)).map(company => ({ id: company.id, name: company.name })) });
  }
  if (pathname === '/api/student/privacy' && req.method === 'PATCH') {
    if (!user) return failAuth(); if (user.role !== 'student') return respond(res, 403, { error: 'Chức năng này dành cho sinh viên.' });
    const body = await read(); if (!body) return;
    if (body.visibility !== undefined && !['public', 'invited', 'private'].includes(body.visibility)) return respond(res, 400, { error: 'Chế độ hồ sơ không hợp lệ.' });
    if (body.blockedCompanyIds !== undefined && (!Array.isArray(body.blockedCompanyIds) || body.blockedCompanyIds.length > 100)) return respond(res, 400, { error: 'Danh sách chặn tối đa 100 doanh nghiệp.' });
    if (body.visibility !== undefined) { user.profile ||= {}; user.profile.visibility = body.visibility; }
    if (body.blockedCompanyIds !== undefined) {
      const valid = new Set(db.companies.map(company => company.id));
      if (body.blockedCompanyIds.some(id => !valid.has(id))) return respond(res, 400, { error: 'Danh sách có doanh nghiệp không tồn tại.' });
      user.blockedCompanyIds = [...new Set(body.blockedCompanyIds)];
    }
    audit(user.id, 'student.privacy.update', 'student_profile'); save(); return respond(res, 200, { visibility: user.profile?.visibility || 'private', blockedCompanyIds: user.blockedCompanyIds || [] });
  }
  const reportJob = pathname.match(/^\/api\/jobs\/([\w-]+)\/report$/);
  if (req.method === 'POST' && reportJob) {
    if (!user) return failAuth(); if (user.role !== 'student') return respond(res, 403, { error: 'Chức năng báo cáo dành cho sinh viên.' });
    const job = db.jobs.find(item => item.id === reportJob[1] && item.status === 'published'); if (!job) return respond(res, 404, { error: 'Không tìm thấy tin tuyển dụng.' });
    const body = await read(); if (!body) return;
    const reason = text(body.reason, 500); if (reason.length < 5) return respond(res, 400, { error: 'Vui lòng mô tả lý do báo cáo (ít nhất 5 ký tự).' });
    db.reports.push({ id: crypto.randomUUID(), type: 'job', jobId: job.id, companyId: job.companyId, userId: user.id, reason, status: 'pending', createdAt: new Date().toISOString() }); audit(user.id, 'job.report', job.id); save(); return respond(res, 201, { message: 'Đã gửi báo cáo để quản trị viên xem xét.' });
  }
  if (pathname === '/api/admin/metrics' && req.method === 'GET') {
    if (!user) return failAuth(); if (user.role !== 'admin') return respond(res, 403, { error: 'Bạn không có quyền quản trị.' });
    const day = new Date(); day.setHours(0, 0, 0, 0);
    const monthAgo = Date.now() - 30 * 86_400_000;
    const activeToday = new Set(db.audit.filter(event => event.action === 'account.login' && Date.parse(event.at) >= day.getTime()).map(event => event.userId).filter(Boolean));
    const activeMonth = new Set(db.audit.filter(event => event.action === 'account.login' && Date.parse(event.at) >= monthAgo).map(event => event.userId).filter(Boolean));
    return respond(res, 200, { users: db.users.length, newUsersToday: db.users.filter(account => Date.parse(account.createdAt) >= day.getTime()).length, activeToday: activeToday.size, activeMonth: activeMonth.size, companiesPending: db.companies.filter(company => ['pending_review', 'needs_more'].includes(company.verificationStatus)).length, publishedJobs: db.jobs.filter(job => job.status === 'published').length, jobsPending: db.jobs.filter(job => job.status === 'pending_review').length, jobsExpired: db.jobs.filter(job => job.status === 'expired').length, reportsPending: db.reports.filter(report => report.status === 'pending').length, savedJobs: db.savedJobs.length, jobViews: db.jobViews.length });
  }
  if (pathname === '/api/admin/users' && req.method === 'GET') {
    if (!user) return failAuth(); if (user.role !== 'admin') return respond(res, 403, { error: 'Bạn không có quyền quản trị.' });
    const query = normalizeSearch(url.searchParams.get('q'));
    const users = db.users.filter(account => !query || normalizeSearch(`${account.name} ${account.email}`).includes(query)).slice(0, 200).map(account => ({ id: account.id, name: account.name, email: account.email, role: account.role, verified: Boolean(account.verified), locked: Boolean(account.lockedAt), lockedAt: account.lockedAt || null, createdAt: account.createdAt, recentAudit: db.audit.filter(event => event.userId === account.id).slice(-5).reverse() }));
    return respond(res, 200, { users });
  }
  const adminUser = pathname.match(/^\/api\/admin\/users\/([\w-]+)$/);
  if (req.method === 'PATCH' && adminUser) {
    if (!user) return failAuth(); if (user.role !== 'admin') return respond(res, 403, { error: 'Bạn không có quyền quản trị.' });
    const target = db.users.find(account => account.id === adminUser[1]); if (!target) return respond(res, 404, { error: 'Không tìm thấy tài khoản.' });
    const body = await read(); if (!body) return;
    if (target.id === user.id && (body.locked === true || body.role && body.role !== 'admin')) return respond(res, 400, { error: 'Không thể khóa hoặc hạ quyền tài khoản admin đang thao tác.' });
    if (body.role !== undefined && !['student', 'employer', 'admin'].includes(body.role)) return respond(res, 400, { error: 'Vai trò không hợp lệ.' });
    if (target.role === 'admin' && body.role && body.role !== 'admin' && db.users.filter(account => account.role === 'admin' && !account.lockedAt).length <= 1) return respond(res, 409, { error: 'Không thể hạ quyền admin cuối cùng.' });
    if (body.locked === true && target.role === 'admin' && !target.lockedAt && db.users.filter(account => account.role === 'admin' && !account.lockedAt).length <= 1) return respond(res, 409, { error: 'Không thể khóa admin đang hoạt động cuối cùng.' });
    if (body.role !== undefined) target.role = body.role;
    if (body.locked === true) target.lockedAt = target.lockedAt || new Date().toISOString();
    if (body.locked === false) delete target.lockedAt;
    audit(user.id, 'admin.user.update', target.id); save(); return respond(res, 200, { user: { id: target.id, name: target.name, email: target.email, role: target.role, locked: Boolean(target.lockedAt) } });
  }
  const resetAdminUser = pathname.match(/^\/api\/admin\/users\/([\w-]+)\/reset-password$/);
  if (req.method === 'POST' && resetAdminUser) {
    if (!user) return failAuth(); if (user.role !== 'admin') return respond(res, 403, { error: 'Bạn không có quyền quản trị.' });
    const target = db.users.find(account => account.id === resetAdminUser[1] && !account.deletedAt); if (!target) return respond(res, 404, { error: 'Không tìm thấy tài khoản.' });
    const token = crypto.randomBytes(32).toString('hex'); target.resetTokenHash = tokenHash(token); target.resetExpiresAt = Date.now() + 15 * 60_000; audit(user.id, 'admin.user.password_reset_request', target.id); save();
    const resetUrl = `${appBaseUrl}/?reset=${token}`;
    try { await sendMail(target.email, 'Đặt lại mật khẩu Ketnoi', `<p><a href="${resetUrl}">Tạo mật khẩu mới</a> · Liên kết có hiệu lực 15 phút.</p>`); }
    catch (error) { console.error(JSON.stringify({ event: 'email.delivery_failed', purpose: 'admin_password_reset', error: error.message })); return respond(res, 503, { error: 'Chưa gửi được email đặt lại mật khẩu.' }); }
    return respond(res, 200, { message: 'Đã gửi hướng dẫn đặt lại mật khẩu.', ...(process.env.NODE_ENV !== 'production' && !process.env.RESEND_API_KEY ? { devResetUrl: resetUrl } : {}) });
  }
  if (pathname === '/api/moderation/companies' && req.method === 'GET') {
    if (!user) return failAuth(); if (user.role !== 'admin') return respond(res, 403, { error: 'Bạn không có quyền kiểm duyệt.' });
    const companies = db.companies.filter(company => ['pending_review', 'rejected', 'unverified', 'needs_more'].includes(company.verificationStatus)).map(company => ({ ...company, owner: (() => { const owner = db.users.find(account => account.id === company.ownerId); return owner ? { name: owner.name, email: owner.email } : null; })(), documents: (company.documents || []).map(({ storageName, ...document }) => ({ ...document, downloadUrl: `/api/moderation/companies/${company.id}/documents/${document.id}` })) }));
    return respond(res, 200, { companies });
  }
  const companyDocument = pathname.match(/^\/api\/moderation\/companies\/([\w-]+)\/documents\/([\w-]+)$/);
  if (req.method === 'GET' && companyDocument) {
    if (!user) return failAuth(); if (user.role !== 'admin') return respond(res, 403, { error: 'Bạn không có quyền xem giấy tờ xác minh.' });
    const company = db.companies.find(item => item.id === companyDocument[1]); const document = company?.documents?.find(item => item.id === companyDocument[2] && item.scanStatus === 'clean');
    if (!document || !/^[\da-f-]{36}\.(?:pdf|png|jpg)$/.test(document.storageName)) return respond(res, 404, { error: 'Không tìm thấy giấy tờ đã quét sạch.' });
    const filePath = path.join(process.env.DATA_DIR || path.resolve(__dirname, '..', 'data'), 'company-documents', document.storageName);
    if (!fs.existsSync(filePath)) return respond(res, 404, { error: 'Tệp không còn trên máy chủ.' });
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${document.id}${path.extname(document.storageName)}"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    fs.createReadStream(filePath).pipe(res); audit(user.id, 'admin.company_document.view', company.id); save(); return;
  }
  if (pathname === '/api/moderation/companies' && req.method === 'POST') {
    if (!user) return failAuth(); if (user.role !== 'admin') return respond(res, 403, { error: 'Bạn không có quyền kiểm duyệt.' });
    const body = await read(); if (!body) return;
    const company = db.companies.find(item => item.id === body.companyId); if (!company) return respond(res, 404, { error: 'Không tìm thấy doanh nghiệp.' });
    if (!['approve', 'reject', 'request_more'].includes(body.action)) return respond(res, 400, { error: 'Thao tác kiểm duyệt không hợp lệ.' });
    const note = text(body.note, 500);
    if (body.action !== 'approve' && note.length < 5) return respond(res, 400, { error: 'Ghi lý do từ chối hoặc yêu cầu bổ sung (ít nhất 5 ký tự).' });
    const hasCleanDoc = (company.documents || []).some(item => item.scanStatus === 'clean');
    const allowManual = body.manualOverride === true && process.env.NODE_ENV !== 'production';
    if (body.action === 'approve' && !hasCleanDoc && !allowManual) return respond(res, 409, { error: 'Doanh nghiệp cần có giấy tờ đã quét virus sạch (hoặc xác minh trực tiếp bởi Admin).' });
    company.verificationStatus = body.action === 'approve' ? 'verified' : body.action === 'reject' ? 'rejected' : 'needs_more';
    company.verificationNote = body.action === 'approve' ? '' : note; company.verifiedAt = body.action === 'approve' ? new Date().toISOString() : null; company.updatedAt = new Date().toISOString();
    pushNotification(
      db,
      company.ownerId,
      'company_verification',
      body.action === 'approve' ? 'Doanh nghiệp đã được xác minh' : body.action === 'request_more' ? 'Hồ sơ doanh nghiệp cần bổ sung' : 'Hồ sơ doanh nghiệp bị từ chối',
      body.action === 'approve' ? `Hồ sơ "${company.name}" đã được Admin xác minh. Bạn có thể đăng tuyển công khai ngay bây giờ.` : `Hồ sơ "${company.name}": ${note}`,
      body.action === 'approve' ? '/employer.html' : '/employer-profile.html'
    );
    audit(user.id, `company.verification.${body.action}`, company.id); save(); return respond(res, 200, { company: publicCompany(company), verificationStatus: company.verificationStatus, note: company.verificationNote });
  }
  if (pathname === '/api/moderation/jobs' && req.method === 'GET') {
    if (!user) return failAuth(); if (user.role !== 'admin') return respond(res, 403, { error: 'Bạn không có quyền kiểm duyệt.' });
    const mapModerationJob = job => {
      const comp = db.companies.find(item => item.id === job.companyId);
      return {
        ...job,
        company: comp?.name || 'Doanh nghiệp',
        companyId: job.companyId,
        companyVerified: comp?.verificationStatus === 'verified',
        companyVerificationStatus: comp?.verificationStatus || 'unverified'
      };
    };
    const jobs = db.jobs
      .filter(job => job.status === 'pending_review')
      .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''))
      .map(mapModerationJob);
    const recentJobs = db.jobs
      .filter(job => job.status !== 'pending_review')
      .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''))
      .slice(0, 25)
      .map(mapModerationJob);
    return respond(res, 200, { jobs, recentJobs });
  }
  if (pathname === '/api/moderation/reports' && req.method === 'GET') {
    if (!user) return failAuth(); if (user.role !== 'admin') return respond(res, 403, { error: 'Bạn không có quyền quản trị.' });
    return respond(res, 200, { reports: db.reports.filter(report => report.status === 'pending').map(report => ({ ...report, job: db.jobs.find(job => job.id === report.jobId) ? { id: report.jobId, title: db.jobs.find(job => job.id === report.jobId).title } : null })) });
  }
  const reportAction = pathname.match(/^\/api\/moderation\/reports\/([\w-]+)$/);
  if (req.method === 'POST' && reportAction) {
    if (!user) return failAuth(); if (user.role !== 'admin') return respond(res, 403, { error: 'Bạn không có quyền quản trị.' });
    const report = db.reports.find(item => item.id === reportAction[1] && item.status === 'pending'); if (!report) return respond(res, 404, { error: 'Không tìm thấy báo cáo đang chờ.' });
    const body = await read(); if (!body) return;
    if (!['dismiss', 'remove_job'].includes(body.action)) return respond(res, 400, { error: 'Chọn dismiss hoặc remove_job.' });
    if (body.action === 'remove_job') { const job = db.jobs.find(item => item.id === report.jobId); if (job) { job.status = 'closed'; job.moderationNote = text(body.note || 'Tin bị gỡ theo báo cáo.', 500); job.updatedAt = new Date().toISOString(); } }
    report.status = body.action === 'dismiss' ? 'dismissed' : 'actioned'; report.resolution = text(body.note, 500); report.resolvedAt = new Date().toISOString(); report.resolvedBy = user.id; audit(user.id, `report.${body.action}`, report.id); save(); return respond(res, 200, { report });
  }
  const moderate = pathname.match(/^\/api\/moderation\/jobs\/([\w-]+)$/);
  if (req.method === 'POST' && moderate) {
    if (!user) return failAuth(); if (user.role !== 'admin') return respond(res, 403, { error: 'Bạn không có quyền kiểm duyệt.' });
    const job = db.jobs.find(item => item.id === moderate[1] && item.status === 'pending_review');
    if (!job) return respond(res, 404, { error: 'Tin đang chờ kiểm duyệt không tồn tại.' });
    const body = await read(); if (!body) return;
    if (!['approve', 'reject', 'request_changes', 'remove'].includes(body.action)) return respond(res, 400, { error: 'Thao tác kiểm duyệt không hợp lệ.' });
    if (body.action === 'approve' && db.companies.find(item => item.id === job.companyId)?.verificationStatus !== 'verified') return respond(res, 409, { error: 'Cần xác minh doanh nghiệp trước khi đăng tin.' });
    if (body.action === 'approve' && (!job.expiresAt || Date.parse(job.expiresAt) <= Date.now())) return respond(res, 400, { error: 'Tin cần có hạn đăng hợp lệ trong tương lai trước khi duyệt.' });
    if (body.action !== 'approve' && text(body.note, 500).length < 5) return respond(res, 400, { error: 'Cần ghi lý do để nhà tuyển dụng biết nội dung cần xử lý.' });
    job.status = body.action === 'approve' ? 'published' : body.action === 'reject' ? 'rejected' : body.action === 'request_changes' ? 'needs_changes' : 'closed'; job.moderationNote = body.action === 'approve' ? '' : text(body.note, 500); job.updatedAt = new Date().toISOString();
    if (body.action === 'approve') {
      job.publishedAt = new Date().toISOString();
      notifyMatchingJobAlerts(db, job, db.companies.find(item => item.id === job.companyId));
    }
    pushNotification(
      db,
      job.ownerId,
      'job_moderation',
      body.action === 'approve' ? 'Tin tuyển dụng đã được duyệt' : body.action === 'request_changes' ? 'Tin tuyển dụng cần chỉnh sửa' : 'Tin tuyển dụng bị từ chối',
      body.action === 'approve' ? `Tin "${job.title}" đã được duyệt và hiển thị công khai trên bảng việc làm.` : `Tin "${job.title}": ${job.moderationNote}`,
      body.action === 'approve' ? `/job.html?id=${encodeURIComponent(job.id)}` : '/employer.html'
    );
    audit(user.id, `job.moderation.${body.action}`, job.id); save(); onJobChanged(job); return respond(res, 200, { job });
  }
  return null;
};
