-- Little Library: one shared box, its members, books, loans and invites.
-- Every table has row level security. The browser only ever holds the publishable key.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------- tables
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default 'A friend' check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);

create table public.libraries (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our little library' check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);

create table public.members (
  library_id uuid not null references public.libraries on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (library_id, user_id)
);
create index members_user on public.members (user_id);

create table public.books (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries on delete cascade,
  added_by uuid default auth.uid() references public.profiles on delete set null,
  title text not null check (char_length(title) between 1 and 160),
  author text not null default '' check (char_length(author) <= 120),
  year int check (year between -3000 and 2200),
  pages int check (pages between 1 and 99999),
  genre text not null default '' check (char_length(genre) <= 40),
  blurb text not null default '' check (char_length(blurb) <= 600),
  note text not null default '' check (char_length(note) <= 280),
  color text not null default '#3c5a78' check (color ~ '^#[0-9a-fA-F]{6}$'),
  aspect real not null default 0.667 check (aspect between 0.3 and 2),
  cover_path text,
  created_at timestamptz not null default now(),
  -- a cover must live in this library's own folder
  check (cover_path is null or cover_path ~ ('^' || library_id::text || '/[0-9a-f-]{36}\.jpg$'))
);
create index books_shelf on public.books (library_id, created_at, id);

create table public.loans (
  id bigint generated always as identity primary key,
  book_id uuid not null references public.books on delete cascade,
  library_id uuid not null references public.libraries on delete cascade,
  borrower uuid references public.profiles on delete set null,
  out_at timestamptz not null default now(),
  back_at timestamptz
);
create index loans_book on public.loans (book_id, out_at desc);
-- two friends can never hold the same book
create unique index loans_one_open on public.loans (book_id) where back_at is null;

create table public.invites (
  token text primary key default replace(gen_random_uuid()::text, '-', ''),
  library_id uuid not null references public.libraries on delete cascade,
  created_by uuid default auth.uid() references public.profiles on delete set null,
  expires_at timestamptz not null default now() + interval '30 days',
  uses int not null default 0,
  max_uses int not null default 25 check (max_uses between 1 and 100)
);
create index invites_library on public.invites (library_id);

create table private.cover_reads (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default current_date,
  n int not null default 0,
  primary key (user_id, day)
);

-- ---------- who may see what
create function private.is_member(lib uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where library_id = lib and user_id = (select auth.uid()))
$$;
create function private.is_owner(lib uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where library_id = lib and user_id = (select auth.uid()) and role = 'owner')
$$;
create function private.knows(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members a join public.members b using (library_id)
                 where a.user_id = (select auth.uid()) and b.user_id = other)
$$;
-- 'abc.../file.jpg' or 'library:abc...' to a library id, or null when it isn't one
create function private.to_library(t text) returns uuid
language sql immutable set search_path = '' as $$
  select substring(t from '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')::uuid
$$;
revoke all on all functions in schema private from public;
grant execute on function private.is_member(uuid), private.is_owner(uuid), private.knows(uuid), private.to_library(text) to authenticated;

alter table public.profiles enable row level security;
alter table public.libraries enable row level security;
alter table public.members enable row level security;
alter table public.books enable row level security;
alter table public.loans enable row level security;
alter table public.invites enable row level security;
alter table private.cover_reads enable row level security;

revoke all on public.profiles, public.libraries, public.members, public.books, public.loans, public.invites from anon, authenticated;
-- the import script runs with the secret key
grant all on public.profiles, public.libraries, public.members, public.books, public.loans, public.invites to service_role;
grant select, update (name) on public.profiles to authenticated;
grant select, update (name) on public.libraries to authenticated;
grant select, delete on public.members to authenticated;
grant select, delete on public.books to authenticated;
grant insert (id, library_id, title, author, year, pages, genre, blurb, note, color, aspect, cover_path) on public.books to authenticated;
grant update (title, author, year, pages, genre, blurb, note, color, aspect, cover_path) on public.books to authenticated;
grant select on public.loans to authenticated;
grant select, insert (library_id), delete on public.invites to authenticated;

create policy "see yourself and people in your library" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.knows(id));
create policy "rename yourself" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "members see the library" on public.libraries for select to authenticated using (private.is_member(id));
create policy "the owner renames it" on public.libraries for update to authenticated using (private.is_owner(id)) with check (private.is_owner(id));

create policy "members see members" on public.members for select to authenticated using (private.is_member(library_id));
create policy "leave, or be removed by the owner" on public.members for delete to authenticated
  using (role <> 'owner' and (user_id = (select auth.uid()) or private.is_owner(library_id)));

create policy "members see books" on public.books for select to authenticated using (private.is_member(library_id));
create policy "members add books" on public.books for insert to authenticated
  with check (private.is_member(library_id) and added_by = (select auth.uid()));
create policy "edit your own, or any as owner" on public.books for update to authenticated
  using (private.is_member(library_id) and (added_by = (select auth.uid()) or private.is_owner(library_id)))
  with check (private.is_member(library_id));
create policy "remove your own, or any as owner" on public.books for delete to authenticated
  using (private.is_member(library_id) and (added_by = (select auth.uid()) or private.is_owner(library_id)));

create policy "members see loans" on public.loans for select to authenticated using (private.is_member(library_id));

create policy "the owner sees invites" on public.invites for select to authenticated using (private.is_owner(library_id));
create policy "the owner makes invites" on public.invites for insert to authenticated with check (private.is_owner(library_id));
create policy "the owner cancels invites" on public.invites for delete to authenticated using (private.is_owner(library_id));

