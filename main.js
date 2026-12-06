(() => {
  'use strict';

  /* ---------------- Données ---------------- */
  // Contenu géré dans le dashboard (page « CMS ») ; ces valeurs servent de secours si le flux ne répond pas.
  const FEED = 'https://dashboard.cete.studio/api/public.php';
  let PROJECTS = [
    { name: 'Naostage', services: ['Webdesign', 'Développement Webflow'], year: '2026', url: 'https://www.naostage.com/', img: 'assets/naostage.jpg' },
    { name: 'Marsea',   services: ['Développement Webflow'],               year: '2026', url: 'https://www.centremarsea.com/', img: 'assets/marsea.jpg' },
    { name: 'AMCA',     services: ['Branding', 'Webdesign', 'Développement Webflow'], year: '2025', url: 'https://www.amcaparis.com/', img: 'assets/amca.jpg' },
    { name: 'Joakim',   services: ['Branding', 'Webdesign', 'Développement Webflow'], year: '2026', url: 'https://latabledejoakim.fr/', img: 'assets/joakim.jpg' },
  ];
  const AUTOPLAY = 6000;      // passage auto toutes les 6 s
  const SCROLL_LOCK = 950;    // anti-rafale molette / trackpad
  let N = PROJECTS.length;
  const mod = (n) => ((n % N) + N) % N;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const body = document.body;
  const $ = (id) => document.getElementById(id);

  /* ---------------- Utilitaires texte ---------------- */
  // Découpe un texte en lettres masquées (loader / claim)
  function split(el) {
    const txt = el.textContent;
    el.textContent = '';
    el.setAttribute('aria-label', txt);
    const wrap = document.createElement('span');
    wrap.className = 'split';
    wrap.setAttribute('aria-hidden', 'true');
    // un masque par mot (et de vrais espaces entre les mots) : le texte peut passer à la ligne
    let i = 0;
    txt.split(' ').forEach((word, wi) => {
      if (wi) wrap.appendChild(document.createTextNode(' '));
      if (wi === 2 && el.id === 'claim') { const br = document.createElement('br'); br.className = 'br-m'; wrap.appendChild(br); } // « studio de / design digital » sur smartphone
      const w = document.createElement('span');
      w.className = 'w';
      [...word].forEach((c) => {
        const s = document.createElement('span');
        s.className = 'ch';
        s.style.setProperty('--i', i++);
        s.textContent = c;
        w.appendChild(s);
      });
      wrap.appendChild(w);
      i++;
    });
    el.appendChild(wrap);
    return wrap;
  }

  // Hover : chaque lettre monte puis revient par le bas
  function roll(el) {
    const txt = el.textContent.trim();
    el.textContent = '';
    el.setAttribute('aria-label', txt);
    [...txt].forEach((c, i) => {
      const l = document.createElement('span');
      l.className = 'l' + (c === ' ' ? ' sp' : '');
      l.style.setProperty('--i', i);
      l.setAttribute('aria-hidden', 'true');
      const ch = c === ' ' ? ' ' : c;
      l.innerHTML = `<span>${ch}</span><span>${ch}</span>`;
      el.appendChild(l);
    });
  }

  /* ---------------- Slider : images ---------------- */
  const stage = $('stage');
  let slides = [];
  function buildSlides() {
    slides = PROJECTS.map((p) => {
    const s = document.createElement('div');
    s.className = 'slide';
    s.innerHTML = `<div class="drift" style="position:absolute;inset:0"><img src="${p.img}" alt="" decoding="async" loading="eager"></div>`;
    stage.appendChild(s);
    return s;
    });
  }

  /* ---------------- Contenu du CMS (dashboard) ---------------- */
  const escHTML = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '');
  async function loadFeed() {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 2500);
      const res = await fetch(FEED, { signal: ctrl.signal, mode: 'cors', credentials: 'omit' });
      clearTimeout(t);
      if (!res.ok) return;
      const f = await res.json();
      const list = (f.slides || []).filter((x) => x && x.name && safeUrl(x.img)).map((x) => ({
        name: String(x.name), services: Array.isArray(x.services) ? x.services.map(String) : [], year: String(x.year || ''), url: safeUrl(x.url), img: x.img,
      }));
      if (list.length) { PROJECTS = list; N = list.length; }
      const c = f.contact || {};
      if (c.title) $('contactTitle').textContent = c.title;
      if (c.email) { $('contactMailText').textContent = c.email; $('contactMail').dataset.email = c.email; }
      if (c.phone) { $('contactTel').textContent = c.phone; $('contactTelLink').href = 'tel:' + (c.tel || c.phone.replace(/\s/g, '')); }
      $('contactMail').parentElement.hidden = !c.email && c.email !== undefined;
      $('contactTelLink').parentElement.hidden = !c.phone && c.phone !== undefined;
      if (typeof f.copyright === 'string') $('copyright').textContent = f.copyright;
      if (Array.isArray(f.socials)) {
        $('socials').innerHTML = f.socials.filter((x) => x.label && safeUrl(x.url))
          .map((x) => `<a class="up t13 roll" href="${escHTML(x.url)}" target="_blank" rel="noopener">${escHTML(x.label)}</a>`).join('');
      }
    } catch (e) { /* hors ligne ou dashboard indisponible : contenu de secours */ }
  }

  /* ---------------- Slider : liste + bande ---------------- */
  const list = $('list');
  const band = $('band');
  const bandInnerFirst = $('bandInner');
  const rows = new Map(); // index absolu -> élément
  const RANGE = 5;

  // Desktop : 4 projets de part et d'autre de la bande (maquette 1440). Smartphone : 2 de chaque côté (maquette 390).
  const mobile = matchMedia('(max-width: 767px)');
  const rowY = (d) => {
    if (d === 0) return 0;
    if (mobile.matches) return d < 0 ? -35 * -d : 57 + 35 * (d - 1);
    return Math.sign(d) * (45 + 35 * (Math.abs(d) - 1));
  };
  const rowOpacity = (d) => {
    if (d === 0) return 0;
    if (mobile.matches) return Math.abs(d) === 1 ? 0.8 : Math.abs(d) === 2 ? 0.4 : 0;
    return Math.max(0, 1 - Math.abs(d) * 0.2);
  };

  function placeRow(el, d) {
    el.style.transform = `translate3d(0, ${rowY(d)}px, 0)`;
    el.style.opacity = rowOpacity(d);
  }

  function renderList(cur, dir) {
    for (let abs = cur - RANGE; abs <= cur + RANGE; abs++) {
      if (!rows.has(abs)) {
        const el = document.createElement('div');
        el.className = 'row no-anim';
        el.textContent = PROJECTS[mod(abs)].name;
        el.dataset.abs = abs;
        // les nouvelles lignes naissent un cran plus loin, invisibles
        placeRow(el, abs - cur + (dir || 0));
        el.style.opacity = 0;
        list.appendChild(el);
        rows.set(abs, el);
        el.getBoundingClientRect();
        el.classList.remove('no-anim');
      }
    }
    rows.forEach((el, abs) => {
      const d = abs - cur;
      placeRow(el, d);
      if (Math.abs(d) > RANGE) {
        rows.delete(abs);
        setTimeout(() => el.remove(), 950);
      }
    });
  }

  list.addEventListener('click', (e) => {
    const row = e.target.closest('.row');
    if (!row) return;
    go(parseInt(row.dataset.abs, 10) - current, true);
  });

  function bandHTML(p) {
    const services = p.services
      .map((s, i) => (i ? '<span class="dot"></span>' : '') + `<span>${s}</span>`)
      .join('');
    return `<span class="band-cols up">
      <span class="band-name"><span class="roll">${escHTML(p.name)}</span></span>
      <span class="band-services">${services}</span>
      <span class="band-year">${p.year}</span>
    </span>`;
  }

  let bandInner = bandInnerFirst;
  function setBand(p, dir, instant) {
    band.href = p.url;
    band.setAttribute('aria-label', `${p.name} — voir le site (nouvel onglet)`);
    if (instant) { bandInner.innerHTML = bandHTML(p); bandInner.querySelectorAll('.roll').forEach(roll); return; }
    const next = document.createElement('span');
    next.className = 'band-inner ' + (dir >= 0 ? 'enter' : 'exit');
    next.innerHTML = bandHTML(p);
    next.querySelectorAll('.roll').forEach(roll);
    band.insertBefore(next, band.firstChild);
    const old = bandInner;
    next.getBoundingClientRect();
    next.classList.remove('enter', 'exit');
    old.classList.add(dir >= 0 ? 'exit' : 'enter');
    setTimeout(() => old.remove(), 850);
    bandInner = next;
  }

  /* ---------------- Slider : logique ---------------- */
  let current = 0;        // index absolu (boucle infinie)
  let busy = false;
  let timer = null;
  let started = false;
  let frozen = false;

  const FADE = 1400;
  function showSlide(idx, first) {
    const s = slides[mod(idx)];
    slides.forEach((x) => {
      if (x === s) return;
      clearTimeout(x._t);
      if (x.classList.contains('is-active')) {
        // la sortante reste visible sous l'entrante (son mouvement continue), puis disparaît sans transition
        x.classList.remove('is-active', 'is-instant');
        x.classList.add('is-leaving');
        x._t = setTimeout(() => x.classList.remove('is-leaving'), FADE + 100);
      } else {
        x.classList.remove('is-leaving');
      }
    });
    clearTimeout(s._t);
    s.classList.remove('is-leaving', 'is-active');
    s.classList.toggle('is-instant', !!first);
    void s.offsetWidth; // relance le fondu et le mouvement
    s.classList.add('is-active');
  }

  function go(step, user) {
    if (!started || frozen || busy || step === 0) return;
    busy = true;
    const dir = Math.sign(step);
    current += step;
    showSlide(current);
    renderList(current, dir);
    setBand(PROJECTS[mod(current)], dir);
    setTimeout(() => { busy = false; }, 850);
    if (user) restartAuto();
  }

  function restartAuto() {
    clearInterval(timer);
    if (frozen) return;
    timer = setInterval(() => go(1), AUTOPLAY);
  }

  // Molette / trackpad
  // Verrou fixe (non prolongé) + détection d'un nouveau geste : l'inertie du trackpad
  // décroît, un nouveau geste repart à la hausse ou arrive après une pause.
  let lockUntil = 0, lastT = 0, lastAbs = 0;
  window.addEventListener('wheel', (e) => {
    e.preventDefault();
    const now = performance.now();
    const abs = Math.abs(e.deltaY);
    const fresh = now - lastT > 160 || abs > lastAbs + 6;
    lastT = now; lastAbs = abs;
    if (abs < 4 || now < lockUntil || !fresh) return;
    lockUntil = now + SCROLL_LOCK;
    go(e.deltaY > 0 ? 1 : -1, true);
  }, { passive: false });

  // Tactile
  let ty = null;
  window.addEventListener('touchstart', (e) => { ty = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchend', (e) => {
    if (ty === null) return;
    const dy = ty - e.changedTouches[0].clientY;
    if (Math.abs(dy) > 40) go(dy > 0 ? 1 : -1, true);
    ty = null;
  });

  // Clavier
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeContact();
    if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(1, true); }
    if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1, true); }
  });

  // Pause quand l'onglet est caché
  document.addEventListener('visibilitychange', () => {
    if (!started) return;
    if (document.hidden) clearInterval(timer); else restartAuto();
  });

  /* ---------------- Contact ---------------- */
  const panel = $('contactPanel');
  const openBtn = $('openContact');

  function openContact() {
    if (closeTimer) { // réouverture pendant la fermeture
      clearTimeout(closeTimer); closeTimer = null;
      body.classList.remove('is-closing');
      body.classList.add('is-contact');
      panel.setAttribute('aria-hidden', 'false');
      return;
    }
    if (!started || frozen) return;
    frozen = true;
    clearInterval(timer);
    stage.classList.add('is-frozen');
    body.classList.add('is-contact');
    panel.setAttribute('aria-hidden', 'false');
    updateCursorMode();
  }
  // Fermeture : le bloc noir remonte (1 s), puis seulement les infos du slider réapparaissent
  const PANEL_OUT = 1000;
  let closeTimer = null;
  function closeContact() {
    if (!frozen || closeTimer) return;
    body.classList.remove('is-contact');
    body.classList.add('is-closing');
    panel.setAttribute('aria-hidden', 'true');
    cursor.classList.remove('is-close');
    closeTimer = setTimeout(() => {
      closeTimer = null;
      frozen = false;
      stage.classList.remove('is-frozen');
      body.classList.remove('is-closing');
      restartAuto();
      updateCursorMode();
    }, PANEL_OUT);
  }
  openBtn.addEventListener('click', (e) => { e.stopPropagation(); openContact(); });
  $('closeContact').addEventListener('click', (e) => { e.stopPropagation(); closeContact(); });

  /* ---------------- Copie de l'e-mail ---------------- */
  // Le texte change lettre par lettre : « Adresse mail copiée », puis l'adresse revient.
  function swapText(el, from, to) {
    const line = (t) => `<span class="sw-line">${[...t].map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : escHTML(c)}</span>`).join('')}</span>`;
    el.innerHTML = `<span class="swap" aria-hidden="true">${line(from)}${line(to)}</span>`;
    const sw = el.firstChild;
    sw.getBoundingClientRect();
    requestAnimationFrame(() => sw.classList.add('go'));
  }
  const mailBtn = $('contactMail');
  const mailText = $('contactMailText');
  const COPIED = 'Adresse mail copiée';
  let copyTimers = [];
  mailBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const email = mailBtn.dataset.email;
    try {
      await navigator.clipboard.writeText(email);
    } catch (err) {
      location.href = 'mailto:' + email; // presse-papiers indisponible : ouverture de la messagerie
      return;
    }
    $('copyStatus').textContent = COPIED;
    copyTimers.forEach(clearTimeout);
    swapText(mailText, email, COPIED);
    copyTimers = [
      setTimeout(() => swapText(mailText, COPIED, email), 1800),
      // retour à l'état normal (effet de survol lettre par lettre)
      setTimeout(() => { mailText.textContent = email; roll(mailText); $('copyStatus').textContent = ''; }, 2700),
    ];
  });
  document.addEventListener('click', (e) => {
    if (frozen && !panel.contains(e.target)) closeContact();
  });

  /* ---------------- Curseur ---------------- */
  const cursor = $('cursor');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my;
  let lastTarget = null;

  function updateCursorMode() {
    const outside = frozen && !closeTimer && lastTarget && !panel.contains(lastTarget);
    cursor.classList.toggle('is-close', !!outside);
    // grossit sur les liens et boutons
    const onLink = !outside && lastTarget && lastTarget.closest && lastTarget.closest('a, button');
    cursor.classList.toggle('is-link', !!onLink);
  }

  if (fine) {
    body.classList.add('has-cursor');
    window.addEventListener('mousemove', (e) => {
      mx = e.clientX; my = e.clientY;
      lastTarget = e.target;
      cursor.classList.add('on');
      updateCursorMode();
    });
    document.addEventListener('mouseleave', () => cursor.classList.remove('on'));
    (function loop() {
      cx += (mx - cx) * 0.35;
      cy += (my - cy) * 0.35;
      cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      requestAnimationFrame(loop);
    })();
  }

  /* ---------------- Loader ---------------- */
  const logo = $('logo');
  const claimSmallEl = $('claimSmall');
  const claimEl = $('claim');
  const claimSmall = split(claimSmallEl);
  const claim = split(claimEl);
  const logoSplit = (() => {
    // masque pour l'apparition du logo (montée depuis le bas)
    const svg = logo.querySelector('svg');
    const m = document.createElement('span');
    m.className = 'split logo-mask';
    const inner = document.createElement('span');
    inner.className = 'ch';
    inner.style.setProperty('--i', 0);
    inner.style.display = 'block';
    inner.style.transitionDuration = '1s';
    inner.appendChild(svg);
    m.appendChild(inner);
    logo.appendChild(m);
    return m;
  })();

  const setLogoX = (x, dur) => {
    logo.style.transition = dur ? `transform ${dur}ms var(--ease-io), color .6s var(--ease-io)` : 'none';
    logo.style.transform = `translate3d(${x}px, 0, 0)`;
  };

  function layoutLoader() {
    const vw = innerWidth;
    if (mobile.matches) { // smartphone : le logo reste centré puis rejoint la gauche, le petit claim est centré dessous
      const c = vw / 2 - 27.5 - 20;
      return { center: c, group: c, claimLeft: (vw - claimSmallEl.offsetWidth) / 2 };
    }
    const pad = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pad')) || 40;
    const groupW = Math.min(626, vw - 2 * pad);
    const groupL = (vw - groupW) / 2;
    return {
      center: vw / 2 - 27.5 - pad,            // étape 1 : logo centré
      group: groupL + Math.min(55, groupW * 0.09) - pad, // étape 2 : logo dans le groupe
      claimLeft: groupL + groupW - claimSmallEl.offsetWidth,
    };
  }

  async function intro() {
    // préchargement de la 1re image
    await loadFeed();
    document.querySelectorAll('.roll').forEach(roll);
    buildSlides();
    const first = new Image();
    first.src = PROJECTS[0].img;
    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    await Promise.race([Promise.all([fontsReady, first.decode().catch(() => {})]), wait(2500)]);

    // rendu initial du slider (caché sous le fond du loader)
    showSlide(0, true);
    renderList(0, 0);
    setBand(PROJECTS[0], 1, true);

    if (reduced) {
      body.classList.add('is-dark', 'is-revealed');
      claim.classList.add('in');
      claimSmallEl.remove();
      start();
      return;
    }

    let L = layoutLoader();
    setLogoX(L.center, 0);
    claimSmallEl.style.left = L.claimLeft + 'px';

    // Étape 1 — "cete" apparaît au centre
    await wait(250);
    logoSplit.classList.add('in');
    await wait(1000);

    // Étape 2 — le logo glisse, le claim se révèle lettre à lettre
    L = layoutLoader();
    setLogoX(L.group, 1000);
    await wait(450);
    claimSmall.classList.add('in');
    await wait(1250);

    // Étape 3 — passage au fond noir
    body.classList.add('is-dark');
    await wait(900);

    // Étape 4 — le petit claim sort par le haut, le logo rejoint sa place, le grand claim entre
    claimSmall.classList.remove('in');
    claimSmall.classList.add('out');
    setLogoX(0, 1100);
    await wait(950); // grand titre décalé de 0,6 s
    claim.classList.add('in');
    await wait(1000);

    // Étape 5 — fondu du fond noir vers le slider
    body.classList.add('is-revealed');
    showSlide(0, true); // relance le mouvement de la 1re image (le fond noir fait le fondu)
    slides.forEach((x) => x.querySelector('img').decode?.().catch(() => {})); // images prêtes avant le 1er fondu
    setTimeout(() => claimSmallEl.remove(), 1000);
    await wait(900);
    logo.style.transition = '';
    logo.style.transform = '';
    start();
  }

  function start() {
    started = true;
    body.classList.remove('is-loading');
    restartAuto();
  }

  window.addEventListener('resize', () => {
    if (!started && !reduced) {
      const L = layoutLoader();
      claimSmallEl.style.left = L.claimLeft + 'px';
    }
  });

  intro();
})();
