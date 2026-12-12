'use strict';
(() => {
const SUPABASE_URL = 'https://ackxkexybnfqajxahnnq.supabase.co';
const SUPABASE_KEY = 'sb_publishable_67zAEO4kuHqZT5sOfleTuw_R_Qb2EzT';
const DOMAIN = 'sendaplote';
const TTL_DAYS = 14;

/* ---------- Comptes multiples ----------
   Chaque compte garde sa propre session (clé de stockage séparée).
   Chaque fenêtre affiche un compte (mémorisé dans sessionStorage, propre à la fenêtre). */
const ACC_KEY = 'sap.accounts';
const authKey = id => 'sap-auth-' + id;
const getAccounts = () => { try { return JSON.parse(localStorage.getItem(ACC_KEY)) || []; } catch { return []; } };
const saveAccounts = list => localStorage.setItem(ACC_KEY, JSON.stringify(list));
const hasAccount = id => getAccounts().some(a => a.id === id);

const params = new URLSearchParams(location.search);
if (params.has('account')) { sessionStorage.setItem('sap.current', params.get('account')); history.replaceState(null, '', location.pathname); }
let slot = sessionStorage.getItem('sap.current') || localStorage.getItem('sap.last') || getAccounts()[0]?.id || 'new';
if (slot !== 'new' && !hasAccount(slot) && !localStorage.getItem(authKey(slot))) slot = getAccounts()[0]?.id || 'new';
sessionStorage.setItem('sap.current', slot);

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: authKey(slot) } });

function switchTo(id) { sessionStorage.setItem('sap.current', id); location.reload(); }
function addAccount() { if (slot !== 'new') sessionStorage.setItem('sap.prev', slot); localStorage.removeItem(authKey('new')); switchTo('new'); }
function newWindow(id) {
  if (window.sap?.newWindow) window.sap.newWindow(id);
  else window.open(location.pathname + (id ? '?account=' + encodeURIComponent(id) : ''), '_blank');
}
// Une session ouverte dans l'emplacement « nouveau compte » (ou dans le mauvais compte) est rangée sous son propre compte
function adopt(userId) {
  const raw = localStorage.getItem(authKey(slot));
  if (raw) localStorage.setItem(authKey(userId), raw);
  sb.auth.stopAutoRefresh();
  localStorage.removeItem(authKey(slot));
  sessionStorage.removeItem('sap.prev');
  switchTo(userId);
}
// Retirer un compte de cet appareil
async function forget(id) {
  saveAccounts(getAccounts().filter(a => a.id !== id));
  localStorage.removeItem(authKey(id));
  if (localStorage.getItem('sap.last') === id) localStorage.removeItem('sap.last');
  switchTo(getAccounts()[0]?.id || 'new');
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let me = null, profile = null, plotes = [], folder = 'inbox', currentId = null, channel = null, busyAuth = false, animateNext = true;

/* ---------- Icônes (traits, 24x24) ---------- */
const ICONS = {
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2h5"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
  userx: '<circle cx="9" cy="8" r="4"/><path d="M3 21v-1a6 6 0 0 1 12 0v1M17 8l4 4M21 8l-4 4"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  arrivals: '<path d="M12 3v9M8.5 8.5 12 12l3.5-3.5"/><path d="M3 14h5l1.5 3h5L16 14h5v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  departures: '<path d="M21 3 3 10.5l7 3 3 7z"/><path d="M21 3 10 13.5"/>',
  pin: '<path d="M12 17v5"/><path d="M8 3h8l-1 6 3 4H6l3-4z"/>',
  send: '<path d="M21 3 3 10.5l7 3 3 7z"/><path d="M21 3 10 13.5"/>',
  plane: '<path d="M21 3 3 10.5l7 3 3 7z"/><path d="M21 3 10 13.5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  restore: '<path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v6h6"/>',
  delete: '<path d="M4 7h16M6 7l1 13h10l1-13M9 7V4h6v3M10 11l4 5M14 11l-4 5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  forward: '<path d="m15 7 5 5-5 5"/><path d="M20 12H9a5 5 0 0 0-5 5v2"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  window: '<rect x="3" y="5" width="14" height="12" rx="2"/><path d="M7 5V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  userplus: '<circle cx="9" cy="8" r="4"/><path d="M3 21v-1a6 6 0 0 1 12 0v1M19 8v6M16 11h6"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  inboxEmpty: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5z"/>',
};
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICONS[name] || '';
  return s;
}
function decorate(root = document) {
  $$('[data-icon]', root).forEach(e => { if (!e.querySelector(':scope > svg.i')) e.prepend(icon(e.dataset.icon)); });
}
decorate();

