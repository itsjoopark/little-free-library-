// Lets people in without an account. Takes { invite, name } from someone new, or { key } from someone coming back,
// and answers with a one-time token that the browser swaps for a session. Deploy with JWT checking off: it does its own.
import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (n: string) => Deno.env.get(n);
const secret = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}').default ?? env('SUPABASE_SERVICE_ROLE_KEY');
const sb = createClient(env('SUPABASE_URL')!, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const ok = ({ data, error }: any) => { if (error) throw error; return data; };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const address = (id: string) => `${id}@friends.little-library.invalid`; // Supabase wants an address. Nothing is ever sent to it.
const ticket = async (email: string) => ok(await sb.auth.admin.generateLink({ type: 'magiclink', email })).properties.hashed_token;

Deno.serve(async req => {
  if (req.method !== 'POST') return reply(405, { error: 'post only' });
  try {
    const { invite, name, key } = await req.json().catch(() => ({}));
    if (typeof key === 'string' && /^[0-9a-f]{64}$/.test(key)) {
      const id = ok(await sb.rpc('person_for_key', { k: key }));
      if (!id) return reply(403, { error: 'key' });
      return reply(200, { token_hash: await ticket(ok(await sb.auth.admin.getUserById(id)).user.email), key });
    }
    const called = typeof name === 'string' ? name.trim().slice(0, 40) : '';
    if (typeof invite !== 'string' || !/^[0-9a-f]{32}$/.test(invite) || !called) return reply(400, { error: 'invite and name needed' });
    if (!ok(await sb.rpc('preview_invite', { invite }))) return reply(403, { error: 'invite' });
    const { user } = ok(await sb.auth.admin.createUser({ email: address(crypto.randomUUID()), email_confirm: true, user_metadata: { name: called } }));
    const mine = await sb.rpc('admit', { invite, person: user.id });
    if (mine.error || !mine.data) { await sb.auth.admin.deleteUser(user.id); if (mine.error) throw mine.error; return reply(403, { error: 'invite' }); }
    return reply(200, { token_hash: await ticket(user.email), key: mine.data });
  } catch (e) { console.error(e); return reply(500, { error: 'try again' }); }
});
