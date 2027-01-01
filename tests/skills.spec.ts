import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const resume = pathToFileURL(resolve('index.html')).href;

test('skills support keyboard, independent toggles, mixed state and print', async ({ page }) => {
  await page.goto(resume);
  const buttons = page.locator('.skill-toggle');
  const master = page.locator('.skills-bar button');
  const lists = page.locator('.skill-panel:visible');
  await expect(buttons).toHaveCount(6);
  await expect(page.locator('.interactive-skills .skill-preview:visible span')).toHaveCount(18);
  await expect(lists).toHaveCount(0);
  await buttons.first().press('Enter');
  await buttons.nth(1).press('Space');
  await expect(lists).toHaveCount(2);
  await buttons.first().click();
  await expect(buttons.first()).toHaveAttribute('aria-expanded', 'false');
  await expect(lists).toHaveCount(1);
  await master.click();
  await expect(lists).toHaveCount(6);
  await expect(page.locator('.skill-example a:visible')).toHaveCount(6);
  await expect(master).toHaveText('Collapse all');
  await master.click();
  await expect(lists).toHaveCount(0);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.skill-group p:not(.skill-purpose):visible')).toHaveCount(6);
  await expect(page.locator('.website-only:visible')).toHaveCount(0);
  await expect(page.locator('.project-item:visible')).toHaveCount(3);
});

test('skills adapt to screen width and dark mode', async ({ page }) => {
  await page.goto(resume);
  await page.locator('#themeToggle').click();
  const cards = page.locator('.method-card');
  for (const width of [1024, 375]) {
    await page.setViewportSize({ width, height: 850 });
    const first = await cards.first().boundingBox();
    const second = await cards.nth(1).boundingBox();
    expect(first!.y === second!.y).toBe(width === 1024);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('skills remain readable without scripting', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(resume);
  await expect(page.locator('.skill-group p:not(.skill-purpose):visible')).toHaveCount(6);
  await page.close();
});

test('COP|VAC follows workflow order and retains every original skill', async ({ page }) => {
  await page.goto(resume);
  const names = ['Collaborate', 'Own', 'Prioritize', 'Validate', 'Automate', 'Continuously Improve'];
  for (const [i, name] of names.entries()) {
    await expect(page.locator('.principle').nth(i)).toHaveAccessibleName(name);
    await expect(page.locator('.method-card').nth(i).locator('.skill-preview span')).toHaveCount(3);
  }
  await page.locator('.skills-master').click();
  const split = (rows: string[]) => rows.flatMap(row => row.split('•').map(s => s.trim()));
  const original = split(await page.locator('.skill-group p:not(.skill-purpose)').allTextContents());
  const rendered = split(await page.locator('.capabilities:visible').allTextContents());
  expect(original).toHaveLength(28);
  expect(new Set(original).size).toBe(28);
  expect(rendered.sort()).toEqual(original.sort());
  expect(original.join(' • ')).not.toMatch(/\b(Oracle|AWS|Docker|Terraform|GCP)\b/i);
  await expect(page.getByText('AWS Certified Cloud Practitioner', { exact: false }).first()).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.method-card:visible')).toHaveCount(0);
  await expect(page.locator('.skill-group:visible')).toHaveCount(6);
});
