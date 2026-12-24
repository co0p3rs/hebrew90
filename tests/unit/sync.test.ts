import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Hebrew90DB, db, setDatabase } from '@/db/database';
import { recordAnswer, completeSession } from '@/db/progress';
import { ensureSeeded } from '@/db/seed';
import { updateSettings } from '@/db/settings';
import { connectGist, disconnectGist, syncNow } from '@/db/sync';
import { GIST_FILENAME, SyncError, type FetchLike } from '@/services/gistApi';
import { readSyncConfig, writeSyncConfig } from '@/services/syncConfig';
import { toDateKey } from '@/utils/date';

const TOKEN = 'ghp_test_token_123';

/** Tiny in-memory imitation of the GitHub Gist API. */
function fakeGitHub(opts: { scopes?: string } = {}) {
  const gists = new Map<string, Record<string, { content: string }>>();
  let n = 0;
  const calls: { method: string; url: string; body?: string }[] = [];
  const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', ...headers },
    });
  const fetch: FetchLike = async (url, init = {}) => {
    const method = init.method ?? 'GET';
    calls.push({ method, url, body: init.body as string | undefined });
    const auth = (init.headers as Record<string, string>)?.Authorization;
    if (auth !== `Bearer ${TOKEN}`) return json(401, { message: 'Bad credentials' });
    const path = url.replace('https://api.github.com', '');
    if (path === '/user') return json(200, { login: 'tester' }, { 'x-oauth-scopes': opts.scopes ?? 'gist' });
    if (path.startsWith('/gists?'))
      return json(
        200,
        [...gists].map(([id, files]) => ({ id, files })),
      );
    if (path === '/gists' && method === 'POST') {
      const id = `g${++n}`;
      gists.set(id, JSON.parse(String(init.body)).files);
      return json(201, { id, files: gists.get(id) });
    }
    const m = path.match(/^\/gists\/(\w+)$/);
    if (m) {
      const id = m[1] as string;
      if (!gists.has(id)) return json(404, { message: 'Not Found' });
      if (method === 'PATCH') gists.set(id, { ...gists.get(id), ...JSON.parse(String(init.body)).files });
      return json(200, { id, files: gists.get(id) });
    }
    return json(404, {});
  };
  return { fetch, gists, calls };
}

let n = 0;
async function newDevice() {
  setDatabase(new Hebrew90DB(`hebrew90-sync-${Date.now()}-${n++}`));
  writeSyncConfig(null);
  await ensureSeeded();
}

const answer = (sessionId: string, key: string, wordId = 'word-tired') =>
  recordAnswer({
    sessionId,
    questionKey: key,
    exerciseType: 'mc-he-ru',
    wordIds: [wordId],
    correct: true,
    xp: 10,
    durationMs: 3000,
    prompt: 'p',
    userAnswer: 'u',
    expectedAnswer: 'e',
    grades: [{ wordId, quality: 4 }],
  });

beforeEach(newDevice);
afterEach(async () => {
  await db.delete();
  writeSyncConfig(null);
});

