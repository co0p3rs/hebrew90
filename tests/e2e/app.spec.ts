import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { answerChoiceCorrectly, dismissOnboarding, openApp, solveMatching } from './helpers';

test.describe('Hebrew90', () => {
  test('dashboard shows lesson 1 and onboarding saves settings', async ({ page }) => {
    await openApp(page);
    await page.getByLabel('Как к вам обращаться?').fill('Дима');
    await page.getByRole('button', { name: 'Начать 90-дневный путь' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Дима');
    await expect(page.getByText('День 1 из 90')).toBeVisible();
    await page.getByRole('link', { name: 'Путь' }).first().click();
    await expect(page.getByText('День 1: Приветствие и Small Talk')).toBeVisible();
    await expect(page.getByText('Урок ещё не импортирован').first()).toBeVisible();
  });

  test('completes a lesson (any exercise mix) and records progress', async ({ page }) => {
    await openApp(page, '/lesson/lesson-001');
    await page.getByTestId('start-lesson').click();
    for (let i = 0; i < 60; i++) {
      const summary = page.getByTestId('session-summary');
      const question = page
        .getByRole('button', { name: 'Не знаю' })
        .or(page.getByRole('group', { name: 'Слова на иврите' }));
      await expect(summary.or(question).first()).toBeVisible();
      if (await summary.isVisible()) break;
      if (
        await page
          .getByRole('group', { name: 'Слова на иврите' })
          .isVisible()
          .catch(() => false)
      ) {
        await solveMatching(page);
      } else {
        await page.getByRole('button', { name: 'Не знаю' }).click();
      }
      await page.getByRole('button', { name: 'Продолжить' }).click();
    }
    await expect(page.getByTestId('session-summary')).toBeVisible();
    await expect(page.getByText('Первое прохождение урока')).toBeVisible();
    await page.getByRole('button', { name: 'Готово' }).click();
    await expect(page.getByText(/Пройден 1 раз/)).toBeVisible();
  });

  test('multiple-choice practice: correct answers give 100% accuracy and XP', async ({ page }) => {
    await openApp(page, '/session/practice?mode=choice&words=word-tired,word-busy,word-coffee,word-today');
    for (let i = 0; i < 4; i++) {
      await answerChoiceCorrectly(page);
      await page.getByRole('button', { name: 'Проверить' }).click();
      await expect(page.getByText('Верно!')).toBeVisible();
      await page.getByRole('button', { name: 'Продолжить' }).click();
    }
    await expect(page.getByTestId('summary-accuracy')).toHaveText('100%');
    await expect(page.getByText('Идеально! Ни одной ошибки')).toBeVisible();
  });

  test('writing Hebrew: on-screen keyboard, physical-key mapping, wrong letters rejected', async ({
    page,
  }) => {
    await openApp(page, '/session/practice?mode=writing&words=word-coffee');
    const input = page.getByLabel('Ответ на иврите');
    // Wrong letter (כ instead of ק) via the on-screen keyboard.
    await page.getByRole('button', { name: 'Буква כ' }).click();
    await page.getByRole('button', { name: 'Буква פ' }).click();
    await page.getByRole('button', { name: 'Буква ה' }).click();
    await expect(input).toHaveValue('כפה');
    await page.getByRole('button', { name: 'Проверить' }).click();
    await expect(page.getByText('Неверно')).toBeVisible();
    await page.getByRole('button', { name: 'Продолжить' }).click();
    // The mistake is asked again: type with physical keys E, P, V → ק פ ה on the Israeli layout.
    await expect(page.getByText('Повторяем ошибку')).toBeVisible();
    await page.getByLabel('Ответ на иврите').click();
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyP');
    await page.keyboard.press('KeyV');
    await expect(page.getByLabel('Ответ на иврите')).toHaveValue('קפה');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Верно!')).toBeVisible();
  });

  test('matching pairs: correct pairs are disabled, mistakes give feedback', async ({ page }) => {
    await openApp(
      page,
      '/session/practice?mode=matching&words=word-tired,word-busy,word-coffee,word-today,word-now',
    );
    const heButtons = page.getByRole('group', { name: 'Слова на иврите' }).locator('button');
    const ruGroup = page.getByRole('group', { name: 'Переводы' });
    const firstId = await heButtons.first().getAttribute('data-pair');
    const wrong = ruGroup.locator(`button:not([data-pair="${firstId}"])`).first();
    await heButtons.first().click();
    await wrong.click();
    await expect(heButtons.first()).toBeEnabled();
    await solveMatching(page);
    await expect(page.getByText('Готово, но были ошибки')).toBeVisible();
    await expect(heButtons.first()).toBeDisabled();
  });

  test('branching conversation: wrong answer explains, typed answer is accepted, dialogue completes', async ({
    page,
  }) => {
    await openApp(page, '/conversations/dlg-coffee');
    await page.getByRole('button', { name: /אני קפה/ }).click();
    await expect(page.getByText('Не совсем')).toBeVisible();
    await page.getByRole('button', { name: 'Попробовать ещё раз' }).click();
    await page.getByRole('radio', { name: 'Написать' }).click();
    await page.getByLabel('Ваш ответ на иврите').fill('קפה, בבקשה');
    await page.getByRole('button', { name: 'Ответить' }).click();
    await expect(page.getByText('Также можно сказать:')).toBeVisible();
    await page.getByRole('button', { name: 'Продолжить' }).click();
    for (const reply of [/גדול, בבקשה/, /לקחת, בבקשה/, /תודה רבה!/]) {
      await page.getByRole('radio', { name: 'Выбрать' }).click();
      await page.getByRole('button', { name: reply }).click();
      await page.getByRole('button', { name: 'Продолжить' }).click();
    }
    await expect(page.getByTestId('dialogue-finished')).toBeVisible();
    await expect(page.getByText('Ответов с первой попытки: 3 из 4')).toBeVisible();
  });

  test('progress survives a page refresh', async ({ page }) => {
    await openApp(page, '/session/practice?mode=choice&words=word-coffee');
    await answerChoiceCorrectly(page);
    await page.getByRole('button', { name: 'Проверить' }).click();
    await page.getByRole('button', { name: 'Продолжить' }).click();
    await expect(page.getByTestId('session-summary')).toBeVisible();
    await page.goto('./#/');
    await page.reload();
    await dismissOnboarding(page);
    await expect(page.getByTestId('daily-progress')).not.toHaveText(/^0 \//);
    await page.goto('./#/vocabulary');
    await page.getByLabel('Поиск по словарю').fill('кофе');
    await expect(page.locator('.chip', { hasText: 'Изучаю' })).toBeVisible();
  });

  test('imports a lesson from pasted JSON', async ({ page }) => {
    const json = readFileSync('public/examples/lesson-template.json', 'utf8');
    await openApp(page, '/import');
    await page.getByLabel('JSON урока').fill('{ "broken": ');
    await page.getByRole('button', { name: 'Проверить' }).click();
    await expect(page.getByText(/некорректный JSON/)).toBeVisible();
    await page.getByLabel('JSON урока').fill(json);
    await page.getByRole('button', { name: 'Проверить' }).click();
    await expect(page.getByTestId('import-preview')).toContainText('Новых слов: 3');
    await page.getByTestId('confirm-import').click();
    await expect(page.getByText(/добавлен/)).toBeVisible();
    await page.goto('./#/path');
    await expect(page.getByText('День 4: Шаблон урока')).toBeVisible();
    // Importing again detects the duplicate lesson.
    await page.goto('./#/import');
    await page.getByLabel('JSON урока').fill(json);
    await page.getByRole('button', { name: 'Проверить' }).click();
    await expect(page.getByText(/уже существует/)).toBeVisible();
  });

  test('exports and restores a full backup', async ({ page }, testInfo) => {
    await openApp(page, '/session/practice?mode=choice&words=word-coffee');
    await answerChoiceCorrectly(page);
    await page.getByRole('button', { name: 'Проверить' }).click();
    await page.getByRole('button', { name: 'Продолжить' }).click();
    await expect(page.getByTestId('session-summary')).toBeVisible();

    await page.goto('./#/settings');
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Экспорт полной копии' }).click();
    const download = await downloadPromise;
    const file = testInfo.outputPath('backup.json');
    await download.saveAs(file);

    await page.getByRole('button', { name: 'Удалить все данные' }).click();
    await page.getByRole('button', { name: 'Удалить всё' }).click();
    await expect(page.getByText('Все данные удалены')).toBeVisible();

    await page.getByTestId('backup-file-input').setInputFiles(file);
    await expect(page.getByTestId('backup-preview')).toBeVisible();
    await page.getByRole('radio', { name: 'Заменить всё' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Восстановить' }).click();
    await page.getByRole('button', { name: 'Заменить', exact: true }).click();
    await expect(page.getByText('Данные восстановлены')).toBeVisible();
    await page.goto('./#/');
    await expect(page.getByTestId('daily-progress')).not.toHaveText(/^0 \//);
  });

  test('mobile navigation uses the bottom bar and the "more" sheet', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 760 });
    await openApp(page);
    const bottom = page.getByRole('navigation', { name: 'Нижняя навигация' });
    await expect(bottom).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Основная навигация' })).toBeHidden();
    await bottom.getByRole('link', { name: 'Словарь' }).click();
    await expect(page.getByRole('heading', { name: 'Словарь' })).toBeVisible();
    await bottom.getByRole('button', { name: 'Ещё' }).click();
    await page.getByRole('dialog', { name: 'Другие разделы' }).getByRole('link', { name: 'Алфавит' }).click();
    await expect(page.getByRole('heading', { name: 'Алфавит' })).toBeVisible();
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);
  });

  test('alphabet: cursive font loads and handwriting quizzes are enabled', async ({ page }) => {
    await openApp(page, '/alphabet');
    await expect(page.locator('.font-cursive').first()).toBeVisible();
    await expect(page.getByText('шрифт иврита не установлен')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Тренировка' }).click();
    const quiz = page.getByRole('button', { name: /Рукописная → печатная/ });
    await expect(quiz).toBeEnabled();
    await quiz.click();
    await expect(page.getByText('Какая это печатная буква?')).toBeVisible();
    const fontOk = await page.evaluate(() => document.fonts.check('40px "Hebrew90 Cursive"', 'א'));
    expect(fontOk).toBe(true);
  });

  test('Gist sync: connect in settings, auto-upload after a session (GitHub API mocked)', async ({
    page,
  }) => {
    const gists = new Map<string, string>();
    let patches = 0;
    await page.route('https://api.github.com/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
        route.fulfill({
          status,
          contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*', ...headers },
          body: JSON.stringify(body),
        });
      if (req.method() === 'OPTIONS')
        return route.fulfill({
          status: 204,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-allow-headers': '*',
            'access-control-allow-methods': '*',
          },
        });
      if (req.headers()['authorization'] !== 'Bearer ghp_e2e') return reply(401, {});
      if (url.pathname === '/user')
        return reply(
          200,
          { login: 'e2e-user' },
          { 'x-oauth-scopes': 'gist', 'access-control-expose-headers': 'x-oauth-scopes' },
        );
      if (url.pathname === '/gists' && req.method() === 'GET') return reply(200, []);
      const files = (id: string) => ({ 'hebrew90-progress.json': { content: gists.get(id) } });
      if (url.pathname === '/gists' && req.method() === 'POST') {
        gists.set('abc', JSON.parse(req.postData() ?? '{}').files['hebrew90-progress.json'].content);
        return reply(201, { id: 'abc', files: files('abc') });
      }
      if (url.pathname === '/gists/abc') {
        if (req.method() === 'PATCH') {
          patches++;
          gists.set('abc', JSON.parse(req.postData() ?? '{}').files['hebrew90-progress.json'].content);
        }
        return reply(200, { id: 'abc', files: files('abc') });
      }
      return reply(404, {});
    });

    await openApp(page, '/settings');
    await page.getByLabel('Токен GitHub').fill('ghp_wrong');
    await page.getByRole('button', { name: 'Подключить' }).click();
    await expect(page.getByText(/недействителен/)).toBeVisible();

    await page.getByLabel('Токен GitHub').fill('ghp_e2e');
    await page.getByRole('button', { name: 'Подключить' }).click();
    await expect(page.getByTestId('sync-status')).toContainText('@e2e-user');
    await expect.poll(() => gists.has('abc'), { timeout: 15_000 }).toBe(true);
    expect(gists.get('abc')).not.toContain('ghp_e2e');

    const before = patches;
    await page.goto('./#/session/practice?mode=choice&words=word-coffee');
    await answerChoiceCorrectly(page);
    await page.getByRole('button', { name: 'Проверить' }).click();
    await page.getByRole('button', { name: 'Продолжить' }).click();
    await expect(page.getByTestId('session-summary')).toBeVisible();
    await expect
      .poll(
        () =>
          (JSON.parse(gists.get('abc') ?? '{}') as { data?: { sessions?: unknown[] } }).data?.sessions
            ?.length ?? 0,
        {
          timeout: 15_000,
        },
      )
      .toBe(1);
    expect(patches).toBeGreaterThan(before);
  });

  test('English mode: interface, lesson, vocabulary, exercises and dialogues switch to English', async ({
    page,
  }) => {
    await openApp(page, '/settings');
    await page.getByRole('radio', { name: 'English → Hebrew' }).click();
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
    await expect(page.getByRole('navigation', { name: /navigation/i }).first()).toContainText('Vocabulary');

    // The choice survives a reload.
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();

    await page.goto('./#/lesson/lesson-001');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Greetings and Small Talk');
    await expect(page.getByText('Tired', { exact: true })).toBeVisible();
    await expect(page.getByText(/doesn't have an English translation/)).toHaveCount(0);

    await page.goto('./#/vocabulary');
    await page.getByRole('searchbox').fill('coffee');
    await expect(page.getByText('Coffee', { exact: true })).toBeVisible();

    // Choice practice: Hebrew → English or English → Hebrew.
    await page.goto('./#/session/practice?mode=choice&words=word-tired');
    const radios = page.getByRole('radio');
    await expect(radios.first()).toBeVisible();
    const tiredOption = page.getByRole('radio', { name: /Tired|עייף/ });
    await tiredOption.first().click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByText('Correct!')).toBeVisible();

    await page.goto('./#/conversations/dlg-coffee');
    await expect(page.getByText('Barista').first()).toBeVisible();
    await expect(page.getByText('Shalóm! Ma tirtsé?')).toBeVisible();

    // Switch back to Russian.
    await page.goto('./#/settings');
    await page.getByRole('radio', { name: 'Русский → иврит' }).click();
    await expect(page.getByRole('heading', { name: 'Настройки', level: 1 })).toBeVisible();
  });

  test('works offline after the first load', async ({ page, context }) => {
    await openApp(page);
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return !!reg.active;
    });
    // Wait until the service worker controls the page.
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await dismissOnboarding(page);
    await expect(page.getByText('Офлайн-режим')).toBeVisible();
    await page.getByRole('link', { name: 'Алфавит' }).first().click();
    await expect(page.getByRole('heading', { name: 'Алфавит' })).toBeVisible();
    await page.goto('./#/session/practice?mode=choice&words=word-coffee');
    await answerChoiceCorrectly(page);
    await page.getByRole('button', { name: 'Проверить' }).click();
    await expect(page.getByText('Верно!')).toBeVisible();
  });
});
