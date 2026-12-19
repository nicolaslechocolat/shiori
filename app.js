'use strict';
const D = window.SHIORI, T = Object.fromEntries(D.textes.map(t => [t.id, t])), G = D.grammaire;
const NIV = ['N5', 'N4', 'N3', 'N2', 'N1'];
const GENRES = { actu: 'Actus', serie: 'Séries', document: 'Documents', documentaire: 'Documentaires', vie: 'Tranches de vie' };
const GENRE1 = { actu: 'Actu', serie: 'Série', document: 'Document', documentaire: 'Documentaire', vie: 'Tranche de vie' };
const NATURES = { verbe: 'verbe', adj: 'adjectif en い', adjna: 'adjectif en な', nom: 'nom', nomp: 'nom propre', adv: 'adverbe', pron: 'pronom', det: 'déterminant', part: 'particule', aux: 'auxiliaire', conj: 'mot de liaison', interj: 'interjection', nombre: 'nombre', suff: 'suffixe', pref: 'préfixe', cop: 'verbe être' };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ech = s => String(s).replace(/« /g, '«\u00a0').replace(/ (?=[»?!:;])/g, '\u00a0').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const vue = $('#vue');
const aCote = matchMedia('(orientation:landscape) and (min-width:800px)'); // aide à droite du texte, sinon en panneau haut ou bas

/* ---------- données personnelles ---------- */
const DEFAUT = { reg: { niveau: 'N4', fur: 'tous', pur: false, taille: Math.min(screen.width, screen.height) >= 1000 ? 28 : Math.min(screen.width, screen.height) >= 700 ? 24 : 20, police: 'mincho', theme: 'auto' }, pos: {}, lu: {}, note: {}, mots: [], dernier: null };
let S = charge();
function charge() {
  try { const x = JSON.parse(localStorage.getItem('shiori') || '{}'); return { ...DEFAUT, ...x, reg: { ...DEFAUT.reg, ...(x.reg || {}) } }; }
  catch { return structuredClone(DEFAUT); }
}
function garde() { try { localStorage.setItem('shiori', JSON.stringify(S)); } catch { annonce('Impossible d’enregistrer : espace plein.'); } }
function annonce(m) { const a = $('#annonce'); a.textContent = m; a.classList.add('vu'); clearTimeout(annonce.t); annonce.t = setTimeout(() => a.classList.remove('vu'), 3200); }
const sombre = matchMedia('(prefers-color-scheme: dark)');
function apparence() {
  const r = document.documentElement, t = S.reg.theme;
  r.dataset.theme = t === 'sombre' || t === 'auto' && sombre.matches ? 'sombre' : 'clair';
  r.dataset.police = S.reg.police; r.style.setProperty('--taille', S.reg.taille + 'px');
  $$('meta[name=theme-color]').forEach(m => m.content = r.dataset.theme === 'sombre' ? '#15171a' : '#fafafa');
}
sombre.addEventListener('change', apparence);

/* ---------- rendu du japonais ---------- */
const ruby = f => f.map(a => a[1] ? `<ruby>${ech(a[0])}<rt>${a[1]}</rt></ruby>` : ech(a[0])).join('');
const motHtml = t => t.f ? ruby(t.f) : ech(t.s);
const brut = ph => ph.t.map(t => t.s).join('');
const connu = t => t.n && NIV.indexOf(t.n) <= NIV.indexOf(S.reg.niveau);
const choix = (nom, opts, val) => `<div class="choix" role="group" data-choix="${nom}">${opts.map(([v, l]) => `<button data-v="${v}" aria-pressed="${v === val}">${l}</button>`).join('')}</div>`;
const dateFr = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
const statut = t => S.lu[t.id] ? '<span class="fin">Lu</span>' : S.pos[t.id]?.pct > 2 ? `<span class="fin encours">${S.pos[t.id].pct} %</span>` : `<span class="fin">${Math.max(1, Math.round(t.car / 160))} min</span>`;

