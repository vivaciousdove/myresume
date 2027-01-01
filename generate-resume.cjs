/**
 * Resume PDF Generator
 * Version: 1.0.0
 *
 * Purpose:
 * Generate public and private application resumes
 * from a single HTML/CSS source.
 *
 * Usage:
 * node generate-resume.cjs public
 * node generate-resume.cjs private
 */

const { chromium } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parseEnv } = require('node:util');

const mode = process.argv[2];

const projectRoot = __dirname;
const sourceFile = path.join(projectRoot, 'index.html');
const stylesheet = path.join(projectRoot, 'style.css');

const phonePattern = /^\d{3}-\d{3}-\d{4}$/;
const sourcePhonePattern = /\d{3}[-. ]\d{3}[-. ]\d{4}/;

function validateInputs() {
  if (!['public', 'private'].includes(mode)) {
    throw new Error(
      'Invalid mode. Use public or private.'
    );
  }

  if (!process.env.LOCALAPPDATA) {
    throw new Error('LOCALAPPDATA is unavailable.');
  }

  if (!fs.existsSync(sourceFile)) {
    throw new Error('index.html was not found.');
  }

  if (!fs.existsSync(stylesheet)) {
    throw new Error('style.css was not found.');
  }

  const html = fs.readFileSync(sourceFile, 'utf8');

  if (sourcePhonePattern.test(html)) {
    throw new Error(
      'A phone number was detected in the public HTML source.'
    );
  }
}

function getExportConfiguration() {
  const privateRoot = path.join(
    process.env.LOCALAPPDATA,
    'ResumePrivate'
  );

  const exportFolder = path.join(
    privateRoot,
    'exports'
  );

  const envFile = path.join(privateRoot, '.env');

  fs.mkdirSync(exportFolder, { recursive: true });

  const resolvedExport = fs.realpathSync(exportFolder);
  const resolvedProject = fs.realpathSync(projectRoot);
  const relative = path.relative(
    resolvedProject,
    resolvedExport
  );

  const outsideProject =
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative);

  if (!outsideProject) {
    throw new Error(
      'Export directory must be outside the repository.'
    );
  }

  const filename =
    mode === 'public'
      ? 'todd_conner_qa_public.pdf'
      : 'todd_conner_qa_application.pdf';

  return {
    envFile,
    exportFile: path.join(resolvedExport, filename)
  };
}

function getPrivatePhone(envFile) {
  if (mode !== 'private') {
    return null;
  }

  if (!fs.existsSync(envFile)) {
    throw new Error(
      'Private configuration file was not found.'
    );
  }

  const configuration = parseEnv(
    fs.readFileSync(envFile, 'utf8')
  );

  const phone = configuration.RESUME_PHONE;

  if (!phone || !phonePattern.test(phone)) {
    throw new Error(
      'RESUME_PHONE is missing or incorrectly formatted.'
    );
  }

  return phone;
}

async function generateResume() {
  let browser;

  try {
    validateInputs();

    const { envFile, exportFile } =
      getExportConfiguration();

    const phone = getPrivatePhone(envFile);

    console.log('--------------------------------------');
    console.log('RESUME PDF GENERATOR');
    console.log('--------------------------------------');
    console.log(`Mode: ${mode.toUpperCase()}`);
    console.log('Source validation: PASS');

    browser = await chromium.launch({
      headless: true
    });

    const context = await browser.newContext({
      javaScriptEnabled: false,
      offline: true
    });

    const page = await context.newPage();

    await page.goto(pathToFileURL(sourceFile).href, {
      waitUntil: 'load'
    });

    await page.emulateMedia({
      media: 'print'
    });

    const contactSection = page.locator(
      '.contact-links'
    );

    if (await contactSection.count() !== 1) {
      throw new Error(
        'Expected one contact-links section.'
      );
    }

    if (mode === 'private') {
      await contactSection.evaluate(
        (container, privatePhone) => {
          const phoneElement =
            document.createElement('span');

          phoneElement.className =
            'private-resume-phone';

          phoneElement.textContent = privatePhone;

          container.appendChild(phoneElement);
        },
        phone
      );

      console.log('Private contact injection: PASS');
    }

    const displayedContactText =
      await contactSection.innerText();

    if (
      mode === 'private' &&
      !displayedContactText.includes(phone)
    ) {
      throw new Error(
        'Private phone validation failed.'
      );
    }

    const resumeText =
      await page.locator('body').innerText();

    if (
      mode === 'public' &&
      sourcePhonePattern.test(resumeText)
    ) {
      throw new Error(
        'Phone number detected in public resume.'
      );
    }

    const skillDescriptions = page.locator(
      '.skill-purpose'
    );

    if (await skillDescriptions.count() !== 6) {
      throw new Error(
        'Expected six skill descriptions in the HTML.'
      );
    }

    const visibleDescriptions = await page.locator(
      '.skill-purpose:visible'
    ).count();

    if (visibleDescriptions !== 0) {
      throw new Error(
        'Print stylesheet is not hiding skill descriptions.'
      );
    }

    const headingCount = await page.locator(
      'main h2'
    ).count();

    if (headingCount < 5) {
      throw new Error(
        'Required resume sections may be missing.'
      );
    }

    console.log('Print stylesheet validation: PASS');
    console.log('Contact validation: PASS');
    console.log(`Section headings: ${headingCount}`);

    /*
     * Normalize employment bullet markers for PDF extraction.
     * Preserve the original HTML source and website presentation.
     */

    const bulletCount = await page.evaluate(() => {

      const employmentBullets = document.querySelectorAll(
        'article.experience ul > li'
      );

      employmentBullets.forEach((item) => {

        item.style.listStyleType = 'none';
        item.style.paddingLeft = '12pt';
        item.style.textIndent = '-12pt';

        const marker = document.createTextNode('\u2022 ');

        item.prepend(marker);

      });

      return employmentBullets.length;

    });

    if (bulletCount !== 12) {
      throw new Error(
        `Expected 12 employment bullets, found ${bulletCount}.`
      );
    }

    console.log(
      `Employment bullet normalization: PASS (${bulletCount})`
    );

    const pdfBuffer = await page.pdf({
      format: 'Letter',
      printBackground: false,
      preferCSSPageSize: true,
      displayHeaderFooter: false,
      scale: 1,
      tagged: true
    });

    if (
      pdfBuffer.length < 1000 ||
      pdfBuffer.subarray(0, 5).toString() !== '%PDF-'
    ) {
      throw new Error(
        'Generated PDF failed basic file validation.'
      );
    }

    if (fs.existsSync(exportFile)) {
      const existingFile = fs.lstatSync(exportFile);

      if (
        existingFile.isSymbolicLink() ||
        !existingFile.isFile() ||
        existingFile.nlink > 1
      ) {
        throw new Error(
          'Unexpected or linked export file detected.'
        );
      }
    }

    fs.writeFileSync(exportFile, pdfBuffer);

    const fileStats = fs.statSync(exportFile);

    console.log('PDF generation: PASS');
    console.log(
      `File size: ${(fileStats.size / 1024).toFixed(2)} KB`
    );
    console.log(`Output: ${exportFile}`);
    console.log('--------------------------------------');
    console.log('RESULT: SUCCESS');
    console.log('--------------------------------------');

  } catch (error) {
    const safeMessage = String(error.message)
      .replace(/\d{3}[-. ]\d{3}[-. ]\d{4}/g, '[REDACTED]');

    console.error('RESULT: FAILED');
    console.error(safeMessage);

    process.exitCode = 1;

  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

generateResume();