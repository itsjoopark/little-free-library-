/* The front door. Passes an invite and a name (or a private key) to Supabase's `door` function, and keeps the key in a
   cookie that page scripts can't read, so Safari clearing its storage doesn't lock anyone out. */
const COOKIE = 'little_library_key';
const reply = (status, body, key) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store',
  ...(key === undefined ? {} : { 'set-cookie': `${COOKIE}=${key}; Path=/api/door; HttpOnly; Secure; SameSite=Strict; Max-Age=${key ? 34560000 : 0}` }) } });

export async function POST(request) {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: apikey } = process.env;
  if (!url || !apikey) return reply(501, { error: 'not set up' });
  const { invite, name, key } = await request.json().catch(() => ({}));
  const saved = (request.headers.get('cookie') || '').match(new RegExp(`${COOKIE}=([0-9a-f]{64})`))?.[1];
  const body = key ? { key } : invite ? { invite, name } : saved ? { key: saved } : null;
  if (!body) return reply(200, {});
  const r = await fetch(`${url}/functions/v1/door`, { method: 'POST', headers: { apikey, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const v = await r.json().catch(() => ({}));
  if (r.ok) return reply(200, { token_hash: v.token_hash }, v.key);
  /* a saved key that no longer works is forgotten */
  return body.key && r.status === 403 ? reply(200, { gone: true }, body.key === saved ? '' : undefined) : reply(r.status, { error: v.error || 'try again' });
}
