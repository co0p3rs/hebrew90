import { expect, type Page } from '@playwright/test';
import lesson from '../../src/data/lesson-001.json' with { type: 'json' };

/** Hebrew ⇄ Russian lookup for lesson-1 words (used to answer choice questions correctly). */
export const WORDS = lesson.lesson.vocabulary.map((v) => ({ id: v.id, he: v.hebrew, ru: v.translation }));

export async function openApp(page: Page, hash = '/') {
  await page.goto(`./#${hash}`);
  await expect(page.locator('#root')).not.toBeEmpty();
}

export async function dismissOnboarding(page: Page) {
  const btn = page.getByRole('button', { name: 'Начать 90-дневный путь' });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}

/** Solve a matching round using the pair ids rendered on both columns. */
export async function solveMatching(page: Page) {
  const he = page.getByRole('group', { name: 'Слова на иврите' }).locator('button:not([disabled])');
  while ((await he.count()) > 0) {
    const id = await he.first().getAttribute('data-pair');
    await he.first().click();
    await page.getByRole('group', { name: 'Переводы' }).locator(`button[data-pair="${id}"]`).click();
  }
}

/** Answer a choice question correctly using the lesson word list. */
export async function answerChoiceCorrectly(page: Page) {
  const prompt = (
    await page.locator('main h2 + div [lang="he"], main h2 + div p').first().innerText()
  ).trim();
  const byHe = WORDS.find((w) => w.he === prompt);
  const byRu = WORDS.find((w) => w.ru === prompt);
  const answer = byHe ? byHe.ru : byRu ? byRu.he : null;
  if (!answer) throw new Error(`Unknown prompt: ${prompt}`);
  await page
    .getByRole('radio', { name: new RegExp(answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })
    .first()
    .click();
}
