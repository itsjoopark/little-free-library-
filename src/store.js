/* Everything that talks to Supabase lives here. The rest of the app only knows these functions.
   Without keys in .env it runs as a demo in memory, so the interface can be worked on alone. */
import { createClient } from '@supabase/supabase-js';

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const CACHE = 'little-library-cache';
const sb = URL_ && KEY ? createClient(URL_, KEY, { auth: { storageKey: 'little-library-auth', flowType: 'pkce' } }) : null;
const ok = ({ data, error }) => { if (error) throw error; return data; };
const uuid = () => crypto.randomUUID();
const row = b => ({ title: b.title, author: b.author, year: b.year, pages: b.pages, genre: b.genre, blurb: b.blurb, note: b.note, color: b.color, ...(b.aspect ? { aspect: b.aspect } : {}), ...(b.cover ? { cover_path: b.cover } : {}) });

export const store = { demo: !sb, me: null, lib: null };
let lib = null, listen = () => {}, state = () => {}, channel = null, stale = false;
const tell = () => { store.lib = lib; try { if (lib) localStorage.setItem(CACHE, JSON.stringify({ me: store.me, lib })); else localStorage.removeItem(CACHE); } catch {} listen(lib); };
const sort = () => lib.books.sort((a, b) => a.addedAt - b.addedAt || (a.id < b.id ? -1 : 1));

/* an invite link is https://site/?join=TOKEN. Your own private link is https://site/#key=KEY; what follows # is never sent to a server log. */
const TOKEN = 'little-library-invite';
let key = location.hash.match(/^#key=([0-9a-f]{64})$/)?.[1];
{ const t = new URLSearchParams(location.search).get('join'); if (t && /^[0-9a-f]{32}$/.test(t)) { try { localStorage.setItem(TOKEN, t); } catch {} } if (t || key) history.replaceState(null, '', location.pathname); }
const invite = { get: () => { try { return localStorage.getItem(TOKEN); } catch { return null; } }, clear: () => { try { localStorage.removeItem(TOKEN); } catch {} } };
/* a private link pasted into a tab that's already open */
addEventListener('hashchange', () => /^#key=/.test(location.hash) && location.reload());
/* null: no invite. false: it has run out. Otherwise { library, from, role } */
store.previewInvite = async () => { const t = invite.get(); if (!sb || !t) return null; const v = ok(await sb.rpc('preview_invite', { invite: t })); if (!v) invite.clear(); return v || false; };

/* ask the door for a one-time token and swap it for a session */
async function door(body) {
  const r = await fetch('/api/door', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const v = await r.json().catch(() => ({})); if (!r.ok) throw { code: r.status, message: v.error };
  if (v.token_hash) ok(await sb.auth.verifyOtp({ type: 'email', token_hash: v.token_hash })); return !!v.token_hash;
}
store.join = async name => { await door({ invite: invite.get(), name }); invite.clear(); };
store.privateLink = async () => sb ? `${location.origin}/#key=${ok(await sb.rpc('my_key'))}` : location.origin + '/#key=demo';

/* states passed to `onState`: 'out' (not in yet), 'closed' (was taken out of the library), 'in' */
store.start = async (onLibrary, onState) => {
  listen = onLibrary; state = onState;
  if (!sb) { demo(); onState('in'); tell(); return; }
  /* show the last known shelf at once, then catch up */
  try { const c = JSON.parse(localStorage.getItem(CACHE)); if (c?.lib?.books) { store.me = c.me; lib = c.lib; store.lib = lib; listen(lib); } } catch {}
  const enter = async session => {
    if (!session) { store.me = null; lib = null; tell(); hush(); onState('out'); return; }
    store.me = session.user.id;
    await reload();
    if (lib) { invite.clear(); onState('in'); hear(); }
    else if (invite.get()) await sb.auth.signOut({ scope: 'local' }); /* taken out, then invited again: start afresh */
    else onState('closed');
  };
  /* a private link wins. Otherwise, if this browser forgot the session, the cookie brings it back. */
  if (key) await sb.auth.signOut({ scope: 'local' });
  if (key || !(await sb.auth.getSession()).data.session) await door(key ? { key } : {}).catch(e => { if (!lib) console.warn('door', e); });
  key = null;
  const { data: { session } } = await sb.auth.getSession();
  let who = session?.user.id ?? null;
  sb.auth.onAuthStateChange((e, s) => { const id = s?.user.id ?? null; if (e === 'INITIAL_SESSION' || id === who) return; who = id; setTimeout(() => enter(s).catch(x => onState('error', x))); });
  await enter(session);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && stale && store.me) { stale = false; reload().catch(() => { stale = true; }); } });
  addEventListener('online', () => store.me && reload().catch(() => {}));
};
async function reload() { const had = !!lib; lib = ok(await sb.rpc('get_library')); if (lib) sort(); tell(); if (had && !lib && channel) { hush(); state('closed'); } }
async function freshen(id) { const b = ok(await sb.rpc('get_book', { book: id })); if (!lib) return; const i = lib.books.findIndex(x => x.id === id); if (!b) { if (i >= 0) lib.books.splice(i, 1); } else if (i < 0) lib.books.push(b); else lib.books[i] = b; sort(); tell(); }
function hush() { if (channel) { sb.removeChannel(channel); channel = null; } }
async function hear() {
  hush(); await sb.realtime.setAuth(); const id = lib.id; let joined = false;
  channel = sb.channel('library:' + id, { config: { private: true } }).on('broadcast', { event: 'change' }, ({ payload: p }) => {
    const r = p.record ?? p.old_record; if (!r || !lib) return;
    if (p.table === 'members') return void reload().catch(() => {});
    const book = p.table === 'loans' ? r.book_id : r.id;
    if (p.table === 'books' && p.operation === 'DELETE') { lib.books = lib.books.filter(b => b.id !== book); tell(); } else freshen(book).catch(() => { stale = true; });
  }).subscribe(s => { if (s === 'SUBSCRIBED') { if (joined) reload().catch(() => {}); joined = true; } else if (s !== 'CLOSED') stale = true; });
}

