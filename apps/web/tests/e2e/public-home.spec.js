import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const BLOCKING_ACCESSIBILITY_IMPACTS = new Set(['critical', 'serious']);
const SLOW_NETWORK_DELAY_MS = 250;
const PRODUCTION_MOBILE_RESOURCE_BUDGET_BYTES = Object.freeze({
  totalTransferBytes: 215_063,
  scriptTransferBytes: 190_003,
  styleTransferBytes: 6_366,
  imageTransferBytes: 0,
});

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function collectProductionResourceBaseline(page) {
  return page.evaluate(() => {
    const totals = {
      count: 0,
      decodedBodyBytes: 0,
      encodedBodyBytes: 0,
      transferBytes: 0,
    };
    const byType = Object.fromEntries(
      ['document', 'script', 'style', 'image', 'font', 'other'].map((type) => [
        type,
        {
          count: 0,
          decodedBodyBytes: 0,
          encodedBodyBytes: 0,
          transferBytes: 0,
        },
      ]),
    );

    function classify(pathname, fallbackType) {
      if (/\.js$/i.test(pathname)) return 'script';
      if (/\.css$/i.test(pathname)) return 'style';
      if (/\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(pathname)) return 'image';
      if (/\.(?:otf|ttf|woff2?)$/i.test(pathname)) return 'font';
      return fallbackType === 'navigation' ? 'document' : 'other';
    }

    const entries = [
      ...performance.getEntriesByType('navigation'),
      ...performance.getEntriesByType('resource'),
    ];

    for (const entry of entries) {
      const resourceUrl = new URL(entry.name, location.href);
      if (resourceUrl.origin !== location.origin) continue;

      const type = classify(resourceUrl.pathname, entry.entryType);
      const summary = byType[type];
      const decodedBodyBytes = Number.isFinite(entry.decodedBodySize) ? entry.decodedBodySize : 0;
      const encodedBodyBytes = Number.isFinite(entry.encodedBodySize) ? entry.encodedBodySize : 0;
      const transferBytes = Number.isFinite(entry.transferSize) ? entry.transferSize : 0;

      summary.count += 1;
      summary.decodedBodyBytes += decodedBodyBytes;
      summary.encodedBodyBytes += encodedBodyBytes;
      summary.transferBytes += transferBytes;

      totals.count += 1;
      totals.decodedBodyBytes += decodedBodyBytes;
      totals.encodedBodyBytes += encodedBodyBytes;
      totals.transferBytes += transferBytes;
    }

    return { byType, totals };
  });
}

