create table public.user_library (
 user_id uuid primary key references auth.users(id) on delete cascade,
 data jsonb not null default '{"favorites":[],"playlists":[],"progress":{}}'::jsonb,
 updated_at timestamptz not null default now(),
 constraint valid_data check (jsonb_typeof(data) = 'object' and jsonb_typeof(data->'favorites') = 'array' and jsonb_typeof(data->'playlists') = 'array' and jsonb_typeof(data->'progress') = 'object'),
 constraint size_limit check (octet_length(data::text) <= 1048576)
);
alter table public.user_library enable row level security;
create policy "owner_select" on public.user_library for select to authenticated using ((select auth.uid()) = user_id);
create policy "owner_insert" on public.user_library for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "owner_update" on public.user_library for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner_delete" on public.user_library for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.user_library from anon;
grant select, insert, update, delete on public.user_library to authenticated;
create function public.delete_own_account() returns void language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
