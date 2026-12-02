import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { newGame, act } from '../js/engine.js';
const json = async name => JSON.parse(await readFile(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const data = { config: await json('config'), routes: await json('routes'), events: await json('events') };
const go = (s, type, fields = {}) => act(s, { type, ...fields }, data, () => .99);
async function seed(page, state) {
  await page.addInitScript(value => localStorage.setItem('conference-trail-v1', value), JSON.stringify(state));
  await page.goto('./');
  await page.getByRole('button', { name: /Resume saved/ }).click();
}
async function noOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}
test('play a complete expedition, resume it, visit the expo, and submit a score link', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.addInitScript(() => { Math.random = () => .99; });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: /Two conferences/ })).toBeVisible();
  await noOverflow(page);
  await page.screenshot({ path: `test-results/landing-${test.info().project.name}.png`, fullPage: true });
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.getByRole('button', { name: /Hit the trail/ }).click();
  await page.getByRole('button', { name: /Continue down the trail/ }).click();
  await page.reload();
  await page.getByRole('button', { name: /Resume saved/ }).click();
  await expect(page.getByText('145 / 580 MI', { exact: true })).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /Continue down the trail/ }).click();
  await expect(page.getByRole('heading', { name: 'Your badge. Their pipeline.' })).toBeVisible();
  await page.getByRole('button', { name: /Pitch & scan/ }).first().click();
  await expect(page.getByRole('button', { name: /Collected/ })).toHaveCount(1);
  await page.getByRole('button', { name: /Pitch & scan/ }).nth(1).click();
  await page.getByRole('button', { name: /Sit down & hydrate/ }).click();
  await page.screenshot({ path: `test-results/expo-${test.info().project.name}.png`, fullPage: true });
  await noOverflow(page);
  await page.getByRole('button', { name: /Escape the expo/ }).click();
  await expect(page.getByRole('button', { name: /^Choose / })).toHaveCount(5);
  await page.getByRole('button', { name: /Choose Miami/ }).click();
  for (let i = 0; i < 45 && await page.getByRole('button', { name: /Continue down the trail/ }).count(); i++) {
    const coffee = Number(await page.getByRole('progressbar', { name: 'Coffee', exact: true }).getAttribute('value'));
    const battery = Number(await page.getByRole('progressbar', { name: 'Phone battery', exact: true }).getAttribute('value'));
    if (coffee < 20) await page.getByRole('button', { name: /Coffee stop/ }).click();
    else if (battery < 20) await page.getByRole('button', { name: /Rest & recharge/ }).click();
    else await page.getByRole('button', { name: /Continue down the trail/ }).click();
  }
  await expect(page.getByRole('heading', { name: 'You survived the business trip.' })).toBeVisible();
  await page.getByLabel('Public leaderboard name').fill('Headless & caffeinated');
  await page.getByRole('button', { name: /Prepare score/ }).click();
  const link = page.getByRole('link', { name: /Review & submit on GitHub/ });
  const url = new URL(await link.getAttribute('href'));
  expect(url.searchParams.get('trail-name')).toBe('Headless & caffeinated');
  expect(url.searchParams.get('destination')).toBe('miami');
  expect(Number(url.searchParams.get('score'))).toBeGreaterThan(0);
  await noOverflow(page); expect(errors).toEqual([]);
});
test('death markers, event decisions, and failure submissions remain inert and local', async ({ page }) => {
  const state = newGame(data, { names: ['<img src=x onerror=alert(1)>'] });
  state.party[3].health = 1; state.resources.coffee = 0;
  const dead = go(state, 'travel'); dead.event = 'trade-post';
  await seed(page, dead);
  await expect(page.getByRole('heading', { name: 'The roadside swag exchange' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Continue down the trail/ })).toBeDisabled();
  await page.getByRole('button', { name: /Compliment the tote/ }).click();
  await expect(page.getByText('In memory of Casey')).toBeVisible();
  await expect(page.locator('.in-game img')).toHaveCount(0);
  await page.getByLabel('Epitaph at sf').fill('Died of merge conflicts. & bad Wi-Fi.');
  await page.getByRole('button', { name: /Prepare public tombstone/ }).click();
  const link = page.getByRole('link', { name: /Review & submit on GitHub/ });
  expect(new URL(await link.getAttribute('href')).searchParams.get('epitaph')).toBe('Died of merge conflicts. & bad Wi-Fi.');
  await noOverflow(page);
});
test('failed keynote offers a public marker, not a score', async ({ page }) => {
  let state = newGame(data); state.turns = 7; state = go(state, 'rest');
  await seed(page, state);
  await expect(page.getByText(/You missed the keynote/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Prepare score/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Prepare expedition tombstone/ }).click();
  expect(new URL(await page.getByRole('link', { name: /Review & submit/ }).getAttribute('href')).searchParams.get('location')).toBe('sf');
});
test('approved community records render as text at the appropriate location and board', async ({ page }) => {
  await page.route('**/data/community.json', route => route.fulfill({ json: {
    tombstones: [
      { issue: 1, name: 'Dave', location: 'sf', epitaph: '<img src=x onerror=alert(1)>' },
      { issue: 3, name: 'Long epitaph', location: 'sf', epitaph: 'W'.repeat(160) }
    ],
    scores: [{ issue: 2, name: 'W'.repeat(24), destination: 'miami', score: 2300 }]
  } }));
  await page.goto('./');
  await expect(page.getByRole('link', { name: new RegExp('W'.repeat(24)) })).toBeVisible();
  await page.getByRole('button', { name: /Hit the trail/ }).click();
  await expect(page.getByText('<img src=x onerror=alert(1)>', { exact: true })).toBeVisible();
  await expect(page.locator('.trail-markers img')).toHaveCount(0);
  await noOverflow(page);
});
test('storage failure, malformed saves, and unavailable community data are explained', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('conference-trail-v1', '{"version":0}'));
  await page.route('**/data/community.json', route => route.fulfill({ status: 503, body: 'Unavailable' }));
  await page.goto('./');
  await expect(page.getByText(/Save not loaded:/)).toBeVisible();
  await expect(page.getByText(/Community records unavailable:/)).toBeVisible();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('Storage disabled'); }; });
  await page.getByRole('button', { name: /Hit the trail/ }).click();
  await expect(page.getByText(/Local storage is unavailable or full/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Continue down the trail/ })).toBeEnabled();
});
test('keyboard setup and content-loading failure recovery', async ({ page }) => {
  await page.route('**/data/events.json', route => route.fulfill({ status: 503, body: 'Unavailable' }));
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'The trail is temporarily closed.' })).toBeVisible();
  await page.unroute('**/data/events.json');
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByLabel('Developer Advocate', { exact: true }).focus();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Keyboard hero');
  await page.getByRole('button', { name: /Hit the trail/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Keyboard hero' })).toBeVisible();
  await expect(page.locator('#stage-title')).toBeFocused();
});
test('new run requires confirmation and only deletes the save when accepted', async ({ page }) => {
  await seed(page, newGame(data));
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'New run', exact: true }).click();
  await expect(page.getByRole('button', { name: /Continue down the trail/ })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'New run', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Two conferences/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Resume saved/ })).toHaveCount(0);
});
