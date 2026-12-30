/* IS-OSINT89 – logique de l'application (interface en français) */
'use strict';

var MAIN_ID = 'L1rEYQ';                       // start.me/p/L1rEYQ/osint4all
var MAIN_URL = 'https://start.me/p/L1rEYQ/osint4all';
var MAX_RESULTS = 150;
var OLD_DAYS = 30;

/* ------------------------------------------------------------------ */
/*  Pont natif (avec repli pour tester dans un navigateur de bureau)  */
/* ------------------------------------------------------------------ */
var A = window.Android || (function () {
  var ls = window.localStorage;
  return {
    get: function (k) { return ls.getItem(k); },
    set: function (k, v) { ls.setItem(k, v); return true; },
    del: function (k) { ls.removeItem(k); },
    fetch: function (id, url) {
      window.fetch(url).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      }).then(function (t) { ls.setItem('fetch_' + id, t); window.onFetch(id, true, ''); })
        .catch(function (e) { window.onFetch(id, false, String(e)); });
    },
    openExternal: function (u) { window.open(u, '_blank'); },
    openInternal: function (u) { window.open(u, '_blank'); },
    share: function (t, u) { console.log('share', t, u); },
    copy: function (t) { if (navigator.clipboard) navigator.clipboard.writeText(t); },
    toast: function (m) { console.log('toast', m); },
    isNight: function () { return !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); },
    setBars: function () {},
    version: function () { return 'web'; },
    versionCode: function () { return 0; }
  };
})();

