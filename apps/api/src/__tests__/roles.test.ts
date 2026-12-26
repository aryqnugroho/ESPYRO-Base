import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AppDatabase } from '../db/client.js';
import { divisions, users } from '../db/schema.js';
import { addFleet, CHECKED, createTestApp, loginAsLeader, registerMember } from './testHelper.js';

const PASSWORD = 'KetuaDivisi1!';

describe('Leader, Division Leader and Member rights', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>['app'];
  let db: AppDatabase;
  let leader: string;
  let fw: string;
  let lela: string;

  async function call(token: string, method: string, path: string, body?: unknown) {
    const res = await app.request(`/api/v1${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as any };
  }

  const account = (n: number, divisionId: string) => ({
    fullName: `Ketua ${n}`,
    username: `ketua${n}`,
    nrp: `90000${n}`,
    studyProgram: 'STr Teknik Mekatronika',
    batchYear: 2024,
    password: PASSWORD,
    divisionId,
  });

  async function createDivisionLeader(n: number, divisionId: string) {
    const created = await call(leader, 'POST', '/users', account(n, divisionId));
    expect(created.status).toBe(201);
    const login = await call('', 'POST', '/auth/login', { username: `ketua${n}`, password: PASSWORD });
    return { id: created.body.user.id as string, token: login.body.accessToken as string };
  }

  async function createNote(divisionId: string, status?: string) {
    const { body } = await call(leader, 'POST', '/notes', { title: 'Uji', contentJson: [], divisionId });
    if (status) await call(leader, 'PATCH', `/notes/${body.note.id}/status`, { status });
    return body.note.id as string;
  }

  beforeEach(async () => {
    ({ app, db } = await createTestApp());
    leader = await loginAsLeader(app);
    const rows = await db.select().from(divisions);
    fw = rows.find((d) => d.code === 'FW')!.id;
    lela = rows.find((d) => d.code === 'LELA')!.id;
  });

  it('lets a division leader review, restore and archive in their own division only', async () => {
    const ketua = await createDivisionLeader(1, fw);
    const own = await createNote(fw);
    const other = await createNote(lela, 'VERIFIED');

    expect((await call(ketua.token, 'PATCH', `/notes/${own}/status`, { status: 'VERIFIED' })).status).toBe(200);
    const edit = await call(ketua.token, 'PATCH', `/notes/${own}`, { version: 1, title: 'Uji FW' });
    expect(edit.body.downgraded).toBe(false);
    const { body: revs } = await call(ketua.token, 'GET', `/notes/${own}/revisions`);
    expect((await call(ketua.token, 'POST', `/notes/${own}/revisions/${revs.items[0].id}/restore`)).status).toBe(200);

    expect((await call(ketua.token, 'PATCH', `/notes/${other}/status`, { status: 'DRAFT' })).status).toBe(403);
    expect((await call(ketua.token, 'DELETE', `/notes/${other}`)).status).toBe(403);
    // Moving another division's Verified note into the own division does not keep it Verified.
    const moved = await call(ketua.token, 'PATCH', `/notes/${other}`, { version: 1, divisionId: fw });
    expect(moved.body).toMatchObject({ downgraded: true, note: { status: 'NEEDS_REVIEW' } });
    // Nor does moving the own Verified note out.
    const out = await call(ketua.token, 'PATCH', `/notes/${own}`, { version: 3, divisionId: lela });
    expect(out.body.downgraded).toBe(true);

    const mine = await createNote(fw);
    expect((await call(ketua.token, 'DELETE', `/notes/${mine}`)).status).toBe(200);
  });

  it('scopes flight archiving and the review queue to the led division', async () => {
    const ketua = await createDivisionLeader(1, fw);
    const flightIds: Record<string, string> = {};
    for (const code of ['FW', 'LELA']) {
      const { airframeId, batteryId } = await addFleet(db, code);
      const pre = await call(leader, 'POST', '/flights/preflight', {
        airframeId,
        batteryId,
        missionTitle: code,
        flightDate: '2026-12-25',
        voltagePreTakeoff: 24,
        preflightChecklist: CHECKED,
      });
      flightIds[code] = pre.body.flight.id;
    }
    expect((await call(ketua.token, 'DELETE', `/flights/${flightIds.LELA}`)).status).toBe(403);
    expect((await call(ketua.token, 'DELETE', `/flights/${flightIds.FW}`)).status).toBe(200);

    const { body } = await call(ketua.token, 'GET', '/dashboard');
    expect(body.reviewQueue.length).toBeGreaterThan(0);
    expect(new Set(body.reviewQueue.map((n: any) => n.divisionName))).toEqual(new Set(['Fixed Wing']));
  });

  it('keeps accounts, invites and settings with the Leader', async () => {
    const ketua = await createDivisionLeader(1, fw);
    const member = await registerMember(app, leader);
    for (const token of [ketua.token, member.accessToken]) {
      expect((await call(token, 'POST', '/users', account(2, lela))).status).toBe(403);
      expect((await call(token, 'POST', '/invites', {})).status).toBe(403);
      expect((await call(token, 'POST', '/settings/divisions', { name: 'X', code: 'X' })).status).toBe(403);
      expect((await call(token, 'PATCH', `/users/${member.user.id}/role`, { role: 'LEADER' })).status).toBe(403);
    }
    // A division leader cannot move their own authority.
    await call(ketua.token, 'PATCH', '/users/me', { divisionId: lela, role: 'LEADER' });
    expect((await call(ketua.token, 'GET', '/auth/me')).body.user).toMatchObject({ role: 'DIVISION_LEADER', divisionId: fw });
  });

  it('registers Members without a division, whatever role the request claims', async () => {
    const { body: inv } = await call(leader, 'POST', '/invites', { maxUses: 5 });
    const form = { ...account(3, fw), token: inv.invite.token, role: 'LEADER' };
    expect((await call('', 'POST', '/auth/register', { ...form, studyProgram: '2 D4 TE A' })).status).toBe(400);
    const reg = await call('', 'POST', '/auth/register', form);
    expect(reg.status).toBe(201);
    expect(reg.body.user).toMatchObject({ role: 'MEMBER', divisionId: null, divisionName: null });
    expect((await call('', 'POST', '/auth/login', { username: 'ketua3', password: PASSWORD })).status).toBe(200);
    const crew = await call(reg.body.accessToken, 'GET', '/users');
    expect(crew.body.items.map((u: any) => u.role)).toEqual(['LEADER', 'MEMBER']);
  });

  it('holds one leader per division and one Leader overall', async () => {
    const first = await createDivisionLeader(1, fw);
    const second = await createDivisionLeader(2, fw);
    const member = await registerMember(app, leader);
    const roleOf = async (id: string) => (await db.select().from(users).where(eq(users.id, id)))[0]!;
    expect(await roleOf(first.id)).toMatchObject({ role: 'MEMBER', divisionId: null });

    expect((await call(leader, 'PATCH', `/users/${member.user.id}/role`, { role: 'DIVISION_LEADER' })).status).toBe(400);
    const appoint = await call(leader, 'PATCH', `/users/${member.user.id}/role`, { role: 'DIVISION_LEADER', divisionId: fw });
    expect(appoint.body.user).toMatchObject({ role: 'DIVISION_LEADER', divisionName: 'Fixed Wing' });
    expect(await roleOf(second.id)).toMatchObject({ role: 'MEMBER', divisionId: null });

    const me = (await call(leader, 'GET', '/auth/me')).body.user.id;
    expect((await call(leader, 'PATCH', `/users/${me}/role`, { role: 'MEMBER' })).status).toBe(400);
    expect((await call(leader, 'PATCH', `/users/${me}/role`, { role: 'DIVISION_LEADER', divisionId: lela })).status).toBe(400);

    await call(leader, 'PATCH', `/users/${member.user.id}/active`, { isActive: false });
    expect(await roleOf(member.user.id)).toMatchObject({ role: 'MEMBER', divisionId: null, isActive: false });

    const third = await createDivisionLeader(3, fw);
    expect((await call(leader, 'PATCH', `/users/${third.id}/role`, { role: 'LEADER' })).status).toBe(200);
    expect(await roleOf(third.id)).toMatchObject({ role: 'LEADER', divisionId: null });
    expect(await roleOf(me)).toMatchObject({ role: 'MEMBER' });
  });

  it('keeps the current division leader when creating the new account fails', async () => {
    const ketua = await createDivisionLeader(1, fw);
    expect((await call(leader, 'POST', '/users', account(1, fw))).status).toBe(409);
    expect((await call(ketua.token, 'GET', '/auth/me')).body.user.role).toBe('DIVISION_LEADER');
  });
});
