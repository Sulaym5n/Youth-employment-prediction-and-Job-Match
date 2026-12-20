/**
 * End-to-end flow against a real PostgreSQL + Redis (no mocks):
 * registration -> admin approval -> vacancy publish -> application with CV ->
 * duplicate protection -> status change -> access control.
 *
 * Safety: refuses to run unless DATABASE_URL points at a database whose name
 * ends in "_test". Prepare it with:  DATABASE_URL=... npx prisma migrate deploy
 */
import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { PrismaClient, Role } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import { hashPassword } from '../src/modules/auth/auth.service';

const dbName = new URL(process.env.DATABASE_URL ?? 'postgresql://x/none').pathname.slice(1);
if (!dbName.endsWith('_test')) {
  throw new Error(`Refusing to run e2e tests against "${dbName}". Use a database whose name ends in _test.`);
}

const run = Date.now().toString(36);
const PASSWORD = 'E2eTestPassw0rd';
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const api = '/api/v1';

describe('Employment platform (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const prisma = new PrismaClient();
  const tokens: Record<'seeker' | 'other' | 'employer' | 'admin', string> = { seeker: '', other: '', employer: '', admin: '' };
  let companyId = '';
  let categoryId = '';
  let vacancyId = '';
  let applicationId = '';
  let documentId = '';

  const auth = (who: keyof typeof tokens) => ({ Authorization: `Bearer ${tokens[who]}` });
  const login = async (email: string) => {
    const res = await http.post(`${api}/auth/login`).send({ email, password: PASSWORD }).expect(200);
    return res.body.data.accessToken as string;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    await configureApp(app as NestExpressApplication);
    await app.init();
    http = request(app.getHttpServer());

    // Administrators cannot self-register; create one the way the CLI does.
    await prisma.user.create({
      data: { email: `admin-${run}@e2e.test`, passwordHash: await hashPassword(PASSWORD), role: Role.ADMIN, firstName: 'E2E', lastName: 'Admin', emailVerifiedAt: new Date() },
    });
    tokens.admin = await login(`admin-${run}@e2e.test`);
    const cat = await http.post(`${api}/admin/categories`).set(auth('admin')).send({ name: `Renewable Energy ${run}` }).expect(201);
    categoryId = cat.body.data.id;
  });

  afterAll(async () => {
    await app?.close();
    await prisma.$disconnect();
  });

  it('GET /health responds', async () => {
    const res = await http.get('/health').expect(200);
    expect(res.body.data.status).toBe('ok');
  });

  it('rejects attempts to self-register with an elevated role', async () => {
    await http
      .post(`${api}/auth/job-seeker/register`)
      .send({ firstName: 'Mal', lastName: 'Icious', email: `evil-${run}@e2e.test`, password: PASSWORD, role: 'ADMIN' })
      .expect(400);
  });

  it('registers a job seeker and an employer (company pending)', async () => {
    const s = await http
      .post(`${api}/auth/job-seeker/register`)
      .send({ firstName: 'Awa', lastName: 'Jallow', email: `seeker-${run}@e2e.test`, password: PASSWORD })
      .expect(201);
    expect(s.body.data.user.role).toBe('JOB_SEEKER');
    expect(s.body.data.user).not.toHaveProperty('passwordHash');
    tokens.seeker = s.body.data.accessToken;

    const o = await http
      .post(`${api}/auth/job-seeker/register`)
      .send({ firstName: 'Lamin', lastName: 'Ceesay', email: `other-${run}@e2e.test`, password: PASSWORD })
      .expect(201);
    tokens.other = o.body.data.accessToken;

    const e = await http
      .post(`${api}/auth/employer/register`)
      .send({ firstName: 'Fatou', lastName: 'Sowe', email: `employer-${run}@e2e.test`, password: PASSWORD, companyName: `Kombo Solar ${run}`, region: 'BRIKAMA' })
      .expect(201);
    expect(e.body.data.user.companyStatus).toBe('PENDING');
    tokens.employer = e.body.data.accessToken;
  });

  it('rejects duplicate e-mail registration', async () => {
    await http
      .post(`${api}/auth/job-seeker/register`)
      .send({ firstName: 'Awa', lastName: 'Jallow', email: `SEEKER-${run}@e2e.test`, password: PASSWORD })
      .expect(409);
  });

  it('enforces roles on private endpoints', async () => {
    await http.get(`${api}/admin/dashboard`).expect(401);
    await http.get(`${api}/admin/dashboard`).set(auth('seeker')).expect(403);
    await http.get(`${api}/employer/jobs`).set(auth('seeker')).expect(403);
    await http.get(`${api}/job-seekers/me`).set(auth('employer')).expect(403);
  });

  it('blocks a pending employer from publishing', async () => {
    const draft = await http
      .post(`${api}/employer/jobs`)
      .set(auth('employer'))
      .send({
        title: 'Solar Panel Installer',
        categoryId,
        description: 'Install and maintain residential solar systems across the West Coast Region.',
        region: 'BRIKAMA',
        employmentType: 'FULL_TIME',
        jobType: 'SKILLED_TRADE',
        requiredSkills: ['Solar installation', 'Electrical wiring'],
        minExperienceYears: 1,
        applicationDeadline: new Date(Date.now() + 14 * 86400000).toISOString(),
      })
      .expect(201);
    vacancyId = draft.body.data.id;
    await http.post(`${api}/employer/jobs/${vacancyId}/publish`).set(auth('employer')).expect(403);
  });

  it('lets an admin approve the company, then the employer publishes', async () => {
    const list = await http.get(`${api}/admin/companies`).query({ status: 'PENDING', q: run }).set(auth('admin')).expect(200);
    companyId = list.body.data[0].id;
    await http.patch(`${api}/admin/companies/${companyId}/status`).set(auth('admin')).send({ status: 'REJECTED' }).expect(400); // reason required
    await http.patch(`${api}/admin/companies/${companyId}/status`).set(auth('admin')).send({ status: 'APPROVED' }).expect(200);

    const pub = await http.post(`${api}/employer/jobs/${vacancyId}/publish`).set(auth('employer')).expect(201);
    expect(pub.body.data.status).toBe('PUBLISHED');

    const search = await http.get(`${api}/jobs`).query({ q: 'Solar Panel Installer' }).expect(200);
    expect(search.body.data.map((v: { id: string }) => v.id)).toContain(vacancyId);
  });

  it('sends a job alert to seekers whose preferences match the new vacancy', async () => {
    await http.put(`${api}/job-seekers/me`).set(auth('seeker')).send({ preferredCategoryIds: [categoryId] }).expect(200);
    const second = await http
      .post(`${api}/employer/jobs`)
      .set(auth('employer'))
      .send({ title: 'Solar Maintenance Assistant', description: 'Assist technicians with maintenance of solar home systems in Brikama.', categoryId, region: 'BRIKAMA', employmentType: 'FULL_TIME' })
      .expect(201);
    await http.post(`${api}/employer/jobs/${second.body.data.id}/publish`).set(auth('employer')).expect(201);

    let alerted = false;
    for (let i = 0; i < 40 && !alerted; i++) {
      const res = await http.get(`${api}/notifications`).set(auth('seeker')).expect(200);
      alerted = res.body.data.some((n: { type: string; link: string }) => n.type === 'NEW_VACANCY_MATCH' && n.link === `/jobs/${second.body.data.id}`);
      if (!alerted) await new Promise((r) => setTimeout(r, 250));
    }
    expect(alerted).toBe(true);
    // the other seeker has no matching preferences and must not be alerted
    const other = await http.get(`${api}/notifications`).set(auth('other')).expect(200);
    expect(other.body.data.some((n: { type: string }) => n.type === 'NEW_VACANCY_MATCH')).toBe(false);
  });

  it('accepts an application with a CV and blocks duplicates', async () => {
    await http
      .post(`${api}/jobs/${vacancyId}/applications`)
      .set(auth('seeker'))
      .attach('cv', Buffer.from('MZ fake executable'), 'cv.pdf')
      .expect(400); // content is not really a PDF

    const res = await http
      .post(`${api}/jobs/${vacancyId}/applications`)
      .set(auth('seeker'))
      .field('coverLetterText', 'I have installed solar systems in Brikama for two years.')
      .attach('cv', PDF, 'awa-cv.pdf')
      .expect(201);
    applicationId = res.body.data.id;
    expect(res.body.data.status).toBe('SUBMITTED');
    documentId = res.body.data.documents[0].id;

    await http.post(`${api}/jobs/${vacancyId}/applications`).set(auth('seeker')).attach('cv', PDF, 'again.pdf').expect(409);
  });

  it('keeps application documents private', async () => {
    const path = `${api}/job-seekers/me/applications/${applicationId}/documents/${documentId}/download`;
    const own = await http.get(path).set(auth('seeker')).expect(200);
    expect(own.headers['content-type']).toContain('application/pdf');
    await http.get(path).set(auth('other')).expect(404);
    await http.get(path).expect(401);

    const empPath = `${api}/employer/applications/${applicationId}/documents/${documentId}/download`;
    await http.get(empPath).set(auth('employer')).expect(200);
    await http.get(empPath).set(auth('other')).expect(403);
  });

  it('lets the employer move the application through allowed statuses only', async () => {
    await http.patch(`${api}/employer/applications/${applicationId}/status`).set(auth('employer')).send({ status: 'ACCEPTED' }).expect(400);
    await http.patch(`${api}/employer/applications/${applicationId}/status`).set(auth('employer')).send({ status: 'SHORTLISTED' }).expect(200);

    const mine = await http.get(`${api}/job-seekers/me/applications/${applicationId}`).set(auth('seeker')).expect(200);
    expect(mine.body.data.status).toBe('SHORTLISTED');
    expect(mine.body.data).not.toHaveProperty('employerNotes');

    const notes = await http.get(`${api}/notifications`).set(auth('seeker')).expect(200);
    expect(notes.body.data.some((n: { type: string }) => n.type === 'APPLICATION_STATUS_CHANGED')).toBe(true);
  });

  it('delivers e-mail notifications through the queue (not just in-app)', async () => {
    // BullMQ worker -> SMTP (dev mail catcher). Poll until the worker has processed the job.
    let status = 'PENDING';
    for (let i = 0; i < 40 && status === 'PENDING'; i++) {
      const d = await prisma.notificationDelivery.findFirst({
        where: { channel: 'EMAIL', notification: { type: 'APPLICATION_STATUS_CHANGED', user: { email: `seeker-${run}@e2e.test` } } },
      });
      status = d?.status ?? 'PENDING';
      if (status === 'PENDING') await new Promise((r) => setTimeout(r, 250));
    }
    expect(status).toBe('SENT');
  });

  it('clears optional fields sent as null on edit', async () => {
    // vacancy: set a salary range and deadline, then clear max + deadline while raising min
    const v = `${api}/employer/jobs/${vacancyId}`;
    await http.put(v).set(auth('employer')).send({ salaryMin: 5000, salaryMax: 8000 }).expect(200);
    const cleared = await http.put(v).set(auth('employer')).send({ salaryMin: 9000, salaryMax: null, applicationDeadline: null }).expect(200);
    expect(cleared.body.data.salaryMin).toBe(9000);
    expect(cleared.body.data.salaryMax).toBeNull();
    expect(cleared.body.data.applicationDeadline).toBeNull();

    // profile
    await http.put(`${api}/job-seekers/me`).set(auth('seeker')).send({ phone: '+2207001234', dateOfBirth: '1999-05-01', region: 'BASSE' }).expect(200);
    const p = await http.put(`${api}/job-seekers/me`).set(auth('seeker')).send({ phone: null, dateOfBirth: null, region: null }).expect(200);
    expect(p.body.data.dateOfBirth).toBeNull();
    expect(p.body.data.region).toBeNull();

    // education: "currently studying" removes the end year
    const edu = await http.post(`${api}/job-seekers/me/educations`).set(auth('seeker')).send({ level: 'VOCATIONAL', institution: 'GTTI', startYear: 2018, endYear: 2020 }).expect(201);
    const cur = await http.patch(`${api}/job-seekers/me/educations/${edu.body.data.id}`).set(auth('seeker')).send({ isCurrent: true, startYear: 2022 }).expect(200);
    expect(cur.body.data.endYear).toBeNull();

    // certification: a cleared date is null, not 1970-01-01
    const cert = await http.post(`${api}/job-seekers/me/certifications`).set(auth('seeker')).send({ type: 'CERTIFICATION', name: 'Solar PV', issueDate: '2021-01-01' }).expect(201);
    const c = await http.patch(`${api}/job-seekers/me/certifications/${cert.body.data.id}`).set(auth('seeker')).send({ issueDate: null }).expect(200);
    expect(c.body.data.issueDate).toBeNull();

    // null for a required column is a 400, not a 500
    await http.patch(`${api}/job-seekers/me/educations/${edu.body.data.id}`).set(auth('seeker')).send({ institution: null }).expect(400);
  });

  it('suspending the company hides its vacancies from the public', async () => {
    await http.patch(`${api}/admin/companies/${companyId}/status`).set(auth('admin')).send({ status: 'SUSPENDED', reason: 'E2E check' }).expect(200);
    await http.get(`${api}/jobs/${vacancyId}`).expect(404);
  });
});
