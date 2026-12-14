const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ROOT = path.resolve(__dirname, '..');

// Load local secrets before importing sprint modules; deployment env vars take precedence.
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    process.env[match[1]] = value;
  }
}

const { hasOpenPositions } = require('../Sprint 2_ Doanh nghiệp, Tin tuyển dụng, Tìm kiếm & Kiểm duyệt/job-capacity');
const sprint2Api = require('../Sprint 2_ Doanh nghiệp, Tin tuyển dụng, Tìm kiếm & Kiểm duyệt/api');
const sprint3Api = require('../Sprint 3_ Pipeline CV, Chuẩn hóa kỹ năng & Vector Embedding/api');
const sprint4Api = require('../Sprint 4_ Ứng tuyển, ATS cốt lõi & Thông báo/api');
const sprint5Api = require('../Sprint 5_ Matching hai chiều, Giải thích & Hoàn thiện/api');
const sprint6Api = require('../Sprint 6_ Lời mời, Mutual Match, Chat Realtime & Sourcing/api');
const sprint7Api = require('../Sprint 7_ Phỏng vấn, Offer, ATS nâng cao, Thông báo & Cảnh báo/api');
const sprint8Api = require('../Sprint 8_ AI hỗ trợ Sinh viên/api');
const sprint9Api = require('../Sprint 9_ Quản trị, Kiểm duyệt tự động, An toàn & Tuân thủ dữ liệu/api');
const sprint10Api = require('../Sprint 10_ AI nâng cao & Học máy tối ưu/api');

const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PORT = Number(process.env.PORT || 3000);
const TOKEN_PEPPER = process.env.TOKEN_PEPPER || 'local-prototype-only';
const APP_BASE_URL = process.env.APP_BASE_URL || `http://localhost:${PORT}`;
const skillTaxonomy = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'skills.json'), 'utf8'));
fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify({ users: [], sessions: [], consents: [], audit: [], companies: [], jobs: [] }, null, 2));
if (process.env.NODE_ENV === 'production' && (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM || !process.env.TOKEN_PEPPER || !process.env.APP_BASE_URL)) {
  throw new Error('Production requires RESEND_API_KEY, MAIL_FROM, TOKEN_PEPPER and APP_BASE_URL.');
}
let db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
for (const key of ['users', 'sessions', 'consents', 'audit', 'companies', 'jobs']) db[key] ||= [];
let dataUpgraded = false;
for (const session of db.sessions) {
  if (session.token && !session.tokenHash) { session.tokenHash = crypto.createHmac('sha256', TOKEN_PEPPER).update(session.token).digest('hex'); delete session.token; dataUpgraded = true; }
}
const validInitialSessions = db.sessions.filter(session => session.tokenHash && session.uaHash && session.sessionId && session.expiresAt > Date.now());
if (validInitialSessions.length !== db.sessions.length) {
  db.sessions = validInitialSessions;
  dataUpgraded = true;
}
for (const account of db.users) {
  if (account.verifyToken && !account.verifyTokenHash) { account.verifyTokenHash = crypto.createHmac('sha256', TOKEN_PEPPER).update(account.verifyToken).digest('hex'); delete account.verifyToken; dataUpgraded = true; }
  if (account.resetToken && !account.resetTokenHash) { account.resetTokenHash = crypto.createHmac('sha256', TOKEN_PEPPER).update(account.resetToken).digest('hex'); delete account.resetToken; dataUpgraded = true; }
  if (account.profile) for (const key of ['education', 'desiredRoles', 'jobTypes', 'experiences', 'projects', 'languages', 'skills', 'certifications', 'activities', 'externalLinks']) account.profile[key] ||= [];
}
db.securityState ||= { loginAttempts: {} };
db.securityState.loginAttempts ||= {};
if (db.securityState.requestWindows) { delete db.securityState.requestWindows; dataUpgraded = true; }
const requestWindows = new Map();
db.customCategories ||= { industries: [], schools: [], locations: [], skills: [] };
for (const key of ['industries', 'schools', 'locations', 'skills']) if (!Array.isArray(db.customCategories[key])) db.customCategories[key] = [];
const baseCategories = {
  industries: ['Công nghệ thông tin', 'Tài chính - Ngân hàng', 'Marketing', 'Thiết kế', 'Kinh doanh', 'Giáo dục', 'Kỹ thuật', 'Kế toán & Kiểm toán', 'Nhân sự & Hành chính', 'Sản xuất & Cơ khí', 'Xây dựng & Kiến trúc', 'Khai khoáng & Địa chất', 'Logistics & Chuỗi cung ứng', 'Y tế & Dược phẩm', 'Nhà hàng - Khách sạn & Du lịch'],
  schools: ['Đại học Bách khoa Hà Nội', 'Đại học Công nghệ - ĐHQGHN', 'Đại học Kinh tế Quốc dân', 'Đại học Bách khoa TP.HCM', 'Đại học FPT', 'Đại học Khoa học Tự nhiên TP.HCM', 'Đại học Đà Nẵng', 'Đại học Cần Thơ', 'Đại học Ngoại thương', 'Đại học Thương mại', 'Đại học Mỏ - Địa chất', 'Khác'],
  locations: ['Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Cần Thơ', 'Hải Phòng', 'Quảng Ninh', 'Bình Dương', 'Remote']
};
function allSkillTaxonomy() {
  const customSkills = (db.customCategories?.skills || []).map(item => typeof item === 'string' ? { name: item, aliases: [], group: 'Custom' } : { name: item.name, aliases: Array.isArray(item.aliases) ? item.aliases : [], group: item.group || 'Custom' }).filter(item => item.name);
  return [...skillTaxonomy, ...customSkills];
}
function currentCategories() {
  const custom = db.customCategories || {};
  return {
    industries: [...new Set([...baseCategories.industries, ...(custom.industries || [])])],
    schools: [...new Set([...baseCategories.schools, ...(custom.schools || [])])],
    locations: [...new Set([...baseCategories.locations, ...(custom.locations || [])])],
    skills: [...new Set(allSkillTaxonomy().map(skill => skill.name))]
  };
}
const tokenHash = token => crypto.createHmac('sha256', TOKEN_PEPPER).update(String(token)).digest('hex');
const itemToText = item => typeof item === 'string' ? item : item && typeof item === 'object' ? [item.school || item.name || item.title, item.major || item.level || item.description, item.gradYear ? `(${item.gradYear})` : ''].filter(Boolean).join(' — ') : String(item ?? '');
const boundedList = (value, maxItems = 30, maxLength = 300) => Array.isArray(value)
  ? [...new Set(value.map(item => cleanText(itemToText(item), maxLength)).filter(Boolean))].slice(0, maxItems) : [];
