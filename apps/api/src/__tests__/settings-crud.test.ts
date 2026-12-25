import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { createApp } from '../app.js';
import type { AppDatabase } from '../db/client.js';
import { divisions, referenceCategories, subteams, users } from '../db/schema.js';
import { createTestApp, loginAsLeader, registerMember } from './testHelper.js';

describe('Modular Settings full CRUD (create, edit, toggle, delete, FK 409, RBAC)', () => {
  let app: ReturnType<typeof createApp>;
  let db: AppDatabase;
  let leaderToken: string;
  let memberToken: string;
  let divLeaderToken: string;

  beforeEach(async () => {
    ({ app, db } = await createTestApp());
    leaderToken = await loginAsLeader(app);
    const member = await registerMember(app, leaderToken, { nrp: '2123600101', username: 'member.crud' });
    memberToken = member.accessToken;

    const divLeader = await registerMember(app, leaderToken, { nrp: '2123600102', username: 'divlead.crud' });
    const [fw] = await db.select().from(divisions).where(eq(divisions.code, 'FW'));
    await db.update(users).set({ role: 'DIVISION_LEADER', divisionId: fw!.id }).where(eq(users.id, divLeader.user.id));
    const loginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'divlead.crud', password: 'MemberPassword1!' }),
    });
    divLeaderToken = ((await loginRes.json()) as { accessToken: string }).accessToken;
  });

  function jsonHeaders(token: string) {
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  }

  it('supports create -> edit -> disable/enable -> delete across all 9 catalogs', async () => {
    // 1. Division
    const divCreate = await app.request('/api/v1/settings/divisions', {
      method: 'POST',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Payload Lab', code: 'pld', sortOrder: 10 }),
    });
    expect(divCreate.status).toBe(201);
    const { item: div } = (await divCreate.json()) as { item: { id: string } };
    expect((await app.request(`/api/v1/settings/divisions/${div.id}`, {
      method: 'PATCH',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Payload Ops', code: 'PLO', isActive: false }),
    })).status).toBe(200);
    expect((await app.request(`/api/v1/settings/divisions/${div.id}`, {
      method: 'PATCH',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ isActive: true }),
    })).status).toBe(200);

    // 2. Subteam
    const subCreate = await app.request('/api/v1/settings/subteams', {
      method: 'POST',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Temp Subteam', sortOrder: 20 }),
    });
    expect(subCreate.status).toBe(201);
    const { item: sub } = (await subCreate.json()) as { item: { id: string } };
    expect((await app.request(`/api/v1/settings/subteams/${sub.id}`, {
      method: 'PATCH',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Temp Subteam 2', isActive: false }),
    })).status).toBe(200);

    // 3. Tag
    const tagCreate = await app.request('/api/v1/settings/tags', {
      method: 'POST',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'KRTI 2099', category: 'SEASON' }),
    });
    expect(tagCreate.status).toBe(201);
    const { item: tag } = (await tagCreate.json()) as { item: { id: string } };
    expect((await app.request(`/api/v1/settings/tags/${tag.id}`, {
      method: 'PATCH',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'KRTI 2098', category: 'TOPIC', isActive: false }),
    })).status).toBe(200);

    // 4. Motor
    const motorCreate = await app.request('/api/v1/settings/motors', {
      method: 'POST',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Temp Motor 900KV', specsJson: { kv: 900, maxPowerW: 600 } }),
    });
    expect(motorCreate.status).toBe(201);
    const { item: motor } = (await motorCreate.json()) as { item: { id: string } };
    expect((await app.request(`/api/v1/settings/motors/${motor.id}`, {
      method: 'PATCH',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Temp Motor 850KV', specsJson: { kv: 850 }, isActive: false }),
    })).status).toBe(200);

    // 5. Propeller
    const propCreate = await app.request('/api/v1/settings/propellers', {
      method: 'POST',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Temp Prop 12x6', specsJson: { diameterIn: 12, pitchIn: 6 } }),
    });
    expect(propCreate.status).toBe(201);
    const { item: prop } = (await propCreate.json()) as { item: { id: string } };
    expect((await app.request(`/api/v1/settings/propellers/${prop.id}`, {
      method: 'PATCH',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Temp Prop 13x6.5', specsJson: { diameterIn: 13, pitchIn: 6.5 }, isActive: false }),
    })).status).toBe(200);

    // 6. Airframe (soft-archive)
    const afCreate = await app.request('/api/v1/settings/airframes', {
      method: 'POST',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({
        regCode: 'TMP-AF-1',
        name: 'Temp Airframe',
        divisionId: div.id,
        defaultMotorId: motor.id,
        defaultPropellerId: prop.id,
      }),
    });
    expect(afCreate.status).toBe(201);
    const { item: af } = (await afCreate.json()) as { item: { id: string } };

    // FK protection: motor, propeller, and division referenced by airframe cannot be hard deleted (409)
    expect((await app.request(`/api/v1/settings/motors/${motor.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${leaderToken}` } })).status).toBe(409);
    expect((await app.request(`/api/v1/settings/propellers/${prop.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${leaderToken}` } })).status).toBe(409);
    expect((await app.request(`/api/v1/settings/divisions/${div.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${leaderToken}` } })).status).toBe(409);

    // Update airframe to clear default motor/prop and toggle status RETIRED -> OPERATIONAL
    expect((await app.request(`/api/v1/settings/airframes/${af.id}`, {
      method: 'PATCH',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Temp Airframe Edited', status: 'RETIRED', defaultMotorId: null, defaultPropellerId: null }),
    })).status).toBe(200);
    expect((await app.request(`/api/v1/settings/airframes/${af.id}`, {
      method: 'PATCH',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ status: 'OPERATIONAL' }),
    })).status).toBe(200);

    // 7. Checklist (now hard delete)
    const chkCreate = await app.request('/api/v1/settings/checklists', {
      method: 'POST',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ label: 'Temp Check', divisionId: null, sortOrder: 99 }),
    });
    expect(chkCreate.status).toBe(201);
    const { item: chk } = (await chkCreate.json()) as { item: { id: string } };
    expect((await app.request(`/api/v1/settings/checklists/${chk.id}`, {
      method: 'PATCH',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ label: 'Temp Check Edited', isActive: false }),
    })).status).toBe(200);
    expect((await app.request(`/api/v1/settings/checklists/${chk.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${leaderToken}` } })).status).toBe(200);
    const chkList = (await (await app.request('/api/v1/settings/checklists', { headers: { Authorization: `Bearer ${leaderToken}` } })).json()) as { items: { id: string }[] };
    expect(chkList.items.some((x) => x.id === chk.id)).toBe(false);

    // 8. Note Template
    const tplCreate = await app.request('/api/v1/settings/templates', {
      method: 'POST',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Temp Template', description: 'Desc', contentJson: [{ type: 'heading', content: 'Tujuan' }] }),
    });
    expect(tplCreate.status).toBe(201);
    const { item: tpl } = (await tplCreate.json()) as { item: { id: string } };
    expect((await app.request(`/api/v1/settings/templates/${tpl.id}`, {
      method: 'PATCH',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Temp Template 2', isActive: false }),
    })).status).toBe(200);

    // 9. Reference Category
    const catCreate = await app.request('/api/v1/settings/reference-categories', {
      method: 'POST',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Temp Ref Cat', description: 'Cat desc', sortOrder: 50 }),
    });
    expect(catCreate.status).toBe(201);
    const { item: cat } = (await catCreate.json()) as { item: { id: string } };
    expect((await app.request(`/api/v1/settings/reference-categories/${cat.id}`, {
      method: 'PATCH',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({ name: 'Temp Ref Cat 2', isActive: false }),
    })).status).toBe(200);

    // Hard delete unreferenced records succeeds and removes from list
    for (const path of [
      `/api/v1/settings/motors/${motor.id}`,
      `/api/v1/settings/propellers/${prop.id}`,
      `/api/v1/settings/subteams/${sub.id}`,
      `/api/v1/settings/tags/${tag.id}`,
      `/api/v1/settings/templates/${tpl.id}`,
      `/api/v1/settings/reference-categories/${cat.id}`,
      `/api/v1/settings/airframes/${af.id}`,
    ]) {
      expect((await app.request(path, { method: 'DELETE', headers: { Authorization: `Bearer ${leaderToken}` } })).status).toBe(200);
    }

    // Division still referenced by soft-archived airframe -> 409 protects history
    expect((await app.request(`/api/v1/settings/divisions/${div.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${leaderToken}` } })).status).toBe(409);

    // Deleting non-existent ID returns 404
    expect((await app.request('/api/v1/settings/tags/00000000-0000-4000-8000-000000000099', { method: 'DELETE', headers: { Authorization: `Bearer ${leaderToken}` } })).status).toBe(404);
  });

  it('returns 409 when deleting a referenced category or subteam, and 403 for non-leaders', async () => {
    const [existingCat] = await db.select().from(referenceCategories).limit(1);
    const [existingSub] = await db.select().from(subteams).limit(1);
    const [fw] = await db.select().from(divisions).where(eq(divisions.code, 'FW'));

    // Create a reference that uses existingCat and existingSub
    const refRes = await app.request('/api/v1/references', {
      method: 'POST',
      headers: jsonHeaders(leaderToken),
      body: JSON.stringify({
        categoryId: existingCat!.id,
        divisionId: fw!.id,
        subteamId: existingSub!.id,
        title: 'FK Check Ref',
        externalUrl: 'https://ardupilot.org/plane/',
        sourceName: 'ArduPilot',
      }),
    });
    expect(refRes.status).toBe(201);

    expect((await app.request(`/api/v1/settings/reference-categories/${existingCat!.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${leaderToken}` } })).status).toBe(409);
    expect((await app.request(`/api/v1/settings/subteams/${existingSub!.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${leaderToken}` } })).status).toBe(409);

    // RBAC: both MEMBER and DIVISION_LEADER get 403 on DELETE
    for (const token of [memberToken, divLeaderToken]) {
      for (const path of [
        `/api/v1/settings/divisions/${fw!.id}`,
        `/api/v1/settings/subteams/${existingSub!.id}`,
        `/api/v1/settings/reference-categories/${existingCat!.id}`,
      ]) {
        expect((await app.request(path, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })).status).toBe(403);
      }
    }
  });
});
