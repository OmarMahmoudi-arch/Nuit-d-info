// Cyber Escape Challenge — « La Salle Effacée », guidé par MNÉMO.
// Les réponses ne sont jamais stockées en clair : on compare des SHA-256 de la réponse normalisée.
(() => {
  const HASHES = [
    '14fa9ba12ecb5332c1c4c9550a0b7571388b89848984b03e76093b2a0418336a', // badge
    'd4818ccf4f4212702a8bc91e666f516be553b1c83c9101b2e2570a0aec6beb94', // vitrine
    ['10f90ca74c8ebdaf5530f4f714180d11834dd59de1aaa01544f307e0a1872eb0', // courriel : domaine enregistré
      'd47904d41f0568228d3e1f68656c4bf9d3f82cc7700802eeeca24cb095031f56'], //  ou nom d'hôte complet
    'af381d35d683475f965df9c85c30cd3a24ca8d0b374e8d9b571b954e8bd95ed7', // journaux : IP
    'de47f1ee63288f7d4b0e78ae0cb45453b7fa64a8a5199c66db59a82b68c05deb', // capsule
  ];
  // Pièce à conviction de l'énigme 3 (PNG 16x16 avec des données cachées après IEND).
  const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAALHRFWHRBdXRob3IAT3VibGkuZXhlIC0gcmllbiBhIHZvaXIgaWNpLCBjaXJjdWxler+aa/gAAAAkSURBVHicY+AR0CAJMVCk4f8RB6xoVAMyJ+DEf6xoVAPNUysAbaTvYWNPWrwAAAAASUVORK5CYIIKQ0FQU1VMRS8vMjA0NiBNT1QtREUtUEFTU0U6IE1FTU9JUkUtMjA0Ngo=';
  const STORE = 'mnemo_progress';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s);

  // ---------- état ----------
  const N = HASHES.length; // nombre de niveaux
  const fresh = () => ({ solved: Array(N).fill(false), hints: Array(N).fill(0), start: Date.now(), end: null });
  let state;
  try { state = { ...fresh(), ...JSON.parse(localStorage.getItem(STORE)) }; } catch { state = fresh(); }
  if (state.solved.length !== N || state.hints.length !== N) state = fresh(); // ancienne sauvegarde (3 niveaux)
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* navigation privée : progression non conservée */ } };
  const emit = () => document.dispatchEvent(new CustomEvent('escape:progress', { detail: state.solved }));

  // ---------- outils ----------
  const norm = s => s.toUpperCase().normalize('NFD').replace(/[^A-Z0-9]/g, '');
  async function sha256(s) {
    if (!crypto.subtle) throw new Error('crypto.subtle indisponible (ouvrez le site en https ou localhost)');
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm(s)));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // Ouvert depuis le dossier (file://), Chrome bloque les cookies : le badge passe alors dans le Local Storage.
  const cookiesOk = (() => { document.cookie = 'mnemo_t=1; SameSite=Lax'; const ok = /(?:^|; )mnemo_t=1/.test(document.cookie); document.cookie = 'mnemo_t=; max-age=0'; return ok; })();
  const BADGE_WHERE = cookiesOk ? 'Cookies' : 'Local Storage';
  const getBadge = () => {
    if (!cookiesOk) { try { return localStorage.getItem('mnemo_badge'); } catch { return null; } }
    const m = document.cookie.match(/(?:^|; )mnemo_badge=([^;]*)/); return m ? decodeURIComponent(m[1]) : null;
  };
  const setBadge = v => {
    if (!cookiesOk) { try { localStorage.setItem('mnemo_badge', v); } catch { /* navigation privée */ } return; }
    document.cookie = `mnemo_badge=${encodeURIComponent(v)}; path=/; SameSite=Lax; max-age=86400`;
  };
  if (!getBadge()) setBadge('visiteur');

  const pngBytes = Uint8Array.from(atob(PNG_B64), c => c.charCodeAt(0));
  function hexdump(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 16) {
      const row = [...bytes.slice(i, i + 16)];
      out += i.toString(16).padStart(8, '0') + '  ' + row.map(b => b.toString(16).padStart(2, '0')).join(' ').padEnd(48)
        + ' |' + row.map(b => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('') + '|\n';
    }
    return out.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  }
  const fmt = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`; };

  // Journal de l'énigme 4 : du bruit, un leurre bloqué (192.0.2.77) et l'intrus (198.51.100.23). IP de documentation (RFC 5737).
  const LOGS = [
    '23:51:02 GET  /salles/2016       200 ip=203.0.113.14',
    '23:51:40 AUTH OK    user=gardien      ip=203.0.113.8',
    '23:58:40 AUTH FAIL  user=conservateur ip=203.0.113.8',
    '23:58:51 AUTH OK    user=conservateur ip=203.0.113.8',
    '00:04:17 GET  /salles/2026       200 ip=203.0.113.52',
    ...[5, 7, 9, 11, 13, 15, 17, 19].map(s => `00:12:${String(s).padStart(2, '0')} AUTH FAIL  user=admin        ip=192.0.2.77`),
    '00:12:20 BLOCK  ip=192.0.2.77   raison=8 échecs en 15 s',
    '00:19:33 GET  /boutique          200 ip=203.0.113.14',
    '00:24:02 AUTH OK    user=mnemo        ip=10.0.20.46',
    ...[10, 22, 35, 49, 58, 71].map(s => `00:31:${String(s % 60).padStart(2, '0')} AUTH FAIL  user=admin        ip=198.51.100.23`.replace('00:31:', s >= 60 ? '00:32:' : '00:31:')),
    '00:32:30 AUTH OK    user=admin        ip=198.51.100.23',
    '00:32:41 DELETE /aile-2046/*     200 ip=198.51.100.23',
    '00:32:42 ALERT  aile-2046 : 3 812 fichiers chiffrés',
    '00:40:05 GET  /salles/2006       200 ip=203.0.113.52',
  ];

  // ---------- énigmes ----------
  const PUZZLES = [
    {
      station: 'La porte', cat: 'Web Security', icon: '🚪',
      intro: "La porte de l'aile 2046 refuse de s'ouvrir. Je suis presque sûr qu'elle vérifie votre badge... côté navigateur. Bzzt. Qui ferait une erreur pareille ?",
      body: () => `
        <p>Un écran clignote sur la porte :</p>
        <div class="terminal" aria-label="Écran de la porte"><p>&gt; ACCÈS RÉSERVÉ AUX <strong>CONSERVATEURS</strong></p>
        <p>&gt; Badge détecté : <code id="badge-now">${getBadge() ?? '???'}</code></p></div>
        <div class="actions"><button class="btn primary" data-action="badge">Présenter mon badge</button></div>
        <div id="badge-editor" hidden>
          <label for="badge-input">Éditeur de badge de secours (pour celles et ceux sans outils de développement)</label>
          <div class="row"><input id="badge-input" autocomplete="off" spellcheck="false"><button class="btn" data-action="badge-write">Réécrire le cookie</button></div>
        </div>`,
      hints: [
        "Le badge n'est pas sur vous : il est stocké dans votre navigateur. Où un site range-t-il ce genre de petite information ?",
        `Ouvrez les outils de développement (F12) → onglet Application/Stockage → ${BADGE_WHERE}. Une entrée s'appelle <code>mnemo_badge</code>.`,
        "Changez sa valeur de <code>visiteur</code> en <code>conservateur</code>, puis présentez votre badge. (Pas de F12 ? Un éditeur de secours vient d'apparaître.)",
      ],
      check: async () => (await sha256(getBadge() || '')) === HASHES[0],
      learn: `<strong>Faille : confiance accordée au client.</strong> Tout ce qui vient du navigateur (cookies, champs cachés, localStorage) est modifiable par l'utilisateur.
        <br><strong>Défense :</strong> décider des droits <em>côté serveur</em>, à partir d'une session signée (cookie <code>HttpOnly</code>, jeton signé), jamais d'une valeur en clair.`,
      reward: "Derrière la porte, une note du conservateur : « La clé de la vitrine ? Ce que nous sommes toutes et tous cette nuit. 4 lettres. »",
    },
    {
      station: 'La vitrine', cat: 'Cryptographie', icon: '🔒',
      intro: "Cette vitrine protège AURO… pardon, protège quelque chose. Son cartel a été chiffré. Un chiffre à clé répétée, si mes circuits ne mentent pas.",
      body: () => `
        <p>Le cartel de la vitrine affiche :</p>
        <div class="terminal cipher" aria-label="Texte chiffré"><p>YY KHQY LX YU DBGLQGR YAM NOZHEY</p></div>
        <p class="small">Indice laissé derrière la porte : <em>« Ce que nous sommes toutes et tous cette nuit. 4 lettres. »</em></p>
        <form class="answer" data-form="1"><label for="a1">Code de la vitrine</label>
          <div class="row"><input id="a1" autocomplete="off" spellcheck="false" required><button class="btn primary">Valider</button></div></form>`,
      hints: [
        "C'est un chiffre de Vigenère : chaque lettre est décalée d'une quantité donnée par une clé qui se répète.",
        "La clé est <code>NUIT</code> (nous sommes tous « de nuit »). N=13, U=20, I=8, T=19.",
        "Décalez chaque lettre <em>en arrière</em> : Y−13 = L, Y−20 = E… La phrase commence par « LE CODE ». Les espaces ne consomment pas la clé.",
      ],
      learn: `<strong>Vigenère (1553)</strong> : bien plus solide que César, mais cassé dès 1863 (test de Kasiski) car la clé se répète.
        <br><strong>Défense :</strong> ne jamais inventer sa propre crypto. Utiliser des algorithmes standards (AES-GCM, ChaCha20) et des clés longues et aléatoires.`,
      reward: "La vitrine s'ouvre : AURORE, la centrale à fusion de Nouakchott, reprend vie. Au même instant, un courriel « urgent » arrive sur l'ordinateur…",
    },
    {
      station: 'Le courriel', cat: 'Ingénierie sociale', icon: '🎣',
      intro: "Un courriel « URGENT » de la direction vient d'arriver sur l'ordinateur. Il sent le poisson. Et pas celui de la cantine.",
      body: () => `
        <div class="mail" aria-label="Courriel reçu">
          <div class="mail-head"><p><b>De :</b> Direction du Musée &lt;direction@musee-reussites.fr&gt;</p>
            <p><b>Objet :</b> ⚠ URGENT : votre accès expire dans 10 minutes</p></div>
          <div class="mail-body"><p>Bonjour gardien·ne,</p>
            <p>Suite à l'incident Oubli.exe, tous les comptes doivent être revalidés <strong>avant minuit</strong>, sinon ils seront supprimés définitivement.</p>
            <p class="mail-cta"><a class="mail-link" href="#" data-action="phish" data-real="https://musee-reussites.fr.oubli-exe.net/connexion">https://musee-reussites.fr/connexion</a></p>
            <p>Cordialement,<br>La Direction</p></div>
          <p class="mail-status" id="mail-status">Survolez (ou sélectionnez au clavier) le lien pour voir où il mène vraiment.</p>
        </div>
        <div class="actions"><button class="btn" data-action="mailsrc" aria-expanded="false" aria-controls="mail-src">Afficher la source du message</button></div>
        <pre class="terminal mail-src" id="mail-src" hidden tabindex="0">Return-Path: &lt;noreply@oubli-exe.net&gt;
Received: from mx1.oubli-exe.net (198.51.100.23)
Authentication-Results: spf=fail; dkim=none; dmarc=fail
From: "Direction du Musée" &lt;direction@musee-reussites.fr&gt;
Reply-To: &lt;collecte@oubli-exe.net&gt;
Subject: URGENT : votre accès expire dans 10 minutes

&lt;a href="https://musee-reussites.fr.oubli-exe.net/connexion"&gt;
  https://musee-reussites.fr/connexion&lt;/a&gt;</pre>
        <form class="answer" data-form="2"><label for="a2">Vers quel nom de domaine votre mot de passe partirait-il vraiment ?</label>
          <div class="row"><input id="a2" autocomplete="off" spellcheck="false" required><button class="btn primary">Valider</button></div></form>`,
      hints: [
        "Le texte bleu d'un lien peut afficher n'importe quoi. Survolez-le : la barre d'état montre sa vraie destination.",
        "Un nom de domaine se lit <em>de droite à gauche</em>. <code>musee-reussites.fr</code> au début n'est qu'un déguisement (un sous-domaine).",
        "Le domaine réellement enregistré, ce sont les deux derniers morceaux avant le premier <code>/</code> : <code>…​.oubli-exe.net</code>.",
      ],
      learn: `<strong>Hameçonnage (phishing)</strong> : urgence, menace, lien déguisé. Le nom affiché de l'expéditeur et le texte d'un lien se falsifient en une ligne.
        <br><strong>Défense :</strong> lire les URL de droite à gauche, vérifier SPF/DKIM/DMARC (ici : <code>fail</code>), ne jamais saisir son mot de passe depuis un lien reçu, et activer une double authentification résistante (clé FIDO2).`,
      reward: "Vous n'avez pas mordu à l'hameçon. Mais Oubli.exe a laissé des traces : les journaux du serveur s'affichent.",
    },
    {
      station: 'Les journaux', cat: 'Réponse à incident', icon: '🕵️',
      intro: "Les journaux de connexion de cette nuit. Quelqu'un est entré dans le compte admin juste avant que l'aile ne s'éteigne. Je n'ai que des soupçons. Vous avez un grep.",
      body: () => `
        <p>Le serveur a tout noté. Trouvez l'adresse IP qui a <strong>forcé</strong> l'entrée du compte <code>admin</code>.</p>
        <div class="row grep"><label for="grep">$ grep</label><input id="grep" autocomplete="off" spellcheck="false" placeholder="ex. FAIL, admin, 203.0.113…" data-grep>
          <span class="grep-count" id="grep-count" role="status"></span></div>
        <pre class="terminal logs" id="logs" tabindex="0" aria-label="Journal du serveur">${LOGS.map(l => `<span>${l}</span>`).join('')}</pre>
        <form class="answer" data-form="3"><label for="a3">Adresse IP de l'intrus</label>
          <div class="row"><input id="a3" autocomplete="off" spellcheck="false" inputmode="decimal" required><button class="btn primary">Valider</button></div></form>`,
      hints: [
        "Une attaque par force brute laisse une signature : beaucoup d'échecs (<code>FAIL</code>) très rapprochés… puis, parfois, un succès.",
        "Tapez <code>admin</code> dans le grep. Deux IP s'acharnent. L'une est bloquée, l'autre non.",
        "L'intrus est celle qui a fini par obtenir <code>AUTH OK user=admin</code> (et qui supprime ensuite l'aile 2046).",
      ],
      learn: `<strong>Force brute</strong> : essayer des mots de passe jusqu'à tomber juste. Les journaux le trahissent toujours : rafales d'échecs depuis une même IP.
        <br><strong>Défense :</strong> limiter le débit et bloquer après N échecs (ici, une seule IP l'a été), double authentification, alertes centralisées (SIEM), et des mots de passe longs que personne ne devine en 7 essais.`,
      reward: "IP bloquée, compte admin verrouillé. Dans le dossier de l'intrus : la Capsule Mémoire, déguisée en simple image.",
    },
    {
      station: 'La capsule', cat: 'Digital Forensics', icon: '💊',
      intro: "Dernière étape : la Capsule Mémoire. Oubli.exe l'a déguisée en simple image. Mais une image, ça peut cacher bien plus que des pixels…",
      body: () => `
        <figure class="evidence"><img src="data:image/png;base64,${PNG_B64}" alt="Pièce à conviction : une petite image de capsule dorée et bleue, 16 par 16 pixels" width="96" height="96">
          <figcaption><a class="btn" download="capsule_2046.png" href="data:image/png;base64,${PNG_B64}">Télécharger capsule_2046.png</a>
          <button class="btn" data-action="hex" aria-expanded="false" aria-controls="hexview">Ouvrir l'analyseur hexadécimal</button></figcaption></figure>
        <pre id="hexview" class="hex" hidden tabindex="0" aria-label="Contenu hexadécimal du fichier">${hexdump(pngBytes)}</pre>
        <form class="answer" data-form="4"><label for="a4">Mot de passe de la capsule</label>
          <div class="row"><input id="a4" autocomplete="off" spellcheck="false" required><button class="btn primary">Valider</button></div></form>`,
      hints: [
        "Regardez le fichier lui-même, pas l'image affichée. L'analyseur hexadécimal (ou la commande <code>strings</code>) montre ce qu'il contient vraiment.",
        "Le champ <code>Author</code> est un leurre. Un PNG se termine officiellement par le bloc <code>IEND</code>… et après ?",
        "Tout ce qui suit <code>IEND</code> est ignoré par les visionneuses, mais pas par vous. Lisez la colonne de droite des dernières lignes.",
      ],
      learn: `<strong>Données ajoutées après la fin d'un fichier</strong> : une technique classique de dissimulation (et d'exfiltration). Les visionneuses l'ignorent, les analystes forensics la cherchent.
        <br><strong>Défense :</strong> ré-encoder les fichiers téléversés, vérifier leur structure (<code>file</code>, <code>binwalk</code>, <code>exiftool</code>), et retirer les métadonnées.`,
      reward: "La Capsule Mémoire s'ouvre. Toute l'aile 2036–2046 se rallume.",
    },
  ];

  const TAUNTS = [
    '« Intégrité 100 %. Personne ne passe la porte. »',
    '« Un badge falsifié ? Coup de chance. »',
    '« AURORE… Je n’aimais pas la lumière de toute façon. »',
    '« Pas cliqué ?! Qui lit encore les URL en 2046 ? »',
    '« Mon IP ! Rends-moi mon IP ! »',
    '« ░▒▓ erreur fatale : souvenir introuvable ▓▒░ »',
  ];
  const WRONG = [
    "Accès refusé. Oubli.exe ricane quelque part dans le réseau.",
    "Non. Même mon module d'humour en 2046 n'aurait pas tenté ça.",
    "Raté. Mais chaque erreur vous rapproche de la bonne réponse. (Statistiquement.)",
    "Toujours pas. Un indice ? Je ne juge pas. Enfin, un peu.",
  ];

  // ---------- rendu ----------
  const root = $('#escape');
  root.innerHTML = `
    <p class="mission"><strong>Mission :</strong> le virus <code>Oubli.exe</code> a effacé l'aile 2036–2046 du musée. Cinq niveaux de cybersécurité vous séparent de la restauration avant que la mémoire de MNÉMO ne s'éteigne.</p>
    <div class="escape-grid">
      <aside class="guide" aria-label="MNÉMO, guide du musée">
        <div class="mnemo" aria-hidden="true"><div class="eye"></div></div>
        <p class="mnemo-name">MNÉMO <small>guide v2046.0.1 — <span id="mnemo-status">corrompu</span></small></p>
        <p class="bubble" aria-hidden="true" id="say-visual"></p>
        <p class="sr-only" aria-live="polite" id="say-live"></p>
        <div class="memory"><span id="mem-label">Mémoire de MNÉMO</span>
          <div class="bar" role="progressbar" aria-labelledby="mem-label" aria-valuemin="0" aria-valuemax="100" id="mem"><div></div></div></div>
      </aside>
      <div class="room2d" id="room2d">
        <div class="boss" id="boss" aria-hidden="true">
          <div class="boss-face"><i></i><i></i><b></b></div>
          <div class="boss-info"><p class="boss-name glitch" data-text="OUBLI.EXE">OUBLI.EXE</p>
            <div class="boss-hp">${PUZZLES.map(() => '<i></i>').join('')}</div>
            <p class="boss-taunt" id="boss-taunt"></p></div>
        </div>
        <p class="sr-only" id="boss-sr" aria-live="polite"></p>
        <ol class="circuit" aria-label="Niveaux de la Salle Effacée">
          ${PUZZLES.map((p, i) => `<li><button class="station s${i}" data-step="${i}"><span class="st-lvl">NIV. ${i + 1}</span><span class="st-icon" aria-hidden="true">${p.icon}</span><span class="st-name">${p.station}</span><span class="st-cat">${p.cat}</span><span class="st-state"></span></button></li>`).join('')}
        </ol>
      </div>
    </div>
    <div class="panel" id="panel" tabindex="-1" aria-live="off"></div>`;

  let memory = 100, typing, current = null;
  function say(text) {
    $('#say-live').textContent = text;
    const el = $('#say-visual');
    clearInterval(typing);
    if (reduced) { el.textContent = text; return; }
    let i = 0; el.textContent = '';
    typing = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typing); }, 18);
  }
  function drawMemory() {
    const m = Math.round(memory), bar = $('#mem');
    bar.setAttribute('aria-valuenow', m);
    bar.firstElementChild.style.width = m + '%';
    $('#room2d').dataset.mem = m < 35 ? 'low' : m < 65 ? 'mid' : 'ok';
  }
  const unlocked = i => i === 0 || state.solved[i - 1];
  function drawStations() {
    document.querySelectorAll('.station').forEach(b => {
      const i = +b.dataset.step, st = state.solved[i] ? 'solved' : unlocked(i) ? 'open' : 'locked';
      b.className = `station s${i} ${st}` + (current === i ? ' current' : '');
      b.setAttribute('aria-disabled', st === 'locked');
      b.querySelector('.st-state').textContent = st === 'solved' ? '✔ restauré' : st === 'locked' ? '🔒 verrouillé' : 'à résoudre';
    });
    const n = state.solved.filter(Boolean).length;
    $('#mnemo-status').textContent = n === N ? 'restauré ✨' : `corrompu (${n}/${N})`;
    // Oubli.exe perd une barre de vie par niveau résolu
    document.querySelectorAll('.boss-hp i').forEach((b, i) => b.classList.toggle('lost', i >= N - n));
    $('#boss').classList.toggle('dead', n === N);
    const taunt = TAUNTS[Math.min(n, TAUNTS.length - 1)];
    $('#boss-taunt').textContent = taunt;
    $('#boss-sr').textContent = `Oubli.exe : intégrité ${Math.round(100 * (N - n) / N)} %.`;
  }

  function open(i) {
    if (!unlocked(i)) { say("Cette zone est encore verrouillée. Commencez par ce qui est ouvert : la sécurité, c'est une couche à la fois."); return; }
    current = i;
    const p = PUZZLES[i];
    const panel = $('#panel');
    panel.innerHTML = `
      <h3 id="ptitle">${p.icon} Niveau ${i + 1}/${N} — ${p.station} <span class="tag">${p.cat}</span></h3>
      ${state.solved[i] ? `<div class="learn"><p>${p.reward}</p><p>${p.learn}</p></div>` : p.body()}
      ${state.solved[i] ? '' : `<p class="feedback" role="status" id="feedback"></p>
      <div class="hints"><button class="btn ghost" data-action="hint">Demander un indice (${state.hints[i]}/3)</button>
        <ol>${p.hints.slice(0, state.hints[i]).map(h => `<li>${h}</li>`).join('')}</ol></div>`}`;
    if (i === 0 && state.hints[0] >= 3) showBadgeEditor();
    drawStations();
    say(state.solved[i] ? 'Déjà restauré. Relisez la leçon, elle vaut de l\'or (ou des bitcoins de 2046).' : p.intro);
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
  }

  function showBadgeEditor() {
    const ed = $('#badge-editor'); if (!ed) return;
    ed.hidden = false; $('#badge-input').value = getBadge() || '';
  }

  async function attempt(i, ok) {
    const fb = $('#feedback');
    if (!ok) {
      fb.textContent = '✖ ' + WRONG[Math.floor(Math.random() * WRONG.length)];
      fb.className = 'feedback bad';
      say(fb.textContent.slice(2));
      const input = $('#panel input'); if (input) { input.setAttribute('aria-invalid', 'true'); input.select(); }
      return;
    }
    state.solved[i] = true;
    memory = Math.min(100, memory + 35);
    if (state.solved.every(Boolean)) state.end = Date.now();
    save(); emit(); drawMemory();
    const p = PUZZLES[i];
    $('#panel').innerHTML = `<h3 tabindex="-1">✔ ${p.station} restauré·e <span class="tag">${p.cat}</span></h3>
      <div class="learn"><p class="reward">${p.reward}</p><h4>Ce que vous venez d'apprendre</h4><p>${p.learn}</p></div>
      <div class="actions">${i < N - 1 ? `<button class="btn primary" data-step-go="${i + 1}">Énigme suivante →</button>` : '<button class="btn primary" data-action="finale">Voir le rapport de restauration →</button>'}</div>`;
    $('#panel h3').focus();
    $('#room2d').classList.add('flash'); $('#boss').classList.add('hit');
    setTimeout(() => { $('#room2d').classList.remove('flash'); $('#boss').classList.remove('hit'); }, 700);
    drawStations();
    say(['Badge accepté ! Bonjour, conservateur·rice. Ma mémoire revient… un peu.',
      'AURORE ! Je me souviens : on a enfin allumé le soleil en bouteille.',
      'Bien vu ! Ce lien partait chez Oubli.exe. Vous venez de sauver le mot de passe de toute l’équipe.',
      'Démasqué ! 198.51.100.23, sept essais pour deviner « admin2046 ». Il faut vraiment changer ce mot de passe.',
      'La Capsule ! Tout me revient. 2046, la fusion, le Zero Trust… et la recette des crêpes.'][i]);
  }

  function finale(focus = true) {
    current = null;
    const hints = state.hints.reduce((a, b) => a + b, 0);
    const time = state.end ? fmt(state.end - state.start) : '—';
    $('#panel').innerHTML = `<div class="certificate">
      <p class="eyebrow">Rapport d'incident n°2046 · classé « restauré »</p>
      <h3 tabindex="-1">L'aile 2036–2046 est sauvée 🎉</h3>
      <dl><dt>Menace</dt><dd><code>Oubli.exe</code> — neutralisé</dd>
        <dt>Temps</dt><dd>${time}</dd><dt>Indices utilisés</dt><dd>${hints} / ${N * 3} ${hints === 0 ? '(légende vivante)' : hints < 4 ? '(très propre)' : '(l\'important, c\'est d\'apprendre)'}</dd>
        <dt>Compétences</dt><dd>${PUZZLES.map(p => p.cat).join(' · ')}</dd></dl>
      <div class="actions"><button class="btn primary" data-go-wing>Visiter l'aile restaurée</button><button class="btn ghost" data-action="reset">Rejouer (effacer la progression)</button></div></div>`;
    if (focus) $('#panel h3').focus();
    drawStations();
    say("Merci. Grâce à vous, l'avenir ne sera pas oublié. Maintenant, allez dormir. Ah non, c'est la Nuit de l'Info.");
  }

  // ---------- événements ----------
  root.addEventListener('click', async e => {
    const st = e.target.closest('.station'); if (st) return open(+st.dataset.step);
    const go = e.target.closest('[data-step-go]'); if (go) return open(+go.dataset.stepGo);
    const a = e.target.closest('[data-action]')?.dataset.action; if (!a) return;
    try {
      if (a === 'badge') return attempt(0, await PUZZLES[0].check());
      if (a === 'badge-write') { setBadge($('#badge-input').value.trim()); $('#badge-now').textContent = getBadge(); return say('Cookie réécrit. Vous venez de modifier des données « de confiance ». Présentez votre badge.'); }
      if (a === 'phish') { e.preventDefault(); $('#mail-status').textContent = '⚠ Exercice : en vrai, vous auriez donné votre mot de passe à ' + e.target.dataset.real; return say("Aïe ! Vous avez cliqué. Heureusement, c'était un exercice. Regardez la vraie adresse en bas du message."); }
      if (a === 'mailsrc') { const m = $('#mail-src'), b = e.target.closest('button'); m.hidden = !m.hidden; b.setAttribute('aria-expanded', !m.hidden); if (!m.hidden) m.focus(); return; }
      if (a === 'hex') { const h = $('#hexview'), b = e.target.closest('button'); h.hidden = !h.hidden; b.setAttribute('aria-expanded', !h.hidden); if (!h.hidden) h.focus(); return; }
      if (a === 'hint') {
        if (state.hints[current] < 3) { state.hints[current]++; save(); }
        const i = current; open(i); $('.hints button').focus();
        return;
      }
      if (a === 'finale') return finale();
      if (a === 'reset') {
        state = fresh(); save(); setBadge('visiteur'); memory = 100; emit(); drawMemory(); drawStations();
        $('#panel').innerHTML = ''; say('Mémoire réinitialisée. Oubli.exe est de retour. Il adore les rediffusions.');
        return $('.station').focus();
      }
    } catch (err) { $('#feedback') && ($('#feedback').textContent = 'Erreur : ' + err.message); }
  });
  // barre d'état façon navigateur (énigme 3) et grep en direct (énigme 4)
  const peek = e => { const l = e.target.closest?.('.mail-link'); if (l) $('#mail-status').textContent = '🔗 ' + l.dataset.real; };
  root.addEventListener('mouseover', peek); root.addEventListener('focusin', peek);
  root.addEventListener('input', e => {
    if (!e.target.matches('[data-grep]')) return;
    const q = e.target.value.trim().toLowerCase(); let k = 0;
    document.querySelectorAll('#logs span').forEach(r => { const hit = !q || r.textContent.toLowerCase().includes(q); r.hidden = !hit; k += hit; });
    $('#grep-count').textContent = q ? `${k} ligne${k > 1 ? 's' : ''}` : '';
  });
  root.addEventListener('submit', async e => {
    e.preventDefault();
    const i = +e.target.dataset.form, v = e.target.querySelector('input').value;
    try { attempt(i, [].concat(HASHES[i]).includes(await sha256(v))); } catch (err) { $('#feedback').textContent = 'Erreur : ' + err.message; }
  });

  // La mémoire s'efface doucement (cosmétique : on ne perd jamais, mais MNÉMO s'inquiète).
  let warned = false;
  setInterval(() => {
    if (state.solved.every(Boolean)) return;
    memory = Math.max(12, memory - 0.5); drawMemory();
    if (memory <= 12 && !warned) { warned = true; say("Ma mémoire… je ne sais plus… qui a inventé le Wi-Fi ? Vite, une énigme !"); }
  }, 4000);

  // Démarrage de l'ordinateur à chaque ouverture (world.js émet 'escape:open').
  document.addEventListener('escape:open', () => {
    if (reduced) return;
    const n = state.solved.filter(Boolean).length;
    const boot = document.createElement('div');
    boot.className = 'boot'; boot.setAttribute('aria-hidden', 'true');
    boot.innerHTML = ['MNÉMO OS v2046.0.1 — démarrage', 'mémoire vive ........ OK', 'module humour ....... OK (discutable)',
      `analyse ............. Oubli.exe ${n === N ? 'NEUTRALISÉ' : 'DÉTECTÉ'}`, `niveaux restaurés ... ${n}/${N}`, '> ouverture de la Salle Effacée_']
      .map((l, i) => `<p style="animation-delay:${i * .17}s">${l}</p>`).join('');
    document.getElementById('cyber-escape').append(boot);
    const end = () => { boot.remove(); removeEventListener('keydown', end, true); };
    addEventListener('keydown', end, true); boot.addEventListener('click', end);
    setTimeout(end, 1700);
  });

  drawMemory(); drawStations(); emit();
  say(state.solved.every(Boolean) ? "Re-bonjour ! L'aile est restaurée. Vous pouvez rejouer si le cœur vous en dit."
    : "Bzzt… Bonjour. Je suis MNÉMO, le guide du musée, venu de 2046. Oubli.exe a effacé une aile entière. Cliquez sur la porte pour commencer.");
  if (state.solved.every(Boolean)) finale(false);
})();