/* ---------- hors connexion ---------- */
let hors = { etat: 'attente' };
async function verifieHors() {
  if (!('serviceWorker' in navigator)) hors = { etat: 'non', txt: 'Ce navigateur ne permet pas l’usage hors connexion.' };
  else {
    const c = (await caches.keys()).filter(k => k.startsWith('shiori-'));
    let ok = false;
    for (const k of c) { const x = await caches.open(k); if (await x.match('./') && await x.match('donnees.js') && await x.match('app.js') && await x.match('style.css')) ok = true; }
    hors = ok && navigator.serviceWorker.controller ? { etat: 'ok', txt: `${D.textes.length} textes disponibles hors connexion` } : { etat: hors.echec ? 'non' : 'attente', echec: hors.echec, txt: hors.echec ? 'Pas encore disponible hors connexion : rouvre l’app avec du réseau.' : 'Téléchargement pour l’usage hors connexion…' };
  }
  const e = $('#etat'); if (e) { e.className = 'etat ' + hors.etat; e.textContent = hors.txt; }
  return hors;
}
if ('serviceWorker' in navigator) {
  const deja = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => {
    if (navigator.onLine) r.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) r.update().catch(() => {}); });
    r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'redundant' && !navigator.serviceWorker.controller) { hors.echec = true; } verifieHors(); }); });
  }).catch(() => { hors.echec = true; verifieHors(); });
  navigator.serviceWorker.addEventListener('controllerchange', () => { verifieHors(); if (deja) { if (document.body.classList.contains('lit')) annonce('Nouveaux textes prêts : ils apparaîtront à la prochaine ouverture.'); else location.reload(); } });
}
const installee = navigator.standalone || matchMedia('(display-mode: standalone)').matches;

/* ---------- bibliothèque ---------- */
const F = { niv: 'tous', genre: 'tous', lu: 'tous' };
function carte(t) {
  const n = S.note[t.id];
  return `<a class="carte ${S.lu[t.id] ? 'lu' : ''}" href="#/texte/${t.id}"><span class="jp" lang="ja">${ech(t.titre)}</span><span class="fr">${ech(t.fr)}</span><span class="bas"><span class="niv">${t.niveau}</span>${t.date ? dateFr(t.date) : GENRE1[t.genre]}${n ? ` · ${n > 0 ? 'aimé' : 'pas aimé'}` : ''}${statut(t)}</span></a>`;
}
function bibliotheque() {
  const der = S.dernier && T[S.dernier] && !S.lu[S.dernier] ? T[S.dernier] : null;
  const passe = t => (F.niv === 'tous' || t.niveau === F.niv) && (F.genre === 'tous' || t.genre === F.genre) && (F.lu === 'tous' || !S.lu[t.id]);
  const L = D.textes.filter(passe), niveaux = NIV.filter(n => D.textes.some(t => t.niveau === n));
  const series = Object.entries(D.series).map(([id, s]) => [s, L.filter(t => t.serie === id).sort((a, b) => a.ep - b.ep)]).filter(x => x[1].length);
  const actus = L.filter(t => t.genre === 'actu').sort((a, b) => !!S.lu[a.id] - !!S.lu[b.id] || b.date.localeCompare(a.date));
  const autres = L.filter(t => !t.serie && t.genre !== 'actu').sort((a, b) => !!S.lu[a.id] - !!S.lu[b.id] || (b.ajout > a.ajout ? 1 : b.ajout < a.ajout ? -1 : 0));
  // on alterne les genres pour varier
  const par = {}; autres.forEach(t => (par[t.genre] ??= []).push(t)); const melange = [];
  while (Object.values(par).some(x => x.length)) Object.values(par).forEach(x => x.length && melange.push(x.shift()));
  vue.innerHTML = `<div class="page">
    <div class="entete"><h1>Shiori</h1><span id="etat" class="etat ${hors.etat}">${hors.txt || ''}</span></div>
    ${installee ? '' : '<p class="conseil"><b>Pour lire sans connexion&nbsp;:</b> dans Safari, touche Partager (le carré avec une flèche), «&nbsp;En voir plus&nbsp;», puis «&nbsp;Sur l’écran d’accueil&nbsp;». Ouvre ensuite Shiori depuis sa nouvelle icône, une première fois avec du réseau.</p>'}
    ${der ? `<a class="reprendre" href="#/texte/${der.id}"><span class="petit">Reprendre${S.pos[der.id]?.pct > 2 ? ` à ${S.pos[der.id].pct} %` : ''}</span><span class="jp" lang="ja">${ech(der.titre)}</span><span class="petit">${ech(der.fr)}</span></a>` : ''}
    <div class="filtres">${choix('niv', [['tous', 'Tous niveaux'], ...niveaux.map(n => [n, n])], F.niv)}${choix('genre', [['tous', 'Tout'], ...Object.entries(GENRES)], F.genre)}${choix('lu', [['tous', 'Tous'], ['non', 'Non lus']], F.lu)}</div>
    ${actus.length ? `<h2 class="premier">Actus</h2><p class="petit" style="margin:-8px 0 14px">Des faits réels, vérifiés dans les sources citées à la fin de chaque texte.</p><div class="grille">${actus.map(carte).join('')}</div>` : ''}
    ${melange.length ? `<h2>Découvertes et vie quotidienne</h2><div class="grille">${melange.map(carte).join('')}</div>` : ''}
    ${series.length ? '<h2>Histoires à suivre</h2>' : ''}
    <div class="series">${series.map(([s, ts]) => `<section class="serie"><span class="jp" lang="ja">${ech(s.titre)}</span><p><b>${ech(s.fr)}.</b> ${ech(s.desc)} <span class="niv">${ts[0].niveau}</span></p><div class="episodes">${ts.map(t => `<a href="#/texte/${t.id}"><span class="num">${t.ep}</span><div><span class="jp" lang="ja">${ech(t.titre)}</span><span class="fr">${ech(t.fr)}</span></div>${statut(t).replace('class="fin', 'class="fin')}</a>`).join('')}</div></section>`).join('')}</div>
    ${L.length ? '' : '<p class="vide">Aucun texte avec ces filtres.</p>'}</div>`;
  vue.onclick = e => { const b = e.target.closest('[data-choix] button'); if (b) { F[b.parentNode.dataset.choix] = b.dataset.v; const y = scrollY; bibliotheque(); scrollTo(0, y); } };
  verifieHors();
}