/* ------------------------------------------------------------------ */
/*  Outils                                                             */
/* ------------------------------------------------------------------ */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function clean(s) { return s == null ? '' : String(s).replace(/\s+/g, ' ').trim(); }
function host(u) {
  var m = /^[a-z]+:\/\/([^\/?#:]+)/i.exec(u || '');
  return m ? m[1].replace(/^www\./, '') : u;
}
function hue(s) {
  var h = 0;
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}
function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
function isDead(l) {
  var s = +l.s || 0;
  return s === 404 || s === 410 || (s >= 500 && s <= 599);
}
function plural(n, w) { return n + ' ' + w + (n > 1 ? 's' : ''); }
function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch (e) { return iso; }
}
function $(id) { return document.getElementById(id); }

var ICONS = [
  [/e-?mail|mail/, '📧'], [/username|user|pseudo/, '👤'], [/people|person|identity|name|individu/, '🧑'],
  [/phone|sms|telephon|mobile|whatsapp/, '📱'], [/face|image|photo|picture|reverse|visual/, '🖼️'],
  [/video|youtube|stream|tiktok/, '🎬'], [/map|geo|location|gps|satellite|address|street/, '🗺️'],
  [/domain|dns|whois|website|url|ip\b|ipv|network|infra|host|cert/, '🌐'],
  [/social|twitter|facebook|instagram|reddit|telegram|linkedin|discord|forum|snapchat/, '💬'],
  [/crypto|bitcoin|blockchain|wallet|ethereum/, '🪙'], [/dark|\btor\b|onion|deep/, '🧅'],
  [/leak|breach|password|hash|credential|paste/, '🔓'], [/threat|malware|virus|cyber|ioc|ransom/, '🛡️'],
  [/privacy|security|secure|opsec|anonym/, '🔒'], [/vehicle|car\b|plane|flight|aircraft|ship|vessel|maritime|transport|train/, '✈️'],
  [/company|business|corporate|financ|aml|sanction|trade/, '🏢'], [/news|rss|media|press|journal/, '📰'],
  [/archive|cache|wayback|history/, '🗄️'], [/search|engine|unified/, '🔍'], [/tool|kit|utilit/, '🧰'],
  [/generat|fake|sock|throwaway|disposable|burner/, '🎭'], [/download|extract/, '⬇️'], [/weather|climat/, '⛅'],
  [/file|upload|document|pdf|metadata|exif/, '📁'], [/translat|language/, '🌍'], [/resource|guide|learn|train|course|blog|book|reading/, '📚'],
  [/sandbox|emulat|virtual/, '🧪'], [/productiv|note|writ/, '📝'], [/analyt|stat|trend|graph/, '📊'],
  [/code|github|developer|api|osint framework/, '💻'], [/clock|time/, '🕒'], [/communic|chat|messag/, '📨'],
  [/govern|law|court|legal|public record/, '⚖️'], [/job|employ|resume|cv/, '💼'], [/date|dating/, '❤️'],
  [/game|gaming|xbox|psn/, '🎮'], [/resolver/, '🧩']
];
function iconFor(title) {
  var t = norm(title);
  for (var i = 0; i < ICONS.length; i++) if (ICONS[i][0].test(t)) return ICONS[i][1];
  return '🔗';
}

/* ------------------------------------------------------------------ */
/*  Analyse d'une page start.me (JSON)                                 */
/* ------------------------------------------------------------------ */
function parsePage(j, id) {
  var p = j.page || j;
  var cats = [];
  (p.columns || []).forEach(function (col) {
    (col.widgets || []).forEach(function (w) {
      var it = w.items;
      if (!it || typeof it !== 'object') return;
      var folders = {};
      (it.folders || []).forEach(function (f) { if (f) folders[f.id] = clean(f.title); });
      var links = [], seen = {};
      function add(l, fold) {
        if (!l || !l.url) return;
        var u = String(l.url).trim();
        if (seen[u]) return;
        seen[u] = 1;
        links.push({
          t: clean(l.title) || host(u), u: u, d: clean(l.description),
          s: l.status_code || 0, f: fold || folders[l.folder_id] || ''
        });
      }
      (it.links || []).forEach(function (l) { add(l); });
      (it.folders || []).forEach(function (f) {
        ((f && (f.links || f.items)) || []).forEach(function (l) { add(l, clean(f.title)); });
      });
      (it.feeds || []).forEach(function (fd) {
        if (fd && fd.url) add({ title: (clean(fd.name) || 'Flux') + ' (flux RSS)', url: fd.url });
      });
      if (links.length) cats.push({ t: clean(w.title) || 'Sans titre', links: links });
    });
  });
  return { id: id, title: clean(p.title) || id, url: p.url || ('https://start.me/p/' + id), cats: cats };
}

function startmeIds(col) {
  var ids = [], seen = {};
  seen[col.id] = 1;
  col.cats.forEach(function (c) {
    c.links.forEach(function (l) {
      var m = /start\.me\/p\/([A-Za-z0-9]+)/.exec(l.u);
      if (m && !seen[m[1]]) { seen[m[1]] = 1; ids.push(m[1]); }
    });
  });
  return ids;
}
function countLinks(col) {
  return col.cats.reduce(function (n, c) { return n + c.links.length; }, 0);
}

/* ------------------------------------------------------------------ */
/*  État & stockage                                                    */
/* ------------------------------------------------------------------ */
var DATA = null;      // { updated, collections: [...] }
var FAVS = [];        // [{u,t,c,col}]
var SET = { theme: 'auto', hideDead: false, favicons: true };
var MINE = [];        // liens ajoutés par l'utilisateur : [{t,u,d,c}]
var MAJ = null, MAJ_TXT = '', MAJ_MANUEL = false;   // mise à jour de l'application
var STACK = [{ v: 'home' }];
var CUR = 0;          // collection affichée
var QUERY = '';
var REG = [];         // liens affichés (pour retrouver un lien depuis le DOM)

function load(key, def) {
  try { var s = A.get(key); return s ? JSON.parse(s) : def; } catch (e) { return def; }
}
function save(key, val) { A.set(key, JSON.stringify(val)); }

/* « Mes liens » : une collection en plus, gardée à part (clé « mine ») pour que les
   mises à jour de start.me n'y touchent jamais. */
var MINE_ID = 'mine';
function placeMine() {
  var cur = DATA && DATA.collections[CUR] ? DATA.collections[CUR].id : null;
  var cols = DATA ? DATA.collections.filter(function (c) { return c.id !== MINE_ID; }) : [];
  if (MINE.length) {
    var cats = [], idx = {};
    MINE.forEach(function (m) {
      var t = m.c || 'Divers';
      if (!(t in idx)) { idx[t] = cats.length; cats.push({ t: t, links: [] }); }
      cats[idx[t]].links.push({ t: m.t, u: m.u, d: m.d || '', s: 0, f: '' });
    });
    cols.push({ id: MINE_ID, title: 'Mes liens', url: '', cats: cats });
  }
  DATA = cols.length ? { updated: DATA ? DATA.updated : null, collections: cols } : null;
  CUR = 0;
  cols.forEach(function (c, i) { if (c.id === cur) CUR = i; });
}
function hasStartme() { return !!DATA && DATA.collections.some(function (c) { return c.id !== MINE_ID; }); }
function saveData() {
  save('data', { updated: DATA.updated, collections: DATA.collections.filter(function (c) { return c.id !== MINE_ID; }) });
}
function mineIndex(u) {
  for (var i = 0; i < MINE.length; i++) if (MINE[i].u === u) return i;
  return -1;
}

function favIndex(u) {
  for (var i = 0; i < FAVS.length; i++) if (FAVS[i].u === u) return i;
  return -1;
}
function toggleFav(l) {
  var i = favIndex(l.u);
  if (i >= 0) { FAVS.splice(i, 1); A.toast('Retiré des favoris'); }
  else { FAVS.unshift({ u: l.u, t: l.t, d: l.d, s: l.s, c: l.c || '', col: l.col || '' }); A.toast('Ajouté aux favoris'); }
  save('favs', FAVS);
}

/* ------------------------------------------------------------------ */
/*  Téléchargement                                                     */
/* ------------------------------------------------------------------ */
var PENDING = {}, SEQ = 0;
window.onFetch = function (id, ok, info) {
  var p = PENDING[id];
  if (!p) return;
  delete PENDING[id];
  if (!ok) { p.reject(new Error(info || 'erreur réseau')); return; }
  var txt = A.get('fetch_' + id);
  A.del('fetch_' + id);
  try { p.resolve(JSON.parse(txt)); } catch (e) { p.reject(new Error('réponse illisible')); }
};
function fetchJson(url) {
  return new Promise(function (resolve, reject) {
    var id = 'r' + (++SEQ);
    PENDING[id] = { resolve: resolve, reject: reject };
    A.fetch(id, url);
  });
}
function pageJson(id) { return 'https://start.me/p/' + id + '.json'; }

function busy(on, txt, frac) {
  $('busy').classList.toggle('hidden', !on);
  if (txt) $('busyTxt').textContent = txt;
  if (frac != null) $('busyBar').style.width = Math.round(frac * 100) + '%';
}

var UPDATING = false;
function update() {
  if (UPDATING) return;
  UPDATING = true;
  busy(true, 'Connexion à start.me…', 0.03);
  fetchJson(pageJson(MAIN_ID)).then(function (j) {
    var main = parsePage(j, MAIN_ID);
    if (!main.cats.length) throw new Error('page vide');
    var cols = [main], ids = startmeIds(main), echecs = [], i = 0;
    function next() {
      if (i >= ids.length) return Promise.resolve();
      var id = ids[i++];
      busy(true, 'Collections liées : ' + i + ' / ' + ids.length, 0.1 + 0.9 * (i / (ids.length + 1)));
      return fetchJson(pageJson(id)).then(function (sj) {
        var c = parsePage(sj, id);
        if (c.cats.length) cols.push(c);
      }, function () {
        echecs.push(id);
        // page indisponible : on garde la copie déjà présente sur le téléphone
        if (DATA) DATA.collections.forEach(function (o) { if (o.id === id) cols.push(o); });
      }).then(next);
    }
    return next().then(function () {
      var prevId = DATA && DATA.collections[CUR] ? DATA.collections[CUR].id : MAIN_ID;
      DATA = { updated: new Date().toISOString(), collections: cols };
      saveData();
      placeMine();
      cols = DATA.collections;
      CUR = 0;
      for (var k = 0; k < cols.length; k++) if (cols[k].id === prevId) CUR = k;
      var n = cols.reduce(function (s, c) { return s + countLinks(c); }, 0);
      busy(false);
      A.toast(n + ' liens dans ' + plural(cols.length, 'collection') +
        (echecs.length ? ' (' + echecs.length + ' page(s) indisponible(s))' : ''));
      STACK = [{ v: 'home' }];
      render();
    });
  }).catch(function (e) {
    busy(false);
    A.toast('start.me ne répond pas (' + e.message + '). ' + (hasStartme() ? 'Vos liens déjà téléchargés restent disponibles.' : 'Réessayez plus tard ou ajoutez vos propres liens.'));
    render();
  }).then(function () { UPDATING = false; });
}

/* ------------------------------------------------------------------ */
/*  Thème                                                              */
/* ------------------------------------------------------------------ */
var NIGHT = false;
function applyTheme() {
  var dark = SET.theme === 'dark' || (SET.theme === 'auto' && NIGHT);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  A.setBars(dark ? '#0d1117' : '#f4f6fa', !dark);
}
window.onNightChanged = function (n) { NIGHT = !!n; applyTheme(); };

/* ------------------------------------------------------------------ */
/*  Rendu                                                              */
/* ------------------------------------------------------------------ */
function topView() { return STACK[STACK.length - 1]; }
function go(v) { STACK.push(v); render(); $('view').scrollTop = 0; }
function setTab(tab) {
  STACK = [{ v: tab }];
  QUERY = '';
  render();
  $('view').scrollTop = 0;
}

function header(title, sub) {
  $('hTitle').textContent = title;
  if (title === 'IS-OSINT89') $('hTitle').insertAdjacentHTML('beforeend', ' <small>v' + esc(A.version()) + '</small>');
  $('hSub').textContent = sub || '';
  var root = STACK.length === 1;
  $('btnBack').classList.toggle('hidden', root);
  $('logo').classList.toggle('hidden', !root);
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.classList.toggle('on', b.getAttribute('data-tab') === STACK[0].v);
  });
}

