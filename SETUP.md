# Little Library: going live

Do these in order. You need free accounts at Supabase and Vercel, and Node 20.6 or newer.

To look around first with made-up data: `npm install`, then `npm run dev`.

## 1. Supabase
1. Make a new project. Pick the region nearest your friends.
2. Open **SQL Editor** and run the files in `supabase/migrations`, in order, once each.
3. Deploy the function that lets people in: `npx supabase functions deploy door --no-verify-jwt --project-ref YOUR-PROJECT`
4. In **Settings > API Keys**, copy the publishable key. Copy the project URL too.
5. In **Realtime > Settings**, turn off public access, so only members can listen in.

## 2. Vercel
Import the repo in Vercel, add the variables from `.env.example` under **Settings > Environment Variables**, then deploy.

`ANTHROPIC_API_KEY` is optional. Without it, photos still crop themselves and you type the title. Set a monthly spend limit on the key.

## 3. Put up the box
Run this in the SQL Editor. It makes the library and gives you a link that works once and makes you the owner:

    with l as (insert into public.libraries (name) values ('Our little library') returning id)
    insert into public.invites (library_id, role, max_uses, created_by) select id, 'owner', 1, null from l
    returning 'https://YOUR-SITE/?join=' || token;

Open the link, type your name, and you're in.

## 4. Invite friends
Tap the people key at the top left, then **invite a friend**. A link lasts 30 days and lets up to 25 people in. They type a name. There are no accounts or passwords.

## 5. Bring books across (optional)
If you have an `import/` folder, make a file called `.env.import`:

    SUPABASE_URL=https://YOUR-PROJECT.supabase.co
    SUPABASE_SECRET_KEY=sb_secret_...

Run `npm run import`, then delete the file. The secret key skips every access rule, so it must never go on Vercel or in the repo.

## Good to know
- **Staying in:** each device remembers you. **Use on another device**, under the people key, copies your private link. Anyone holding it can act as you, so keep it to yourself.
- **Lost your way in?** A friend can open the invite link again and join as someone new. Taking someone out of the library stops their private link too.
- **Pausing:** a free Supabase project pauses after a quiet week. You can resume it from the dashboard. The paid plan doesn't pause and adds daily backups.
- **Who can change what:** friends edit and remove their own books. You can change any. Anyone can mark a book returned.
- **Cover photos** sit at long random addresses that anyone holding the exact link could open. That lets them be cached and load quickly. Titles, notes and names are visible to members only.
- **Changing pictures or sounds:** they are cached for a year. Rename `public/v1` to `v2` and update `MEDIA` in `src/scene.js`.

## Where things are
- `src/store.js`: everything that talks to Supabase
- `src/main.js`: screens and buttons
- `src/scene.js`: the 3D library
- `src/cover.js`: finding and straightening covers
- `api/door.js` and `supabase/functions/door`: letting people in
- `api/read-cover.js`: the server route that asks Claude