function normalizeSkill(value) {
  const normalize = text => cleanText(text, 80).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const normalized = normalize(value);
  const found = allSkillTaxonomy().find(skill => [skill.name, ...(skill.aliases || [])].some(alias => normalize(alias) === normalized));
  return found?.name || cleanText(value, 80);
}

let saveCounter = 0;
function save() {
  const temporary = `${DB_FILE}.${process.pid}.${++saveCounter}.tmp`;
  const payload = JSON.stringify(db, null, 2);
  fs.writeFileSync(temporary, payload, { mode: 0o600 });
  try {
    fs.renameSync(temporary, DB_FILE);
  } catch (error) {
    if (['EPERM', 'EBUSY', 'EACCES'].includes(error.code)) {
      fs.writeFileSync(DB_FILE, payload, { mode: 0o600 });
      try { fs.unlinkSync(temporary); } catch {}
    } else {
      try { fs.unlinkSync(temporary); } catch {}
      throw error;
    }
  }
}
if (dataUpgraded) save();
async function sendMail(to, subject, html) {
  if (!process.env.RESEND_API_KEY) return false;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, html })
  });
  if (!response.ok) throw new Error(`Email provider returned ${response.status}.`);
  return true;
}
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return new Promise((resolve, reject) => crypto.scrypt(password, salt, 64, (err, key) => err ? reject(err) : resolve(`${salt}:${key.toString('hex')}`)));
}
async function verifyPassword(password, stored) {
  const [salt, keyHex] = String(stored || '').split(':');
  if (!salt || !keyHex) return false;
  const actual = await hashPassword(password, salt);
  const expected = Buffer.from(keyHex, 'hex');
  const supplied = Buffer.from(actual.split(':')[1], 'hex');
  return expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied);
}
function json(res, status, body, extraHeaders = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders });
  res.end(JSON.stringify(body));
}
function audit(userId, action, entity = 'account') {
  db.audit.push({ id: crypto.randomUUID(), userId, action, entity, at: new Date().toISOString() });
  if (db.audit.length > 5000) db.audit = db.audit.slice(-5000);
}
function publicUser(user) {
  const base = { id: user.id, name: user.name || user.profile?.fullName || '', email: user.email, role: user.role, verified: Boolean(user.verified), profile: user.profile || {} };
  if (user.role === 'employer') base.hasCompany = (db.companies || []).some(c => c.ownerId === user.id);
  return base;
}
function cookieValue(req, name) {
  const pair = (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith(`${name}=`));
  return pair ? decodeURIComponent(pair.slice(name.length + 1)) : '';
}
function clientFingerprint(req) {
  const ua = String(req.headers['user-agent'] || '').trim();
  return crypto.createHmac('sha256', TOKEN_PEPPER).update(ua).digest('hex');
}
function authSession(req) {
  const token = cookieValue(req, 'sid');
  if (!token || token.length < 32) return null;
  const expectedUa = clientFingerprint(req);
  const hashed = tokenHash(token);
  const session = db.sessions.find(s => s.tokenHash === hashed && s.expiresAt > Date.now() && s.uaHash === expectedUa);
  if (!session) return null;
  const account = db.users.find(u => u.id === session.userId);
  return account && !account.lockedAt && !account.deletedAt ? { user: account, session } : null;
}
function authUser(req) {
  return authSession(req)?.user || null;
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 100_000) reject(new Error('Dữ liệu gửi lên quá lớn.')); });
    req.on('end', () => { try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error('Dữ liệu JSON không hợp lệ.')); } });
    req.on('error', reject);
  });
}
function cleanText(value, max = 500) { return String(value || '').trim().slice(0, max); }
function validHttpUrl(value) {
  if (!value) return true;
  try { const parsed = new URL(value); return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname) && !parsed.username && !parsed.password; }
  catch { return false; }
}
function emailValid(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }
function sessionCookie(token) { return `sid=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`; }
function clearCookie() { return `sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`; }

function sameOriginAllowed(req) {
  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite && !['same-origin', 'none'].includes(fetchSite)) return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    const expectedHost = req.headers.host || new URL(APP_BASE_URL).host;
    const appOrigin = new URL(APP_BASE_URL);
    return parsedOrigin.host === expectedHost || parsedOrigin.origin === appOrigin.origin;
  } catch {
    return false;
  }
}

