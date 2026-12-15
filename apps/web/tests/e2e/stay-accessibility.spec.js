import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const BLOCKING_IMPACTS = new Set(['critical', 'serious']);

for (const colorScheme of ['light', 'dark']) {
  test(`Stay landing reflows and preserves accessibility in ${colorScheme} mode`, async ({
    page,
    isMobile,
  }) => {
    // Test the explicit saved preference, independently of browser emulation defaults.
    await page.addInitScript((theme) => localStorage.setItem('theme', theme), colorScheme);
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    if (!isMobile) await page.setViewportSize({ width: 640, height: 900 });

    const response = await page.goto('/stays');
    expect(response?.ok()).toBe(true);
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1 })).toBeVisible();

    const booking = main.getByRole('link', { name: 'Find a stay' });
    const budget = main.getByRole('link', { name: 'Plan from budget' });
    await expect(booking).toHaveAttribute('href', '/search?mode=accommodation');
    await expect(budget).toHaveAttribute('href', '/plan-by-budget');

    const sections = await main.locator('section').evaluateAll((elements) =>
      elements.map((element) => {
        const bounds = element.getBoundingClientRect();
        return {
          left: bounds.left,
          right: bounds.right,
          viewport: document.documentElement.clientWidth,
        };
      }),
    );
    // Check actual section bounds as well as root overflow: the application
    // shell clips overflow, which alone could conceal a reflow regression.
    expect(sections.length).toBeGreaterThan(0);
    for (const section of sections) {
      expect(section.left).toBeGreaterThanOrEqual(-1);
      expect(section.right).toBeLessThanOrEqual(section.viewport + 1);
    }

    const result = await new AxeBuilder({ page }).include('main').analyze();
    expect(result.violations.filter(({ impact }) => BLOCKING_IMPACTS.has(impact))).toEqual([]);
  });
}