/* ---------- Utilitaires ---------- */
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
}
function toast(t, ic = 'info') {
  const x = $('#toast'); x.replaceChildren(icon(ic), document.createTextNode(t)); x.classList.remove('hidden');
  clearTimeout(toast.t); toast.t = setTimeout(() => x.classList.add('hidden'), 3200);
}
function frErr(e) {
  const m = (e && e.message) || String(e);
  if (/Invalid login/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m)) return "Ton e-mail n'est pas encore vérifié.";
  if (/already registered/i.test(m)) return 'Un compte existe déjà avec cet e-mail.';
  if (/rate limit|security purposes/i.test(m)) return 'Trop de tentatives, réessaie dans quelques minutes.';
  if (/expired|invalid.*(otp|token)|token.*(invalid|expired)/i.test(m)) return 'Code incorrect ou expiré.';
  if (/Pseudo invalide|Database error saving new user/i.test(m)) return 'Ce pseudo est invalide ou déjà pris.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Pas de connexion internet.';
  return m;
}
function showErr(form, text, ok = false) {
  const b = $('[data-err]', form); b.textContent = text; b.className = 'msg ' + (ok ? 'ok' : 'err'); b.classList.toggle('hidden', !text);
}
const initials = n => (n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const addr = u => `${u}@${DOMAIN}`;
const daysLeft = p => Math.max(0, Math.ceil(TTL_DAYS - (Date.now() - new Date(p.created_at)) / 864e5));
const AV_COLORS = ['#F26A0F', '#FF9A3C', '#D9570A', '#B84302', '#FB8C3C', '#E2711D'];
const avColor = s => { let h = 0; for (const c of s || '') h = (h * 31 + c.charCodeAt(0)) >>> 0; return AV_COLORS[h % AV_COLORS.length]; };
function shortDate(iso) {
  const d = new Date(iso), n = new Date();
  if (d.toDateString() === n.toDateString()) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
function ring(p) {
  const dl = daysLeft(p), C = 2 * Math.PI * 16, soon = dl <= 3;
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 40 40');
  s.innerHTML = `<circle cx="20" cy="20" r="16" fill="none" stroke="#FFE3CC" stroke-width="3.5"/>
    <circle cx="20" cy="20" r="16" fill="none" stroke="${soon ? '#C9341F' : '#F26A0F'}" stroke-width="3.5" stroke-linecap="round"
      stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - dl / TTL_DAYS)}"/>`;
  return el('div', { class: 'ring' + (soon ? ' soon' : ''), title: `S'autodétruit dans ${dl} jour${dl > 1 ? 's' : ''}` }, s, el('b', {}, `${dl}j`));
}

/* ---------- Écrans d'auth ---------- */
const screens = { login: '#f-login', signup: '#f-signup', check: '#f-check', forgot: '#f-forgot' };
function go(name) {
  $('#auth').classList.remove('hidden'); $('#app').classList.add('hidden');
  for (const [k, s] of Object.entries(screens)) $(s).classList.toggle('hidden', k !== name);
  $$('[data-err]').forEach(b => b.classList.add('hidden'));
  if (name === 'forgot') { $('#forgot-step2').classList.add('hidden'); $('#forgot-btn').textContent = 'Envoyer le code'; }
}
$$('[data-go]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); go(b.dataset.go); }));

let pendingEmail = '';
$('#f-login').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, btn = $('button.btn', f); btn.disabled = true;
  const email = f.email.value.trim();
  const { error } = await sb.auth.signInWithPassword({ email, password: f.password.value });
  btn.disabled = false;
  if (error && /not confirmed/i.test(error.message)) {
    pendingEmail = email; $('#check-email').textContent = email;
    await sb.auth.resend({ type: 'signup', email });
    return go('check');
  }
  if (error) showErr(f, frErr(error));
});

const uIn = $('#f-signup [name=username]');
uIn.addEventListener('input', () => {
  uIn.value = uIn.value.toLowerCase().replace(/[^a-z0-9._]/g, '');
  clearTimeout(uIn.t); const h = $('#u-hint'), v = uIn.value;
  if (!/^[a-z0-9][a-z0-9._]{2,29}$/.test(v)) { h.className = 'hint'; h.textContent = '3 à 30 caractères : minuscules, chiffres, point, tiret bas.'; return; }
  uIn.t = setTimeout(async () => {
    const { data } = await sb.rpc('username_available', { p_username: v });
    h.className = 'hint ' + (data ? 'ok' : 'bad');
    h.replaceChildren(icon(data ? 'check' : 'x'), document.createTextNode(data ? `${addr(v)} est disponible` : `${addr(v)} est déjà pris`));
  }, 350);
});

$('#f-signup').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.password.value !== f.password2.value) return showErr(f, 'Les mots de passe ne correspondent pas.');
  const username = f.username.value.trim().toLowerCase();
  const btn = $('button.btn', f); btn.disabled = true;
  const { data: free } = await sb.rpc('username_available', { p_username: username });
  if (!free) { btn.disabled = false; return showErr(f, `${addr(username)} est déjà pris.`); }
  const email = f.email.value.trim();
  const { data, error } = await sb.auth.signUp({
    email, password: f.password.value,
    options: { data: { username, display_name: [f.first.value.trim(), f.last.value.trim()].filter(Boolean).join(' ') } }
  });
  btn.disabled = false;
  if (error) return showErr(f, frErr(error));
  if (data.session) return;
  pendingEmail = email; $('#check-email').textContent = email; f.reset(); go('check');
});