async function api(req, res, url) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    if (!sameOriginAllowed(req)) return json(res, 403, { error: 'Yêu cầu bị từ chối để bảo vệ phiên đăng nhập (CSRF).' });
    const now = Date.now();
    const key = `${req.socket.remoteAddress}:${req.method}:${url.pathname}`;
    const bucket = requestWindows.get(key) || { count: 0, resetAt: now + 60_000 };
    if (bucket.resetAt <= now) { bucket.count = 0; bucket.resetAt = now + 60_000; }
    bucket.count += 1; requestWindows.set(key, bucket);
    if (requestWindows.size > 2000) {
      for (const [storedKey, stored] of requestWindows) if (stored.resetAt <= now) requestWindows.delete(storedKey);
    }
    if (bucket.count > 120) return json(res, 429, { error: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.' });
  }
  const activeAuth = authSession(req);
  const user = activeAuth?.user || null;
  if (req.method === 'GET' && url.pathname === '/api/categories') return json(res, 200, currentCategories());
  if (url.pathname === '/api/admin/categories') {
    if (!user) return json(res, 401, { error: 'Vui lòng đăng nhập.' });
    if (user.role !== 'admin') return json(res, 403, { error: 'Chỉ quản trị viên được quản lý danh mục hệ thống.' });
    if (req.method === 'GET') return json(res, 200, { categories: currentCategories(), customCategories: db.customCategories });
    if (req.method === 'POST') {
      const body = await readBody(req);
      const type = cleanText(body.type, 30);
      const value = cleanText(body.value, 120);
      if (!['industries', 'schools', 'locations', 'skills'].includes(type) || !value) {
        return json(res, 400, { error: 'Loại danh mục hoặc giá trị thêm mới chưa hợp lệ.' });
      }
      const existingList = currentCategories()[type] || [];
      if (existingList.some(item => item.toLowerCase() === value.toLowerCase())) {
        return json(res, 409, { error: 'Mục này đã tồn tại trong danh mục chuẩn.' });
      }
      if (type === 'skills') {
        const aliases = boundedList(body.aliases, 15, 60);
        const group = cleanText(body.group || 'Custom', 60) || 'Custom';
        db.customCategories.skills.push({ name: value, aliases, group });
      } else {
        db.customCategories[type].push(value);
      }
      audit(user.id, 'admin.category.add', `${type}:${value}`); save();
      return json(res, 201, { categories: currentCategories(), customCategories: db.customCategories });
    }
    if (req.method === 'DELETE') {
      const body = await readBody(req);
      const type = cleanText(body.type, 30);
      const value = cleanText(body.value, 120);
      if (!['industries', 'schools', 'locations', 'skills'].includes(type) || !value) {
        return json(res, 400, { error: 'Thông tin xóa danh mục không hợp lệ.' });
      }
      const before = db.customCategories[type].length;
      db.customCategories[type] = db.customCategories[type].filter(item => (typeof item === 'string' ? item : item.name) !== value);
      if (db.customCategories[type].length === before) return json(res, 404, { error: 'Chỉ có thể xóa các mục tùy chỉnh đã thêm.' });
      audit(user.id, 'admin.category.remove', `${type}:${value}`); save();
      return json(res, 200, { categories: currentCategories(), customCategories: db.customCategories });
    }
  }
  if (req.method === 'POST' && url.pathname === '/api/skills/normalize') {
    const body = await readBody(req);
    if (!Array.isArray(body.skills) || body.skills.length > 100) return json(res, 400, { error: 'skills cần là danh sách tối đa 100 phần tử.' });
    return json(res, 200, { skills: [...new Set(body.skills.map(normalizeSkill).filter(Boolean))] });
  }
  const sprint2Response = await sprint2Api(req, res, url, user, { db, save, audit, tokenHash, sendMail, appBaseUrl: APP_BASE_URL, onJobChanged: job => { const changed = sprint9Api.assessJob(db, job); if (changed && job.moderationAssessment.humanReviewRequired) audit(user?.id || job.ownerId || null, 'sprint9.job.flagged', job.id); save(); return sprint3Api.embedJob(db, job, save); } });
  if (sprint2Response !== null) return;
  const sprint4Response = await sprint4Api.handleRequest(req, res, url, user, { db, save, audit, sendMail, dataDir: DATA_DIR });
  if (sprint4Response !== null) return;
  const sprint5Response = await sprint5Api.handleRequest(req, res, url, user, { db, save, audit });
  if (sprint5Response !== null) return;
  const sprint6Response = await sprint6Api.handleRequest(req, res, url, user, { db, save, audit });
  if (sprint6Response !== null) return;
  const sprint7Response = await sprint7Api.handleRequest(req, res, url, user, { db, save, audit });
  if (sprint7Response !== null) return;
  const sprint8Response = await sprint8Api.handleRequest(req, res, url, user, { db, save, audit });
  if (sprint8Response !== null) return;
  const sprint9Response = sprint9Api.handleRequest(req, res, url, user, { db, save, audit });
  if (sprint9Response !== null) return;
  const sprint10Response = await sprint10Api.handleRequest(req, res, url, user, { db, save, audit });
  if (sprint10Response !== null) return;
  const sprint3Response = await sprint3Api.handleRequest(req, res, url, user, { db, save, audit });
  if (sprint3Response !== null) return;
  if (req.method === 'GET' && url.pathname === '/api/me') {
    const staleCookie = !user && Boolean(cookieValue(req, 'sid'));
    return json(res, 200, { user: user ? publicUser(user) : null, sessionId: activeAuth?.session?.sessionId || null }, staleCookie ? { 'Set-Cookie': clearCookie() } : {});
  }
  if (req.method === 'POST' && url.pathname === '/api/register') {
    const body = await readBody(req);
    const email = cleanText(body.email, 254).toLowerCase();
    const name = cleanText(body.name, 100);
    const password = String(body.password || '');
    const role = body.role === 'employer' ? 'employer' : 'student';
    const companyName = role === 'employer' ? cleanText(body.companyName, 120) : '';
    const companyIndustry = role === 'employer' ? cleanText(body.companyIndustry, 120) : '';
    const companyLocation = role === 'employer' ? cleanText(body.companyLocation, 100) : '';
    const companyWebsite = role === 'employer' ? cleanText(body.companyWebsite, 300) : '';
    if (!name) return json(res, 400, { error: 'Vui lòng nhập họ và tên.' });
    if (!emailValid(email)) return json(res, 400, { error: 'Địa chỉ email chưa đúng định dạng (ví dụ: ten@email.com).' });
    if (password.length < 8 || password.length > 128) return json(res, 400, { error: 'Mật khẩu cần có từ 8 đến 128 ký tự.' });
    if (body.consent !== true) return json(res, 400, { error: 'Vui lòng tích chọn đồng ý xử lý dữ liệu để tạo tài khoản.' });
    if (role === 'employer' && body.companyName !== undefined && companyName.length > 0 && companyName.length < 2) {
      return json(res, 400, { error: 'Tên doanh nghiệp cần có ít nhất 2 ký tự.' });
    }
    if (companyWebsite && !validHttpUrl(companyWebsite)) {
      return json(res, 400, { error: 'Website doanh nghiệp cần bắt đầu bằng http:// hoặc https://.' });
    }
    const existing = db.users.find(u => u.email === email && !u.deletedAt);
    if (existing) {
      return json(res, 409, {
        error: existing.verified ? 'Email này đã được đăng ký. Vui lòng chuyển sang Đăng nhập.' : 'Email này đã tạo tài khoản nhưng chưa xác minh email.',
        unverified: !existing.verified,
        email
      });
    }
    const verifyToken = crypto.randomBytes(32).toString('hex');
    const newUser = {
      id: crypto.randomUUID(),
      email,
      name,
      role,
      passwordHash: await hashPassword(password),
      verified: false,
      verifyTokenHash: tokenHash(verifyToken),
      verifyExpiresAt: Date.now() + 15 * 60_000,
      profile: { fullName: name, visibility: 'private', skills: [], education: [], experiences: [], projects: [], languages: [], desiredRoles: [], jobTypes: [] },
      createdAt: new Date().toISOString()
    };
    db.users.push(newUser);
    db.consents.push({ id: crypto.randomUUID(), userId: newUser.id, purpose: 'account_profile', granted: true, version: '1.0', at: new Date().toISOString() });
    if (role === 'employer' && companyName.length >= 2) {
      const slugVal = companyName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const company = {
        id: crypto.randomUUID(),
        ownerId: newUser.id,
        name: companyName,
        slug: slugVal || `company-${newUser.id.slice(0, 8)}`,
        industry: companyIndustry,
        location: companyLocation,
        website: companyWebsite,
        description: '',
        taxId: '',
        size: '',
        branches: [],
        culture: '',
        benefits: [],
        socials: [],
        mediaUrls: [],
        documents: [],
        verificationStatus: 'pending_review',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.companies.push(company);
      audit(newUser.id, 'company.update', 'company');
      audit(newUser.id, 'company.request_verification', company.id);
      db.notifications ||= [];
      for (const admin of db.users.filter(u => u.role === 'admin' && !u.lockedAt && !u.deletedAt)) {
        db.notifications.push({
          id: crypto.randomUUID(),
          userId: admin.id,
          type: 'moderation_company',
          title: 'Doanh nghiệp mới đăng ký chờ xác minh',
          message: `${companyName} (${email}) vừa tạo tài khoản và gửi yêu cầu xác minh doanh nghiệp.`,
          href: '/moderation.html',
          readAt: null,
          createdAt: new Date().toISOString()
        });
      }
    }
    audit(newUser.id, 'account.register'); save();
    const reqOrigin = req.headers.host ? `http://${req.headers.host}` : APP_BASE_URL;
    const verifyUrl = `${process.env.NODE_ENV === 'production' ? APP_BASE_URL : reqOrigin}/?verify=${verifyToken}`;
    try { await sendMail(email, 'Xác minh email Ketnoi', `<p>Chào ${name},</p><p><a href="${verifyUrl}">Xác minh email</a> · Liên kết có hiệu lực 15 phút.</p>`); }
    catch (error) {
      console.error(JSON.stringify({ event: 'email.delivery_failed', purpose: 'verify', error: error.message }));
      if (process.env.NODE_ENV === 'production') {
        return json(res, 503, { error: 'Chưa gửi được email xác minh. Vui lòng thử lại sau.' });
      }
    }
    return json(res, 201, {
      message: 'Tài khoản đã tạo. Xác minh email để bắt đầu.',
      ...(process.env.NODE_ENV !== 'production' ? { devVerifyUrl: verifyUrl, verifyToken } : {})
    });
  }
  if (req.method === 'GET' && url.pathname === '/api/verify') {
    const account = db.users.find(u => u.verifyTokenHash && u.verifyExpiresAt > Date.now() && u.verifyTokenHash === tokenHash(url.searchParams.get('token')));
    if (!account) return json(res, 400, { error: 'Liên kết xác minh không hợp lệ hoặc đã được sử dụng.' });
    account.verified = true; delete account.verifyTokenHash; delete account.verifyExpiresAt; audit(account.id, 'account.verify');
    if (url.searchParams.get('autoLogin') === '1' && !account.lockedAt && !account.deletedAt) {
      const token = crypto.randomBytes(32).toString('hex');
      const sessionId = crypto.randomUUID();
      db.sessions = db.sessions.filter(s => s.expiresAt > Date.now() && s.userId !== account.id);
      sprint6Api.closeUserStreams(account.id);
      db.sessions.push({ sessionId, tokenHash: tokenHash(token), uaHash: clientFingerprint(req), userId: account.id, createdAt: Date.now(), expiresAt: Date.now() + 24 * 60 * 60_000 });
      audit(account.id, 'account.login'); save();
      return json(res, 200, { message: 'Email đã xác minh. Bạn đã được đăng nhập tự động.', user: publicUser(account), sessionId }, { 'Set-Cookie': sessionCookie(token) });
    }
    save();
    return json(res, 200, { message: 'Email đã xác minh. Bạn có thể đăng nhập.' });
  }
  if (req.method === 'POST' && url.pathname === '/api/resend-verification') {
    const body = await readBody(req);
    const email = cleanText(body.email, 254).toLowerCase();
    const account = db.users.find(item => item.email === email && !item.verified && !item.deletedAt);
    if (!emailValid(email)) return json(res, 400, { error: 'Vui lòng nhập email hợp lệ.' });
    if (!account) return json(res, 200, { message: 'Nếu tài khoản cần xác minh, liên kết mới sẽ được gửi.' });
    const verifyToken = crypto.randomBytes(32).toString('hex');
    account.verifyTokenHash = tokenHash(verifyToken); account.verifyExpiresAt = Date.now() + 15 * 60_000; save();
    const reqOrigin = req.headers.host ? `http://${req.headers.host}` : APP_BASE_URL;
    const verifyUrl = `${process.env.NODE_ENV === 'production' ? APP_BASE_URL : reqOrigin}/?verify=${verifyToken}`;
    try { await sendMail(email, 'Xác minh email Ketnoi', `<p><a href="${verifyUrl}">Xác minh email</a> · Liên kết có hiệu lực 15 phút.</p>`); }
    catch (error) { console.error(JSON.stringify({ event: 'email.delivery_failed', purpose: 'verify_resend', error: error.message })); }
    return json(res, 200, { message: 'Liên kết xác minh mới đã sẵn sàng.', ...(process.env.NODE_ENV !== 'production' ? { devVerifyUrl: verifyUrl, verifyToken } : {}) });
  }
  if (req.method === 'POST' && url.pathname === '/api/forgot-password') {
    const body = await readBody(req);
    const email = cleanText(body.email, 254).toLowerCase();
    const account = db.users.find(u => u.email === email && !u.deletedAt);
    if (!emailValid(email)) return json(res, 400, { error: 'Vui lòng nhập email hợp lệ.' });
    if (!account) return json(res, 200, { message: 'Nếu email đã đăng ký, hướng dẫn đặt lại sẽ được gửi.' });
    const resetToken = crypto.randomBytes(32).toString('hex');
    account.resetTokenHash = tokenHash(resetToken);
    account.resetExpiresAt = Date.now() + 15 * 60_000;
    save();
    const resetUrl = `${APP_BASE_URL}/?reset=${resetToken}`;
    try { await sendMail(email, 'Đặt lại mật khẩu Ketnoi', `<p><a href="${resetUrl}">Tạo mật khẩu mới</a> · Liên kết có hiệu lực 15 phút.</p>`); }
    catch (error) { console.error(JSON.stringify({ event: 'email.delivery_failed', purpose: 'password_reset', error: error.message })); }
    return json(res, 200, { message: 'Nếu email đã đăng ký, hướng dẫn đặt lại sẽ được gửi.', ...(process.env.NODE_ENV !== 'production' && !process.env.RESEND_API_KEY ? { devResetUrl: resetUrl } : {}) });
  }
  if (req.method === 'POST' && url.pathname === '/api/reset-password') {
    const body = await readBody(req);
    const account = db.users.find(u => u.resetTokenHash && u.resetTokenHash === tokenHash(body.token) && u.resetExpiresAt > Date.now());
    if (!account) return json(res, 400, { error: 'Liên kết đặt lại không hợp lệ hoặc đã hết hạn.' });
    if (String(body.password || '').length < 8 || String(body.password).length > 128) return json(res, 400, { error: 'Mật khẩu cần có từ 8 đến 128 ký tự.' });
    account.passwordHash = await hashPassword(String(body.password)); delete account.resetToken; delete account.resetTokenHash; delete account.resetExpiresAt;
    db.sessions = db.sessions.filter(s => s.userId !== account.id); sprint6Api.closeUserStreams(account.id); audit(account.id, 'account.password_reset'); save();
    return json(res, 200, { message: 'Mật khẩu đã được đặt lại. Bạn có thể đăng nhập.' });
  }
  if (req.method === 'POST' && url.pathname === '/api/login') {
    const body = await readBody(req);
    const email = cleanText(body.email, 254).toLowerCase();
    const key = `${req.socket.remoteAddress}:${email}`;
    const entry = db.securityState.loginAttempts[key] || { count: 0, until: 0 };
    if (entry.until > Date.now()) { audit(null, 'account.login_locked'); save(); return json(res, 429, { error: 'Tài khoản tạm khóa do đăng nhập sai nhiều lần. Thử lại sau 15 phút.' }); }
    const account = db.users.find(u => u.email === email && !u.deletedAt);
    if (!account || !(await verifyPassword(String(body.password || ''), account.passwordHash))) {
      entry.count += 1;
      if (entry.count >= 5) { entry.count = 0; entry.until = Date.now() + 15 * 60_000; }
      db.securityState.loginAttempts[key] = entry; audit(account?.id || null, 'account.login_failed'); save(); return json(res, 401, { error: 'Email hoặc mật khẩu chưa chính xác.' });
    }
    delete db.securityState.loginAttempts[key];
    if (account.lockedAt) return json(res, 403, { error: 'Tài khoản đang bị khóa. Liên hệ quản trị viên để được hỗ trợ.' });
    if (!account.verified) return json(res, 403, { error: 'Hãy xác minh email trước khi đăng nhập.', needsVerification: true, email: account.email });
    if (user && user.id !== account.id) sprint6Api.closeUserStreams(user.id);
    const token = crypto.randomBytes(32).toString('hex');
    const sessionId = crypto.randomUUID();
    db.sessions = db.sessions.filter(s => s.expiresAt > Date.now() && s.userId !== account.id);
    sprint6Api.closeUserStreams(account.id);
    db.sessions.push({ sessionId, tokenHash: tokenHash(token), uaHash: clientFingerprint(req), userId: account.id, createdAt: Date.now(), expiresAt: Date.now() + 24 * 60 * 60_000 });
    audit(account.id, 'account.login'); save();
    return json(res, 200, { user: publicUser(account), sessionId }, { 'Set-Cookie': sessionCookie(token) });
  }
  if (req.method === 'POST' && url.pathname === '/api/logout') {
    const body = await readBody(req).catch(() => ({}));
    if (user && !body?.localOnly) {
      db.sessions = db.sessions.filter(s => s.userId !== user.id);
      sprint6Api.closeUserStreams(user.id);
      audit(user.id, 'account.logout');
      save();
    }
    return json(res, 200, { message: 'Đã đăng xuất.' }, { 'Set-Cookie': clearCookie() });
  }
  if (req.method === 'POST' && url.pathname === '/api/refresh') {
    if (!user || !activeAuth?.session) return json(res, 401, { error: 'Phiên đăng nhập đã hết hạn.' }, { 'Set-Cookie': clearCookie() });
    const session = activeAuth.session;
    const nextToken = crypto.randomBytes(32).toString('hex');
    delete session.token;
    session.tokenHash = tokenHash(nextToken);
    session.uaHash = clientFingerprint(req);
    session.expiresAt = Date.now() + 24 * 60 * 60_000;
    save();
    return json(res, 200, { user: publicUser(user), sessionId: session.sessionId }, { 'Set-Cookie': sessionCookie(nextToken) });
  }
  if (!user) return json(res, 401, { error: 'Vui lòng đăng nhập.' });
  if (req.method === 'GET' && url.pathname === '/api/consents') {
    return json(res, 200, { consents: db.consents.filter(item => item.userId === user.id) });
  }
  if (req.method === 'POST' && url.pathname === '/api/consents') {
    const body = await readBody(req);
    const purpose = cleanText(body.purpose, 80);
    if (!['account_profile', 'matching', 'model_evaluation'].includes(purpose) || typeof body.granted !== 'boolean') {
      return json(res, 400, { error: 'Mục đích hoặc trạng thái đồng ý không hợp lệ.' });
    }
    const consent = { id: crypto.randomUUID(), userId: user.id, purpose, granted: body.granted, version: cleanText(body.version || '1.0', 20), at: new Date().toISOString() };
    db.consents.push(consent); audit(user.id, 'consent.change', purpose); save();
    return json(res, 201, { consent });
  }
  if (req.method === 'POST' && url.pathname === '/api/change-password') {
    const body = await readBody(req);
    if (!(await verifyPassword(String(body.currentPassword || ''), user.passwordHash))) return json(res, 400, { error: 'Mật khẩu hiện tại chưa chính xác.' });
    if (String(body.password || '').length < 8 || String(body.password).length > 128) return json(res, 400, { error: 'Mật khẩu mới cần có từ 8 đến 128 ký tự.' });
    user.passwordHash = await hashPassword(String(body.password)); db.sessions = db.sessions.filter(s => s.userId !== user.id); sprint6Api.closeUserStreams(user.id); audit(user.id, 'account.password_change'); save();
    return json(res, 200, { message: 'Đã đổi mật khẩu. Vui lòng đăng nhập lại.' }, { 'Set-Cookie': clearCookie() });
  }
  if (req.method === 'POST' && url.pathname === '/api/change-email') {
    const body = await readBody(req);
    const email = cleanText(body.email, 254).toLowerCase();
    if (!(await verifyPassword(String(body.password || ''), user.passwordHash))) return json(res, 400, { error: 'Mật khẩu chưa chính xác.' });
    if (!emailValid(email)) return json(res, 400, { error: 'Email mới chưa hợp lệ.' });
    if (db.users.some(u => u.email === email && u.id !== user.id)) return json(res, 409, { error: 'Email này đã được sử dụng.' });
    const verifyToken = crypto.randomBytes(32).toString('hex');
    user.email = email; user.verified = false; user.verifyTokenHash = tokenHash(verifyToken); user.verifyExpiresAt = Date.now() + 15 * 60_000;
    audit(user.id, 'account.email_change'); db.sessions = db.sessions.filter(s => s.userId !== user.id); sprint6Api.closeUserStreams(user.id); save();
    const verifyUrl = `${APP_BASE_URL}/?verify=${verifyToken}`;
    try { await sendMail(email, 'Xác minh email Ketnoi', `<p><a href="${verifyUrl}">Xác minh email mới</a> · Liên kết có hiệu lực 15 phút.</p>`); }
    catch (error) { console.error(JSON.stringify({ event: 'email.delivery_failed', purpose: 'email_change', error: error.message })); }
    return json(res, 200, { message: 'Email đã được cập nhật; cần xác minh lại.', ...(process.env.NODE_ENV !== 'production' && !process.env.RESEND_API_KEY ? { devVerifyUrl: verifyUrl } : {}) }, { 'Set-Cookie': clearCookie() });
  }
  if (req.method === 'GET' && url.pathname === '/api/profile') {
    if (user.role !== 'student') return json(res, 403, { error: 'Hồ sơ sinh viên chỉ dành cho tài khoản sinh viên.' });
    return json(res, 200, { profile: user.profile });
  }
  if (['PUT', 'PATCH'].includes(req.method) && url.pathname === '/api/profile') {
    if (user.role !== 'student') return json(res, 403, { error: 'Hồ sơ sinh viên chỉ dành cho tài khoản sinh viên.' });
    const body = await readBody(req);
    const incomingProfile = body.profile && typeof body.profile === 'object' ? body.profile : (body && typeof body === 'object' ? body : {});
    const profile = req.method === 'PATCH' ? { ...user.profile, ...incomingProfile } : incomingProfile;
    const fullName = cleanText(profile.fullName || user.profile?.fullName || user.name, 100);
    const phone = cleanText(profile.phone, 20).replace(/[\u200B-\u200D\uFEFF]/g, '');
    if (!fullName) return json(res, 400, { error: 'Họ và tên không được để trống.' });
    if (phone && !/^[+0-9() .-]{8,20}$/.test(phone)) return json(res, 400, { error: 'Số điện thoại chưa đúng định dạng (ví dụ: 0912345678).' });
    const gradYear = cleanText(profile.gradYear, 4);
    let gpa = cleanText(profile.gpa, 16).replace(/,/g, '.').replace(/\s*\/\s*(?:4(?:\.0+)?|10(?:\.0+)?)\s*$/i, '').trim();
    if (gpa && /^\d+(?:\.\d+)?$/.test(gpa)) {
      const gpaNum = Number(gpa);
      if (gpaNum > 4 && gpaNum <= 10) gpa = ((gpaNum * 4) / 10).toFixed(2);
      else if (gpaNum >= 0 && gpaNum <= 4) gpa = String(Math.round(gpaNum * 100) / 100);
    }
    const rawSalary = profile.minimumSalary === null || profile.minimumSalary === undefined ? '' : String(profile.minimumSalary).replace(/[.,\s]/g, '').trim();
    const minimumSalaryText = cleanText(rawSalary, 12);
    const minimumSalary = minimumSalaryText ? Number(minimumSalaryText) : null;
    if (minimumSalaryText && (!Number.isSafeInteger(minimumSalary) || minimumSalary < 0 || minimumSalary > 1_000_000_000)) return json(res, 400, { error: 'Mức lương tối thiểu phải là số tiền VND hợp lệ.' });
    const availableWorkHours = Array.isArray(profile.availableWorkHours) ? [...new Set(profile.availableWorkHours.filter(value => ['morning', 'afternoon'].includes(value)))] : [];
    const preferredWorkModes = Array.isArray(profile.preferredWorkModes) ? [...new Set(profile.preferredWorkModes.filter(value => ['remote', 'hybrid', 'onsite'].includes(value)))] : [];
    const portfolioLinks = { github: cleanText(profile.portfolioLinks?.github, 500), design: cleanText(profile.portfolioLinks?.design, 500), project: cleanText(profile.portfolioLinks?.project, 500) };
    if (Object.entries(portfolioLinks).some(([key, value]) => value && !validHttpUrl(value))) return json(res, 400, { error: 'Link portfolio phải là URL HTTP/HTTPS hợp lệ (bắt đầu bằng https://).' });
    if (gradYear && (!/^\d{4}$/.test(gradYear) || Number(gradYear) < 1950 || Number(gradYear) > 2200)) return json(res, 400, { error: 'Năm tốt nghiệp cần là 4 chữ số (ví dụ: 2026).' });
    if (gpa && !/^(?:[0-3](?:\.\d{1,2})?|4(?:\.0{1,2})?)$/.test(gpa)) return json(res, 400, { error: 'GPA cần nằm trong khoảng 0.00–4.00 (hoặc nhập thang 10 sẽ tự quy đổi).' });
    user.profile = {
      fullName, phone, industry: cleanText(profile.industry, 120), school: cleanText(profile.school, 160), major: cleanText(profile.major, 120),
      gradYear, gpa, location: cleanText(profile.location, 100),
      minimumSalary, availableWorkHours, preferredWorkModes, portfolioLinks,
      bio: cleanText(profile.bio, 1000), desiredRoles: boundedList(profile.desiredRoles, 10, 120), jobTypes: boundedList(profile.jobTypes, 5, 50),
      education: boundedList(profile.education), skills: boundedList(profile.skills, 40, 80).map(normalizeSkill), experiences: boundedList(profile.experiences), projects: boundedList(profile.projects), languages: boundedList(profile.languages, 10, 80),
      certifications: Array.isArray(user.profile?.certifications) ? user.profile.certifications : [],
      activities: Array.isArray(user.profile?.activities) ? user.profile.activities : [],
      externalLinks: Array.isArray(user.profile?.externalLinks) ? user.profile.externalLinks : [],
      onboardingCompleted: Boolean(profile.onboardingCompleted),
      visibility: ['public', 'invited', 'private'].includes(profile.visibility) ? profile.visibility : (user.profile?.visibility || 'private'), updatedAt: new Date().toISOString()
    };
    audit(user.id, 'profile.update', 'student_profile'); save();
    sprint3Api.embedProfile(db, user, save);
    return json(res, 200, { profile: user.profile });
  }
  if (req.method === 'DELETE' && url.pathname === '/api/account') {
    const body = await readBody(req);
    if (body.confirm !== true) return json(res, 400, { error: 'Cần xác nhận xóa tài khoản.' });
    user.deletedAt = new Date().toISOString(); user.email = `deleted-${user.id}@invalid.local`; user.name = 'Tài khoản đã xóa'; user.profile = {};
    await sprint3Api.deleteUserData(db, user);
    sprint4Api.deleteUserData(db, user);
    sprint5Api.deleteUserData(db, user);
    sprint6Api.deleteUserData(db, user);
    sprint7Api.deleteUserData(db, user);
    sprint8Api.deleteUserData(db, user);
    sprint10Api.deleteUserData(db, user);
    db.jobAlerts = (db.jobAlerts || []).filter(item => item.userId !== user.id);
    db.sessions = db.sessions.filter(s => s.userId !== user.id); audit(user.id, 'account.delete'); save();
    return json(res, 200, { message: 'Tài khoản đã được xóa mềm.' }, { 'Set-Cookie': clearCookie() });
  }
  return json(res, 404, { error: 'Không tìm thấy API.' });
}

const PAGE_ROLES = new Map([
  ['/cv.html', ['student']],
  ['/apply.html', ['student']],
  ['/applications.html', ['student']],
  ['/my-jobs.html', ['student']],
  ['/coach.html', ['student']],
  ['/sprint8/coach.html', ['student']],
  ['/employer.html', ['employer']],
  ['/employer-profile.html', ['employer']],
  ['/ats.html', ['employer']],
  ['/matches.html', ['student', 'employer']],
  ['/ai-tools.html', ['student', 'employer']],
  ['/network.html', ['student', 'employer']],
  ['/interviews.html', ['student', 'employer']],
  ['/sprint7/interviews.html', ['student', 'employer']],
  ['/recommendations.html', ['student', 'employer']],
  ['/sprint10/recommendations.html', ['student', 'employer']],
  ['/moderation.html', ['admin']],
  ['/admin.html', ['admin']],
  ['/sprint9/admin.html', ['admin']],
  ['/quality.html', ['admin']],
  ['/sprint10/quality.html', ['admin']],
  ['/notifications.html', ['student', 'employer', 'admin']],
  ['/privacy.html', ['student', 'employer', 'admin']],
  ['/sprint9/privacy.html', ['student', 'employer', 'admin']]
]);
const ROLE_DEFAULT_HOME = { student: '/jobs.html', employer: '/employer.html', admin: '/moderation.html' };

const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const requestId = crypto.randomUUID();
  const startedAt = process.hrtime.bigint();
  res.setHeader('X-Request-Id', requestId);
  res.on('finish', () => console.log(JSON.stringify({ event: 'http.request', requestId, method: req.method, path: url.pathname, status: res.statusCode, durationMs: Number(process.hrtime.bigint() - startedAt) / 1e6 })));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Method not allowed.' });
    const escapeHtml = value => String(value || '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
    const seoJob = url.pathname.match(/^\/jobs\/[^/]+--([\da-f-]{36})$/i);
    if (seoJob) {
      const job = db.jobs.find(item => item.id === seoJob[1] && item.status === 'published' && hasOpenPositions(db, item) && (!item.expiresAt || Date.parse(item.expiresAt) > Date.now()));
      const company = job && db.companies.find(item => item.id === job.companyId && item.verificationStatus === 'verified');
      if (!job || !company) return json(res, 404, { error: 'Không tìm thấy tin tuyển dụng.' });
      const structured = { '@context': 'https://schema.org', '@type': 'JobPosting', title: job.title, description: [job.description, job.requirements, job.benefits].filter(Boolean).join('\n\n'), datePosted: job.publishedAt, validThrough: job.expiresAt, employmentType: job.type === 'Toàn thời gian' ? 'FULL_TIME' : job.type === 'Bán thời gian' ? 'PART_TIME' : job.type === 'Thực tập' ? 'INTERN' : 'CONTRACTOR', hiringOrganization: { '@type': 'Organization', name: company.name, sameAs: company.website || undefined }, jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: job.location, addressCountry: 'VN' } }, ...(job.workMode === 'Từ xa' ? { jobLocationType: 'TELECOMMUTE', applicantLocationRequirements: { '@type': 'Country', name: 'Vietnam' } } : {}), ...(job.salaryMin || job.salaryMax ? { baseSalary: { '@type': 'MonetaryAmount', currency: 'VND', value: { '@type': 'QuantitativeValue', minValue: job.salaryMin || undefined, maxValue: job.salaryMax || undefined, unitText: 'MONTH' } } } : {}) };
      const jsonLd = JSON.stringify(structured).replace(/</g, '\\u003c');
      const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(job.title)} — ${escapeHtml(company.name)} | Ketnoi</title><meta name="description" content="${escapeHtml(job.description.slice(0, 250))}"><link rel="canonical" href="${escapeHtml(`${APP_BASE_URL}${url.pathname}`)}"><link rel="stylesheet" href="/home.css"><link rel="stylesheet" href="/site-nav.css?v=20261214-v8"><link rel="stylesheet" href="/sprint2/sprint2.css?v=20261214-v8"><link rel="stylesheet" href="/sprint2/detail.css?v=20261214-v8"><link rel="stylesheet" href="/app-theme.css"><link rel="stylesheet" href="/redesign.css?v=20261126-no-underline"><script src="/site-nav.js?v=20261214-v8" defer></script><script type="application/ld+json">${jsonLd}</script><script src="/sprint2/job.js?v=20261214-v8" defer></script></head><body><header class="topbar site-header"></header><main class="s2-shell"><a class="s2-back-link" href="/jobs.html">← Quay lại danh sách việc làm</a><div id="job-detail" class="s2-detail-layout"><p class="s2-muted">${escapeHtml(job.title)} · ${escapeHtml(company.name)} · ${escapeHtml(job.location)}</p></div></main><footer class="s2-footer">Ketnoi · Kết nối nghề nghiệp hai chiều</footer></body></html>`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' }); res.end(req.method === 'HEAD' ? undefined : html); return;
    }
    if (url.pathname === '/sitemap.xml') {
      const jobs = db.jobs.filter(job => job.status === 'published' && hasOpenPositions(db, job) && (!job.expiresAt || Date.parse(job.expiresAt) > Date.now()) && db.companies.some(company => company.id === job.companyId && company.verificationStatus === 'verified'));
      const entries = jobs.map(job => `<url><loc>${APP_BASE_URL}/jobs/${encodeURIComponent(job.slug || 'viec-lam')}--${job.id}</loc><lastmod>${new Date(job.updatedAt || job.publishedAt).toISOString().slice(0, 10)}</lastmod></url>`).join('');
      const sitemap = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${APP_BASE_URL}/</loc></url><url><loc>${APP_BASE_URL}/jobs.html</loc></url>${entries}</urlset>`;
      res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' }); res.end(req.method === 'HEAD' ? undefined : sitemap); return;
    }
    if (url.pathname === '/robots.txt') {
      const robots = `User-agent: *\nAllow: /\nDisallow: /employer.html\nDisallow: /employer-profile.html\nDisallow: /moderation.html\nDisallow: /my-jobs.html\nDisallow: /cv.html\nDisallow: /applications.html\nDisallow: /apply.html\nDisallow: /ats.html\nDisallow: /notifications.html\nDisallow: /matches.html\nDisallow: /ai-tools.html\nDisallow: /network.html\nDisallow: /interviews.html\nDisallow: /coach.html\nDisallow: /admin.html\nDisallow: /privacy.html\nDisallow: /recommendations.html\nDisallow: /quality.html\nDisallow: /sprint7/\nDisallow: /sprint8/\nDisallow: /sprint9/\nDisallow: /sprint10/\nDisallow: /api/\nSitemap: ${APP_BASE_URL}/sitemap.xml\n`;
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' }); res.end(req.method === 'HEAD' ? undefined : robots); return;
    }
    const requiredRoles = PAGE_ROLES.get(url.pathname);
    if (requiredRoles) {
      const pageUser = authUser(req);
      if (!pageUser) {
        const nextPath = `${url.pathname}${url.search}`;
        const redirectHeaders = {
          Location: `/?${new URLSearchParams({ open: 'login', next: nextPath })}`,
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          ...(cookieValue(req, 'sid') ? { 'Set-Cookie': clearCookie() } : {})
        };
        res.writeHead(302, redirectHeaders);
        res.end();
        return;
      }
      if (!requiredRoles.includes(pageUser.role)) {
        res.writeHead(302, { Location: ROLE_DEFAULT_HOME[pageUser.role] || '/', 'Cache-Control': 'no-store' });
        res.end();
        return;
      }
    }
    const isSprintAsset = url.pathname === '/sprint1/app.js';
    const isSprint2Asset = url.pathname.startsWith('/sprint2/') || ['/jobs.html', '/job.html', '/company.html', '/my-jobs.html', '/employer.html', '/employer-profile.html', '/moderation.html'].includes(url.pathname);
    const isSprint3Asset = url.pathname.startsWith('/sprint3/') || url.pathname === '/cv.html';
    const sprint4Pages = ['/apply.html', '/applications.html', '/ats.html', '/notifications.html'];
    const isSprint4Asset = url.pathname.startsWith('/sprint4/') || sprint4Pages.includes(url.pathname);
    const sprint5Pages = ['/matches.html', '/ai-tools.html'];
    const isSprint5Asset = url.pathname.startsWith('/sprint5/') || sprint5Pages.includes(url.pathname);
    const isSprint6Asset = url.pathname.startsWith('/sprint6/') || url.pathname === '/network.html';
    const sprint6Root = path.resolve(__dirname, '..', 'Sprint 6_ Lời mời, Mutual Match, Chat Realtime & Sourcing');
    const isSprint7Asset = url.pathname.startsWith('/sprint7/') || url.pathname === '/interviews.html';
    const sprint7Root = path.resolve(__dirname, '..', 'Sprint 7_ Phỏng vấn, Offer, ATS nâng cao, Thông báo & Cảnh báo');
    const isSprint8Asset = url.pathname.startsWith('/sprint8/') || url.pathname === '/coach.html';
    const sprint8Root = path.resolve(__dirname, '..', 'Sprint 8_ AI hỗ trợ Sinh viên');
    const isSprint9Asset = url.pathname.startsWith('/sprint9/') || ['/admin.html', '/privacy.html'].includes(url.pathname);
    const sprint9Root = path.resolve(__dirname, '..', 'Sprint 9_ Quản trị, Kiểm duyệt tự động, An toàn & Tuân thủ dữ liệu');
    const isSprint10Asset = url.pathname.startsWith('/sprint10/') || ['/recommendations.html', '/quality.html'].includes(url.pathname);
    const sprint10Root = path.resolve(__dirname, '..', 'Sprint 10_ AI nâng cao & Học máy tối ưu');
    const assetRoot = isSprintAsset ? __dirname : isSprint2Asset ? path.resolve(__dirname, '..', 'Sprint 2_ Doanh nghiệp, Tin tuyển dụng, Tìm kiếm & Kiểm duyệt') : isSprint3Asset ? path.resolve(__dirname, '..', 'Sprint 3_ Pipeline CV, Chuẩn hóa kỹ năng & Vector Embedding') : isSprint4Asset ? path.resolve(__dirname, '..', 'Sprint 4_ Ứng tuyển, ATS cốt lõi & Thông báo') : isSprint5Asset ? path.resolve(__dirname, '..', 'Sprint 5_ Matching hai chiều, Giải thích & Hoàn thiện') : isSprint6Asset ? sprint6Root : isSprint7Asset ? sprint7Root : isSprint8Asset ? sprint8Root : isSprint9Asset ? sprint9Root : isSprint10Asset ? sprint10Root : PUBLIC;
    const stripPrefix = prefix => url.pathname.startsWith(prefix) ? decodeURIComponent(url.pathname.slice(prefix.length)) : decodeURIComponent(url.pathname.slice(1));
    const requested = isSprintAsset ? 'app.js' : isSprint2Asset ? stripPrefix('/sprint2/') : isSprint3Asset ? stripPrefix('/sprint3/') : isSprint4Asset ? stripPrefix('/sprint4/') : isSprint5Asset ? stripPrefix('/sprint5/') : isSprint6Asset ? stripPrefix('/sprint6/') : isSprint7Asset ? stripPrefix('/sprint7/') : isSprint8Asset ? stripPrefix('/sprint8/') : isSprint9Asset ? stripPrefix('/sprint9/') : isSprint10Asset ? stripPrefix('/sprint10/') : url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const target = path.resolve(assetRoot, requested);
    if (!target.startsWith(`${assetRoot}${path.sep}`) && target !== path.join(PUBLIC, 'index.html')) return json(res, 403, { error: 'Forbidden.' });
    fs.readFile(target, (err, content) => {
      if (err) return json(res, 404, { error: 'Không tìm thấy trang.' });
      const ext = path.extname(target);
      res.writeHead(200, {
        'Content-Type': mime[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-store, no-cache, must-revalidate' : 'no-cache'
      });
      res.end(req.method === 'HEAD' ? undefined : content);
    });
  } catch (error) {
    console.error(JSON.stringify({ event: 'request.failed', requestId, method: req.method, path: url.pathname, error: error.message }));
    json(res, 500, { error: 'Lỗi máy chủ. Vui lòng thử lại sau.' });
  }
});
const expirePublishedJobs = () => {
  const now = Date.now(); let changed = false;
  for (const job of db.jobs) if (job.status === 'published' && job.expiresAt && Date.parse(job.expiresAt) <= now) { job.status = 'expired'; job.updatedAt = new Date().toISOString(); changed = true; }
  if (changed) { audit(null, 'job.auto_expire', 'jobs'); save(); }
};
expirePublishedJobs();
const assessmentUpdates = sprint9Api.assessJobs(db);
if (assessmentUpdates) { audit(null, 'sprint9.moderation.initial_scan', 'jobs'); save(); }
setInterval(expirePublishedJobs, 60_000).unref();
sprint3Api.startWorker({ db, save, audit });
sprint4Api.startWorker({ db, save, sendMail });
sprint5Api.startWorker({ db, save });
server.listen(PORT, () => console.log(`Ứng dụng đang chạy tại http://localhost:${PORT}`));