describe('Gist sync', () => {
  it('connects, creates a secret gist and never uploads the token or answer history', async () => {
    const gh = fakeGitHub();
    await answer('s1', 'q1');
    const res = await connectGist(`  ${TOKEN} `, gh.fetch);
    expect(res.created).toBe(true);
    expect(readSyncConfig()).toMatchObject({ login: 'tester', gistId: 'g1' });
    const create = gh.calls.find((c) => c.method === 'POST');
    expect(JSON.parse(create?.body ?? '{}').public).toBe(false);
    const content = gh.gists.get('g1')?.[GIST_FILENAME]?.content ?? '';
    expect(content).not.toContain(TOKEN);
    const payload = JSON.parse(content);
    expect(payload.data.attempts).toEqual([]);
    expect(payload.data.reviews.find((r: { wordId: string }) => r.wordId === 'word-tired').correctCount).toBe(
      1,
    );
  });

  it('moves progress to a second device and merges both ways without double counting', async () => {
    const gh = fakeGitHub();
    // Device A: profile + progress.
    await updateSettings({ name: 'Дима', onboarded: true, startDate: '2026-12-01' });
    await answer('a1', 'q1');
    await completeSession({
      id: 'a1',
      kind: 'practice',
      startedAt: new Date().toISOString(),
      total: 1,
      correctFirstTry: 1,
      answerXp: 10,
      durationSec: 10,
    });
    await connectGist(TOKEN, gh.fetch);
    const xpA = (await db.dailyActivity.get(toDateKey()))?.xp;

    // Device B: fresh install finds the same gist and adopts the profile and progress.
    await newDevice();
    const res = await connectGist(TOKEN, gh.fetch);
    expect(res).toMatchObject({ pulled: true, created: false, gistId: 'g1' });
    expect((await db.settings.get('user'))?.name).toBe('Дима');
    expect((await db.settings.get('user'))?.startDate).toBe('2026-12-01');
    expect((await db.reviews.get('word-tired'))?.correctCount).toBe(1);
    expect(await db.sessions.get('a1')).toBeTruthy();
    expect((await db.dailyActivity.get(toDateKey()))?.xp).toBe(xpA);

    // Syncing again changes nothing.
    await syncNow(gh.fetch);
    await syncNow(gh.fetch);
    expect((await db.dailyActivity.get(toDateKey()))?.xp).toBe(xpA);
    expect(await db.sessions.count()).toBe(1);
    expect(gh.gists.size).toBe(1);
  });

  it('keeps the most recent review of each word when both devices studied', async () => {
    const gh = fakeGitHub();
    await answer('a1', 'q1', 'word-busy');
    await connectGist(TOKEN, gh.fetch);
    await newDevice();
    await answer('b1', 'q1', 'word-coffee');
    await connectGist(TOKEN, gh.fetch);
    expect(await db.reviews.get('word-busy')).toBeTruthy();
    expect(await db.reviews.get('word-coffee')).toBeTruthy();
    const content = JSON.parse(gh.gists.get('g1')?.[GIST_FILENAME]?.content ?? '{}');
    expect(content.data.reviews.map((r: { wordId: string }) => r.wordId).sort()).toEqual([
      'word-busy',
      'word-coffee',
    ]);
  });

  it('recreates the gist if it was deleted on GitHub', async () => {
    const gh = fakeGitHub();
    await connectGist(TOKEN, gh.fetch);
    gh.gists.delete('g1');
    const res = await syncNow(gh.fetch);
    expect(res.created).toBe(true);
    expect(readSyncConfig()?.gistId).toBe('g2');
  });

  it('does not touch local data when the gist content is corrupted', async () => {
    const gh = fakeGitHub();
    await answer('a1', 'q1');
    await connectGist(TOKEN, gh.fetch);
    gh.gists.set('g1', { [GIST_FILENAME]: { content: '{ broken' } });
    await expect(syncNow(gh.fetch)).rejects.toMatchObject({ kind: 'format' });
    expect((await db.reviews.get('word-tired'))?.correctCount).toBe(1);
    expect(readSyncConfig()?.lastError).toMatch(/повреждены/);
  });

  it('rejects invalid tokens and tokens without the gist scope, and does not store them', async () => {
    await expect(connectGist('wrong', fakeGitHub().fetch)).rejects.toBeInstanceOf(SyncError);
    expect(readSyncConfig()).toBeNull();
    await expect(connectGist(TOKEN, fakeGitHub({ scopes: 'repo, user' }).fetch)).rejects.toMatchObject({
      kind: 'scope',
    });
    expect(readSyncConfig()).toBeNull();
  });

  it('reports network errors and keeps the configuration', async () => {
    const gh = fakeGitHub();
    await connectGist(TOKEN, gh.fetch);
    const offline: FetchLike = async () => {
      throw new TypeError('Failed to fetch');
    };
    await expect(syncNow(offline)).rejects.toMatchObject({ kind: 'network' });
    expect(readSyncConfig()?.token).toBe(TOKEN);
    disconnectGist();
    expect(readSyncConfig()).toBeNull();
  });
});