$('#f-check').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, token = f.code.value.replace(/\s/g, '');
  const btn = $('button.btn', f); btn.disabled = true;
  let { error } = await sb.auth.verifyOtp({ email: pendingEmail, token, type: 'signup' });
  if (error) ({ error } = await sb.auth.verifyOtp({ email: pendingEmail, token, type: 'email' }));
  btn.disabled = false;
  if (error) return showErr(f, frErr(error));
  f.reset();
});
$('#resend').addEventListener('click', async () => {
  const { error } = await sb.auth.resend({ type: 'signup', email: pendingEmail });
  showErr($('#f-check'), error ? frErr(error) : 'Nouveau code envoyé.', !error);
});

$('#f-forgot').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, email = f.email.value.trim();
  const step2 = !$('#forgot-step2').classList.contains('hidden');
  if (!step2) {
    const { error } = await sb.auth.resetPasswordForEmail(email);
    if (error) return showErr(f, frErr(error));
    showErr(f, 'Si un compte existe, un code vient de t\'être envoyé.', true);
    $('#forgot-step2').classList.remove('hidden'); $('#forgot-btn').textContent = 'Changer le mot de passe';
    return;
  }
  if (f.password.value.length < 8) return showErr(f, 'Le mot de passe doit faire au moins 8 caractères.');
  busyAuth = true;
  const { error } = await sb.auth.verifyOtp({ email, token: f.code.value.replace(/\s/g, ''), type: 'recovery' });
  if (error) { busyAuth = false; return showErr(f, frErr(error)); }
  const { error: e2 } = await sb.auth.updateUser({ password: f.password.value });
  busyAuth = false;
  if (e2) return showErr(f, frErr(e2));
  f.reset(); toast('Mot de passe mis à jour', 'check');
  const { data } = await sb.auth.getSession();
  if (data.session) { if (data.session.user.id !== slot) { leaving = true; adopt(data.session.user.id); } else { me = data.session.user; startApp(); } }
});

