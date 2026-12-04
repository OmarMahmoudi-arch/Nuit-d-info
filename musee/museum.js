// Musée : salles et œuvres. L'aile 2036–2046 dépend de la progression du Cyber Escape.
// `guide` = commentaire de MNÉMO pendant la visite guidée.
const ROOMS = [
  { title: 'Salle 2006–2016 · Le monde dans la poche', items: [
    { year: 2007, icon: '📱', name: "Le smartphone tactile grand public", text: "Internet tient désormais dans une main. Les dîners de famille ne s'en remettront jamais.",
      guide: "Notre première salle. En 2007, Internet entre dans les poches. En 2046, on en rit encore : vous regardiez vraiment vos pieds en marchant ?" },
    { year: 2012, icon: '🧬', name: 'CRISPR-Cas9', text: "Des « ciseaux » génétiques précis, ouvrant la voie à de nouvelles thérapies.",
      guide: "CRISPR : couper et corriger l'ADN avec précision. Deux chercheuses ont reçu le prix Nobel de chimie 2020 pour cela. Une révolution née dans un labo, pas dans un film." },
    { year: 2015, icon: '🌍', name: "L'Accord de Paris", text: "195 délégations s'engagent à limiter le réchauffement climatique.",
      guide: "L'Accord de Paris. Pas une invention, une promesse. Et c'est souvent par une promesse que commencent les inventions." },
  ]},
  { title: 'Salle 2016–2026 · Voir plus loin', items: [
    { year: 2019, icon: '🕳️', name: 'La première image d\'un trou noir', text: "Un réseau mondial de radiotélescopes photographie l'ombre de M87*.",
      guide: "Un télescope grand comme la Terre, fait de huit observatoires synchronisés. Résultat : un beignet orange flou. Le beignet le plus célèbre de l'histoire." },
    { year: 2020, icon: '💉', name: 'Les vaccins à ARN messager', text: "Conçus en quelques jours, déployés en quelques mois.",
      guide: "Des décennies de recherche discrète, puis tout s'accélère en 2020. Morale : la science qui paraît inutile aujourd'hui sauve des vies demain." },
    { year: 2022, icon: '🔭', name: 'Les premières images de James Webb', text: "Des galaxies vieilles de 13 milliards d'années, en haute définition.",
      guide: "James Webb voit dans l'infrarouge la lumière des premières galaxies. Approchez-vous : chaque petit point est une galaxie entière." },
  ]},
  { title: 'Salle 2026–2036 · Les années réparation', items: [
    { year: 2029, icon: '🌊', name: "Le filet à plastique autonome", text: "Des drones marins solaires récoltent le plastique océanique et le recyclent à bord.",
      guide: "Nous entrons dans le futur, celui que j'ai vu. Les océans commencent à guérir. Les dauphins ont envoyé une carte de remerciement. (Je simplifie.)" },
    { year: 2031, icon: '☀️', name: 'Le réseau solaire partagé du Sahel', text: "Chaque toit produit, chaque quartier échange. La facture la plus basse du monde.",
      guide: "Le soleil du Sahel, partagé de toit en toit. Le Sahara est passé du statut de désert à celui de centrale électrique." },
    { year: 2034, icon: '👶', name: 'Le traducteur de pleurs de bébé', text: "Précision : 97 %. Les 3 % restants signifient toujours « non ». (fictif)",
      guide: "Mon œuvre préférée. 97 % de précision. Les ingénieurs travaillent encore sur les 3 % restants. Les parents, eux, ont abandonné." },
  ]},
];

