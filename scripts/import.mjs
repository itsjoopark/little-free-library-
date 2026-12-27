/* Moves the books from the first version (import/) into your library. Run once, after you have signed in and put up the box:
   npm run import   (reads .env.import; safe to run again, books already there are skipped) */
import { createClient } from '@supabase/supabase-js';
import { readFile } from 'node:fs/promises';
const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) throw new Error('Fill in .env.import first (see SETUP.md).');
const sb = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ok = ({ data, error }) => { if (error) throw error; return data; }, iso = t => t && new Date(t).toISOString();
const owner = ok(await sb.from('members').select('library_id,user_id').eq('role', 'owner').limit(1))[0];
if (!owner) throw new Error('Sign in to the app and put up the box first.');
const have = new Set(ok(await sb.from('books').select('title').eq('library_id', owner.library_id)).map(b => b.title));
for (const { cover, loans, addedAt, ...b } of JSON.parse(await readFile(new URL('../import/books.json', import.meta.url)))) {
  if (have.has(b.title)) { console.log('already there:', b.title); continue; }
  let cover_path = null;
  if (cover) { cover_path = `${owner.library_id}/${crypto.randomUUID()}.jpg`; ok(await sb.storage.from('covers').upload(cover_path, await readFile(new URL('../import/covers/' + cover, import.meta.url)), { contentType: 'image/jpeg', cacheControl: '31536000' })); }
  const id = crypto.randomUUID();
  ok(await sb.from('books').insert({ id, library_id: owner.library_id, added_by: owner.user_id, created_at: iso(addedAt), cover_path, ...b }));
  for (const [out, back] of loans) ok(await sb.from('loans').insert({ book_id: id, library_id: owner.library_id, borrower: owner.user_id, out_at: iso(out), back_at: iso(back) }));
  console.log('moved:', b.title);
}