/* ---------- Application ---------- */
async function startApp() {
  const { data: p, error } = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle();
  if (error || !p) { await sb.auth.signOut(); return; }
  profile = p;
  // Enregistrer ce compte sur l'appareil
  const list = getAccounts().filter(a => a.id !== me.id);
  list.push({ id: me.id, email: me.email, name: profile.display_name, username: profile.username });
  saveAccounts(list);
  localStorage.setItem('sap.last', me.id);
  $('#auth').classList.add('hidden'); $('#app').classList.remove('hidden');
  $('#avatar').textContent = initials(profile.display_name);
  $('#avatar').style.background = avColor(profile.display_name);
  $('#avatar').style.color = '#fff';
  renderMenu();
  await load();
  if (channel) sb.removeChannel(channel);
  channel = sb.channel('plotes-' + me.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'plotes' }, ev => {
      if (ev.eventType === 'INSERT' && ev.new.recipient_id === me.id && ev.new.sender_id !== me.id) {
        toast(`Nouvelle plote de ${ev.new.sender_name}`, 'bell');
        if (document.hidden && 'Notification' in window && Notification.permission === 'granted')
          new Notification('Send a Plote', { body: `Nouvelle plote de ${ev.new.sender_name}`, icon: 'icon.svg' });
      }
      load();
    }).subscribe();
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
}

async function load() {
  const { data, error } = await sb.from('plotes').select('*').order('created_at', { ascending: false }).limit(1000);
  if (error) return toast(frErr(error));
  plotes = data || [];
  render();
  if (currentId) {
    if (!plotes.some(p => p.id === currentId)) closeReader();
    else if (!$('.quick textarea')?.value) openPlote(currentId, true); // ne pas effacer une réponse en cours
  }
}

function mine(p) {
  const r = p.recipient_id === me.id, s = p.sender_id === me.id;
  return {
    inInbox: r && !p.recipient_trashed && !p.recipient_deleted,
    inSent: s && !p.sender_trashed && !p.sender_deleted,
    starred: (r && p.recipient_starred && !p.recipient_trashed) || (s && p.sender_starred && !p.sender_trashed),
    trashed: (r && p.recipient_trashed && !p.recipient_deleted) || (s && p.sender_trashed && !p.sender_deleted),
    star: r ? p.recipient_starred : p.sender_starred,
    unread: r && !p.read_at,
  };
}

const FOLDERS = {
  inbox: { title: 'Arrivées', empty: 'Aucune plote n\'a atterri pour le moment.', icon: 'arrivals' },
  sent: { title: 'Départs', empty: 'Aucune plote n\'a encore décollé.', icon: 'departures' },
  starred: { title: 'Épinglées', empty: 'Épingle une plote pour la retrouver ici.', icon: 'pin' },
  trash: { title: 'Corbeille', empty: 'La corbeille est vide.', icon: 'trash' },
};

function render() {
  const q = $('#search').value.trim().toLowerCase();
  const rows = plotes.filter(p => {
    const m = mine(p);
    const ok = folder === 'inbox' ? m.inInbox : folder === 'sent' ? m.inSent : folder === 'starred' ? m.starred : m.trashed;
    if (!ok) return false;
    if (!q) return true;
    return [p.subject, p.body, p.sender_name, p.sender_username, p.recipient_name, p.recipient_username].join(' ').toLowerCase().includes(q);
  });
  const unread = plotes.filter(p => { const m = mine(p); return m.inInbox && m.unread; }).length;
  $('#c-inbox').textContent = unread ? (unread > 99 ? '99+' : unread) : '';
  document.title = (unread ? `(${unread}) ` : '') + `Send a Plote — ${addr(profile.username)}`;
  $('#folder-title').textContent = FOLDERS[folder].title;
  $('#folder-sub').textContent = folder === 'inbox'
    ? (unread ? `${unread} nouvelle${unread > 1 ? 's' : ''} plote${unread > 1 ? 's' : ''}` : 'Tout est lu')
    : `${rows.length} plote${rows.length > 1 ? 's' : ''}`;

  const list = $('#list'); list.replaceChildren();
  list.classList.toggle('anim', animateNext); animateNext = false;
  if (!rows.length) {
    list.append(el('div', { class: 'empty' }, icon(q ? 'search' : FOLDERS[folder].icon), el('div', {}, q ? 'Aucun résultat.' : FOLDERS[folder].empty)));
    return;
  }
  rows.forEach((p, i) => {
    const m = mine(p);
    const outgoing = folder === 'sent' || (p.sender_id === me.id && p.recipient_id !== me.id);
    const who = outgoing ? p.recipient_name : p.sender_name;
    const card = el('div', { class: 'pcard' + (m.unread ? ' unread' : '') + (p.id === currentId ? ' sel' : ''), style: `animation-delay:${Math.min(i, 12) * 25}ms`, onclick: () => openPlote(p.id) },
      el('div', { class: 'av', style: `background:${avColor(who)}` }, initials(who)),
      el('div', { style: 'min-width:0' },
        el('div', { class: 'pc-top' }, el('span', { class: 'pc-who' }, outgoing ? `À ${who}` : who), el('span', { class: 'pc-date' }, shortDate(p.created_at))),
        el('div', { class: 'pc-sub' }, p.subject || '(sans objet)'),
        el('div', { class: 'pc-snip' }, p.body.slice(0, 140).replace(/\s+/g, ' ') || ' ')),
      ring(p),
      el('button', { class: 'pc-pin' + (m.star ? ' on' : ''), title: m.star ? 'Désépingler' : 'Épingler',
        onclick: ev => { ev.stopPropagation(); act(p.id, m.star ? 'unstar' : 'star'); } }, icon('pin'))
    );
    list.append(card);
  });
}

