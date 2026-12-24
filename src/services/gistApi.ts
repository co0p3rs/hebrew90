// Minimal GitHub Gist client (browser fetch, no server). Used for optional cross-device sync.

import { tr } from '@/i18n';

export const GIST_FILENAME = 'hebrew90-progress.json';
export const GIST_DESCRIPTION = 'Hebrew90 — прогресс обучения (синхронизация)';
const API = 'https://api.github.com';

export type SyncErrorKind = 'auth' | 'scope' | 'network' | 'format' | 'other';

export class SyncError extends Error {
  constructor(
    message: string,
    public kind: SyncErrorKind,
  ) {
    super(message);
    this.name = 'SyncError';
  }
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const defaultFetch: FetchLike = (input, init) => fetch(input, init);

async function gh(
  token: string,
  path: string,
  init: RequestInit = {},
  f: FetchLike = defaultFetch,
): Promise<Response> {
  let res: Response;
  try {
    res = await f(`${API}${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new SyncError(
      tr(
        'Нет соединения с GitHub. Синхронизация повторится, когда появится интернет.',
        'No connection to GitHub. Sync will retry once you are back online.',
      ),
      'network',
    );
  }
  if (res.status === 401)
    throw new SyncError(
      tr(
        'Токен GitHub недействителен, истёк или был отозван. Создайте новый токен.',
        'The GitHub token is invalid, expired or revoked. Create a new token.',
      ),
      'auth',
    );
  if (res.status === 403 || res.status === 404) {
    throw new SyncError(
      tr(
        'У токена нет доступа к Gist. При создании токена отметьте право «gist».',
        'The token has no access to Gist. When creating the token, select the “gist” scope.',
      ),
      'scope',
    );
  }
  if (!res.ok)
    throw new SyncError(
      tr(
        `GitHub вернул ошибку ${res.status}. Попробуйте позже.`,
        `GitHub returned error ${res.status}. Please try again later.`,
      ),
      'other',
    );
  return res;
}

/** Validates the token and returns the GitHub login. Classic tokens must include the "gist" scope. */
export async function getLogin(token: string, f?: FetchLike): Promise<string> {
  const res = await gh(token, '/user', {}, f);
  const scopes = res.headers.get('x-oauth-scopes');
  if (
    scopes !== null &&
    scopes.trim() !== '' &&
    !scopes
      .split(',')
      .map((s) => s.trim())
      .includes('gist')
  ) {
    throw new SyncError(
      tr(
        'У токена нет права «gist». Создайте токен с отмеченным пунктом «gist».',
        'The token lacks the “gist” scope. Create a token with “gist” selected.',
      ),
      'scope',
    );
  }
  const body = (await res.json()) as { login?: string };
  return body.login ?? '';
}

interface GistFile {
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}
interface Gist {
  id: string;
  html_url?: string;
  files: Record<string, GistFile | undefined>;
}

/** Find an existing Hebrew90 gist of this user. */
export async function findGist(token: string, f?: FetchLike): Promise<string | null> {
  for (let page = 1; page <= 10; page++) {
    const res = await gh(token, `/gists?per_page=100&page=${page}`, {}, f);
    const list = (await res.json()) as Gist[];
    const found = list.find((g) => g.files[GIST_FILENAME]);
    if (found) return found.id;
    if (list.length < 100) break;
  }
  return null;
}

/** Returns the stored progress JSON, or null if the gist (or the file) no longer exists. */
export async function readGist(
  token: string,
  id: string,
  f: FetchLike = defaultFetch,
): Promise<string | null> {
  let res: Response;
  try {
    res = await gh(token, `/gists/${id}`, {}, f);
  } catch (e) {
    if (e instanceof SyncError && e.kind === 'scope') return null; // deleted gist → 404
    throw e;
  }
  const gist = (await res.json()) as Gist;
  const file = gist.files[GIST_FILENAME];
  if (!file) return null;
  if (file.truncated && file.raw_url) {
    try {
      return await (await f(file.raw_url, { cache: 'no-store' })).text();
    } catch {
      throw new SyncError(
        tr('Не удалось скачать данные из Gist.', 'Could not download data from Gist.'),
        'network',
      );
    }
  }
  return file.content ?? null;
}

export async function createGist(token: string, content: string, f?: FetchLike): Promise<string> {
  const res = await gh(
    token,
    '/gists',
    {
      method: 'POST',
      body: JSON.stringify({
        description: GIST_DESCRIPTION,
        public: false,
        files: { [GIST_FILENAME]: { content } },
      }),
    },
    f,
  );
  return ((await res.json()) as Gist).id;
}

export async function updateGist(token: string, id: string, content: string, f?: FetchLike): Promise<void> {
  await gh(
    token,
    `/gists/${id}`,
    { method: 'PATCH', body: JSON.stringify({ files: { [GIST_FILENAME]: { content } } }) },
    f,
  );
}

export function gistUrl(login: string, id: string): string {
  return `https://gist.github.com/${login}/${id}`;
}