// Aile 2036–2046 : une œuvre restaurée par énigme résolue.
const WING_2046 = [
  { year: 2039, icon: '🔐', name: "L'Internet de confiance", text: "Zero Trust partout : plus aucun mot de passe volé depuis 7 ans. Les hackers se sont reconvertis en pâtissiers.",
    guide: "L'Internet de confiance : on ne fait plus confiance à rien par défaut, et c'est justement pour cela que tout est sûr. Vous l'avez prouvé avec ce badge falsifiable." },
  { year: 2042, icon: '⚛️', name: 'AURORE, la fusion à Nouakchott', text: "La première centrale à fusion d'Afrique de l'Ouest alimente toute la région, jour et nuit.",
    guide: "AURORE : un petit soleil en bouteille, à Nouakchott. Merci de l'avoir déchiffrée. Sans vous, il faisait très noir ici." },
  { year: 2043, icon: '✉️', name: 'Le courriel infalsifiable', text: "Chaque message porte une signature vérifiable par tous. L'hameçonnage n'est plus qu'un loisir de pêcheurs.",
    guide: "2043 : un courriel qui ment ne s'ouvre plus. Vous l'avez démasqué à la main, avec une URL lue à l'envers. Respect." },
  { year: 2045, icon: '🛡️', name: 'Le Bouclier civique', text: "Les villes partagent en open source chaque attaque détectée : une intrusion vue à Lyon est bloquée à Dakar une minute plus tard.",
    guide: "Le Bouclier civique : des journaux lus par tout le monde, pour tout le monde. Vous avez fait pareil avec un simple grep." },
  { year: 2046, icon: '🧠', name: 'La Capsule Mémoire', text: "Une archive de l'Humanité que rien ne peut effacer. Même pas Oubli.exe.",
    guide: "La Capsule Mémoire. Tout ce que l'Humanité a réussi, gardé à l'abri de l'oubli. C'est un peu ce musée, au fond." },
];

let solved = WING_2046.map(() => false); // une œuvre de l'aile par niveau du Cyber Escape
function esc(s) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }

// Chaque salle est présentée comme une archive dans le style visuel de son époque.
const ERA_LABELS = ['Archive · verre et reflets, façon 2007', 'Archive · design plat, façon 2016', 'Archive · solarpunk, façon 2031', 'Archive · hologramme, façon 2046'];

function card(it, corrupted) {
  if (corrupted) return `<li class="exhibit corrupted" id="ex-${it.year}" aria-label="Œuvre corrompue">
      <span class="ex-icon" aria-hidden="true">▓</span>
      <div class="plaque"><p class="ex-year">20██</p><h4 class="glitch" data-text="DONNÉES CORROMPUES">DONNÉES CORROMPUES</h4></div>
      <p>Cette œuvre a été chiffrée par Oubli.exe. <button class="linkish" type="button" data-go-escape>Restaurer depuis l'ordinateur du musée 3D →</button></p></li>`;
  return `<li class="exhibit" id="ex-${it.year}"><span class="ex-icon" aria-hidden="true">${it.icon}</span>
      <div class="plaque"><p class="ex-year">${it.year}</p><h4>${esc(it.name)}</h4></div><p>${esc(it.text)}</p></li>`;
}

// ---------- le registre : un livre 3D, une salle par page ----------
// Feuillet 0 = couverture (verso : sommaire) ; feuillets 1..4 = salles (verso : planche annonçant la salle suivante).
const ROOM_INTROS = [
  "La décennie où le monde est entré dans nos poches, et où la science a appris à réécrire le vivant.",
  "Des télescopes et des vaccins : l'Humanité apprend à regarder plus loin et à agir plus vite.",
  "Le futur que nous avons vu commence ici : réparer les océans, partager le soleil.",
  "La dernière salle. Celle qu'Oubli.exe a voulu effacer.",
];
const ROMAN = ['I', 'II', 'III', 'IV'];
let page = 0; // feuillet affiché sur la page de droite
const roomTitle = i => i < 3 ? ROOMS[i].title : `Salle 2036–2046 · ${solved.every(Boolean) ? 'Le futur que nous avons vu' : 'Accès perturbé'}`;
const roomYear = i => roomTitle(i).match(/\d{4}/)[0];
const LEAVES = ROOMS.length + 2;

