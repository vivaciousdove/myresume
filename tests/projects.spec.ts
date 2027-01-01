import { test, expect } from '@playwright/test';

test('three projects connect to the correct COP and VAC skills', async ({ page }) => {
  await page.goto('/');
  const projects = page.locator('#engineering-projects');
  await expect(projects.locator('.project-item')).toHaveCount(3);
  await expect(projects.locator('.phase')).toHaveCount(6);
  await expect(projects.locator('.skill-preview span')).toHaveCount(9);
  const names = ['Own', 'Validate', 'Collaborate', 'Automate', 'Prioritize', 'Continuously Improve'];
  for (const [i, name] of names.entries()) {
    const badge = projects.locator('.phase').nth(i);
    await expect(badge).toHaveAccessibleName('Explore ' + name + ' skills');
    await badge.press('Enter');
    const toggle = page.locator('[data-principle="' + name + '"] .skill-toggle');
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  }
  await page.emulateMedia({ media: 'print' });
  await expect(projects.locator('.website-only:visible')).toHaveCount(0);
  await expect(projects.locator('.project-item > p:visible')).toHaveCount(3);
});

test('project links align on desktop and cards stack on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1050, height: 960 });
  await page.goto('/');
  const cards = page.locator('#engineering-projects .project-item');
  for (const i of [1, 2, 1, 2]) {
    await cards.nth(i).locator('summary').click();
    const bottoms = await page.locator('.project-actions a').evaluateAll(
      links => links.map(link => link.getBoundingClientRect().bottom)
    );
    expect(Math.abs(bottoms[1] - bottoms[2])).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 375, height: 850 });
  const rows = await cards.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect()));
  expect(rows[2].top).toBeGreaterThanOrEqual(rows[1].bottom);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
