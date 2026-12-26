import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  launchExtensionContext,
  startFixtureServer,
  type LoadedExtensionSession,
  type RunningFixtureServer,
} from '../browser/extensionFixture';

test.describe('Accessibility Verification — Accessify Own UI (axe-core WCAG 2.2 AA & Keyboard)', () => {
  let server: RunningFixtureServer;
  let session: LoadedExtensionSession;

  test.beforeAll(async () => {
    server = await startFixtureServer();
    session = await launchExtensionContext();
  });

  test.afterAll(async () => {
    if (session) await session.cleanup();
    if (server) await server.close();
  });

  test('Popup UI passes axe-core WCAG 2.2 A/AA with zero critical or serious violations', async () => {
    const page = await session.context.newPage();
    await page.goto(`chrome-extension://${session.extensionId}/popup.html`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.getByRole('heading', { name: 'Accessify' })).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    const severe = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(severe, JSON.stringify(severe, null, 2)).toEqual([]);
    await page.close();
  });

  test('Options page passes axe-core across primary sections and supports keyboard-only navigation', async () => {
    const page = await session.context.newPage();
    await page.goto(`chrome-extension://${session.extensionId}/options.html`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();

    // Verify skip link works with keyboard Tab
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skipLink).toBeFocused();

    const sectionsToAudit = [
      'Overview',
      'Visual Accessibility',
      'Reading Accessibility',
      'Keyboard Navigation',
      'Screen Reader Assistance',
      'Cognitive Accessibility',
      'Motor Accessibility',
      'Automatic Repairs',
      'Accessibility Reports',
      'Profiles',
      'Website Exceptions',
      'Privacy and Settings',
    ];

    for (const section of sectionsToAudit) {
      await page.getByRole('button', { name: section, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1, name: section })).toBeVisible();

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();

      const severe = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(severe, `Violations in ${section}: ${JSON.stringify(severe, null, 2)}`).toEqual([]);
    }

    await page.close();
  });

  test('Injected Floating Toolbar in Shadow DOM passes axe-core on clean accessible fixture', async () => {
    const page = await session.context.newPage();
    await page.goto(`${server.baseUrl}/accessible`, { waitUntil: 'domcontentloaded' });

    const fab = page.locator('#accessify-floating-toolbar-host >> button.fab');
    await expect(fab).toBeVisible({ timeout: 10_000 });
    await fab.click();
    await expect(
      page.locator('#accessify-floating-toolbar-host >> text=Accessify Toolbar')
    ).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    const severe = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(severe, JSON.stringify(severe, null, 2)).toEqual([]);

    // Keyboard Escape closes floating toolbar panel cleanly
    await page.keyboard.press('Escape');
    await expect(page.locator('#accessify-floating-toolbar-host >> button.fab')).toBeVisible();

    await page.close();
  });

  test('Onboarding setup guide passes axe-core WCAG 2.2 A/AA across all 4 steps', async () => {
    const page = await session.context.newPage();
    await page.goto(`chrome-extension://${session.extensionId}/onboarding.html`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    for (let step = 0; step < 4; step += 1) {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const severe = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(
        severe,
        `Onboarding step ${step + 1} violations: ${JSON.stringify(severe, null, 2)}`
      ).toEqual([]);

      if (step < 3) {
        await page.getByRole('button', { name: 'Continue' }).click();
      }
    }

    await page.close();
  });

  test('Arabic RTL layout (ar, dir="rtl") passes axe-core WCAG 2.2 AA across Options, Popup, and Onboarding', async () => {
    const optionsPage = await session.context.newPage();
    try {
      await optionsPage.goto(`chrome-extension://${session.extensionId}/options.html`, {
        waitUntil: 'domcontentloaded',
      });

      const languageSelect = optionsPage.locator('aside select');
      await expect(languageSelect).toBeVisible();
      await languageSelect.selectOption('ar');

      await expect(optionsPage.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(optionsPage.locator('html')).toHaveAttribute('lang', 'ar');

      // Audit Options (Overview + Visual switches) in RTL
      const optionsResults = await new AxeBuilder({ page: optionsPage })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const optionsSevere = optionsResults.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(
        optionsSevere,
        `RTL Options violations: ${JSON.stringify(optionsSevere, null, 2)}`
      ).toEqual([]);

      // Audit Popup in RTL
      const popupPage = await session.context.newPage();
      await popupPage.goto(`chrome-extension://${session.extensionId}/popup.html`, {
        waitUntil: 'domcontentloaded',
      });
      await expect(popupPage.locator('html')).toHaveAttribute('dir', 'rtl');
      const popupResults = await new AxeBuilder({ page: popupPage })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const popupSevere = popupResults.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(popupSevere, `RTL Popup violations: ${JSON.stringify(popupSevere, null, 2)}`).toEqual(
        []
      );
      await popupPage.close();

      // Audit Onboarding in RTL
      const onboardingPage = await session.context.newPage();
      await onboardingPage.goto(`chrome-extension://${session.extensionId}/onboarding.html`, {
        waitUntil: 'domcontentloaded',
      });
      await expect(onboardingPage.locator('html')).toHaveAttribute('dir', 'rtl');
      const onboardingResults = await new AxeBuilder({ page: onboardingPage })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const onboardingSevere = onboardingResults.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(
        onboardingSevere,
        `RTL Onboarding violations: ${JSON.stringify(onboardingSevere, null, 2)}`
      ).toEqual([]);
      await onboardingPage.close();
    } finally {
      // Restore English locale so subsequent suites stay deterministic
      const restoreSelect = optionsPage.locator('aside select');
      if (await restoreSelect.isVisible().catch(() => false)) {
        await restoreSelect.selectOption('en');
        await expect(optionsPage.locator('html')).toHaveAttribute('dir', 'ltr');
      }
      await optionsPage.close();
    }
  });
});
