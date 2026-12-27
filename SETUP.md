# Little Library: going live

Do these in order. You need free accounts at Supabase, Google Cloud and Vercel, and Node 20.6 or newer.

To look around first with made-up data: `npm install`, then `npm run dev`.

## 1. Supabase
1. Make a new project. Pick the region nearest your friends.
2. Open **SQL Editor**, paste all of `supabase/migrations/0001_little_library.sql`, and run it once.
3. In **Settings > API Keys**, copy the publishable key. Copy the project URL too.
4. In **Realtime > Settings**, turn off public access, so only members can listen in.

## 2. Google sign-in
1. In Supabase, open **Authentication > Sign In / Providers > Google**. The callback URL is `https://YOUR-PROJECT.supabase.co/auth/v1/callback`.
2. In Google Cloud, set up the OAuth consent screen (External), then create an OAuth client of type **Web application**. Paste the callback URL under authorised redirect URIs.
3. Paste Google's client ID and secret back into Supabase and turn the provider on.
4. Publish the consent screen. While it is in testing, only people you list by hand can sign in.

Email links are off because Supabase's built-in email only reaches your own team. To use them, add your own SMTP service in Supabase and set `VITE_EMAIL_SIGN_IN=on`.

## 3. Vercel
1. Put this folder in a private GitHub repo and import it in Vercel.
2. Add the variables from `.env.example` under **Settings > Environment Variables**, then deploy.
3. In Supabase, open **Authentication > URL Configuration**. Set the site URL to your Vercel address and add it to the redirect URLs.

`ANTHROPIC_API_KEY` is optional. Without it, photos still crop themselves and you type the title. Set a monthly spend limit on the key.

## 4. Put up the box, before you share the address
Open the site, sign in and tap **set it up**. The first person to do this becomes the owner; everyone after needs an invite.

## 5. Bring your books across
Make a file called `.env.import`:

    SUPABASE_URL=https://YOUR-PROJECT.supabase.co
    SUPABASE_SECRET_KEY=sb_secret_...

Run `npm run import`, then delete the file. The secret key skips every access rule, so it must never go on Vercel or in the repo.

## 6. Invite friends
Tap the people key at the top left, then **invite a friend**. A link lasts 30 days and lets up to 25 people in.

## Good to know
- **Pausing:** a free Supabase project pauses after a quiet week. You can resume it from the dashboard. The paid plan doesn't pause and adds daily backups.
- **Who can change what:** friends edit and remove their own books. You can change any. Anyone can mark a book returned.
- **Cover photos** sit at long random addresses that anyone holding the exact link could open. That lets them be cached and load quickly. Titles, notes and names are visible to members only.
- **Changing pictures or sounds:** they are cached for a year. Rename `public/v1` to `v2` and update `MEDIA` in `src/scene.js`.

## Where things are
- `src/store.js`: everything that talks to Supabase
- `src/main.js`: screens and buttons
- `src/scene.js`: the 3D library
- `src/cover.js`: finding and straightening covers
- `api/read-cover.js`: the server route that asks Claude
