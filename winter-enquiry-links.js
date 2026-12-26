// Set this to the standalone enquiry intake deployment after its staging acceptance.
// The existing direct contact links work while this is blank or unavailable.
(() => {
  const intake = '';
  const tags = new Set(['maps','search','whatsapp','instagram','facebook','poster','partner','referral','poster-a3','poster-a4','brochure','standee']);
  const params = new URLSearchParams(location.search);
  const incoming = (params.get('src') || params.get('utm_source') || '').toLowerCase();
  const tag = tags.has(incoming) ? incoming : '';
  if (/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(intake)) {
    const destination = new URL(intake);
    if (tag) destination.searchParams.set('src',tag);
    document.querySelectorAll('[data-winter-enquiry]').forEach(link => {
      link.href = destination.href;
      link.textContent = 'Ask a question or request a call';
      link.referrerPolicy = 'no-referrer';
    });
  }
  if (!tag) return;
  const material = {'poster-a3':'A3 poster','poster-a4':'A4 poster',brochure:'Folded brochure',standee:'Standee'}[tag];
  if (material) {
    document.querySelectorAll('a.whatsapp-link, a[data-winter-enquiry]').forEach(link => {
      const url = new URL(link.href, location.href);
      if (url.origin === 'https://wa.me' && url.pathname === '/917797898999') {
        const question = url.searchParams.get('text') || 'Hello Ascend, I have a winter course question.';
        url.searchParams.set('text', question + '\nCourse link: ' + material + '.');
        link.href = url.href;
      }
    });
  }
  const routes = new Set(['/', '/index.html','/about.html','/courses.html','/regular-tuition.html','/winter-crash-course-2026-27.html','/winter-crash-course-registration.html']);
  document.querySelectorAll('a[href]').forEach(link => {
    const url = new URL(link.href, location.href);
    if (url.origin === location.origin && routes.has(url.pathname) && !link.getAttribute('href').startsWith('#')) {
      url.searchParams.set('src',tag);
      link.href = url.href;
    }
  });
})();