function render() {
  REG = [];
  var v = topView();
  if (v.v === 'home') renderHome();
  else if (v.v === 'cat') renderCat(v);
  else if (v.v === 'favs') renderFavs();
  else if (v.v === 'settings') renderSettings();
}

function visible(links) {
  return SET.hideDead ? links.filter(function (l) { return !isDead(l); }) : links;
}

function linkRow(l, where) {
  var i = REG.push(l) - 1;
  var h = hue(host(l.u));
  var fav = favIndex(l.u) >= 0;
  var img = SET.favicons
    ? '<img loading="lazy" alt="" src="https://f.start.me/' + esc(host(l.u)) + '" onerror="this.remove()">' : '';
  return '<div class="link" data-i="' + i + '">' +
    '<div class="av" style="--h:' + h + '">' + esc((l.t || '?').charAt(0).toUpperCase()) + img + '</div>' +
    '<div class="lt"><div class="t">' + esc(l.t) + (isDead(l) ? '<span class="badge">hors service</span>' : '') + '</div>' +
    '<div class="u">' + esc(host(l.u)) + '</div>' +
    (l.d ? '<div class="d">' + esc(l.d) + '</div>' : '') +
    (where ? '<div class="w">' + esc(where) + '</div>' : '') + '</div>' +
    '<button class="star' + (fav ? ' on' : '') + '" data-star="' + i + '" aria-label="Favori">' + (fav ? '★' : '☆') + '</button></div>';
}

