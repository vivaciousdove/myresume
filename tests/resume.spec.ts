import { test, expect } from '@playwright/test';

test.describe('Resume site - smoke + quality gate', () => {

  // =====================================================
  // TEST 001 — RESUME SMOKE + QUALITY GATE
  // =====================================================

  test('loads resume, validates required links, verifies canonical PDF, and has no console errors', async ({
    page,
  }) => {

    // Capture browser console errors as a QA signal.
    const consoleErrors: string[] = [];

    // Capture failed HTTP responses for troubleshooting.
    const failedResponses: string[] = [];

    page.on('console', (message) => {
      if (message.type() === 'error') {
        consoleErrors.push(message.text());
      }
    });

    page.on('response', (response) => {
      if (response.status() >= 400) {
        failedResponses.push(
          `${response.status()} ${response.url()}`
        );
      }
    });

    // baseURL is defined in playwright.config.ts.
    await page.goto('/', {
      waitUntil: 'domcontentloaded',
    });

    // =====================================================
    // CORE PAGE VALIDATION
    // =====================================================

    await expect(page).toHaveTitle(/Todd|Resume|Portfolio/i);

    await expect(page.locator('body')).toBeVisible();

    await expect(page.locator('body')).toContainText(
      /Todd Conner/i
    );

    // Validate the source-of-truth professional headline.
    await expect(page.locator('body')).toContainText(
      /QA Automation Engineer\s*\|\s*Software Development Engineer in Test/i
    );

    // =====================================================
    // REQUIRED PROFESSIONAL LINKS
    // =====================================================

    const emailLink = page.locator('a[href^="mailto:"]');

    await expect(emailLink).toBeVisible();

    await expect(emailLink).toHaveAttribute(
      'href',
      /^mailto:/i
    );

    const githubLink = page.locator(
      'a[href*="github.com"]'
    ).first();

    await expect(githubLink).toBeVisible();

    await expect(githubLink).toHaveAttribute(
      'href',
      /github\.com/i
    );

    const linkedinLink = page.locator(
      'a[href*="linkedin.com"]'
    ).first();

    await expect(linkedinLink).toBeVisible();

    await expect(linkedinLink).toHaveAttribute(
      'href',
      /linkedin\.com/i
    );

    // =====================================================
    // CANONICAL RESUME PDF CONTRACT
    // =====================================================

    const pdfLink = page.getByRole('link', {
      name: /download pdf/i,
    });

    await expect(pdfLink).toBeVisible();

    /*
     * Quality contract:
     *
     * The website must reference the canonical PDF.
     * This prevents an obsolete resume from becoming
     * the public downloadable document.
     */
    await expect(pdfLink).toHaveAttribute(
      'href',
      './assets/todd_conner_qa.pdf'
    );

    const pdfHref = await pdfLink.getAttribute('href');

    expect(
      pdfHref,
      'Canonical Download PDF link must contain an href'
    ).toBeTruthy();

    // =====================================================
    // PDF AVAILABILITY VALIDATION
    // =====================================================

    const pdfResponse = await page.request.get(pdfHref!);

    expect(
      pdfResponse.ok(),
      `Canonical PDF request failed for ${pdfHref}`
    ).toBeTruthy();

    const contentType =
      pdfResponse.headers()['content-type'] || '';

    expect(
      contentType,
      `Unexpected content-type for canonical PDF: "${contentType}"`
    ).toMatch(/application\/pdf/i);

    // =====================================================
    // HTTP / CONSOLE QUALITY GATE
    // =====================================================

    // Allow the asynchronous GitHub date request to settle.
    // The displayed value must be a date or neutral fallback.
    await expect(page.locator('#lastUpdated')).not.toBeEmpty();

    await expect(page.locator('#lastUpdated')).toHaveText(
      /^(Unavailable|[A-Za-z]{3,}\s+\d{1,2},\s+\d{4})$/
    );

    // Diagnostic output identifies HTTP 4xx/5xx resources.
    console.log('HTTP error responses:', failedResponses);

    /*
     * A clean browser console is part of the
     * resume site's release quality gate.
     */
    expect(
      consoleErrors,
      `Console errors found:\n${consoleErrors.join('\n')}`
    ).toEqual([]);

    // =====================================================
    // TEST EVIDENCE
    // =====================================================

    await page.screenshot({
      path: 'test-results/resume-home-debug.png',
      fullPage: true,
    });

  });


  // =====================================================
  // TEST 002 — GITHUB API FAILURE / NEGATIVE TEST
  // =====================================================

  test('displays a neutral fallback when GitHub API fails', async ({
    page,
  }) => {

    /*
     * Test objective:
     *
     * Verify the resume does not display an inaccurate
     * update date when the GitHub API is unavailable.
     *
     * Simulate HTTP 503 Service Unavailable.
     */

    let interceptedRequests = 0;

    // Intercept the API before navigating to the website.
    await page.route(
      /https:\/\/api\.github\.com\/repos\/vivaciousdove\/myresume\/commits(?:\?.*)?$/,
      async (route) => {

        interceptedRequests++;

        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            message: 'Service Unavailable',
          }),
        });

      }
    );

    // Load the resume while the simulated API failure is active.
    await page.goto('/', {
      waitUntil: 'domcontentloaded',
    });

    // =====================================================
    // VERIFY API INTERCEPTION
    // =====================================================

    await expect.poll(
      () => interceptedRequests,
      {
        message: 'Expected GitHub API request was not intercepted',
      }
    ).toBeGreaterThan(0);

    // =====================================================
    // VERIFY GRACEFUL ERROR HANDLING
    // =====================================================

    const lastUpdated = page.locator('#lastUpdated');

    await expect(lastUpdated).toBeVisible();

    // The website must not fabricate an update date.
    await expect(lastUpdated).toHaveText('Unavailable');

    // =====================================================
    // VERIFY RESUME REMAINS FUNCTIONAL
    // =====================================================

    await expect(page.locator('body')).toContainText(
      /Todd Conner/i
    );

    const pdfLink = page.getByRole('link', {
      name: /download pdf/i,
    });

    await expect(pdfLink).toBeVisible();

    await expect(pdfLink).toHaveAttribute(
      'href',
      './assets/todd_conner_qa.pdf'
    );

    // =====================================================
    // TEST EVIDENCE
    // =====================================================

    await page.screenshot({
      path: 'test-results/resume-api-failure-debug.png',
      fullPage: true,
    });

  });

});