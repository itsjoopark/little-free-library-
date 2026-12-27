-- No accounts to make: an invite link and a name let you in. Each person gets a private key that brings them back
-- on the same device or another one. Only the `door` function, holding the secret key, can let anyone in.

drop function public.start_library(text);
drop function public.library_exists();
drop function public.accept_invite(text);

-- an owner invite is made by hand in SQL (see SETUP.md). Members can't set this column, so theirs are always 'member'.
alter table public.invites add column role text not null default 'member' check (role in ('owner', 'member'));

create table private.keys (
  user_id uuid primary key references public.profiles on delete cascade,
  key text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
alter table private.keys enable row level security;

create or replace function private.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (new.id, coalesce(nullif(trim(left(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), 40)), ''), 'A friend'));
  return new;
end $$;

-- one place on the invite, one new member, and their key, all or nothing
create function public.admit(invite text, person uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare i public.invites; k text;
begin
  update public.invites set uses = uses + 1 where token = invite and expires_at > now() and uses < max_uses returning * into i;
  if i.token is null then return null; end if;
  insert into public.members (library_id, user_id, role) values (i.library_id, person, i.role);
  insert into private.keys (user_id) values (person) returning key into k;
  return k;
end $$;

-- a key stops working the moment someone is taken out of the library
create function public.person_for_key(k text) returns uuid
language sql stable security definer set search_path = '' as $$
  select x.user_id from private.keys x where x.key = k and exists (select 1 from public.members m where m.user_id = x.user_id)
$$;

create function public.my_key() returns text
language sql stable security definer set search_path = '' as $$ select key from private.keys where user_id = (select auth.uid()) $$;

create or replace function public.preview_invite(invite text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('library', l.name, 'from', p.name, 'role', i.role) from public.invites i
  join public.libraries l on l.id = i.library_id left join public.profiles p on p.id = i.created_by
  where i.token = invite and i.expires_at > now() and i.uses < i.max_uses
$$;

revoke all on function public.admit(text, uuid), public.person_for_key(text), public.my_key() from public, anon, authenticated;
grant execute on function public.admit(text, uuid), public.person_for_key(text) to service_role;
grant execute on function public.my_key() to authenticated;