/* books */
store.add = async b => { const id = b.id || uuid();
  if (!sb) { lib.books.push({ loans: [], aspect: .667, cover: null, ...b, id, by: store.me, addedAt: Date.now() }); tell(); return id; }
  ok(await sb.from('books').insert({ id, library_id: lib.id, ...row(b) })); await freshen(id); return id; };
store.update = async (id, b) => {
  if (!sb) { Object.assign(lib.books.find(x => x.id === id), b); tell(); return; }
  const old = lib.books.find(x => x.id === id)?.cover;
  if (!ok(await sb.from('books').update(row(b)).eq('id', id).select('id')).length) throw { code: '42501' };
  await freshen(id); if (b.cover && old) dropCover(old); };
store.remove = async id => { const old = lib.books.find(x => x.id === id)?.cover;
  if (sb && !ok(await sb.from('books').delete().eq('id', id).select('id')).length) throw { code: '42501' };
  lib.books = lib.books.filter(b => b.id !== id); tell(); if (old) dropCover(old); };
store.borrow = async id => { if (!sb) { lib.books.find(b => b.id === id).loans.push({ by: store.me, out: Date.now(), back: null }); tell(); return; } try { ok(await sb.rpc('borrow_book', { book: id })); } finally { await freshen(id); } };
store.giveBack = async id => { if (!sb) { lib.books.find(b => b.id === id).loans.at(-1).back = Date.now(); tell(); return; } ok(await sb.rpc('return_book', { book: id })); await freshen(id); };
store.canEdit = b => !!lib && (lib.role === 'owner' || b.by === store.me);

/* covers: a new random name every time, so browsers and the CDN may keep them for a year */
store.uploadCover = async blob => { if (!sb) return URL.createObjectURL(blob); const path = `${lib.id}/${uuid()}.jpg`; ok(await sb.storage.from('covers').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })); return path; };
store.coverUrl = c => !c ? null : c.startsWith('blob:') || !sb ? c : sb.storage.from('covers').getPublicUrl(c).data.publicUrl;
const dropCover = path => { if (sb) sb.storage.from('covers').remove([path]).catch(() => {}); };
store.discardCover = dropCover;
store.readCover = async blob => { if (!sb) return null; const { data: { session } } = await sb.auth.getSession(); const r = await fetch('/api/read-cover', { method: 'POST', headers: { 'content-type': 'image/jpeg', authorization: 'Bearer ' + session?.access_token }, body: blob }); if (r.status === 501 || r.status === 404) return null; if (!r.ok) throw { code: r.status }; return r.json(); };

/* people */
store.renameLibrary = async name => { if (sb && !ok(await sb.from('libraries').update({ name }).eq('id', lib.id).select('id')).length) throw { code: '42501' }; lib.name = name; tell(); };
store.renameMe = async name => { if (sb) ok(await sb.from('profiles').update({ name }).eq('id', store.me)); lib.members.find(m => m.id === store.me).name = name; tell(); };
store.inviteLink = async () => { if (!sb) return location.origin + '/?join=demo'; const live = ok(await sb.from('invites').select('token,uses,max_uses,expires_at').eq('library_id', lib.id).eq('role', 'member').order('expires_at', { ascending: false }).limit(1))[0];
  /* reuse a link that still has a week and a few places left */
  const good = live && live.uses < live.max_uses - 3 && Date.parse(live.expires_at) > Date.now() + 6048e5; const token = good ? live.token : ok(await sb.from('invites').insert({ library_id: lib.id }).select('token').single()).token; return `${location.origin}/?join=${token}`; };
store.removeMember = async id => { if (sb) ok(await sb.from('members').delete().eq('library_id', lib.id).eq('user_id', id)); lib.members = lib.members.filter(m => m.id !== id); tell(); };

function demo() { store.me = 'me'; const t = Date.now() - 9e8, m = [['me', 'You', 'owner'], ['sam', 'Sam', 'member'], ['mina', 'Mina', 'member']];
  lib = { id: 'demo', name: 'Our little library', role: 'owner', members: m.map(([id, name, role]) => ({ id, name, role })), books: [
    ['The Legend of Sleepy Hollow', 'Washington Irving', 1820, 120, '#b0672a', 'sam', 'Read it in October, at night.'], ['1000 Retail Graphics', 'JGA', 2007, 320, '#8f1d22', 'me', ''], ['Buttermilk', 'Debbie Moose', 2012, 152, '#efe6cf', 'mina', 'The biscuits on page one are worth it alone.'], ['Second Chance', 'Danielle Steel', 2004, 208, '#c22f35', 'sam', ''], ['Mighty Spice Cookbook', 'John Gregory-Smith', 2011, 224, '#6a2f4c', 'mina', ''], ['The Associate', 'John Grisham', 2009, 384, '#1d4f8c', 'me', ''], ['The End of the Suburbs', 'Leigh Gallagher', 2013, 272, '#23262e', 'me', ''], ['To the Nines', 'Janet Evanovich', 2003, 312, '#1f9bc4', 'sam', 'Funniest of the series.']
  ].map(([title, author, year, pages, color, by, note], i) => ({ id: 'd' + i, title, author, year, pages, color, by, note, genre: '', blurb: '', cover: null, aspect: .667, addedAt: t + i * 1000, loans: i === 6 ? [{ by: 'mina', out: t, back: null }] : [] })) }; }