async function act(id, action) {
  const { error } = await sb.rpc('plote_action', { p_id: id, p_action: action });
  if (error) toast(frErr(error)); else await load();
}

function openPlote(id, silent) {
  const p = plotes.find(x => x.id === id); if (!p) return;
  currentId = id; const m = mine(p);
  if (m.unread && !silent) { p.read_at = new Date().toISOString(); act(id, 'read'); }
  $$('.pcard').forEach(c => c.classList.remove('sel'));
  render();
  $('#app').classList.add('reading');
  $('#view-empty').classList.add('hidden'); $('#reader').classList.remove('hidden');

  const dl = daysLeft(p), soon = dl <= 3;
  const replyTo = p.sender_id === me.id ? p.recipient_username : p.sender_username;
  const replyName = p.sender_id === me.id ? p.recipient_name : p.sender_name;
  const ta = el('textarea', { rows: '1', placeholder: `Répondre à ${replyName}…`, maxlength: '20000' });
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; });
  const sendBtn = el('button', { class: 'btn small' }, icon('send'), 'Envoyer');
  sendBtn.onclick = async () => {
    if (!ta.value.trim()) return ta.focus();
    sendBtn.disabled = true;
    const { error } = await sb.rpc('send_plote', { p_to: replyTo, p_subject: re(p.subject, 'Re'), p_body: ta.value + quote(p) });
    sendBtn.disabled = false;
    if (error) return toast(frErr(error));
    ta.value = ''; ta.style.height = 'auto'; toast('Réponse envoyée', 'send'); load();
  };
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) sendBtn.click(); });

  const bar = el('div', { class: 'vbar' },
    el('button', { class: 'round', title: 'Retour', onclick: closeReader }, icon('back')),
    el('div', { class: 'sp' }),
    el('button', { class: 'round', title: m.star ? 'Désépingler' : 'Épingler', onclick: () => act(p.id, m.star ? 'unstar' : 'star'), style: m.star ? 'color:#F26A0F' : '' }, icon('pin')),
    el('button', { class: 'round', title: 'Transférer', onclick: () => compose({ subject: re(p.subject, 'Tr'), body: quote(p) }) }, icon('forward')),
    p.recipient_id === me.id && !m.trashed ? el('button', { class: 'round', title: 'Marquer comme non lue', onclick: async () => { await act(p.id, 'unread'); closeReader(); } }, icon('mail')) : null,
    m.trashed
      ? [el('button', { class: 'round', title: 'Restaurer', onclick: async () => { await act(p.id, 'restore'); closeReader(); toast('Plote restaurée', 'restore'); } }, icon('restore')),
         el('button', { class: 'round danger', title: 'Supprimer définitivement', onclick: async () => { if (!confirm('Supprimer définitivement cette plote ?')) return; await act(p.id, 'delete'); closeReader(); toast('Plote supprimée', 'delete'); } }, icon('delete'))]
      : el('button', { class: 'round danger', title: 'Corbeille', onclick: async () => { await act(p.id, 'trash'); closeReader(); toast('Plote dans la corbeille', 'trash'); } }, icon('trash'))
  );

  $('#reader').replaceChildren(
    bar,
    el('div', { class: 'vwrap' },
      el('h2', { class: 'subj' }, p.subject || '(sans objet)'),
      el('div', { class: 'pass' },
        el('div', {}, el('div', { class: 'k' }, 'De'), el('div', { class: 'n' }, p.sender_name), el('div', { class: 'a' }, addr(p.sender_username))),
        el('div', { class: 'fly' }, el('i'), icon('plane'), el('i')),
        el('div', { class: 'to' }, el('div', { class: 'k' }, 'À'), el('div', { class: 'n' }, p.recipient_name), el('div', { class: 'a' }, addr(p.recipient_username)))
      ),
      el('div', { class: 'pass-foot' },
        el('span', {}, icon('calendar'), new Date(p.created_at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })),
        el('span', { class: 'life' + (soon ? ' soon' : '') }, icon('timer'), `Autodestruction dans ${dl} jour${dl > 1 ? 's' : ''}`,
          el('span', { class: 'bar' }, el('i', { style: `width:${(dl / TTL_DAYS) * 100}%` })))
      ),
      el('div', { class: 'letter' }, p.body)
    ),
    m.trashed ? null : el('div', { class: 'quick' }, ta, sendBtn)
  );
}
const re = (s, pre) => s && s.startsWith(pre + ' :') ? s : `${pre} : ${s || ''}`;
const quote = p => `\n\n— Le ${new Date(p.created_at).toLocaleString('fr-FR')}, ${p.sender_name} a écrit :\n` + p.body.split('\n').map(l => '> ' + l).join('\n');