function emptyState() {
  return '<div class="empty"><div class="big">🛰️</div><h3>Bienvenue dans IS-OSINT89</h3>' +
    '<p>L\'application va télécharger les liens de la boîte à outils OSINT4ALL et des collections liées ' +
    '(connexion Internet requise une seule fois). Ensuite, tout fonctionne hors ligne.</p>' +
    '<button class="btn" data-act="update">Télécharger les liens</button><br>' +
    '<button class="btn sec2" data-act="addMine">Ajouter un lien</button></div>';
}

function renderHome() {
  var view = $('view');
  if (!DATA) {
    header('IS-OSINT89', 'Boîte à outils OSINT');
    view.innerHTML = emptyState();
    return;
  }
  var col = DATA.collections[CUR] || DATA.collections[0];
  header('IS-OSINT89', col.title + ' · ' + plural(countLinks(col), 'lien'));
  var age = hasStartme() ? (Date.now() - new Date(DATA.updated).getTime()) / 864e5 : 0;
  var tot = 0, nc = 0;
  DATA.collections.forEach(function (c) { tot += countLinks(c); nc += c.cats.length; });
  var html = '<div class="hero" id="hero"><div class="heroTxt"><div class="h1">IS-OSINT89</div>' +
    '<div class="h2">Boîte à outils OSINT</div>' +
    '<div class="h3">' + plural(tot, 'outil') + ' · ' + plural(nc, 'catégorie') + '</div></div></div>' +
    '<div class="search"><input id="q" type="search" placeholder="Rechercher un outil…" value="' + esc(QUERY) + '"></div>';
  html += majCarte();
  if (!hasStartme()) {
    html += '<div class="banner">Liens start.me pas encore téléchargés<button data-act="update">Télécharger</button></div>';
  }
  if (age > OLD_DAYS) {
    html += '<div class="banner">Données du ' + esc(fmtDate(DATA.updated)) + '<button data-act="update">Mettre à jour</button></div>';
  }
  html += '<div class="chips"><button class="chip plus" data-act="addMine">+ Ajouter un lien</button>' + DATA.collections.map(function (c, i) {
    return '<button class="chip' + (i === CUR ? ' on' : '') + '" data-col="' + i + '">' +
      esc(c.title) + '<small>' + countLinks(c) + '</small></button>';
  }).join('') + '</div><div id="res"></div>';
  view.innerHTML = html;
  $('q').addEventListener('input', function () { QUERY = this.value; renderResults(); });
  renderResults();
}