/* ---------- lecteur ---------- */
let L = null; // texte ouvert
function lecteur(id) {
  const t = T[id]; if (!t) { location.hash = '#/'; return; }
  S.dernier = id; garde();
  L = { t, ph: [] };
  const phrase = ph => {
    const i = L.ph.push(ph) - 1, g = new Set(); (ph.g || []).forEach(([, a, b]) => { for (let k = a; k <= b; k++) g.add(k); });
    return `<span class="ph" data-ph="${i}">${ph.t.map((m, k) => m.p ? `<span class="w${g.has(k) ? ' gr' : ''}${connu(m) ? ' su' : ''}" data-k="${k}">${motHtml(m)}</span>` : g.has(k) ? `<span class="gr">${ech(m.s)}</span>` : ech(m.s)).join('')}</span>`;
  };
  const corps = t.p.map(p => {
    const replique = k => k && !p.h && (brut(p.s[k]).startsWith('「') || brut(p.s[k - 1]).endsWith('」')); // une réplique = une ligne
    const h = p.s.map((ph, k) => (replique(k) ? '<br>' : '') + phrase(ph)).join('');
    if (p.h) return `<p class="h">${h}</p>`;
    if (p.qui) return `<div class="bulle ${p.qui === 'moi' ? 'moi' : ''}"><span class="qui">${p.qui === 'moi' ? 'Moi' : ech(p.qui)}</span>${h}</div>`;
    return `<p>${h}</p>`;
  }).join('');
  const suite = t.serie && D.textes.find(x => x.serie === t.serie && x.ep === t.ep + 1);
  vue.innerHTML = `<header class="barre"><button id="retour" aria-label="Retour à la bibliothèque">‹ <span class="long">Bibliothèque</span></button><span class="pousse"></span>
      <button id="fur"></button><button id="pur" aria-pressed="${S.reg.pur}">Lecture pure</button><button id="moins" aria-label="Texte plus petit">A−</button><button id="plus" aria-label="Texte plus grand">A+</button></header>
    <article class="texte jp" lang="ja"><h1>${t.tf.map(motHtml).join('')}</h1><p class="tfr petit" lang="fr" style="font-family:-apple-system,system-ui">${ech(t.fr)}${t.ep ? ` · épisode ${t.ep}` : ''} · ${t.niveau}${t.date ? ` · ${dateFr(t.date)}` : ''}</p>${t.intro ? `<p class="intro" lang="fr" style="font-family:-apple-system,system-ui">${ech(t.intro)}</p>` : ''}
      <div class="corps">${corps}</div>
      <footer class="finale" lang="fr" style="font-family:-apple-system,system-ui">${t.src ? `<div class="sources"><b>Sources</b>${t.src.map(([n, u]) => `<a href="${ech(u)}" target="_blank" rel="noopener">${ech(n)}</a>`).join('')}<span>Texte réécrit pour Shiori à ton niveau, pas une copie des articles.</span></div>` : ''}<p>Tu as aimé ce texte ?</p><div class="rang"><button class="btn" data-note="1">J’aime</button><button class="btn" data-note="-1">J’aime pas</button></div>
      <div class="rang"><button class="btn" id="lu"></button>${suite ? `<a class="btn fort" id="suite" href="#/texte/${suite.id}">Épisode suivant</a>` : ''}</div></footer></article>
    <div class="avance"></div><aside class="panneau bas ferme" aria-live="polite"></aside>`;
  L.art = $('.texte'); L.pan = $('.panneau'); L.barre = $('.barre'); L.y = 0;
  videPanneau(); modeFur(); majFin();
  $('#retour').onclick = () => { location.hash = '#/'; };
  $('#fur').onclick = () => { const m = ['tous', 'dur', 'aucun']; ancre(() => { S.reg.fur = m[(m.indexOf(S.reg.fur) + 1) % 3]; modeFur(); }); garde(); };
  $('#pur').onclick = e => { S.reg.pur = !S.reg.pur; e.currentTarget.setAttribute('aria-pressed', S.reg.pur); modeFur(); garde(); };
  const taille = d => { ancre(() => { S.reg.taille = Math.min(40, Math.max(16, S.reg.taille + d)); apparence(); }); garde(); };
  $('#moins').onclick = () => taille(-2); $('#plus').onclick = () => taille(2);
  gestes();
  const p = S.pos[id];
  if (p && p.pct > 0 && p.pct < 98) { const cible = $(`[data-ph="${p.ph}"]`); if (cible) scrollTo(0, cible.getBoundingClientRect().top + scrollY - (p.dy ?? 90)); } else scrollTo(0, 0);
  L.y = scrollY; L.pret = true; avance();
}
function modeFur() {
  L.art.classList.remove('fur-tous', 'fur-dur', 'fur-aucun'); L.art.classList.add('fur-' + S.reg.fur); L.art.classList.toggle('pur', S.reg.pur);
  $('#fur').textContent = 'Furigana : ' + { tous: 'tous', dur: 'difficiles', aucun: 'aucun' }[S.reg.fur];
}
function majFin() {
  const id = L.t.id; $('#lu').textContent = S.lu[id] ? 'Lu. Remettre en non lu' : 'Marquer comme lu';
  $('#lu').classList.toggle('fort', !S.lu[id] && !$('#suite'));
  $$('[data-note]').forEach(b => b.setAttribute('aria-pressed', S.note[id] == b.dataset.note));
}
const enHaut = () => $$('.ph', L.art).find(e => e.getBoundingClientRect().bottom > 70);
function ancre(f) { const e = enHaut(), y = e?.getBoundingClientRect().top; f(); if (e) scrollBy(0, e.getBoundingClientRect().top - y); L.y = scrollY; }
function avance() {
  if (!L?.pret) return;
  const fin = $('.finale'), tot = fin.offsetTop - innerHeight * .75, pct = Math.max(0, Math.min(100, Math.round(scrollY / Math.max(1, tot) * 100)));
  $('.avance').style.transform = `scaleX(${pct / 100})`;
  const e = enHaut(); if (e) S.pos[L.t.id] = { ph: +e.dataset.ph, dy: Math.round(e.getBoundingClientRect().top), pct };
  clearTimeout(avance.t); avance.t = setTimeout(garde, 150);
}
addEventListener('scroll', () => {
  if (!L?.pret) return;
  const d = scrollY - L.y; if (Math.abs(d) > 12) { L.barre.classList.toggle('cache', d > 0 && scrollY > 80); L.y = scrollY; }
  if (!avance.f) avance.f = requestAnimationFrame(() => { avance.f = 0; avance(); });
}, { passive: true });
addEventListener('pagehide', garde);
// rotation : on garde la même phrase en haut de l'écran
aCote.addEventListener('change', () => { if (!L?.pret) return; const p = S.pos[L.t.id]; ferme(); if (aCote.matches) videPanneau(); if (p && p.pct > 0) { L.pret = false; setTimeout(() => { if (!L) return; const c = $(`[data-ph="${p.ph}"]`); if (c) scrollTo(0, c.getBoundingClientRect().top + scrollY - 90); L.y = scrollY; L.pret = true; avance(); }, 250); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) garde(); });

