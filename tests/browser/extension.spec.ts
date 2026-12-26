import { expect, test } from '@playwright/test';
import {
  launchExtensionContext,
  startFixtureServer,
  type LoadedExtensionSession,
  type RunningFixtureServer,
} from './extensionFixture';

test.describe('Browser E2E — Accessify Chrome MV3 Extension', () => {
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

  test('content script applies safe automatic repairs, protects code blocks, and mounts Shadow DOM toolbar', async () => {
    const page = await session.context.newPage();
    await page.goto(`${server.baseUrl}/inaccessible`, { waitUntil: 'domcontentloaded' });

    // Wait for floating Shadow DOM toolbar injection
    const toolbarHost = page.locator('#accessify-floating-toolbar-host');
    await expect(toolbarHost).toBeAttached({ timeout: 10_000 });

    // Verify conservative automatic repairs applied cleanly
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#icon-close-btn')).toHaveAttribute('aria-label', 'Close dialog');
    await expect(page.locator('#email-input')).toHaveAttribute('aria-label', 'Email address');
    await expect(page.locator('#custom-role-btn')).toHaveAttribute('tabindex', '0');
    await expect(page.locator('#decorative-icon')).toHaveAttribute('alt', '');
    await expect(page.locator('#no-outline-btn')).toHaveAttribute(
      'data-accessify-focus-repaired',
      'true'
    );

    // Verify safety invariants: meaningful content photo never gets fabricated filename alt; code untouched
    await expect(page.locator('#content-photo')).not.toHaveAttribute('alt', /.+/);
    const codeFontSize = await page
      .locator('#code-sample')
      .evaluate((el) => (el as HTMLElement).style.fontSize);
    expect(codeFontSize).toBe('10px');

    // Open floating Shadow DOM toolbar and trigger real Scan Page
    const fab = page.locator('#accessify-floating-toolbar-host >> button.fab');
    await expect(fab).toBeVisible();
    await fab.click();

    await expect(
      page.locator('#accessify-floating-toolbar-host >> text=Accessify Toolbar')
    ).toBeVisible();

    const scanBtn = page.locator(
      '#accessify-floating-toolbar-host >> button:has-text("Scan Page")'
    );
    await scanBtn.click();

    await expect(page.locator('#accessify-floating-toolbar-host >> text=Last scan:')).toBeVisible({
      timeout: 15_000,
    });

    // Open Quick Jump dialog (P3-10) from toolbar, confirm Headings/Landmarks tabs render, and close with Escape
    const quickJumpBtn = page.locator(
      '#accessify-floating-toolbar-host >> button:has-text("Quick Jump")'
    );
    await quickJumpBtn.click();
    await expect(page.locator('#accessify-quick-jump-host')).toBeAttached();
    await expect(
      page.locator('#accessify-quick-jump-host >> text=Quick-Jump Navigation')
    ).toBeVisible();
    await page.locator('#accessify-quick-jump-host >> button:has-text("Landmarks")').click();
    await expect(
      page.locator('#accessify-quick-jump-host >> button[role="tab"]:has-text("Landmarks")')
    ).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('#accessify-quick-jump-host')).toHaveCount(0);

    // Test Reset Page button rolls back modifications cleanly
    const resetBtn = page.locator(
      '#accessify-floating-toolbar-host >> button:has-text("Reset Page")'
    );
    await resetBtn.click();
    await expect(page.locator('#icon-close-btn')).not.toHaveAttribute('aria-label', 'Close dialog');
    await expect(page.locator('#email-input')).not.toHaveAttribute('aria-label', 'Email address');

    await page.close();
  });

  test('popup renders real controls, toggles settings, and persists state', async () => {
    const popupPage = await session.context.newPage();
    await popupPage.goto(`chrome-extension://${session.extensionId}/popup.html`, {
      waitUntil: 'domcontentloaded',
    });

    await expect(popupPage.getByRole('heading', { name: 'Accessify' })).toBeVisible();
    await expect(popupPage.getByRole('button', { name: /Full Settings/i })).toBeVisible();

    // Switch profile to Low Vision via custom accessible combobox and verify slider updates to 130%
    const profileSelect = popupPage.getByRole('combobox', { name: 'Active Accessibility Profile' });
    await profileSelect.click();
    await popupPage.getByRole('option', { name: 'Low Vision' }).click();
    await expect(popupPage.getByText('130%')).toBeVisible();

    // Reset back to General profile for subsequent tests
    await profileSelect.click();
    await popupPage.getByRole('option', { name: 'General' }).click();
    await expect(popupPage.getByText('100%')).toBeVisible();

    await popupPage.close();
  });

  test('options page navigates all 12 sections, persists settings, profiles, and origin exceptions across reload', async () => {
    const optionsPage = await session.context.newPage();
    await optionsPage.goto(`chrome-extension://${session.extensionId}/options.html`, {
      waitUntil: 'domcontentloaded',
    });

    const sectionLabels = [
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

    for (const label of sectionLabels) {
      await optionsPage.getByRole('button', { name: label, exact: true }).click();
      await expect(optionsPage.getByRole('heading', { level: 1, name: label })).toBeVisible();
    }

    // Toggle a visual switch and confirm P3-4 controls + persistence across full reload
    await optionsPage.getByRole('button', { name: 'Visual Accessibility', exact: true }).click();
    await expect(optionsPage.getByText('Paragraph Spacing (WCAG 1.4.12)')).toBeVisible();
    await expect(
      optionsPage.getByRole('switch', { name: /Disable Justified Text/i })
    ).toBeVisible();
    const highlightLinksSwitch = optionsPage.getByRole('switch', { name: /Highlight Hyperlinks/i });
    await highlightLinksSwitch.click();
    await expect(highlightLinksSwitch).toHaveAttribute('aria-checked', 'true');

    await optionsPage.reload({ waitUntil: 'domcontentloaded' });
    await optionsPage.getByRole('button', { name: 'Visual Accessibility', exact: true }).click();
    await expect(
      optionsPage.getByRole('switch', { name: /Highlight Hyperlinks/i })
    ).toHaveAttribute('aria-checked', 'true');

    // Verify P3-7 Keyboard Navigation controls & P3-9 11-rule Repairs section
    await optionsPage.getByRole('button', { name: 'Keyboard Navigation', exact: true }).click();
    await expect(
      optionsPage.getByRole('switch', { name: /Keep Focused Element Unobscured/i })
    ).toBeVisible();
    await expect(optionsPage.getByText('Customizable In-Page Navigation Shortcuts')).toBeVisible();

    await optionsPage.getByRole('button', { name: 'Automatic Repairs', exact: true }).click();
    await expect(
      optionsPage.getByText('Individual Repair Rules (11 Built-in Rules)')
    ).toBeVisible();
    await expect(optionsPage.getByText('Minimum Target Size (Assisted)')).toBeVisible();

    // Verify P3-2 Reports drilldown tabs populated from test 1 scan
    await optionsPage.getByRole('button', { name: 'Accessibility Reports', exact: true }).click();
    const violationsTab = optionsPage.getByRole('tab', { name: /Confirmed Violations/i });
    const needsReviewTab = optionsPage.getByRole('tab', { name: /Needs Review/i });
    const manualTab = optionsPage.getByRole('tab', { name: /Manual Checklist/i });
    await expect(violationsTab).toHaveAttribute('aria-selected', 'true');
    await expect(
      optionsPage.getByRole('button', { name: 'Highlight on page' }).first()
    ).toBeVisible();
    await needsReviewTab.click();
    await expect(needsReviewTab).toHaveAttribute('aria-selected', 'true');
    await manualTab.click();
    await expect(manualTab).toHaveAttribute('aria-selected', 'true');

    // Create a custom profile & confirm P3-8 single-profile import button
    await optionsPage.getByRole('button', { name: 'Profiles', exact: true }).click();
    await expect(optionsPage.getByText('Import Profile JSON')).toBeVisible();
    await optionsPage.getByRole('button', { name: 'Create Custom Profile' }).click();
    await optionsPage.getByLabel('Profile Name').fill('Playwright Custom Preset');
    await optionsPage.getByLabel('Description').fill('Created during E2E test');
    await optionsPage.getByRole('button', { name: 'Save Profile' }).click();
    await expect(optionsPage.getByText('Playwright Custom Preset')).toBeVisible();

    // Add a website exception stripping paths to origin-only & persist P3-3 per-site disabled repair rule
    await optionsPage.getByRole('button', { name: 'Website Exceptions', exact: true }).click();
    await optionsPage
      .getByLabel('Website Origin')
      .fill('https://privacy-check.example.com/secret/path?token=abc');
    await optionsPage.getByRole('button', { name: 'Save Website Rule' }).click();
    await expect(optionsPage.getByText('https://privacy-check.example.com')).toBeVisible();
    await expect(optionsPage.getByText('/secret/path')).toHaveCount(0);

    await optionsPage.getByText('Per-site disabled repair rules (0)').click();
    await optionsPage.getByLabel('Low Text Color Contrast').check();
    await expect(optionsPage.getByText('1 rules disabled')).toBeVisible();

    await optionsPage.reload({ waitUntil: 'domcontentloaded' });
    await optionsPage.getByRole('button', { name: 'Website Exceptions', exact: true }).click();
    await expect(optionsPage.getByText('1 rules disabled')).toBeVisible();

    // Verify P3-8 Local Data & Permissions Inspector in Privacy and Settings
    await optionsPage.getByRole('button', { name: 'Privacy and Settings', exact: true }).click();
    await expect(optionsPage.getByText('Local Data & Permissions Inspector')).toBeVisible();
    await expect(optionsPage.getByText('Browsing History Stored')).toBeVisible();
    await expect(optionsPage.getByText('activeTab', { exact: true })).toBeVisible();

    await optionsPage.close();
  });
});
