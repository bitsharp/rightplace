-- Miro, Dec 2026: see the followers and the following of a friend, like Instagram for private accounts.
-- Principle 6: the lists of A open only to A and to people A accepted (private.is_following(caller, A)); a pending
-- request, a stranger and a block get NOT_FOUND, the same answer as a missing user. Rows carry public identity only,
-- plus the caller's own follow state toward each person; people blocked with the caller are left out.

create or replace function public.get_user_connections(p_user_id uuid, p_list text)
returns table (
  user_id uuid, handle text, age_band text, gender text, is_creator boolean,
  follow_state text, follows_me boolean, is_me boolean
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_me uuid := private.require_user();
begin
  if p_list is null or p_list not in ('followers', 'following') then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id and deleted_at is null)
     or (p_user_id <> v_me and not private.is_following(v_me, p_user_id))
     or private.is_blocked_pair(v_me, p_user_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
  return query
  select p.id, p.handle, public.age_band(p.birth_date), p.gender, p.is_creator,
         coalesce((select f2.status from public.follows f2 where f2.follower_id = v_me and f2.followee_id = p.id), 'none'),
         private.is_following(p.id, v_me),
         p.id = v_me
    from public.follows f
    join public.profiles p
      on p.id = case when p_list = 'followers' then f.follower_id else f.followee_id end
   where f.status = 'accepted'
     and (case when p_list = 'followers' then f.followee_id else f.follower_id end) = p_user_id
     and p.deleted_at is null
     and not private.is_blocked_pair(v_me, p.id)
   order by p.handle;
end $$;
comment on function public.get_user_connections(uuid, text) is
  'Privacy: accepted followers or following of a user, only for that user and their accepted followers (principle 6); '
  'pending, strangers and blocked pairs get NOT_FOUND; public identity only (handle, age band, gender, creator flag) '
  'plus the caller''s own follow state; people blocked with the caller are excluded.';

revoke all on function public.get_user_connections(uuid, text) from public, anon;
grant execute on function public.get_user_connections(uuid, text) to authenticated, service_role;