function plate(i) { // verso : planche gravée annonçant la salle i
  const [a, b] = roomTitle(i).match(/\d{4}/g);
  return `<div class="plate"><p class="eyebrow">Planche ${ROMAN[i]}</p>
    <svg class="plate-orn" viewBox="0 0 120 20" aria-hidden="true"><path d="M0 10 H45 M75 10 H120"/><circle cx="60" cy="10" r="6"/><circle cx="60" cy="10" r="2"/></svg>
    <p class="plate-years">${a}<span>—</span>${b}</p>
    <p class="plate-title">${esc(roomTitle(i).split('·')[1].trim())}</p>
    <p class="plate-intro">${ROOM_INTROS[i]}</p>
    <svg class="plate-orn" viewBox="0 0 120 20" aria-hidden="true"><path d="M0 10 H45 M75 10 H120"/><circle cx="60" cy="10" r="6"/></svg></div>`;
}

function leaf(i) {
  const done = solved.every(Boolean);
  let front, back, cls = '';
  if (i === 0) {
    cls = 'cover-face';
    front = `<div class="cover"><p class="cover-tome">Tome unique · retrouvé en 2046</p>
      <h3>Registre des Réussites<br>de l'Humanité</h3>
      <svg class="plate-orn" viewBox="0 0 120 20" aria-hidden="true"><path d="M0 10 H45 M75 10 H120"/><circle cx="60" cy="10" r="6"/><circle cx="60" cy="10" r="2"/></svg>
      <p class="cover-years">MMVI — MMXLVI</p>
      <button class="btn primary" data-book="next">Ouvrir le registre</button></div>`;
    back = `<div class="toc"><h3>Sommaire</h3><ol>${[0, 1, 2, 3].map(r => `<li><button data-book-page="${r + 1}"><span>${esc(roomTitle(r))}</span><i></i><b>p. ${r + 1}</b></button></li>`).join('')}</ol>
      <p class="small">Tournez les pages avec les flèches, le doigt ou les onglets.</p></div>`;
  } else {
    const r = i - 1, items = r < 3 ? ROOMS[r].items.map(it => card(it)) : WING_2046.map((it, k) => card(it, !solved[k]));
    cls = `room era-${r}` + (r === 3 ? ` wing ${done ? 'restored future' : ''}` : '');
    front = `<h3>${esc(roomTitle(r))}</h3><p class="era-label">${ERA_LABELS[r]}</p><ul class="exhibits">${items.join('')}</ul>`;
    back = r < 3 ? plate(r + 1) : `<div class="plate"><p class="plate-title">Fin du registre</p><p class="plate-intro">La suite s'écrit sur l'ordinateur du musée 3D.</p></div>`;
  }
  return `<div class="leaf" data-i="${i}">
    <section class="pg front ${cls}" aria-label="Page ${i}">${front}<p class="folio">— ${i} —</p></section>
    <div class="pg back">${back}</div></div>`;
}

function renderMuseum() {
  const done = solved.every(Boolean);
  const tabs = ['Couverture', ...[0, 1, 2, 3].map(roomYear)];
  document.getElementById('rooms').innerHTML = `
    <nav class="book-tabs" aria-label="Pages du registre">${tabs.map((t, i) => `<button data-book-page="${i}">${t}</button>`).join('')}</nav>
    <div class="book" id="book"><div class="board" aria-hidden="true"></div>${Array.from({ length: LEAVES }, (_, i) => leaf(i)).join('')}</div>
    <div class="book-controls"><button class="btn" data-book="prev">← Page précédente</button>
      <p id="book-page" aria-live="polite"></p><button class="btn" data-book="next">Page suivante →</button></div>`;
  const alert = document.getElementById('hero-alert');
  if (done) alert.innerHTML = '✅ L\'aile <strong>2036–2046</strong> est restaurée. Merci, conservateur·rice !';
  setPage(page, false); fitBook();
  tour.spotlight();
}