-- ---------- actions
create function private.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (new.id, left(coalesce(
    nullif(split_part(trim(coalesce(new.raw_user_meta_data ->> 'given_name', new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), ' ', 1), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'A friend'), 40));
  return new;
end $$;
create trigger little_library_new_user after insert on auth.users for each row execute function private.new_user();

-- The first person to sign in puts up the box. After that, joining needs an invite.
create function public.start_library(library_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare lib uuid;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(7291);
  if exists (select 1 from public.libraries) then raise exception 'invite needed' using errcode = 'P0001'; end if;
  insert into public.libraries (name) values (coalesce(nullif(trim(library_name), ''), 'Our little library')) returning id into lib;
  insert into public.members (library_id, user_id, role) values (lib, auth.uid(), 'owner');
  return lib;
end $$;

create function public.library_exists() returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.libraries) $$;

create function public.preview_invite(invite text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('library', l.name, 'from', p.name) from public.invites i
  join public.libraries l on l.id = i.library_id left join public.profiles p on p.id = i.created_by
  where i.token = invite and i.expires_at > now() and i.uses < i.max_uses
$$;

create function public.accept_invite(invite text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare lib uuid;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '28000'; end if;
  select library_id into lib from public.invites where token = invite and expires_at > now() and uses < max_uses for update;
  if lib is null then raise exception 'invite not valid' using errcode = 'P0002'; end if;
  insert into public.members (library_id, user_id) values (lib, auth.uid()) on conflict do nothing;
  if found then update public.invites set uses = uses + 1 where token = invite; end if;
  return lib;
end $$;

create function public.borrow_book(book uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare lib uuid;
begin
  select library_id into lib from public.books where id = book;
  if lib is null or not private.is_member(lib) then raise exception 'no such book' using errcode = 'P0002'; end if;
  insert into public.loans (book_id, library_id, borrower) values (book, lib, auth.uid());
exception when unique_violation then raise exception 'already borrowed' using errcode = 'P0001';
end $$;

-- Anyone in the library may mark a book as back, as they would with a real box
create function public.return_book(book uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.loans set back_at = now() where book_id = book and back_at is null and private.is_member(library_id);
end $$;

-- Up to 40 cover readings a day each, so a runaway phone can't run up a bill
create function public.claim_cover_read() returns boolean
language plpgsql security definer set search_path = '' as $$
declare used int;
begin
  if not exists (select 1 from public.members where user_id = auth.uid()) then return false; end if;
  insert into private.cover_reads as c (user_id, n) values (auth.uid(), 1)
    on conflict (user_id, day) do update set n = c.n + 1 returning n into used;
  return used <= 40;
end $$;

-- ---------- reading, in one round trip. These run as the caller, so the rules above still apply.
create function public.book_json(b public.books) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', b.id, 'title', b.title, 'author', b.author, 'year', b.year, 'pages', b.pages, 'genre', b.genre, 'blurb', b.blurb,
    'note', b.note, 'color', b.color, 'aspect', b.aspect, 'cover', b.cover_path, 'by', b.added_by, 'addedAt', (extract(epoch from b.created_at) * 1000)::bigint,
    'loans', coalesce((select jsonb_agg(jsonb_build_object('by', x.borrower, 'out', (extract(epoch from x.out_at) * 1000)::bigint, 'back', (extract(epoch from x.back_at) * 1000)::bigint) order by x.out_at)
      from (select * from public.loans l where l.book_id = b.id order by l.out_at desc limit 9) x), '[]'::jsonb))
$$;
create function public.get_library() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', l.id, 'name', l.name, 'role', m.role,
    'members', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'role', mm.role) order by mm.joined_at) from public.members mm join public.profiles p on p.id = mm.user_id where mm.library_id = l.id),
    'books', coalesce((select jsonb_agg(public.book_json(b) order by b.created_at, b.id) from public.books b where b.library_id = l.id), '[]'::jsonb))
  from public.members m join public.libraries l on l.id = m.library_id where m.user_id = (select auth.uid()) order by m.joined_at limit 1
$$;
create function public.get_book(book uuid) returns jsonb
language sql stable set search_path = '' as $$ select public.book_json(b) from public.books b where b.id = book $$;

revoke all on function public.start_library(text), public.library_exists(), public.preview_invite(text), public.accept_invite(text), public.borrow_book(uuid), public.return_book(uuid),
  public.claim_cover_read(), public.book_json(public.books), public.get_library(), public.get_book(uuid) from public, anon;
grant execute on function public.start_library(text), public.library_exists(), public.preview_invite(text), public.accept_invite(text), public.borrow_book(uuid), public.return_book(uuid),
  public.claim_cover_read(), public.book_json(public.books), public.get_library(), public.get_book(uuid) to authenticated;
grant execute on function public.preview_invite(text) to anon;

-- ---------- live updates: one private channel per library
create function private.announce() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.broadcast_changes('library:' || coalesce(new.library_id, old.library_id)::text, 'change', tg_op, tg_table_name, tg_table_schema, new, old);
  return null;
end $$;
create trigger books_live after insert or update or delete on public.books for each row execute function private.announce();
create trigger loans_live after insert or update on public.loans for each row execute function private.announce();
create trigger members_live after insert or delete on public.members for each row execute function private.announce();

create policy "members hear their library" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and private.is_member(private.to_library((select realtime.topic()))));

-- ---------- cover photos. Names are random and never reused, so they can be cached for good.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('covers', 'covers', true, 1048576, '{image/jpeg}');
create policy "members see cover files" on storage.objects for select to authenticated using (bucket_id = 'covers' and private.is_member(private.to_library(name)));
create policy "members add covers" on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and private.is_member(private.to_library(name)));
create policy "remove your own covers, or any as owner" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and private.is_member(private.to_library(name)) and (owner_id = (select auth.uid())::text or private.is_owner(private.to_library(name))));
