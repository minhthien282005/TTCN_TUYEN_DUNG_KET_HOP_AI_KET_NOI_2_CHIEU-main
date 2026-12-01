'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createServer: createTcpServer } = require('node:net');

const root = path.resolve(__dirname, '../..');
const serverFile = path.join(root, 'Sprint 1_ Tài khoản, Phân quyền & Hồ sơ Sinh viên', 'server.js');
const password = 'Ketnoi-Platform-Test-2026!';
let dataDir;
let baseUrl;
let child;

function account(role, name, email, extraProfile = {}) {
  const id = crypto.randomUUID();
  const salt = crypto.randomBytes(16).toString('hex');
  return {
    id,
    role,
    name,
    email,
    passwordHash: `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`,
    verified: true,
    createdAt: new Date().toISOString(),
    profile: {
      fullName: name,
      visibility: 'public',
      school: 'Đại học Bách khoa Hà Nội',
      major: 'Công nghệ thông tin',
      location: 'Hà Nội',
      skills: ['React', 'JavaScript'],
      education: ['Đại học Bách khoa Hà Nội'],
      experiences: ['Frontend Intern'],
      projects: ['Ketnoi Web'],
      languages: ['Tiếng Anh'],
      desiredRoles: ['Frontend Developer'],
      jobTypes: ['Thực tập', 'Toàn thời gian'],
      ...extraProfile
    }
  };
}