function setPage(p, announce = true) {
  p = Math.max(0, Math.min(LEAVES - 1, p));
  const book = document.getElementById('book');
  book.querySelectorAll('.leaf').forEach((l, i) => {
    const was = l.classList.contains('flipped'), now = i < p;
    l.classList.toggle('flipped', now);
    l.style.zIndex = now ? i + 1 : LEAVES - i + 1;
    if (was !== now) { // le feuillet qui tourne passe au-dessus de tout le temps de l'animation
      l.style.zIndex = 50 + i; l.style.transitionDelay = Math.abs(i - page) * 90 + 'ms';
      clearTimeout(l._t); l._t = setTimeout(() => { l.style.zIndex = now ? i + 1 : LEAVES - i + 1; l.style.transitionDelay = ''; }, 1400);
    }
    l.querySelector('.front').inert = i !== p;
    l.querySelector('.back').inert = i !== p - 1;
  });
  page = p;
  book.classList.toggle('closed', p === 0);
  document.querySelectorAll('.book-tabs button').forEach((b, i) => b.setAttribute('aria-current', i === p ? 'page' : 'false'));
  document.querySelector('[data-book=prev]').disabled = p === 0;
  document.querySelectorAll('.book-controls [data-book=next]').forEach(b => { b.disabled = p === LEAVES - 1; });
  const label = p === 0 ? 'Couverture' : roomTitle(p - 1);
  document.getElementById('book-page').textContent = announce ? `Page ${p} sur ${LEAVES - 1} · ${label}` : '';
  const year = p === 0 ? '2006' : roomYear(p - 1);
  document.getElementById('salles').dataset.year = year;
  if (announce) document.getElementById('era-year').textContent = year;
}

function fitBook() { // le livre prend la hauteur de sa page la plus longue
  const book = document.getElementById('book'); if (!book) return;
  book.style.height = '';
  book.style.height = Math.max(...[...book.querySelectorAll(".pg")].map(f => f.scrollHeight)) + 'px';
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-book], [data-book-page]'); if (!b) return;
  if (b.dataset.bookPage !== undefined) {
    setPage(+b.dataset.bookPage);
    if (!b.closest('#book, .book-tabs')) document.getElementById('salles').scrollIntoView();
  } else setPage(page + (b.dataset.book === 'next' ? 1 : -1));
});
document.addEventListener('keydown', e => {
  if (document.body.classList.contains('touring') || !e.target.closest?.('#rooms')) return;
  if (e.key === 'ArrowRight') setPage(page + 1);
  if (e.key === 'ArrowLeft') setPage(page - 1);
});
// Glisser horizontalement sur le livre pour tourner la page (mobile).
let swipeX = null;
document.addEventListener('pointerdown', e => { swipeX = e.target.closest?.('#book') ? e.clientX : null; });
document.addEventListener('pointerup', e => {
  if (swipeX === null) return;
  const dx = e.clientX - swipeX; swipeX = null;
  if (Math.abs(dx) > 60) setPage(page + (dx < 0 ? 1 : -1));
});
addEventListener('resize', fitBook);
document.fonts?.ready.then(fitBook);