function gestes() {
  let t0 = 0, long = false, x = 0, y = 0;
  const stop = () => clearTimeout(t0);
  L.art.onpointerdown = e => { long = false; x = e.clientX; y = e.clientY; stop(); const ph = e.target.closest('.ph'); if (ph) t0 = setTimeout(() => { long = true; ouvrePhrase(+ph.dataset.ph, ph); }, 430); };
  L.art.onpointermove = e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 9) stop(); };
  L.art.onpointerup = L.art.onpointercancel = stop; L.art.oncontextmenu = e => e.preventDefault();
  L.art.onclick = e => {
    if (long) { long = false; return; }
    const n = e.target.closest('[data-note]'), w = e.target.closest('.w'), id = L.t.id;
    if (n) { S.note[id] = S.note[id] == n.dataset.note ? 0 : +n.dataset.note; garde(); majFin(); return; }
    if (e.target.closest('#lu')) { if (S.lu[id]) delete S.lu[id]; else { S.lu[id] = Date.now(); } garde(); majFin(); return; }
    if (e.target.closest('#suite')) { S.lu[id] ??= Date.now(); garde(); return; }
    if (w) { if (w.classList.contains('actif')) ferme(); else ouvreMot(w); return; }
    if (!L.pan.classList.contains('ferme')) ferme(); else L.barre.classList.toggle('cache');
  };
  L.pan.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('fermer')) ferme();
    else if (b.dataset.g) { L.pan.innerHTML = X + `<button class="retour">‹ Retour</button>` + fiche(b.dataset.g, L.t.id); L.pan.scrollTop = 0; }
    else if (b.classList.contains('retour')) L.refaire();
    else if (b.id === 'sauve') { basculeMot(); L.refaire(); }
    else if (b.id === 'traduire') { const p = document.createElement('p'); p.className = 'trad'; p.textContent = L.ph[L.iph].fr; b.replaceWith(p); p.scrollIntoView({ block: 'nearest' }); }
  };
  // glisser pour fermer (panneau bas ou haut)
  let py = null;
  L.pan.ontouchstart = e => { py = L.pan.scrollTop <= 0 || L.pan.classList.contains('haut') ? e.touches[0].clientY : null; };
  L.pan.ontouchend = e => { if (py === null || aCote.matches) return; const d = e.changedTouches[0].clientY - py, h = L.pan.classList.contains('haut'); if (h ? d < -60 && L.pan.scrollTop + L.pan.clientHeight >= L.pan.scrollHeight - 2 : d > 60 && L.pan.scrollTop <= 0) ferme(); };
}
const X = '<button class="fermer" aria-label="Fermer">×</button>';
function videPanneau() { L.pan.innerHTML = '<div class="vide"><p>Touche un mot pour voir son sens.</p><p>Reste appuyé sur une phrase pour la traduire.</p><p>Les pointillés signalent une tournure de grammaire.</p></div>'; }
function eteint() { $$('.actif', L.art).forEach(e => e.classList.remove('actif')); }
function montre(el) { const r = el.getBoundingClientRect(); const ferme = L.pan.classList.contains('ferme'); if (ferme || !aCote.matches) { const haut = (r.top + r.bottom) / 2 > innerHeight * .5; if (ferme || L.pan.classList.contains('haut') !== haut) { L.pan.style.transition = 'none'; L.pan.classList.add('ferme'); L.pan.classList.toggle('haut', haut); L.pan.classList.toggle('bas', !haut); L.pan.offsetHeight; L.pan.style.transition = ''; } } L.pan.classList.remove('ferme'); L.pan.scrollTop = 0; }
function ferme() { eteint(); L.pan.classList.add('ferme'); if (aCote.matches) videPanneau(); }
const pastilles = ids => ids.length ? `<div class="pastilles">${ids.map(g => `<button data-g="${g}"><span class="jp" lang="ja">${ech(G[g].m)}</span><small>${ech(G[g].nom)}</small></button>`).join('')}</div>` : '';
function ouvreMot(w) {
  eteint(); w.classList.add('actif'); L.iph = +w.parentNode.dataset.ph; L.k = +w.dataset.k;
  L.refaire = () => {
    const ph = L.ph[L.iph], m = ph.t[L.k], ids = [...new Set((ph.g || []).filter(([, a, b]) => L.k >= a && L.k <= b).map(g => g[0]))];
    const base = m.l ? `<span>Forme de base : <span class="jp" lang="ja">${ech(m.l)}${m.lr && m.lr !== m.l ? `（${m.lr}）` : ''}</span></span>` : '';
    const sauvable = !['part', 'cop', 'aux'].includes(m.p);
    L.pan.innerHTML = X + `<h3 class="jp" lang="ja">${motHtml(m)}</h3><p class="sens">${ech(m.g)}</p><div class="infos">${m.n ? `<span class="niv">${m.n}</span>` : ''}<span>${NATURES[m.p] || ''}</span>${base}</div>${pastilles(ids)}
      <div class="rang">${sauvable ? `<button class="btn" id="sauve" aria-pressed="${indexMot(m) >= 0}">${indexMot(m) >= 0 ? 'Mot sauvegardé' : 'Sauvegarder'}</button>` : ''}<button class="btn" id="traduire">Traduire la phrase</button></div>`;
  };
  L.refaire(); montre(w);
}
function ouvrePhrase(i, el) {
  eteint(); el.classList.add('actif'); L.iph = i;
  L.refaire = () => { const ph = L.ph[i]; L.pan.innerHTML = X + `<p class="sens">${ech(ph.fr)}</p>${pastilles([...new Set((ph.g || []).map(g => g[0]))])}`; };
  L.refaire(); montre(el);
}
const base = m => m.l || m.s;
const indexMot = m => S.mots.findIndex(x => x.m === base(m) && x.g === m.g);
function basculeMot() {
  const ph = L.ph[L.iph], m = ph.t[L.k], i = indexMot(m);
  if (i >= 0) S.mots.splice(i, 1);
  else S.mots.unshift({ m: base(m), r: m.l ? m.lr || '' : (m.f || []).map(a => a[1] || a[0]).join(''), g: m.g, n: m.n || '', av: ph.t.slice(0, L.k).map(t => t.s).join(''), s: m.s, ap: ph.t.slice(L.k + 1).map(t => t.s).join(''), fr: ph.fr, t: L.t.id, d: Date.now() });
  garde();
}