function closeReader() {
  currentId = null;
  $('#app').classList.remove('reading');
  $('#reader').classList.add('hidden'); $('#view-empty').classList.remove('hidden');
  render();
}

$$('.dest').forEach(b => b.addEventListener('click', () => {
  folder = b.dataset.folder; $$('.dest').forEach(x => x.classList.toggle('active', x === b));
  animateNext = true; closeReader();
}));
$('#search').addEventListener('input', render);
$('#refresh').onclick = load;

/* ---------- Écrire ---------- */
function compose({ to = '', subject = '', body = '' } = {}) {
  $('#c-to').value = to; $('#c-subject').value = subject; $('#c-body').value = body;
  $('#sheet').classList.remove('fly');
  $('#compose').classList.remove('hidden');
  (to ? $('#c-body') : $('#c-to')).focus();
  $('#c-body').setSelectionRange(0, 0);
}
const closeCompose = () => $('#compose').classList.add('hidden');
$('#new-plote').onclick = () => compose();
$('#empty-new').onclick = () => compose();
$('#c-close').onclick = closeCompose;
$('#compose').addEventListener('mousedown', e => { if (e.target.id === 'compose') closeCompose(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#compose').classList.contains('hidden')) closeCompose();
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !$('#compose').classList.contains('hidden')) $('#c-send').click();
});
$('#c-send').onclick = async () => {
  const to = $('#c-to').value.trim();
  if (!to) { $('#c-to').focus(); return toast('Indique un destinataire'); }
  const btn = $('#c-send'); btn.disabled = true;
  const { error } = await sb.rpc('send_plote', { p_to: to, p_subject: $('#c-subject').value, p_body: $('#c-body').value });
  btn.disabled = false;
  if (error) return toast(frErr(error));
  $('#sheet').classList.add('fly');
  setTimeout(() => { closeCompose(); toast('Plote envoyée', 'send'); }, 850);
  load();
};