// ---------- visite guidée ----------
const tour = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let step = -1, opener = null;
  const steps = () => [
    { say: "Bienvenue au Musée des Réussites ! Je suis MNÉMO, votre guide venu de 2046. Cette visite dure deux minutes. Flèches ← → pour avancer, Échap pour quitter." },
    ...ROOMS.flatMap(r => r.items.map(it => ({ room: r.title, it, say: it.guide }))),
    ...WING_2046.map((it, i) => ({ room: 'Salle 2036–2046', it, wing: i,
      say: solved[i] ? it.guide : "Ici… je ne me souviens plus. Oubli.exe a effacé cette œuvre de ma mémoire. Vous pouvez m'aider à la restaurer ?" })),
    { say: solved.every(Boolean)
      ? "Fin de la visite. Vous avez vu l'avenir, et vous l'avez même réparé. À vous de le construire maintenant."
      : "Fin de la visite… enfin, de ce dont je me souviens. L'aile 2046 attend toujours quelqu'un pour la restaurer.", end: true },
  ];

  const el = document.createElement('div');
  el.className = 'tour'; el.id = 'tour'; el.hidden = true;
  el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Visite guidée avec MNÉMO');
  el.classList.add('future');
  el.innerHTML = `<div class="mnemo" aria-hidden="true"><div class="eye"></div></div>
    <div class="tour-body"><div class="ticket" aria-hidden="true"><span>Billet · Visiteur n°0046 · Admis 1</span><span class="punches" id="punches"></span></div>
      <p class="tour-room" id="tour-room"></p><p class="tour-text" id="tour-text" aria-live="polite"></p>
      <div class="tour-actions"><button class="btn ghost" data-tour="prev">← Précédent</button>
        <button class="btn primary" data-tour="next">Suivant →</button>
        <button class="btn" type="button" data-tour="escape" data-go-escape hidden>Restaurer dans le musée 3D</button>
        <button class="btn ghost" data-tour="quit" aria-label="Quitter la visite">✕</button></div></div>`;
  document.body.append(el);

  function spotlight() {
    document.querySelectorAll('.spotlight').forEach(e => e.classList.remove('spotlight'));
    const s = steps()[step];
    const target = s?.it && document.getElementById('ex-' + s.it.year);
    target?.classList.add('spotlight');
    return target;
  }
  function show(i) {
    const all = steps();
    step = Math.max(0, Math.min(all.length - 1, i));
    const s = all[step];
    el.querySelector('#tour-room').textContent = `${step + 1}/${all.length}` + (s.room ? ' · ' + s.room : '');
    el.querySelector('#tour-text').textContent = s.say;
    el.querySelector('#punches').innerHTML = all.map((_, j) => `<i class="${j <= step ? 'on' : ''}"></i>`).join('');
    el.querySelector('[data-tour=prev]').disabled = step === 0;
    el.querySelector('[data-tour=next]').textContent = s.end ? 'Terminer' : 'Suivant →';
    el.querySelector('[data-tour=escape]').hidden = !(s.wing !== undefined && !solved[s.wing]) && !(s.end && !solved.every(Boolean));
    const target = spotlight();
    if (target) setPage(+target.closest('.leaf').dataset.i); // ouvre le registre à la bonne page
    (target || document.getElementById(step === 0 ? 'salles' : 'rooms'))
      .scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }
  function start(from) {
    opener = from || document.activeElement;
    el.hidden = false; document.body.classList.add('touring');
    show(0); el.querySelector('[data-tour=next]').focus();
  }
  function quit() {
    el.hidden = true; document.body.classList.remove('touring'); step = -1; spotlight();
    opener?.focus?.();
  }

  el.addEventListener('click', e => {
    const a = e.target.closest('[data-tour]')?.dataset.tour;
    if (a === 'prev') show(step - 1);
    if (a === 'next') steps()[step].end ? quit() : show(step + 1);
    if (a === 'quit') quit();
    if (a === 'escape') quit();
  });
  document.addEventListener('keydown', e => {
    if (el.hidden || e.target.closest?.('input, textarea')) return;
    if (e.key === 'ArrowRight') show(step + 1);
    else if (e.key === 'ArrowLeft') show(step - 1);
    else if (e.key === 'Escape') quit();
  });
  document.querySelectorAll('[data-start-tour]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); start(b); }));
  return { spotlight: () => step >= 0 && spotlight(), start };
})();

// Reflet sur les plaques de laiton : la lumière suit le curseur.
document.addEventListener('pointermove', e => {
  const ex = e.target.closest?.('.exhibit'); if (!ex) return;
  const r = ex.getBoundingClientRect();
  ex.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
  ex.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
});

// « Vous êtes en … » : l'année affichée suit la salle visible.
const eraYear = document.getElementById('era-year');
const eraObs = new IntersectionObserver(entries => entries.forEach(en => {
  if (en.isIntersecting) eraYear.textContent = en.target.dataset.year;
}), { rootMargin: '-45% 0px -50% 0px' });
function watchEras() {
  eraObs.disconnect();
  document.querySelectorAll('[data-year]').forEach(el => eraObs.observe(el));
}

renderMuseum(); watchEras();
document.addEventListener('escape:progress', e => { solved = e.detail; renderMuseum(); watchEras(); });