function renderResults() {
  REG = [];
  var res = $('res');
  var col = DATA.collections[CUR] || DATA.collections[0];
  var q = norm(QUERY).trim();
  document.querySelector('.chips').classList.toggle('hidden', !!q);
  $('hero').classList.toggle('hidden', !!q);
  if (!q) {
    res.innerHTML = '<div class="grid">' + col.cats.map(function (c, i) {
      var n = visible(c.links).length;
      return '<button class="tile" data-cat="' + i + '" style="--h:' + hue(c.t) + '">' +
        '<div class="em">' + iconFor(c.t) + '</div><div class="tt">' + esc(c.t) + '</div>' +
        '<div class="nb">' + plural(n, 'lien') + '</div></button>';
    }).join('') + '</div>';
    return;
  }
  var words = q.split(/\s+/), out = [], total = 0;
  DATA.collections.forEach(function (c) {
    c.cats.forEach(function (cat) {
      visible(cat.links).forEach(function (l) {
        var hay = norm(l.t + ' ' + l.u + ' ' + l.d + ' ' + cat.t);
        for (var w = 0; w < words.length; w++) if (hay.indexOf(words[w]) < 0) return;
        total++;
        if (out.length < MAX_RESULTS) out.push({ l: l, cat: cat, col: c });
      });
    });
  });
  if (!total) {
    res.innerHTML = '<div class="empty"><div class="big">🔎</div><h3>Aucun résultat</h3><p>Essayez un autre mot-clé.</p></div>';
    return;
  }
  res.innerHTML = '<div class="sec">' + plural(total, 'résultat') + (total > MAX_RESULTS ? ' — ' + MAX_RESULTS + ' premiers affichés' : '') + '</div>' +
    '<div class="list">' + out.map(function (r) {
      var l = withCtx(r.l, r.cat, r.col);
      var where = (DATA.collections.length > 1 ? r.col.title + ' › ' : '') + r.cat.t;
      return linkRow(l, where);
    }).join('') + '</div>';
}

function withCtx(l, cat, col) {
  return { t: l.t, u: l.u, d: l.d, s: l.s, f: l.f, c: cat.t, col: col.title };
}

function renderCat(v) {
  var col = DATA.collections[v.col], cat = col && col.cats[v.cat];
  if (!cat) { STACK.pop(); render(); return; }
  var links = visible(cat.links);
  header(cat.t, col.title + ' · ' + plural(links.length, 'lien'));
  var f = v.filter || '';
  var html = '<div class="search"><input id="qc" type="search" placeholder="Filtrer cette catégorie…" value="' + esc(f) + '"></div><div id="cres"></div>';
  $('view').innerHTML = html;
  $('qc').addEventListener('input', function () { v.filter = this.value; drawCat(v, col, cat); });
  drawCat(v, col, cat);
}

function drawCat(v, col, cat) {
  REG = [];
  var q = norm(v.filter || '').trim();
  var links = visible(cat.links).filter(function (l) {
    return !q || norm(l.t + ' ' + l.u + ' ' + l.d).indexOf(q) >= 0;
  });
  if (!links.length) {
    $('cres').innerHTML = '<div class="empty"><div class="big">🔎</div><p>Aucun lien ne correspond.</p></div>';
    return;
  }
  var groups = {}, order = [];
  links.forEach(function (l) {
    var g = l.f || '';
    if (!groups[g]) { groups[g] = []; order.push(g); }
    groups[g].push(l);
  });
  $('cres').innerHTML = order.map(function (g) {
    return (g ? '<div class="sec">' + esc(g) + '</div>' : '') + '<div class="list">' +
      groups[g].map(function (l) { return linkRow(withCtx(l, cat, col)); }).join('') + '</div>';
  }).join('');
}

function renderFavs() {
  header('Favoris', plural(FAVS.length, 'outil'));
  if (!FAVS.length) {
    $('view').innerHTML = '<div class="empty"><div class="big">☆</div><h3>Aucun favori</h3>' +
      '<p>Touchez l\'étoile à côté d\'un outil pour le retrouver ici.</p></div>';
    return;
  }
  $('view').innerHTML = '<div class="list" style="margin-top:4px">' + FAVS.map(function (l) {
    return linkRow(l, [l.col, l.c].filter(Boolean).join(' › '));
  }).join('') + '</div>';
}

