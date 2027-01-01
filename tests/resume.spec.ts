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
      /QA Automation Engineer\s*•\s*Software Development Engineer in Test/i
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

    // =====================================================
    // RESUME REVISION DATE VALIDATION
    // =====================================================

    const revisionDate = page.locator('footer time#lastUpdated');

    await expect(revisionDate).toBeVisible();

    await expect(page.locator('footer')).toContainText(
      'Resume last revised:'
    );

    // Validate the machine-readable date format.
    await expect(revisionDate).toHaveAttribute(
      'datetime',
      /^\d{4}-\d{2}-\d{2}$/
    );

    const machineDate = await revisionDate.getAttribute('datetime');

    // Convert the HTML date into a JavaScript Date object.
    const parsedDate = new Date(`${machineDate}T00:00:00Z`);

    // Reject invalid calendar dates.
    expect(
      Number.isNaN(parsedDate.getTime()),
      'Resume revision date must be valid'
    ).toBe(false);

    expect(
      parsedDate.toISOString().slice(0, 10),
      'Resume revision date must represent a real calendar date'
    ).toBe(machineDate);

    // Generate the expected human-readable date.
    const expectedDate = parsedDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

    // Verify both date representations agree.
    await expect(revisionDate).toHaveText(expectedDate);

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
  // TEST 002 - REVISION DATE AND VIEW COUNTER INDEPENDENCE
  // =====================================================

  test('preserves the resume revision date without GitHub API requests and increments the view counter', async ({
    page,
  }) => {

    /*
     * Test objective:
     *
     * Verify the resume revision date is independent
     * of GitHub repository activity.
     *
     * Confirm that refreshing the page increments
     * the device-local view counter without changing
     * the resume revision date.
     */

    const githubRequests: string[] = [];

    // Monitor outgoing GitHub API requests.
    page.on('request', (request) => {
      const url = new URL(request.url());

      if (url.hostname === 'api.github.com') {
        githubRequests.push(request.url());
      }
    });

    // =====================================================
    // INITIAL PAGE LOAD
    // =====================================================

    await page.goto('/', {
      waitUntil: 'load',
    });

    const revisionDate = page.locator('footer time#lastUpdated');

    const viewCounter = page.locator('#viewCount');

    await expect(revisionDate).toBeVisible();

    await expect(viewCounter).toBeVisible();

    // Capture the initial revision date.
    const initialDate = (
      await revisionDate.innerText()
    ).trim();

    const initialMachineDate =
      await revisionDate.getAttribute('datetime');

    expect(initialDate).not.toBe('');

    expect(initialMachineDate).toMatch(
      /^\d{4}-\d{2}-\d{2}$/
    );

    // Validate and capture the initial view count.
    await expect(viewCounter).toHaveText(/^\d+$/);

    const initialViews = Number(
      await viewCounter.innerText()
    );

    expect(initialViews).toBeGreaterThan(0);

    // =====================================================
    // REFRESH THE PAGE
    // =====================================================

    await page.reload({
      waitUntil: 'load',
    });

    // =====================================================
    // VERIFY REVISION DATE REMAINS UNCHANGED
    // =====================================================

    await expect(revisionDate).toBeVisible();

    await expect(revisionDate).toHaveText(initialDate);

    await expect(revisionDate).toHaveAttribute(
      'datetime',
      initialMachineDate!
    );

    // =====================================================
    // VERIFY VIEW COUNTER INCREMENTS
    // =====================================================

    await expect(viewCounter).toHaveText(
      String(initialViews + 1)
    );

    // =====================================================
    // VERIFY LOCAL STORAGE PERSISTENCE
    // =====================================================

    const storedViews = await page.evaluate(() => {
      return localStorage.getItem('resume_view_count');
    });

    expect(storedViews).toBe(
      String(initialViews + 1)
    );

    // =====================================================
    // VERIFY GITHUB API INDEPENDENCE
    // =====================================================

    expect(
      githubRequests,
      'Resume must not request the GitHub API during page load or refresh'
    ).toEqual([]);

    // =====================================================
    // TEST EVIDENCE
    // =====================================================

    console.log({
      RevisionDate: initialDate,
      MachineDate: initialMachineDate,
      InitialViews: initialViews,
      UpdatedViews: initialViews + 1,
      GitHubAPIRequests: githubRequests.length,
    });

    await page.screenshot({
      path: 'test-results/resume-revision-debug.png',
      fullPage: true,
    });

  });

});