/* ---------- grammaire ---------- */
function fiche(id, sauf) {
  const g = G[id], autres = D.textes.filter(t => t.gram.includes(id) && t.id !== sauf);
  return `<div class="fiche"><h3 class="jp" lang="ja">${ech(g.m)}</h3><p class="sens">${ech(g.nom)}</p><span class="niv">${g.n}</span>
    <dl><dt>Formation</dt><dd>${ech(g.form)}</dd><dt>Explication</dt><dd>${ech(g.exp)}</dd><dt>Exemple${g.ex.length > 1 ? 's' : ''}</dt>${g.ex.map(e => `<dd class="ex"><span class="jp" lang="ja">${ruby(e.f)}</span><br>${ech(e.fr)}</dd>`).join('')}<dt>Attention</dt><dd>${ech(g.piege)}</dd>
    ${autres.length ? `<dt>${sauf ? 'Aussi dans' : 'Dans les textes'}</dt><dd>${autres.map(t => `<a class="lien jp" lang="ja" href="#/texte/${t.id}">${ech(t.titre)}</a>`).join('')}</dd>` : ''}</dl></div>`;
}
let cherche = '';
function grammaire(id) {
  if (id && G[id]) { vue.innerHTML = `<div class="page" style="max-width:720px"><button class="retour" id="rg">‹ Grammaire</button>${fiche(id)}</div>`; $('#rg').onclick = () => { location.hash = '#/grammaire'; }; scrollTo(0, 0); return; }
  vue.innerHTML = `<div class="page"><h1>Grammaire</h1><input class="champ" type="search" placeholder="Chercher : ながら, si, pouvoir…" aria-label="Chercher une tournure" value="${ech(cherche)}"><div id="lg"></div></div>`;
  const liste = () => {
    const q = cherche.trim().toLowerCase(), ok = Object.entries(G).filter(([, g]) => !q || (g.m + ' ' + g.nom + ' ' + g.exp).toLowerCase().includes(q));
    $('#lg').innerHTML = NIV.map(n => [n, ok.filter(([, g]) => g.n === n)]).filter(x => x[1].length).map(([n, l]) => `<h2>${n}</h2><div class="liste">${l.map(([i, g]) => `<a href="#/grammaire/${i}"><span class="corps2"><span class="jp" lang="ja">${ech(g.m)}</span><br><span class="petit">${ech(g.nom)}</span></span></a>`).join('')}</div>`).join('') || '<p class="vide" style="margin-top:24px">Aucune tournure trouvée.</p>';
  };
  $('.champ').oninput = e => { cherche = e.target.value; liste(); }; liste(); scrollTo(0, 0);
}