async function freePort() {
  const server = createTcpServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function call(route, { method = 'GET', body, cookie, headers = {} } = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const isJson = (response.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await response.json() : await response.text();
  return { status: response.status, data, cookie: response.headers.get('set-cookie')?.split(';')[0] || '' };
}

async function login(user) {
  const result = await call('/api/login', { method: 'POST', body: { email: user.email, password } });
  assert.equal(result.status, 200);
  return result.cookie;
}

async function waitForServer() {
  for (let attempt = 0; attempt < 150; attempt++) {
    try {
      if ((await fetch(`${baseUrl}/api/me`)).ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Sprint 11 platform test server did not start.');
}

test('Sprint 5–11 end-to-end flows: CSRF, clean URLs, matching, blocking, mutual chat, interview complete, offer hire capacity, coach, privacy & reranking', { timeout: 90_000 }, async t => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ketnoi-s11-test-'));
  const admin = account('admin', 'Admin Ketnoi', 'admin@example.test');
  const employer = account('employer', 'HR Aurora', 'hr@example.test');
  const blockedEmployer = account('employer', 'HR Blocked', 'blocked@example.test');
  const student = account('student', 'Nguyễn Minh Anh', 'student1@example.test');
  const student2 = account('student', 'Trần Gia Bảo', 'student2@example.test');

  const company = { id: crypto.randomUUID(), ownerId: employer.id, name: 'Aurora Tech', slug: 'aurora-tech', verificationStatus: 'verified', location: 'Hà Nội', industry: 'Công nghệ thông tin' };
  const blockedCompany = { id: crypto.randomUUID(), ownerId: blockedEmployer.id, name: 'Blocked Corp', slug: 'blocked-corp', verificationStatus: 'verified', location: 'Hà Nội', industry: 'Công nghệ thông tin' };

  const job = {
    id: crypto.randomUUID(),
    companyId: company.id,
    ownerId: employer.id,
    title: 'Frontend Developer Intern',
    slug: 'frontend-developer-intern',
    description: 'Xây dựng giao diện web với React và JavaScript hiện đại.',
    industry: 'Công nghệ thông tin',
    location: 'Hà Nội',
    type: 'Thực tập',
    workMode: 'Kết hợp',
    headcount: 1,
    skills: [{ skill: 'React', importance: 'required', weight: 40 }, { skill: 'JavaScript', importance: 'required', weight: 30 }],
    skillCriteria: [{ skill: 'React', importance: 'required', weight: 40 }, { skill: 'JavaScript', importance: 'required', weight: 30 }],
    status: 'published',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    publishedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString()
  };
  const blockedJob = { ...job, id: crypto.randomUUID(), companyId: blockedCompany.id, ownerId: blockedEmployer.id, title: 'React Role At Blocked Corp' };
  const riskyJob = { ...job, id: crypto.randomUUID(), title: 'Việc nhẹ lương cao đóng phí hồ sơ trước', description: 'Ứng viên cần chuyển khoản trước phí hồ sơ để nhận việc.' };

  const cvDir = path.join(dataDir, 'cv-files');
  fs.mkdirSync(cvDir, { recursive: true });
  const cvStorage = `${crypto.randomUUID()}.pdf`;
  fs.writeFileSync(path.join(cvDir, cvStorage), '%PDF-1.4 fixture');
  const cvId = crypto.randomUUID();
  const cv2Id = crypto.randomUUID();
  const resumes = [
    { id: cvId, userId: student.id, originalName: 'minh-anh.pdf', mimeType: 'application/pdf', status: 'confirmed', scanStatus: 'clean', isDefault: true, bytes: 20, storageName: cvStorage, createdAt: new Date().toISOString() },
    { id: cv2Id, userId: student2.id, originalName: 'gia-bao.pdf', mimeType: 'application/pdf', status: 'confirmed', scanStatus: 'clean', isDefault: true, bytes: 20, storageName: cvStorage, createdAt: new Date().toISOString() }
  ];

  fs.writeFileSync(path.join(dataDir, 'db.json'), JSON.stringify({
    users: [admin, employer, blockedEmployer, student, student2],
    sessions: [],
    consents: [],
    audit: [],
    companies: [company, blockedCompany],
    jobs: [job, blockedJob, riskyJob],
    resumes,
    embeddings: [],
    savedJobs: [],
    jobViews: [],
    reports: []
  }));

  const port = await freePort();
  baseUrl = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, [serverFile], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, NODE_ENV: 'test', APP_BASE_URL: baseUrl, ALLOW_UNSCANNED_DEV_UPLOADS: 'true' },
    stdio: 'ignore',
    windowsHide: true
  });
  t.after(async () => {
    if (child && child.exitCode === null) {
      child.kill();
      await new Promise(resolve => child.once('exit', resolve));
    }
    if (dataDir && fs.existsSync(dataDir)) fs.rmSync(dataDir, { recursive: true, force: true });
  });
  await waitForServer();

  const adminCookie = await login(admin);
  const employerCookie = await login(employer);
  const blockedEmployerCookie = await login(blockedEmployer);
  const studentCookie = await login(student);
  const student2Cookie = await login(student2);

  await t.test('clean Sprint 7–10 URLs, protected route login redirect, browser-bound session isolation, and CSRF protection', async () => {
    // Unauthenticated navigation to protected pages redirects 302 to login screen
    const unauthPage = await fetch(`${baseUrl}/employer.html`, { redirect: 'manual' });
    assert.equal(unauthPage.status, 302);
    assert.match(unauthPage.headers.get('location') || '', /^\/\?open=login&next=%2Femployer\.html/);

    // Authenticated navigation with right role serves 200
    assert.equal((await call('/interviews.html', { cookie: studentCookie })).status, 200);
    assert.equal((await call('/coach.html', { cookie: studentCookie })).status, 200);
    assert.equal((await call('/recommendations.html', { cookie: studentCookie })).status, 200);
    assert.equal((await call('/privacy.html', { cookie: studentCookie })).status, 200);
    assert.equal((await call('/admin.html', { cookie: adminCookie })).status, 200);
    assert.equal((await call('/quality.html', { cookie: adminCookie })).status, 200);

    // Session cookie from one browser (User-Agent) is rejected on another browser
    const crossBrowserMe = await call('/api/me', { cookie: studentCookie, headers: { 'User-Agent': 'Mozilla/5.0 DifferentBrowser/1.0' } });
    assert.equal(crossBrowserMe.data.user, null);

    const csrfBlocked = await call('/api/logout', { method: 'POST', cookie: studentCookie, body: {}, headers: { Origin: 'https://evil.example.com' } });
    assert.equal(csrfBlocked.status, 403);
  });

  await t.test('company blocking propagates across Sprint 5 matches, Sprint 6 sourcing, and Sprint 8 coach', async () => {
    const blockRes = await call('/api/student/privacy', { method: 'PATCH', cookie: studentCookie, body: { blockedCompanyIds: [blockedCompany.id] } });
    assert.equal(blockRes.status, 200);
    const s5Student = await call('/api/sprint5/matches', { cookie: studentCookie });
    assert.equal(s5Student.data.matches.some(item => item.id === blockedJob.id), false);
    const s5Employer = await call('/api/sprint5/matches', { cookie: blockedEmployerCookie });
    assert.equal(s5Employer.data.matches.some(item => item.candidate.id === student.id), false);
    const s6Sourcing = await call('/api/sprint6/sourcing', { cookie: blockedEmployerCookie });
    assert.equal(s6Sourcing.data.candidates.some(item => item.id === student.id), false);
    const s8Coach = await call('/api/sprint8/coach', { cookie: studentCookie });
    assert.equal(s8Coach.data.jobs.some(item => item.id === blockedJob.id), false);
  });

  await t.test('Sprint 6 mutual match and messaging, Sprint 8 coach, Sprint 9 moderation/consent/export, Sprint 10 reranking', async () => {
    const invite = await call('/api/sprint6/invitations', { method: 'POST', cookie: employerCookie, body: { studentId: student2.id, jobId: job.id, message: 'Mời trao đổi thực tập' } });
    assert.equal(invite.status, 201);
    const accept = await call(`/api/sprint6/invitations/${invite.data.invitation.id}/respond`, { method: 'POST', cookie: student2Cookie, body: { action: 'accept' } });
    assert.equal(accept.status, 200);
    assert.ok(accept.data.match);
    const convs = await call('/api/sprint6/conversations', { cookie: student2Cookie });
    const convId = convs.data.conversations[0].id;
    const msg = await call(`/api/sprint6/conversations/${convId}/messages`, { method: 'POST', cookie: student2Cookie, body: { message: 'Chào anh/chị HR!' } });
    assert.equal(msg.status, 201);

    const empConsent = await call('/api/sprint5/consent', { method: 'POST', cookie: employerCookie, body: { granted: true } });
    assert.equal(empConsent.status, 200);
    const empPrivacy = await call('/api/sprint9/privacy/consents', { cookie: employerCookie });
    assert.equal(empPrivacy.data.externalAiGranted, true);

    const safety = await call('/api/sprint9/admin/overview', { cookie: adminCookie });
    assert.equal(safety.status, 200);
    assert.ok(safety.data.flaggedJobs.some(item => item.id === riskyJob.id && item.level === 'high'));

    const exported = await call('/api/sprint9/privacy/export', { cookie: studentCookie });
    assert.equal(exported.status, 200);
    assert.equal(exported.data.account.email, student.email);

    const recs = await call('/api/sprint10/recommendations', { cookie: studentCookie });
    assert.equal(recs.status, 200);
    assert.ok(recs.data.items.some(item => item.id === job.id));
    const vote = await call('/api/sprint10/feedback', { method: 'POST', cookie: studentCookie, body: { jobId: job.id, value: 'relevant' } });
    assert.equal(vote.status, 200);

    const roadmap = await call('/api/sprint8/roadmap', { method: 'POST', cookie: studentCookie, body: { jobId: job.id } });
    assert.equal(roadmap.status, 200);
    assert.equal(roadmap.data.roadmap.phases.length, 3);
  });

  await t.test('Sprint 4 + Sprint 7 full hiring flow: multiple applicants, interview confirm -> complete, offer -> accept -> headcount filled', async () => {
    const app1 = await call('/api/sprint4/student/applications', { method: 'POST', cookie: studentCookie, headers: { 'Idempotency-Key': crypto.randomUUID() }, body: { jobId: job.id, cvId } });
    assert.equal(app1.status, 201);
    // Second candidate can still apply to headcount=1 job while first candidate is not yet hired
    const app2 = await call('/api/sprint4/student/applications', { method: 'POST', cookie: student2Cookie, headers: { 'Idempotency-Key': crypto.randomUUID() }, body: { jobId: job.id, cvId: cv2Id } });
    assert.equal(app2.status, 201);

    const startsAt = new Date(Date.now() + 2 * 3600_000).toISOString();
    const proposed = await call(`/api/sprint7/applications/${app1.data.application.id}/interviews`, {
      method: 'POST',
      cookie: employerCookie,
      body: { startsAt, durationMinutes: 45, mode: 'online', meetingUrl: 'https://meet.example.com/room-1', notes: 'Trao đổi kỹ thuật' }
    });
    assert.equal(proposed.status, 201);
    const interviewId = proposed.data.interview.id;

    // Cannot mark complete before student confirms
    assert.equal((await call(`/api/sprint7/interviews/${interviewId}/complete`, { method: 'POST', cookie: employerCookie, body: {} })).status, 409);

    // Student confirms -> Employer completes
    assert.equal((await call(`/api/sprint7/interviews/${interviewId}/confirm`, { method: 'POST', cookie: studentCookie, body: {} })).status, 200);
    const completed = await call(`/api/sprint7/interviews/${interviewId}/complete`, { method: 'POST', cookie: employerCookie, body: { note: 'Ứng viên thể hiện tốt' } });
    assert.equal(completed.status, 200);
    assert.equal(completed.data.interview.status, 'completed');

    // Employer sends offer -> Student accepts -> Application becomes hired -> Job headcount (1) is now filled!
    const offer = await call(`/api/sprint7/applications/${app1.data.application.id}/offers`, {
      method: 'POST',
      cookie: employerCookie,
      body: { salaryMin: 8_000_000, salaryMax: 10_000_000, currency: 'VND', terms: 'Thực tập có lương' }
    });
    assert.equal(offer.status, 201);

    const acceptedOffer = await call(`/api/sprint7/offers/${offer.data.offer.id}/accept`, { method: 'POST', cookie: studentCookie, body: { note: 'Em đồng ý nhận offer' } });
    assert.equal(acceptedOffer.status, 200);
    assert.equal(acceptedOffer.data.application.status, 'hired');

    // Now that 1/1 headcount is hired, job is no longer listed as open in /api/jobs
    const openJobs = await call('/api/jobs');
    assert.equal(openJobs.data.jobs.some(item => item.id === job.id), false);
  });

  await t.test('Admin dynamic category CRUD (AD-07), CV rubric review & ATS builder (SAI-01/SP-13), AI cover letter & JD checker (SAI-08/EMP-08)', async () => {
    const addCat = await call('/api/admin/categories', { method: 'POST', cookie: adminCookie, body: { type: 'skills', value: 'Golang', aliases: ['go', 'golang'] } });
    assert.equal(addCat.status, 201);
    assert.ok(addCat.data.categories.skills.includes('Golang'));
    const delCat = await call('/api/admin/categories', { method: 'DELETE', cookie: adminCookie, body: { type: 'skills', value: 'Golang' } });
    assert.equal(delCat.status, 200);

    const cvReview = await call('/api/sprint3/cv-review', { cookie: studentCookie });
    assert.equal(cvReview.status, 200);
    assert.equal(cvReview.data.breakdown.length, 6);
    assert.ok(cvReview.data.suggestions.length >= 5);

    const cover = await call('/api/sprint5/assist', { method: 'POST', cookie: studentCookie, body: { task: 'cover_letter', targetRole: 'Frontend Intern', company: 'Aurora Tech', evidence: 'Dự án React' } });
    assert.equal(cover.status, 200);
    assert.match(cover.data.suggestion, /Aurora Tech/);

    const jdCheck = await call('/api/sprint5/assist', { method: 'POST', cookie: employerCookie, body: { task: 'jd_check', title: 'Thực tập sinh IT', level: 'Intern', content: 'Yêu cầu 2 năm kinh nghiệm chính thức.' } });
    assert.equal(jdCheck.status, 200);
    assert.match(jdCheck.data.suggestion, /BR-19/);
  });
});