function renderSettings() {
  header('Réglages', 'IS-OSINT89 ' + A.version());
  var nLinks = 0, nCats = 0;
  if (hasStartme()) DATA.collections.forEach(function (c) { if (c.id === MINE_ID) return; nLinks += countLinks(c); nCats += c.cats.length; });
  function seg(val, lbl) {
    return '<button data-theme="' + val + '"' + (SET.theme === val ? ' class="on"' : '') + '>' + lbl + '</button>';
  }
  var h = '<div class="sec">Apparence</div><div class="card">' +
    '<div class="row"><div class="lbl">Thème</div><div class="seg">' + seg('auto', 'Auto') + seg('light', 'Clair') + seg('dark', 'Sombre') + '</div></div>' +
    '<div class="row"><div class="lbl">Icônes des sites<small>Affiche le logo des sites (nécessite Internet)</small></div>' +
    '<button class="sw' + (SET.favicons ? ' on' : '') + '" data-set="favicons" aria-label="Icônes"></button></div></div>' +
    '<div class="sec">Liens</div><div class="card">' +
    '<div class="row"><div class="lbl">Masquer les liens hors service<small>Liens signalés par start.me comme introuvables (404, 410) ou en erreur serveur (5xx)</small></div>' +
    '<button class="sw' + (SET.hideDead ? ' on' : '') + '" data-set="hideDead" aria-label="Masquer"></button></div></div>' +
    '<div class="sec">Données</div><div class="card">' +
    (hasStartme()
      ? '<div class="row"><div class="lbl">Dernière mise à jour<small>' + esc(fmtDate(DATA.updated)) + ' — ' +
        plural(DATA.collections.length - (MINE.length ? 1 : 0), 'collection') + ', ' + plural(nCats, 'catégorie') + ', ' + plural(nLinks, 'lien') + '</small></div></div>'
      : '<div class="row"><div class="lbl">Aucune donnée téléchargée</div></div>') +
    '<div class="row"><button class="act" data-act="update">Mettre à jour les liens</button></div>' +
    (FAVS.length ? '<div class="row"><button class="danger" data-act="clearFavs">Effacer ' + plural(FAVS.length, 'favori') + '</button></div>' : '') +
    '</div>' +
    '<div class="sec">Mes liens</div><div class="card">' +
    '<div class="row"><div class="lbl">' + (MINE.length ? plural(MINE.length, 'lien') : 'Aucun lien ajouté') +
    '<small>Gardés sur ce téléphone, même si start.me change ou disparaît. Pour modifier ou supprimer un lien, touchez-le.</small></div>' +
    '<button class="act" data-act="addMine">Ajouter</button></div></div>' +
    '<div class="sec">Application</div>' + (MAJ ? majCarte() : '<div class="card"><div class="row"><div class="lbl">IS-OSINT89 ' + esc(A.version()) +
    '<small>Nouvelles versions sur GitHub</small></div><button class="act" data-act="majVoir">Vérifier</button></div></div>');
  if (DATA) {
    h += '<div class="sec">Collections</div><div class="card">' + DATA.collections.map(function (c, i) {
      return '<div class="row"><div class="lbl">' + esc(c.title) + '<small>' + plural(c.cats.length, 'catégorie') + ' · ' +
        plural(countLinks(c), 'lien') + '</small></div><button class="act" data-col="' + i + '">Voir</button></div>';
    }).join('') + '</div>';
  }
  h += '<div class="note">Les liens proviennent de la page publique start.me « OSINT4ALL » (auteur : socmint) ' +
    'et des pages start.me qu\'elle référence. IS-OSINT89 n\'est pas affilié à start.me. ' +
    'Utilisez ces outils dans le respect de la loi et de la vie privée.</div>';
  $('view').innerHTML = h;
}

/* ------------------------------------------------------------------ */
/*  Feuille d'actions (ouvrir / navigateur / partager / copier / ★)   */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/*  Mise à jour de l'application (GitHub)                              */
/* ------------------------------------------------------------------ */
function majCarte() {
  if (!MAJ) return '';
  return '<div class="card maj"><b>Version ' + esc(MAJ.versionName) + ' disponible</b>' +
    (MAJ.notes ? '<div class="mn">' + esc(MAJ.notes) + '</div>' : '') +
    '<button class="btn" data-act="majInstaller">Installer</button>' +
    '<div class="mt" id="majTxt">' + esc(MAJ_TXT || 'Vos favoris et vos liens sont conservés.') + '</div></div>';
}
function majVoir(manuel) {
  if (!A.majChercher) return;
  MAJ_MANUEL = !!manuel;
  if (manuel) A.toast('Recherche d\'une nouvelle version…');
  A.majChercher();
}
function majEtat(t) { MAJ_TXT = t; if ($('majTxt')) $('majTxt').textContent = t; }
window.onMaj = function (txt) {
  var m = null;
  try { m = txt ? JSON.parse(txt) : null; } catch (e) { m = null; }
  var manuel = MAJ_MANUEL;
  MAJ_MANUEL = false;
  if (!m || !m.versionCode) { if (manuel) A.toast('Vérification impossible. Vérifiez la connexion Internet.'); return; }
  if (m.versionCode > A.versionCode()) {
    MAJ = m;
    if (STACK.length === 1 && !QUERY && !sheetOpen() && (topView().v === 'home' || topView().v === 'settings')) render();
  } else {
    MAJ = null;
    if (manuel) A.toast('IS-OSINT89 est à jour (version ' + A.version() + ').');
  }
};
window.onMajProgres = function (p) { majEtat(p >= 100 ? 'Confirmez l\'installation…' : 'Téléchargement : ' + p + ' %'); };
window.onMajErreur = function (e) { majEtat('Mise à jour impossible : ' + e); };

