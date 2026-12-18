-- Miro, Dec 2026: in the night chat "@" suggests only the people who belong to the chat (declared on that night or
-- event), no longer everyone I follow. The chat already shows only authors I may see (can_see_chat_author): the list
-- of members follows the same rule, so it reveals nobody the messages would not reveal.

create function public.get_room_members(p_room_id uuid)
returns table (user_id uuid, handle text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_me uuid := private.require_user();
begin
  if not private.is_room_member(p_room_id, v_me) then
    raise exception 'NOT_ROOM_MEMBER' using errcode = 'P0001';
  end if;
  return query
  select distinct p.id, p.handle
    from public.chat_rooms r
    join public.declarations d on (d.night_id = r.night_id or d.event_id = r.event_id) and d.expires_at > now()
    join public.profiles p on p.id = d.user_id and p.deleted_at is null
   where r.id = p_room_id and p.id <> v_me and private.can_see_chat_author(r.id, p.id)
   order by p.handle;
end $$;
comment on function public.get_room_members(uuid) is
  'Privacy: only for members of the room (NOT_ROOM_MEMBER otherwise); returns handle and id of the other members the '
  'caller may see in that chat (can_see_chat_author: same rule as the messages, never across a block); nothing else.';
revoke all on function public.get_room_members(uuid) from public, anon;
grant execute on function public.get_room_members(uuid) to authenticated;