/* ---------- Compte ---------- */
$('#avatar').onclick = e => { e.stopPropagation(); $('#menu').classList.toggle('hidden'); };
document.addEventListener('click', e => { if (!$('#menu').contains(e.target)) $('#menu').classList.add('hidden'); });
function renderMenu() {
  const accounts = getAccounts();
  const cur = accounts.find(a => a.id === me.id);
  const others = accounts.filter(a => a.id !== me.id).sort((a, b) => a.name.localeCompare(b.name));
  const row = (a, current) => el('div', { class: 'acc' + (current ? ' cur' : ''), onclick: current ? null : () => switchTo(a.id), title: current ? '' : `Passer sur ${addr(a.username)}` },
    el('span', { class: 'av sm', style: `background:${avColor(a.name)}` }, initials(a.name)),
    el('span', { class: 'acc-txt' }, el('b', {}, a.name), el('small', {}, addr(a.username))),
    current ? el('span', { class: 'acc-check' }, icon('check'))
            : el('button', { class: 'round sm', title: 'Ouvrir dans une nouvelle fenêtre', onclick: e => { e.stopPropagation(); $('#menu').classList.add('hidden'); newWindow(a.id); } }, icon('window')));
  $('#accounts').replaceChildren(row(cur, true), ...others.map(a => row(a, false)));
}
$('#add-account').onclick = addAccount;
$('#new-window').onclick = () => { $('#menu').classList.add('hidden'); newWindow(me.id); };
$('#copy-addr').onclick = async () => { await navigator.clipboard.writeText(addr(profile.username)); toast('Adresse copiée', 'copy'); };
$('#logout').onclick = async () => {
  leaving = true;
  await sb.auth.signOut({ scope: 'local' });
  forget(me.id);
};
$('#del-account').onclick = async () => {
  if (!confirm(`Supprimer définitivement ${addr(profile.username)} et toutes ses plotes ? Cette action est irréversible.`)) return;
  const { error } = await sb.rpc('delete_my_account');
  if (error) return toast(frErr(error));
  leaving = true;
  await sb.auth.signOut({ scope: 'local' });
  forget(me.id);
};
// Raccourcis : Ctrl+Maj+N nouvelle fenêtre, Ctrl+1..9 changer de compte
document.addEventListener('keydown', e => {
  if (!me || !e.ctrlKey) return;
  if (e.shiftKey && e.key.toLowerCase() === 'n') { e.preventDefault(); newWindow(me.id); }
  const n = parseInt(e.key, 10);
  if (!e.shiftKey && n >= 1 && n <= 9) { const a = getAccounts()[n - 1]; if (a && a.id !== me.id) { e.preventDefault(); switchTo(a.id); } }
});
// Garder la liste à jour si une autre fenêtre ajoute ou retire un compte
window.addEventListener('storage', e => {
  if (e.key !== ACC_KEY) return;
  if (me) { if (!hasAccount(me.id)) location.reload(); else renderMenu(); } else renderSaved();
});

/* ---------- Mises à jour (appli Windows) ---------- */
if (window.sap) {
  window.sap.version().then(v => { $('#version').textContent = `Send a Plote v${v}`; });
  window.sap.onUpdate(info => {
    $('#update-txt').textContent = `Version ${info.version} téléchargée`;
    $('#update').classList.remove('hidden');
  });
  $('#update-btn').onclick = () => window.sap.installUpdate();
}

/* ---------- Session ---------- */
let leaving = false;
sb.auth.onAuthStateChange((event, session) => {
  if (busyAuth || leaving) return;
  const u = session?.user || null;
  if (u && u.id !== slot) { leaving = true; return setTimeout(() => adopt(u.id), 0); }
  if (u && (!me || me.id !== u.id)) { me = u; setTimeout(startApp, 0); }
  if (!u) {
    me = null; profile = null; plotes = []; currentId = null;
    if (channel) { sb.removeChannel(channel); channel = null; }
    go('login'); renderSaved();
    const acc = getAccounts().find(a => a.id === slot);
    if (acc) { // session expirée pour un compte connu
      $('#f-login').email.value = acc.email;
      showErr($('#f-login'), `La session de ${addr(acc.username)} a expiré. Reconnecte-toi.`);
    }
  }
});

/* Comptes enregistrés sur l'écran de connexion */
function renderSaved() {
  const others = getAccounts().filter(a => a.id !== slot);
  const box = $('#saved');
  box.classList.toggle('hidden', !others.length);
  box.replaceChildren(el('div', { class: 'saved-t' }, 'Comptes sur cet appareil'),
    ...others.map(a => el('button', { class: 'acc', type: 'button', onclick: () => switchTo(a.id) },
      el('span', { class: 'av sm', style: `background:${avColor(a.name)}` }, initials(a.name)),
      el('span', { class: 'acc-txt' }, el('b', {}, a.name), el('small', {}, addr(a.username))),
      icon('chev'))));
}
})();