/* ------------------------------------------------------------------ */
/*  Ajouter / modifier un lien personnel                               */
/* ------------------------------------------------------------------ */
var EDIT = -1;   // index dans MINE, -1 = nouveau
function openForm(i) {
  EDIT = i;
  SHEET_LINK = null;
  var m = i >= 0 ? MINE[i] : { t: '', u: '', c: '', d: '' }, noms = {};
  MINE.forEach(function (x) { noms[x.c || 'Divers'] = 1; });
  var ch = function (id, lbl, val, attr) {
    return '<label class="fl" for="' + id + '">' + lbl + '</label><input class="fi" id="' + id + '" value="' + esc(val) + '" ' + attr + '>';
  };
  $('sheet').innerHTML = '<div class="grab"></div><div class="st">' + (i >= 0 ? 'Modifier le lien' : 'Ajouter un lien') + '</div>' +
    ch('fU', 'Adresse', m.u, 'type="url" inputmode="url" autocapitalize="off" autocorrect="off" placeholder="https://…"') +
    ch('fT', 'Nom', m.t, 'type="text" placeholder="Facultatif"') +
    ch('fC', 'Catégorie', m.c, 'type="text" list="fCs" placeholder="Divers"') +
    '<datalist id="fCs">' + Object.keys(noms).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
    ch('fD', 'Description', m.d, 'type="text" placeholder="Facultatif"') +
    '<div class="fe" id="fE"></div><button class="btn" data-act="saveMine">Enregistrer</button>' +
    '<button class="btn sec2" data-act="closeForm">Annuler</button>';
  $('sheet').classList.remove('hidden');
  $('sheetBg').classList.remove('hidden');
}
function saveForm() {
  var u = $('fU').value.trim();
  if (u && !/^[a-z][a-z0-9+.\-]*:/i.test(u)) u = 'https://' + u;
  if (!/^https?:\/\/[^\s\/?#]+\.[^\s]+$/i.test(u)) { $('fE').textContent = 'Adresse incomplète. Exemple : https://exemple.be'; return; }
  var d = mineIndex(u);
  if (d >= 0 && d !== EDIT) { $('fE').textContent = 'Ce lien est déjà dans « Mes liens ».'; return; }
  var m = { u: u, t: clean($('fT').value) || host(u), c: clean($('fC').value) || 'Divers', d: clean($('fD').value) };
  if (EDIT >= 0) {
    var f = favIndex(MINE[EDIT].u);
    if (f >= 0) { FAVS[f].u = m.u; FAVS[f].t = m.t; FAVS[f].d = m.d; FAVS[f].c = m.c; save('favs', FAVS); }
    MINE[EDIT] = m;
  } else MINE.push(m);
  mineChange('Lien enregistré');
  if (topView().v === 'home') { DATA.collections.forEach(function (c, i) { if (c.id === MINE_ID) CUR = i; }); render(); }
}
function mineChange(msg) {
  save('mine', MINE);
  placeMine();
  closeSheet();
  if (topView().v === 'cat') STACK = [{ v: 'home' }];
  render();
  A.toast(msg);
}

var SHEET_LINK = null;
function openSheet(l) {
  SHEET_LINK = l;
  var fav = favIndex(l.u) >= 0;
  var m = /start\.me\/p\/([A-Za-z0-9]+)/.exec(l.u), colIdx = -1;
  if (m && DATA) DATA.collections.forEach(function (c, i) { if (c.id === m[1]) colIdx = i; });
  $('sheet').innerHTML = '<div class="grab"></div>' +
    '<div class="st">' + esc(l.t) + (isDead(l) ? '<span class="badge">hors service</span>' : '') + '</div>' +
    '<div class="su">' + esc(l.u) + '</div>' +
    (l.d ? '<div class="sd">' + esc(l.d) + '</div>' : '') +
    ((l.col || l.c) ? '<div class="sc">' + esc([l.col, l.c].filter(Boolean).join(' › ')) + '</div>' : '') +
    (colIdx >= 0 ? '<button class="opt" data-sh="col" data-colidx="' + colIdx + '"><span>▦</span>Voir cette collection dans IS-OSINT89</button>' : '') +
    '<button class="opt" data-sh="in"><span>📱</span>Ouvrir dans l\'application</button>' +
    '<button class="opt" data-sh="out"><span>🌐</span>Ouvrir dans le navigateur</button>' +
    '<button class="opt" data-sh="share"><span>⇪</span>Partager</button>' +
    '<button class="opt" data-sh="copy"><span>⧉</span>Copier le lien</button>' +
    (mineIndex(l.u) >= 0 && l.col === 'Mes liens' ? '<button class="opt" data-sh="edit"><span>✎</span>Modifier</button>' +
      '<button class="opt" data-sh="rm"><span>✕</span>Supprimer de mes liens</button>' : '') +
    '<button class="opt" data-sh="fav"><span>' + (fav ? '★' : '☆') + '</span>' + (fav ? 'Retirer des favoris' : 'Ajouter aux favoris') + '</button>';
  $('sheet').classList.remove('hidden');
  $('sheetBg').classList.remove('hidden');
}
function closeSheet() {
  $('sheet').classList.add('hidden');
  $('sheetBg').classList.add('hidden');
  SHEET_LINK = null;
}
function sheetOpen() { return !$('sheet').classList.contains('hidden'); }

/* ------------------------------------------------------------------ */
/*  Évènements                                                         */
/* ------------------------------------------------------------------ */
function refreshStars() {
  document.querySelectorAll('[data-star]').forEach(function (b) {
    var on = favIndex(REG[+b.getAttribute('data-star')].u) >= 0;
    b.classList.toggle('on', on);
    b.textContent = on ? '★' : '☆';
  });
}

document.addEventListener('click', function (e) {
  var t = e.target.closest('button, .link');
  if (!t) return;
  var a;
  if ((a = t.getAttribute('data-star')) != null) {
    toggleFav(REG[+a]);
    if (topView().v === 'favs') render(); else refreshStars();
    return;
  }
  if (t.classList.contains('link')) { openSheet(REG[+t.getAttribute('data-i')]); return; }
  if ((a = t.getAttribute('data-tab'))) { setTab(a); return; }
  if ((a = t.getAttribute('data-cat')) != null) { go({ v: 'cat', col: CUR, cat: +a }); return; }
  if ((a = t.getAttribute('data-col')) != null) {
    CUR = +a;
    save('cur', DATA.collections[CUR].id);
    if (topView().v === 'settings') { setTab('home'); return; }
    renderHome();
    return;
  }
  if ((a = t.getAttribute('data-theme')) != null) { SET.theme = a; save('settings', SET); applyTheme(); renderSettings(); return; }
  if ((a = t.getAttribute('data-set')) != null) { SET[a] = !SET[a]; save('settings', SET); renderSettings(); return; }
  if ((a = t.getAttribute('data-act'))) {
    if (a === 'update') update();
    if (a === 'addMine') openForm(-1);
    if (a === 'saveMine') saveForm();
    if (a === 'closeForm') closeSheet();
    if (a === 'majVoir') majVoir(true);
    if (a === 'majInstaller' && MAJ) { majEtat('Téléchargement…'); A.majInstaller(String(MAJ.apk || ''), String(MAJ.sha256 || '')); }
    if (a === 'clearFavs') { FAVS = []; save('favs', FAVS); A.toast('Favoris effacés'); renderSettings(); }
    return;
  }
  if ((a = t.getAttribute('data-sh')) && SHEET_LINK) {
    var l = SHEET_LINK;
    if (a === 'in') A.openInternal(l.u, l.t);
    else if (a === 'out') A.openExternal(l.u);
    else if (a === 'share') A.share(l.t, l.u);
    else if (a === 'copy') A.copy(l.u);
    else if (a === 'edit') { openForm(mineIndex(l.u)); return; }
    else if (a === 'rm') { MINE.splice(mineIndex(l.u), 1); mineChange('Lien supprimé'); return; }
    else if (a === 'fav') { toggleFav(l); if (topView().v === 'favs') render(); else refreshStars(); }
    else if (a === 'col') {
      CUR = +t.getAttribute('data-colidx');
      save('cur', DATA.collections[CUR].id);
      closeSheet();
      setTab('home');
      return;
    }
    closeSheet();
  }
});

$('sheetBg').addEventListener('click', closeSheet);
$('btnBack').addEventListener('click', function () { window.handleBack(); });
$('btnUpdate').addEventListener('click', update);

/* appelé par le bouton « retour » d'Android : true = géré ici */
window.handleBack = function () {
  if (!$('busy').classList.contains('hidden')) return true;
  if (sheetOpen()) { closeSheet(); return true; }
  if (STACK.length > 1) { STACK.pop(); render(); return true; }
  if (topView().v === 'home' && QUERY) { QUERY = ''; renderHome(); return true; }
  if (topView().v !== 'home') { setTab('home'); return true; }
  return false;
};

/* ------------------------------------------------------------------ */
/*  Démarrage                                                          */
/* ------------------------------------------------------------------ */
(function init() {
  SET = Object.assign(SET, load('settings', {}));
  FAVS = load('favs', []);
  DATA = load('data', null);
  NIGHT = A.isNight();
  applyTheme();
  MINE = load('mine', []) || [];
  if (!DATA || !DATA.collections || !DATA.collections.length) DATA = null;
  placeMine();
  if (DATA) {
    var cid = load('cur', MAIN_ID);
    DATA.collections.forEach(function (c, i) { if (c.id === cid) CUR = i; });
  }
  render();
  if (!hasStartme()) setTimeout(update, 400);
  setTimeout(function () { majVoir(false); }, 1500);
})();

if (typeof module !== 'undefined') module.exports = { parsePage: parsePage, startmeIds: startmeIds, iconFor: iconFor, isDead: isDead };