test.describe('public home page', () => {
  test('renders the core public experience', async ({ page }) => {
    const response = await page.goto('/');

    expect(response?.ok()).toBe(true);
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('a[href="/plan-by-budget"]').first()).toBeVisible();
  });

  test('enforces the production mobile resource budget', async ({
    browserName,
    isMobile,
    page,
  }) => {
    test.skip(
      browserName !== 'chromium' || !isMobile,
      'Production resource budget is enforced once on the Pixel 7 Chromium project.',
    );

    await page.addInitScript(() => performance.setResourceTimingBufferSize(1000));
    const response = await page.goto('/');

    expect(response?.ok()).toBe(true);
    await expect(page.getByRole('main')).toBeVisible();

    const baseline = await collectProductionResourceBaseline(page);

    // Keep CI evidence aggregate-only. Do not print resource URLs, query strings,
    // user identifiers, provider payloads or other request-level information.
    console.warn(`Production mobile resource budget evidence: ${JSON.stringify(baseline)}`);

    expect(baseline.byType.document.count).toBeGreaterThan(0);
    expect(baseline.byType.script.count).toBeGreaterThan(0);
    expect(baseline.totals.encodedBodyBytes).toBeGreaterThan(0);
    expect(baseline.totals.decodedBodyBytes).toBeGreaterThan(0);
    expect(baseline.totals.transferBytes).toBeLessThanOrEqual(
      PRODUCTION_MOBILE_RESOURCE_BUDGET_BYTES.totalTransferBytes,
    );
    expect(baseline.byType.script.transferBytes).toBeLessThanOrEqual(
      PRODUCTION_MOBILE_RESOURCE_BUDGET_BYTES.scriptTransferBytes,
    );
    expect(baseline.byType.style.transferBytes).toBeLessThanOrEqual(
      PRODUCTION_MOBILE_RESOURCE_BUDGET_BYTES.styleTransferBytes,
    );
    expect(baseline.byType.image.transferBytes).toBeLessThanOrEqual(
      PRODUCTION_MOBILE_RESOURCE_BUDGET_BYTES.imageTransferBytes,
    );

    // Deferred media must still render normally when the traveller reaches it.
    const familyFrame = page.locator('.family-band__image');
    await familyFrame.scrollIntoViewIfNeeded();
    const familyImage = familyFrame.locator('img');
    await expect(familyImage).toBeVisible();
    await expect
      .poll(() => familyImage.evaluate((image) => image.naturalWidth))
      .toBeGreaterThan(0);
  });

  test('renders over a deliberately delayed network', async ({ page }) => {
    await page.route('**/*', async (route) => {
      const resourceType = route.request().resourceType();

      if (['document', 'script', 'stylesheet'].includes(resourceType)) {
        await delay(SLOW_NETWORK_DELAY_MS);
      }

      await route.continue();
    });

    const response = await page.goto('/');

    expect(response?.ok()).toBe(true);
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('recovers navigation after connectivity returns', async ({ context, page }) => {
    await page.goto('/');
    await expect(page.getByRole('main')).toBeVisible();

    await context.setOffline(true);
    let offlineNavigationFailed = false;

    try {
      await page.goto('/plan-by-budget', { waitUntil: 'domcontentloaded', timeout: 5000 });
    } catch {
      offlineNavigationFailed = true;
    } finally {
      await context.setOffline(false);
    }

    expect(offlineNavigationFailed).toBe(true);

    // The interrupted offline navigation may still finish after Firefox reconnects.
    // A fresh page in the same recovered context avoids racing that navigation.
    const recoveredPage = await context.newPage();
    const response = await recoveredPage.goto(
      '/plan-by-budget?origin=Stockholm&budget=10000&currency=SEK',
    );

    expect(response?.ok()).toBe(true);
    const plannerForm = recoveredPage.locator('main form');
    await expect(
      plannerForm.getByRole('textbox', { name: 'Where are you travelling from?' }),
    ).toHaveValue('Stockholm');
    await expect(plannerForm.getByRole('spinbutton', { name: 'Budget' })).toHaveValue('10000');
    await expect(plannerForm.getByRole('combobox', { name: 'Currency' })).toHaveValue('SEK');
  });

  test('has no serious or critical automated accessibility violations', async ({ page }) => {
    await page.goto('/');

    const results = await new AxeBuilder({ page }).include('main').analyze();
    const blockingViolations = results.violations.filter(({ impact }) =>
      BLOCKING_ACCESSIBILITY_IMPACTS.has(impact),
    );

    expect(blockingViolations).toEqual([]);
  });

  test('reflows core content at an equivalent 200 percent zoom viewport', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'The zoom reflow contract is exercised from desktop viewport dimensions.');

    await page.setViewportSize({ width: 640, height: 720 });
    const response = await page.goto('/');

    expect(response?.ok()).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
    await expect(page.locator('a[href="/plan-by-budget"]').first()).toBeVisible();

    const overflow = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));

    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
  });

  test('honors reduced-motion preferences for scrolling and transitions', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const response = await page.goto('/');

    expect(response?.ok()).toBe(true);

    const motion = await page.evaluate(() => {
      const rootStyle = getComputedStyle(document.documentElement);
      const button = document.querySelector('.button');
      const destinationImage = document.querySelector('.destination-card__image');

      if (!(button instanceof HTMLElement) || !(destinationImage instanceof HTMLElement)) {
        throw new Error('Expected representative motion-enabled elements.');
      }

      const buttonStyle = getComputedStyle(button);
      const destinationStyle = getComputedStyle(destinationImage);

      return {
        scrollBehavior: rootStyle.scrollBehavior,
        buttonTransitionDurationSeconds: Number.parseFloat(buttonStyle.transitionDuration),
        destinationTransitionDurationSeconds: Number.parseFloat(
          destinationStyle.transitionDuration,
        ),
        destinationAnimationDurationSeconds: Number.parseFloat(destinationStyle.animationDuration),
        destinationAnimationIterationCount: destinationStyle.animationIterationCount,
      };
    });

    expect(motion.scrollBehavior).toBe('auto');
    expect(motion.buttonTransitionDurationSeconds).toBeLessThanOrEqual(0.001);
    expect(motion.destinationTransitionDurationSeconds).toBeLessThanOrEqual(0.001);
    expect(motion.destinationAnimationDurationSeconds).toBeLessThanOrEqual(0.001);
    expect(motion.destinationAnimationIterationCount).toBe('1');
  });

  test('renders the Arabic locale in RTL without horizontal overflow', async ({ page }) => {
    await page.context().addCookies([
      {
        name: 'attravoya_locale',
        value: 'ar',
        domain: 'localhost',
        path: '/',
      },
    ]);

    const response = await page.goto('/');

    expect(response?.ok()).toBe(true);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('a[href="/plan-by-budget"]').first()).toBeVisible();

    const layout = await page.evaluate(() => ({
      direction: getComputedStyle(document.documentElement).direction,
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));

    expect(layout.direction).toBe('rtl');
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth + 1);
  });

  test('supports keyboard navigation through the primary navigation', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Desktop primary navigation is hidden on mobile viewports.');

    await page.goto('/');

    const primaryNavigation = page.getByRole('navigation', { name: 'Primary navigation' });
    const exploreLink = primaryNavigation.getByRole('link', { name: 'Explore' });
    const flightsLink = primaryNavigation.getByRole('link', { name: 'Flights' });

    await exploreLink.focus();
    await expect(exploreLink).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(flightsLink).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/flights$/);
  });

  test('supports keyboard activation of the mobile navigation', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Mobile navigation is hidden on desktop viewports.');

    await page.goto('/');

    const menuButton = page.getByRole('button', { name: 'Open navigation' });
    const icon = menuButton.locator('svg');
    await expect(icon).toBeVisible();
    const background = await menuButton.evaluate(
      (button) => getComputedStyle(button).backgroundColor,
    );
    await expect(icon).not.toHaveCSS('stroke', background);
    await menuButton.focus();
    await expect(menuButton).toBeFocused();

    await page.keyboard.press('Enter');

    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    const mobileNavigation = page.getByRole('navigation', { name: 'Mobile navigation' });
    await expect(mobileNavigation).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(mobileNavigation.getByRole('link', { name: 'Explore' })).toBeFocused();
  });

  test('opens the mobile navigation on mobile viewports', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'This interaction is specific to the mobile navigation.');

    await page.goto('/');

    const menuButton = page.getByRole('button', { name: 'Open navigation' });
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    await menuButton.click();

    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();
  });
});