/* ---------- mots ---------- */
function mots() {
  vue.innerHTML = `<div class="page"><div class="entete"><h1>Mots</h1>${S.mots.length ? '<button class="btn" id="csv">Exporter pour Anki</button>' : ''}</div>${S.mots.length ? `<p class="petit" style="margin:6px 0 20px">${S.mots.length} mot${S.mots.length > 1 ? 's' : ''} sauvegardé${S.mots.length > 1 ? 's' : ''}</p><div class="liste">${S.mots.map((m, i) => `<div><span class="corps2"><span class="jp" lang="ja">${ech(m.m)}${m.r && m.r !== m.m ? `（${m.r}）` : ''}</span> ${ech(m.g)}<br><span class="phr jp" lang="ja">${ech(m.av)}<b>${ech(m.s)}</b>${ech(m.ap)}</span></span><button class="retirer" data-i="${i}">Retirer</button></div>`).join('')}</div>` : '<p class="vide" style="margin-top:20px">Pendant ta lecture, touche un mot puis « Sauvegarder » : il apparaîtra ici avec sa phrase.</p>'}</div>`;
  vue.onclick = e => {
    const r = e.target.closest('.retirer'); if (r) { S.mots.splice(+r.dataset.i, 1); garde(); const y = scrollY; mots(); scrollTo(0, y); }
    if (e.target.id === 'csv') {
      const q = s => '"' + String(s).replace(/"/g, '""') + '"';
      partage(`shiori-mots-${jour()}.csv`, S.mots.map(m => [m.m, m.r, m.g, `${m.av}<b>${m.s}</b>${m.ap}`, m.n, m.t].map(q).join(';')).join('\n'), 'text/csv');
    }
  };
}
const jour = () => new Date().toISOString().slice(0, 10);
async function partage(nom, contenu, type) {
  const f = new File([contenu], nom, { type });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- réglages ---------- */
async function reglages() {
  const r = S.reg, ligne = (t, c) => `<div class="reg"><span>${t}</span>${c}</div>`;
  vue.innerHTML = `<div class="page" style="max-width:760px"><h1>Réglages</h1><h2>Lecture</h2>
    ${ligne('Mon niveau', choix('niveau', NIV.slice(0, 4).map(n => [n, n]), r.niveau))}
    ${ligne('Furigana', choix('fur', [['tous', 'Tous'], ['dur', 'Au-dessus de mon niveau'], ['aucun', 'Aucun']], r.fur))}
    ${ligne('Police japonaise', choix('police', [['mincho', 'Livre'], ['gothique', 'Moderne']], r.police))}
    ${ligne('Taille du texte', choix('taille', [[18, '18'], [20, '20'], [24, '24'], [28, '28'], [32, '32']], r.taille))}
    <p class="jp" lang="ja" style="font-size:var(--taille);line-height:2.2"><ruby>桜<rt>さくら</rt></ruby>のケーキを<ruby>食<rt>た</rt></ruby>べたい。</p>
    ${ligne('Thème', choix('theme', [['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']], r.theme))}
    <h2>Hors connexion</h2><p id="etat" class="etat ${hors.etat}">${hors.txt || ''}</p><p class="petit" id="stock" style="margin-top:4px"></p>
    <h2>Mes données</h2><p class="petit">Mots, notes et progression restent sur cet appareil. Garde une copie avant de changer d’iPad ou de supprimer l’app.</p>
    <div class="rang"><button class="btn" id="exp">Exporter mes données</button><button class="btn" id="imp">Importer</button><button class="btn" id="notes">Copier mes avis pour Claude</button></div><input type="file" id="fic" accept=".json,application/json" hidden>
    <h2>Sources</h2><p class="petit">Textes originaux écrits pour Shiori avec Claude. Niveaux de vocabulaire : listes de Jonathan Waller (tanos.co.uk, licence CC BY), indicatives car il n’existe pas de liste officielle.</p></div>`;
  vue.onclick = async e => {
    const b = e.target.closest('[data-choix] button');
    if (b) { const k = b.parentNode.dataset.choix; r[k] = k === 'taille' ? +b.dataset.v : b.dataset.v; garde(); apparence(); $$('button', b.parentNode).forEach(x => x.setAttribute('aria-pressed', x === b)); }
    if (e.target.id === 'exp') partage(`shiori-donnees-${jour()}.json`, JSON.stringify(S), 'application/json');
    if (e.target.id === 'imp') $('#fic').click();
    if (e.target.id === 'notes') {
      const l = v => Object.entries(S.note).filter(x => x[1] === v).map(x => x[0]).join(', ') || 'rien', txt = `Aimé : ${l(1)}. Pas aimé : ${l(-1)}. Lus : ${Object.keys(S.lu).length}.`;
      try { await navigator.clipboard.writeText(txt); annonce('Copié. Colle-le dans ta conversation avec Claude.'); } catch { partage('shiori-avis.txt', txt, 'text/plain'); }
    }
  };
  $('#fic').onchange = async e => {
    try { const x = JSON.parse(await e.target.files[0].text()); if (!x.reg || !Array.isArray(x.mots)) throw 0; if (!confirm('Remplacer les données de cet appareil par celles du fichier ?')) return; localStorage.setItem('shiori', JSON.stringify(x)); S = charge(); apparence(); reglages(); annonce('Données importées.'); }
    catch { annonce('Ce fichier n’est pas un export de Shiori.'); }
  };
  scrollTo(0, 0); verifieHors();
  const p = await navigator.storage?.persisted?.(); const s = $('#stock'); if (s) s.textContent = p ? 'Stockage protégé : iPadOS ne l’effacera pas tout seul.' : 'Stockage normal. Ouvre Shiori depuis son icône sur l’écran d’accueil pour mieux le protéger.';
}

/* ---------- navigation ---------- */
function route() {
  clearTimeout(avance.t); garde();
  const [, page = '', id] = location.hash.split('/'); L = null; vue.onclick = null;
  document.body.classList.toggle('lit', page === 'texte');
  $$('#onglets a').forEach(a => a.getAttribute('href') === '#/' + page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  try { sessionStorage.vu = 1; localStorage.setItem('shiori-ecran', JSON.stringify([location.hash, Date.now()])); } catch {}
  if (page === 'texte') lecteur(id); else if (page === 'mots') { mots(); scrollTo(0, 0); } else if (page === 'grammaire') grammaire(id); else if (page === 'reglages') reglages(); else { bibliotheque(); scrollTo(0, 0); }
}
addEventListener('hashchange', route);
addEventListener('keydown', e => { if (e.key === 'Escape' && L) ferme(); });
history.scrollRestoration = 'manual';
apparence();
navigator.storage?.persist?.().catch(() => {});
// si iPadOS a fermé l'app en pleine lecture, on rouvre le texte
try { const [h, d] = JSON.parse(localStorage.getItem('shiori-ecran') || '[]'); if (!location.hash && h?.startsWith('#/texte/') && Date.now() - d < 216e5 && !sessionStorage.vu) history.replaceState(null, '', h); } catch {}
if (!location.hash) history.replaceState(null, '', '#/');
route();
