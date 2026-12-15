-- Miro, Dec 2026: the author deletes their own message in a night chat or a DM, leaving no trace.
-- The row goes; likes cascade, a chat photo is queued for Storage by chat_messages_queue_photo, and a reply that
-- quoted it keeps only {unavailable} (reply_to_id on delete set null). Realtime DELETE events carry only the id.

create or replace function public.delete_chat_message(p_message_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_me uuid := private.require_user();
begin
  delete from public.chat_messages where id = p_message_id and user_id = v_me;
  -- someone else's message and a missing one answer the same: nothing to probe
  if not found then
    raise exception 'MESSAGE_NOT_FOUND' using errcode = 'P0001';
  end if;
end $$;
comment on function public.delete_chat_message(uuid) is
  'Privacy: only the author deletes their own night-chat message; its likes and photo go with it, quotes of it become unavailable; any other id raises MESSAGE_NOT_FOUND.';

create or replace function public.delete_dm(p_message_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_me uuid := private.require_user();
begin
  delete from public.dm_messages where id = p_message_id and sender_id = v_me;
  if not found then
    raise exception 'MESSAGE_NOT_FOUND' using errcode = 'P0001';
  end if;
end $$;
comment on function public.delete_dm(uuid) is
  'Privacy: only the sender deletes their own direct message, for both people; quotes of it become unavailable; any other id raises MESSAGE_NOT_FOUND.';

revoke all on function public.delete_chat_message(uuid), public.delete_dm(uuid) from public, anon;
grant execute on function public.delete_chat_message(uuid), public.delete_dm(uuid) to authenticated, service_role;
