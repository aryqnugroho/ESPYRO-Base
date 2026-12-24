import { beforeEach, describe, expect, it } from 'vitest';
import type { createApp } from '../app.js';
import { createTestApp, extractCookie } from './testHelper.js';

describe('M1 API: migrations, auth, invites, handover, bootstrap', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    ({ app } = await createTestApp());
  });

  it('returns healthy status from /api/v1/health', async () => {
    const res = await app.request('/api/v1/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean };
    expect(body.ok).toBe(true);
  });

  it('logs in seeded leader, rotates refresh token, and revokes on logout', async () => {
    const bad = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'leader', password: 'wrong' }),
    });
    expect(bad.status).toBe(401);

    const loginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'leader', password: 'Password123!' }),
    });
    expect(loginRes.status).toBe(200);
    const cookie1 = extractCookie(loginRes);
    expect(cookie1.startsWith('espyro_refresh=')).toBe(true);

    const refreshRes = await app.request('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { Cookie: cookie1 },
    });
    expect(refreshRes.status).toBe(200);
    const cookie2 = extractCookie(refreshRes);
    expect(cookie2).not.toBe(cookie1);

    const replayRes = await app.request('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { Cookie: cookie1 },
    });
    expect(replayRes.status).toBe(401);

    const logoutRes = await app.request('/api/v1/auth/logout', {
      method: 'POST',
      headers: { Cookie: cookie2 },
    });
    expect(logoutRes.status).toBe(200);
    const afterLogout = await app.request('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { Cookie: cookie2 },
    });
    expect(afterLogout.status).toBe(401);
  });

  it('enforces invite links, dynamic registration, RBAC, and atomic leader handover', async () => {
    const loginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'leader', password: 'Password123!' }),
    });
    const { accessToken: leaderToken } = (await loginRes.json()) as { accessToken: string };

    const invRes = await app.request('/api/v1/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({ expiresInHours: 24, maxUses: 1 }),
    });
    expect(invRes.status).toBe(201);
    const { invite } = (await invRes.json()) as { invite: { token: string } };

    const valRes = await app.request(`/api/v1/invites/${invite.token}/validate`);
    expect(valRes.status).toBe(200);
    const valBody = (await valRes.json()) as { valid: boolean; divisions: { id: string; code: string }[] };
    expect(valBody.valid).toBe(true);
    const lela = valBody.divisions.find((d) => d.code === 'LELA')!;
    expect(lela).toBeDefined();

    const regRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: invite.token,
        fullName: 'Budi Santoso',
        username: 'budi.s',
        nrp: '2123600001',
        className: '2 D4 TE B',
        batchYear: 2025,
        divisionId: lela.id,
        password: 'MemberPassword1!',
      }),
    });
    expect(regRes.status).toBe(201);
    const regBody = (await regRes.json()) as { accessToken: string; user: { id: string; role: string } };
    expect(regBody.user.role).toBe('MEMBER');

    const reuseRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: invite.token,
        fullName: 'Second User',
        username: 'second.u',
        nrp: '2123600002',
        className: '2 D4 TE B',
        batchYear: 2025,
        divisionId: lela.id,
        password: 'MemberPassword1!',
      }),
    });
    expect(reuseRes.status).toBe(410);

    const memberInvRes = await app.request('/api/v1/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${regBody.accessToken}` },
      body: JSON.stringify({ expiresInHours: 24, maxUses: 1 }),
    });
    expect(memberInvRes.status).toBe(403);

    const inv2Res = await app.request('/api/v1/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({ expiresInHours: 24, maxUses: 2 }),
    });
    const { invite: inv2 } = (await inv2Res.json()) as { invite: { token: string } };
    const dupRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: inv2.token,
        fullName: 'Dup NRP',
        username: 'dup.nrp',
        nrp: '2123600001',
        className: '2 D4 TE B',
        batchYear: 2025,
        divisionId: lela.id,
        password: 'MemberPassword1!',
      }),
    });
    expect(dupRes.status).toBe(409);

    const handoverRes = await app.request(`/api/v1/users/${regBody.user.id}/role`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({ role: 'LEADER' }),
    });
    expect(handoverRes.status).toBe(200);

    const oldLeaderMe = await app.request('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${leaderToken}` },
    });
    const oldMeBody = (await oldLeaderMe.json()) as { user: { role: string } };
    expect(oldMeBody.user.role).toBe('MEMBER');

    const newLeaderMe = await app.request('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${regBody.accessToken}` },
    });
    const newMeBody = (await newLeaderMe.json()) as { user: { role: string } };
    expect(newMeBody.user.role).toBe('LEADER');
  });

  it('returns seeded master catalogs from /api/v1/sync/bootstrap', async () => {
    const loginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'leader', password: 'Password123!' }),
    });
    const { accessToken } = (await loginRes.json()) as { accessToken: string };

    const bootRes = await app.request('/api/v1/sync/bootstrap', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(bootRes.status).toBe(200);
    const boot = (await bootRes.json()) as {
      divisions: { code: string }[];
      subteams: { name: string }[];
      tags: unknown[];
      airframes: unknown[];
      batteries: unknown[];
      checklists: unknown[];
      noteTemplates: unknown[];
      referenceCategories: unknown[];
    };
    expect(boot.divisions.map((d) => d.code).sort()).toEqual(['FW', 'LELA']);
    expect(boot.subteams.map((s) => s.name).sort()).toEqual(['Electrical', 'Mechanical', 'Official', 'Programming']);
    expect(boot.airframes.length).toBeGreaterThanOrEqual(2);
    expect(boot.batteries.length).toBeGreaterThanOrEqual(2);
    expect(boot.checklists.length).toBeGreaterThanOrEqual(5);
    expect(boot.noteTemplates.length).toBeGreaterThanOrEqual(3);
    expect(boot.referenceCategories.length).toBeGreaterThanOrEqual(2);
  });
});
