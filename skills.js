// Build a screen-only view from the six original, printable skill lists.
(() => {
  const bar = document.querySelector('.skills-bar');
  if (!bar) return;
  const section = bar.parentElement;
  const source = [...section.querySelectorAll('.skill-group p:not(.skill-purpose)')];
  if (source.length !== 6) return;

  const groups = source.map(p => p.textContent.split('•').map(s => s.trim()));
  const [, automation, api, database, delivery, team] = groups;
  const projects = ['qa-flash-sale-load-test', 'provisioning-workflow', 'api-qa-portfolio', 'myresume'];

  // Each skill belongs to one card. Preview the first three entries.
  const own = ['Manual Testing', 'End-to-End Testing', 'Integration Testing'];
  const risk = ['Regression Testing', 'Functional Testing', 'Defect Management'];
  const byName = names => groups.flat().filter(skill => names.includes(skill));
  const validation = ['Postman', 'REST API Testing', 'SQL'];
  const cards = [
    {
      name: 'Collaborate', area: 'QA Collaboration & Delivery',
      purpose: 'Clarify requirements and share release risks.',
      skills: team.filter(s => !risk.includes(s)),
      project: 0, example: 'Use acceptance results to explain release risks and support a go or no-go decision.'
    },
    {
      name: 'Own', area: 'End-to-End Quality Engineering',
      purpose: 'Own testing from requirements through release.',
      skills: byName(own),
      project: 1, example: 'Trace a provisioning request from the browser through the API to the saved MySQL record.'
    },
    {
      name: 'Prioritize', area: 'Testing Priorities',
      purpose: 'Test high-risk workflows and failure paths first.',
      skills: byName(risk),
      project: 0, example: 'Assess transaction integrity and performance thresholds against 14 acceptance checks.'
    },
    {
      name: 'Validate', area: 'UI, API & Database Testing',
      purpose: 'Compare UI results, API responses and stored data.',
      skills: [...byName(validation), ...[...api, ...database].filter(s => !validation.includes(s))],
      project: 2, example: 'Check status codes and response data across 16 API requests with 74 assertions.'
    },
    {
      name: 'Automate', area: 'Test Automation & Performance',
      purpose: 'Automate repeatable checks and measure performance.',
      skills: automation.filter(s => s !== 'Postman'),
      project: 1, example: 'Run Playwright checks across the UI, API and database in a suite of 10 passing tests.'
    },
    {
      name: 'Continuously Improve', area: 'CI/CD & Version Control',
      purpose: 'Use pipeline failures to improve regression coverage.',
      skills: delivery,
      project: 3, example: 'Check links and PDF downloads with Playwright and generate two resume variants from one source.'
    }
  ];

  // Leave the original view intact if the source changes unexpectedly.
  const mapped = new Set(cards.flatMap(card => card.skills));
  if (groups.flat().some(skill => !mapped.has(skill))) return;

  function make(tag, className, text = '') {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }

  const master = make('button', 'skills-master');
  master.type = 'button';
  const fragment = document.createDocumentFragment();
  const controls = cards.map((card, i) => {
    const article = make('article', 'method-card website-only');
    article.dataset.principle = card.name;
    const heading = make('h3', 'principle', card.name);
    const badge = make('span', 'initial', card.name[0]);
    badge.setAttribute('aria-hidden', 'true');
    heading.prepend(badge);
    const toggle = make('button', 'skill-toggle');
    toggle.type = 'button';
    const preview = make('div', 'skill-preview');
    card.skills.slice(0, 3).forEach(label => preview.append(make('span', '', label)));
    const panel = make('div', 'skill-panel');
    panel.id = 'method-panel-' + i;
    toggle.setAttribute('aria-controls', panel.id);
    const example = make('div', 'skill-example', card.example);
    const project = document.querySelector('#engineering-projects a[href$="/' + projects[card.project] + '"]');
    if (card.project === 3) {
      const link = make('a', '', 'Automated Resume Deployment');
      link.href = 'https://github.com/vivaciousdove/myresume';
      example.append(link);
    } else if (project) {
      const link = make('a', '', project.textContent.trim());
      link.href = project.href;
      example.append(link);
    }
    panel.append(make('p', 'capabilities', card.skills.join(' • ')), example);
    article.append(heading, make('strong', 'area', card.area),
      make('p', 'method-purpose', card.purpose), preview, toggle, panel);
    fragment.append(article);

    function set(open) {
      panel.hidden = !open;
      preview.hidden = open;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? 'Collapse skills' : 'Explore skills';
      toggle.setAttribute('aria-label', toggle.textContent + ' for ' + card.name);
    }
    set(false);
    toggle.addEventListener('click', () => {
      set(panel.hidden);
      refresh();
    });
    return { panel, set };
  });

  // Mixed state always offers Expand all.
  const anyClosed = () => controls.some(c => c.panel.hidden);
  function refresh() {
    master.textContent = anyClosed() ? 'Expand all' : 'Collapse all';
    section.classList.toggle('all-open', !anyClosed());
  }
  master.addEventListener('click', () => {
    const open = anyClosed();
    controls.forEach(c => c.set(open));
    refresh();
  });
  refresh();
  bar.append(master);
  section.append(fragment);
  section.classList.add('interactive-skills');
})();
