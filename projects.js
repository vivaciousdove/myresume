// Enhance the three printable articles only when the Skills controls are ready.
(() => {
  const section = document.querySelector('#engineering-projects');
  if (!section) return;
  const skills = new Map([...document.querySelectorAll('.method-card')].map(card => [
    card.dataset.principle, card
  ]));
  const projects = [
    {
      slug: 'provisioning-workflow', category: 'End-to-end automation',
      principles: ['Own', 'Validate'], tags: ['Playwright', 'FastAPI', 'MySQL'],
      summary: 'Built an end-to-end automation framework to verify that provisioning requests are submitted, processed and stored correctly across the UI, API and database.',
      result: '10 of 10 automated tests passed',
      details: 'Automated browser workflows, validated REST API responses and verified MySQL data persistence. Integrated GitHub Actions and Allure reporting to support repeatable testing and failure investigation.'
    },
    {
      slug: 'api-qa-portfolio', category: 'API regression',
      principles: ['Collaborate', 'Automate'], tags: ['Postman', 'Newman', 'GitHub Actions'],
      summary: 'Built an automated REST API regression suite covering positive and negative scenarios, JSON schema validation and error handling.',
      result: '16 requests · 74 assertions · 0 failures',
      details: 'Integrated Newman with GitHub Actions to execute repeatable regression tests and generate JSON and JUnit reports that support shared troubleshooting, defect investigation and release decisions.'
    },
    {
      slug: 'qa-flash-sale-load-test', category: 'Performance & release risk',
      principles: ['Prioritize', 'Continuously Improve'], tags: ['Performance Testing', 'Risk Analysis', 'Release Readiness'],
      summary: 'Developed a browser-based QA decision-support tool that translates performance metrics and transaction integrity findings into business risk classifications and release recommendations.',
      result: '14 of 14 acceptance checks passed',
      details: 'Evaluated response times, checkout failures and payment integrity against acceptance criteria to prioritize business-critical risks, communicate potential customer and revenue impacts, and guide corrective action and retesting.'
    }
  ];
  function make(tag, cls, text = '') {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    return node;
  }
  const articles = [...section.querySelectorAll('.project-item')];
  if (articles.length !== projects.length || projects.some((p, i) =>
    !articles[i].querySelector('h3 a[href$="/' + p.slug + '"]') ||
    p.principles.some(name => !skills.has(name)))) return;

  projects.forEach((p, i) => {
    const article = articles[i];
    const title = article.querySelector('h3 a');
    const head = make('div', 'project-head website-only');
    head.append(make('strong', 'category', p.category));
    const pair = make('div', 'pair');
    p.principles.forEach(name => {
      const button = make('button', 'phase');
      button.type = 'button';
      button.setAttribute('aria-label', 'Explore ' + name + ' skills');
      const badge = make('span', 'initial', name[0]);
      badge.setAttribute('aria-hidden', 'true');
      button.append(badge, name);
      button.addEventListener('click', () => {
        const card = skills.get(name);
        const toggle = card.querySelector('.skill-toggle');
        if (toggle.getAttribute('aria-expanded') !== 'true') toggle.click();
        toggle.focus({ preventScroll: true });
        card.scrollIntoView({ block: 'center' });
      });
      pair.append(button);
    });
    head.append(pair);
    article.prepend(head);
    const body = make('div', 'project-body website-only');
    const tags = make('div', 'skill-preview');
    p.tags.forEach(tag => tags.append(make('span', '', tag)));
    const details = make('details', 'test-details');
    details.append(make('summary', '', 'Test details'), make('p', '', p.details));
    const link = title.cloneNode(false);
    link.textContent = 'View on GitHub';
    link.setAttribute('aria-label', 'View ' + title.textContent.trim() + ' on GitHub');
    const actions = make('div', 'project-actions');
    actions.append(details, link);
    body.append(make('p', '', p.summary), tags, make('strong', 'outcome', '✓ ' + p.result), actions);
    article.append(body);
  });
  section.classList.add('project-grid');
})();
