-- 0028 — Profile bio (visible like the photo) and replies to a message in night chats and DMs (prompt 28).
-- Principles 1 (the bio is as private as the photo: owner + private.is_linked, never across a block, never in searches),
-- 5 (a quote lives and dies with the chat / the 7 days of DMs), 6 (the quote follows the chat rule of prompt 19),
-- 7 (the existing "Segnala utente" covers the bio; a reply is a message and reports as one).

-- ================================================================ A. profile bio

alter table public.profiles add column bio text
  check (bio is null or (char_length(bio) <= 150 and char_length(bio) - char_length(replace(bio, chr(10), '')) <= 3));
comment on column public.profiles.bio is 'Optional, max 150 characters and 4 lines. Written only by set_my_bio; read only through get_profile_summary (owner and linked users).';
-- column-level update grants stay as they are: bio is not in them

create or replace function public.set_my_bio(p_bio text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := private.require_user();
  v_bio text := nullif(btrim(replace(coalesce(p_bio, ''), chr(13) || chr(10), chr(10))), '');
begin
  if v_bio is not null and (char_length(v_bio) > 150 or char_length(v_bio) - char_length(replace(v_bio, chr(10), '')) > 3) then
    raise exception 'INVALID_BIO' using errcode = 'P0001';
  end if;
  update public.profiles set bio = v_bio where id = v_me;
  return v_bio;
end $$;
comment on function public.set_my_bio(text) is
  'Privacy: writes only the caller''s own bio (trimmed, empty becomes null, max 150 characters and 4 lines, else INVALID_BIO); the only write path to profiles.bio.';

-- From the latest definition (profile_avatar): the bio column is added, nothing else changes.
drop function if exists public.get_profile_summary(uuid);
create or replace function public.get_profile_summary(p_user_id uuid)
returns table (
  handle text, age_band text, gender text, is_creator boolean,
  followers_count int, following_count int, posts_count int, is_me boolean, follow_state text, bio text
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_full boolean;
begin
  if p_user_id is null then
    return;
  end if;
  v_full := p_user_id = v_me or private.is_following(v_me, p_user_id);
  return query
  select p.handle, public.age_band(p.birth_date), p.gender, p.is_creator,
         case when v_full then (
           select count(*)::int from public.follows f
             join public.profiles o on o.id = f.follower_id and o.deleted_at is null
            where f.followee_id = p.id and f.status = 'accepted'
              and not private.is_blocked_pair(v_me, o.id) and not private.is_blocked_pair(p.id, o.id)
         ) end,
         case when v_full then (
           select count(*)::int from public.follows f
             join public.profiles o on o.id = f.followee_id and o.deleted_at is null
            where f.follower_id = p.id and f.status = 'accepted'
              and not private.is_blocked_pair(v_me, o.id) and not private.is_blocked_pair(p.id, o.id)
         ) end,
         case when v_full then (select count(*)::int from private.visible_posts() vp where vp.user_id = p.id) end,
         p.id = v_me,
         coalesce((select f.status::text from public.follows f where f.follower_id = v_me and f.followee_id = p.id), 'none'),
         -- same rule as the photo (private.can_see_avatar): the owner and anyone linked by an accepted follow
         case when p.id = v_me or private.is_linked(v_me, p.id) then p.bio end
    from public.profiles p
   where p.id = p_user_id and p.deleted_at is null
     and (p.id = v_me or not private.is_blocked_pair(v_me, p.id));
end $$;
comment on function public.get_profile_summary(uuid) is
  'Privacy: public identity (handle, age band, gender, creator flag) for anyone; follower, following and post counts only for the caller themself and accepted followers; bio only for the caller themself and users linked by an accepted follow in either direction (private.is_linked), otherwise null; blocked pairs and deleted profiles return no row.';

-- From the latest definition (usage_log): the bio goes with the other personal fields.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare v_me uuid := private.require_user();
begin
  -- photos cannot be deleted with SQL on Supabase: queue them for the storage cleaner
  insert into private.storage_deletion_queue (bucket_id, object_path)
  select 'posts', photo_path from public.posts where user_id = v_me and photo_path is not null
  union all
  select 'chat-photos', photo_path from public.chat_messages where user_id = v_me and photo_path is not null
  union all
  select 'feedback', screenshot_path from public.feedback where user_id = v_me and screenshot_path is not null
  union all
  select 'avatars', avatar_path from public.profiles where id = v_me and avatar_path is not null;

  delete from public.usage_events where user_id = v_me;
  delete from public.feedback where user_id = v_me;
  delete from public.posts where user_id = v_me;
  delete from public.post_comments where user_id = v_me;
  delete from public.post_likes where user_id = v_me;
  delete from public.chat_messages where user_id = v_me;
  delete from public.declarations where user_id = v_me;
  delete from public.follows where follower_id = v_me or followee_id = v_me;
  delete from public.blocks where blocker_id = v_me or blocked_id = v_me;
  delete from public.search_history where user_id = v_me;
  delete from public.push_tokens where user_id = v_me;
  delete from public.phone_hashes where user_id = v_me;
  delete from public.contact_hashes_tmp where user_id = v_me;
  delete from public.events where creator_id = v_me;

  update public.profiles
     set deleted_at = now(), birth_date = null, gender = null, city_id = null, is_creator = false,
         location_opt_in = false, contacts_opt_in = false, avatar_path = null, bio = null
   where id = v_me;

  -- an Edge Function with the service role deletes auth.users (cascading the profile) within 24 h
  insert into private.account_deletion_requests (user_id) values (v_me) on conflict do nothing;
end $$;
comment on function public.delete_my_account() is
  'Privacy: erases the caller''s content, usage log, relations and personal fields (bio included) at once; the auth account is removed within 24 h.';

-- ================================================================ B. replies

-- reply_to_id points at the quoted message; `replied` remembers that the message WAS a reply, so that when the quoted
-- one is deleted (set null) or expires, readers show "unavailable" instead of silently dropping the quote.
alter table public.chat_messages add column reply_to_id uuid references public.chat_messages (id) on delete set null;
alter table public.chat_messages add column replied boolean not null default false;
alter table public.dm_messages add column reply_to_id uuid references public.dm_messages (id) on delete set null;
alter table public.dm_messages add column replied boolean not null default false;
create index chat_messages_reply_idx on public.chat_messages (reply_to_id) where reply_to_id is not null;
create index dm_messages_reply_idx on public.dm_messages (reply_to_id) where reply_to_id is not null;

-- Enforced on the table (not only in the RPCs): no write path, present or future, can quote across rooms or threads.
create or replace function private.check_chat_reply() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.reply_to_id is null then
    -- on delete set null lands here: `replied` keeps the memory that this was a reply
    if tg_op = 'INSERT' then new.replied := false; end if;
    return new;
  end if;
  if not exists (select 1 from public.chat_messages q where q.id = new.reply_to_id and q.room_id = new.room_id) then
    raise exception 'INVALID_REPLY' using errcode = 'P0001';
  end if;
  new.replied := true;
  return new;
end $$;
create trigger chat_messages_check_reply before insert or update of reply_to_id on public.chat_messages
  for each row execute function private.check_chat_reply();

create or replace function private.check_dm_reply() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.reply_to_id is null then
    if tg_op = 'INSERT' then new.replied := false; end if;
    return new;
  end if;
  if not exists (select 1 from public.dm_messages q where q.id = new.reply_to_id and q.thread_id = new.thread_id) then
    raise exception 'INVALID_REPLY' using errcode = 'P0001';
  end if;
  new.replied := true;
  return new;
end $$;
create trigger dm_messages_check_reply before insert or update of reply_to_id on public.dm_messages
  for each row execute function private.check_dm_reply();

-- The quote a reader gets: only what the reader may already see (chat rule of prompt 19, block wins). Never a photo path.
create or replace function private.chat_reply_quote(p_viewer uuid, p_room_id uuid, p_reply_to uuid, p_replied boolean)
returns jsonb language sql stable security definer set search_path = public as $$
  select case
    when not p_replied then null
    when p_reply_to is null then jsonb_build_object('unavailable', true)
    else coalesce(
      (select jsonb_build_object('id', q.id, 'author_handle', pr.handle, 'kind', q.kind, 'snippet', left(q.text, 80))
         from public.chat_messages q join public.profiles pr on pr.id = q.user_id
        where q.id = p_reply_to and q.room_id = p_room_id and pr.deleted_at is null
          and private.can_see_chat_author_for(p_viewer, p_room_id, q.user_id)),
      jsonb_build_object('id', p_reply_to, 'unavailable', true))
  end
$$;
comment on function private.chat_reply_quote(uuid, uuid, uuid, boolean) is
  'Privacy: author handle and the first 80 characters of the quoted message only if the viewer may see its author in that room; otherwise just {id, unavailable}; null snippet for photos, never the photo path.';

create or replace function private.dm_reply_quote(p_thread uuid, p_reply_to uuid, p_replied boolean)
returns jsonb language sql stable security definer set search_path = public as $$
  select case
    when not p_replied then null
    when p_reply_to is null then jsonb_build_object('unavailable', true)
    else coalesce(
      (select jsonb_build_object('id', q.id, 'author_handle', pr.handle, 'kind', 'text', 'snippet', left(q.text, 80))
         from public.dm_messages q join public.profiles pr on pr.id = q.sender_id
        where q.id = p_reply_to and q.thread_id = p_thread and q.created_at > now() - interval '7 days'),
      jsonb_build_object('unavailable', true))
  end
$$;
comment on function private.dm_reply_quote(uuid, uuid, boolean) is
  'Privacy: the quoted message of a DM, same thread and younger than 7 days; the caller already passed private.can_read_dm_thread.';

-- ---------------------------------------------------------------- night chat: send and read

-- From the latest definition (night_chat): one optional argument, validated against the room and the reader's view.
drop function if exists public.send_chat_message(uuid, text, text);
create or replace function public.send_chat_message(
  p_room_id uuid, p_text text default null, p_photo_path text default null, p_reply_to uuid default null)
returns table (message_id uuid, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_text text := nullif(btrim(p_text), '');
begin
  if not private.is_room_member(p_room_id, v_me) then
    raise exception 'NOT_ROOM_MEMBER' using errcode = 'P0001';
  end if;
  if (v_text is null) = (p_photo_path is null) or char_length(coalesce(v_text, '')) > 1000 then
    raise exception 'INVALID_MESSAGE' using errcode = 'P0001';
  end if;
  -- the path must be exactly <my id>/<uuid>.jpg: nobody can attach somebody else's file to a message
  if p_photo_path is not null and p_photo_path !~ ('^' || v_me::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$') then
    raise exception 'INVALID_PHOTO_PATH' using errcode = 'P0001';
  end if;
  -- one error for "missing", "other room" and "author not visible to me": nothing to probe
  if p_reply_to is not null and not exists (
    select 1 from public.chat_messages q
     where q.id = p_reply_to and q.room_id = p_room_id and private.can_see_chat_author_for(v_me, p_room_id, q.user_id)
  ) then
    raise exception 'INVALID_REPLY' using errcode = 'P0001';
  end if;
  return query
  insert into public.chat_messages (room_id, user_id, kind, text, photo_path, reply_to_id)
  values (p_room_id, v_me, case when p_photo_path is null then 'text' else 'photo' end, v_text, p_photo_path, p_reply_to)
  returning chat_messages.id, chat_messages.created_at;
end $$;
comment on function public.send_chat_message(uuid, text, text, uuid) is
  'Privacy: members of a live room only; text 1-1000 chars or a photo whose path is exactly <caller id>/<uuid>.jpg; an optional reply must quote a message of the same room whose author the caller may see (INVALID_REPLY otherwise); the only write path to chat_messages.';

-- From the latest definition (comment_likes_replies_chat_likes): reply_to added, nothing else changed.
drop function if exists public.get_room_messages(uuid, timestamptz, int);
create or replace function public.get_room_messages(p_room_id uuid, p_before timestamptz default null, p_limit int default 50)
returns table (
  message_id uuid, user_id uuid, handle text, kind text, text text, created_at timestamptz, is_mine boolean,
  like_count int, liked_by_me boolean, top_liker jsonb, reply_to jsonb
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_me uuid := private.require_user();
begin
  if not private.is_room_member(p_room_id, v_me) then
    raise exception 'NOT_ROOM_MEMBER' using errcode = 'P0001';
  end if;
  return query
  select m.id, m.user_id, p.handle, m.kind, m.text, m.created_at, m.user_id = v_me,
         (select count(*)::int from private.visible_chat_likes(m.id, p_room_id, v_me)),
         exists (select 1 from public.chat_message_likes l where l.message_id = m.id and l.user_id = v_me),
         (select jsonb_build_object('user_id', vl.user_id, 'handle', vl.handle)
            from private.visible_chat_likes(m.id, p_room_id, v_me) vl
           order by private.is_linked(v_me, vl.user_id) desc, vl.created_at desc limit 1),
         private.chat_reply_quote(v_me, p_room_id, m.reply_to_id, m.replied)
    from public.chat_messages m join public.profiles p on p.id = m.user_id
   where m.room_id = p_room_id and private.can_see_chat_author(p_room_id, m.user_id)
     and (p_before is null or m.created_at < p_before)
   order by m.created_at desc, m.id desc
   limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $$;
comment on function public.get_room_messages(uuid, timestamptz, int) is
  'Privacy: members of a live room only; returns the messages of authors the caller may see in that room (self, linked, or linked through a friend declared in the same room; no blocked pairs); like_count and top_liker only count likers the caller may see in that room; reply_to shows the quoted author and first 80 characters only if the caller may see that author in the room, else {id, unavailable}; never the photo path, photos are signed per message by chat-photo-urls.';

-- From the latest definition (chat_friends_of_friends): the quoted author gets one grouped `chat_reply` push INSTEAD of
-- the generic `chat_message` one, so a reply never rings twice. Still no text, never to the sender, a block or a muted category.
create or replace function private.notify_chat_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_venue text; v_handle text; v_member uuid; v_quoted uuid;
begin
  select v.name into v_venue
    from public.chat_rooms r
    left join public.nights n on n.id = r.night_id
    left join public.events e on e.id = r.event_id
    join public.venues v on v.id = coalesce(n.venue_id, e.venue_id)
   where r.id = new.room_id;
  select handle into v_handle from public.profiles where id = new.user_id;
  select q.user_id into v_quoted from public.chat_messages q where q.id = new.reply_to_id;
  for v_member in
    select distinct d.user_id
      from public.chat_rooms r join public.declarations d on (d.night_id = r.night_id or d.event_id = r.event_id)
     where r.id = new.room_id and r.expires_at > now() and d.user_id <> new.user_id
  loop
    if not private.can_see_chat_author_for(v_member, new.room_id, new.user_id) then
      continue;
    end if;
    if v_member = v_quoted then
      perform private.enqueue_notification(v_member, 'chat', 'chat_reply', 'chatreply:' || new.room_id,
        jsonb_build_object('room_id', new.room_id, 'venue_name', v_venue, 'handle', v_handle), new.user_id);
    else
      perform private.enqueue_notification(v_member, 'chat', 'chat_message', 'room:' || new.room_id,
        jsonb_build_object('room_id', new.room_id, 'venue_name', v_venue, 'handle', v_handle), new.user_id);
    end if;
  end loop;
  return new;
end $$;

-- ---------------------------------------------------------------- DMs: send and read

drop function if exists public.send_dm(uuid, text);
create or replace function public.send_dm(p_thread uuid, p_text text, p_reply_to uuid default null)
returns table (id uuid, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_text text := nullif(btrim(p_text), '');
begin
  if not private.can_read_dm_thread(p_thread) then raise exception 'NOT_LINKED' using errcode = 'P0001'; end if;
  if v_text is null or char_length(v_text) > 1000 then raise exception 'INVALID_TEXT' using errcode = 'P0001'; end if;
  if p_reply_to is not null and not exists (
    select 1 from public.dm_messages q
     where q.id = p_reply_to and q.thread_id = p_thread and q.created_at > now() - interval '7 days'
  ) then
    raise exception 'INVALID_REPLY' using errcode = 'P0001';
  end if;
  if (select count(*) from public.dm_messages m
       where m.sender_id = v_me and m.created_at > clock_timestamp() - interval '1 minute') >= 30 then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;
  update public.dm_threads t set last_message_at = clock_timestamp() where t.id = p_thread;
  return query
  insert into public.dm_messages (thread_id, sender_id, text, reply_to_id) values (p_thread, v_me, v_text, p_reply_to)
  returning dm_messages.id, dm_messages.created_at;
end $$;
comment on function public.send_dm(uuid, text, uuid) is
  'Privacy: members of a still-linked thread only; text 1-1000 chars, 30 messages per minute per sender; an optional reply must quote a message of the same thread younger than 7 days (INVALID_REPLY otherwise); the only write path to dm_messages; queues a push without the text (the existing dm_message one: a reply does not add a second).';

drop function if exists public.get_dm_messages(uuid, timestamptz, int);
create or replace function public.get_dm_messages(p_thread uuid, p_before timestamptz default null, p_limit int default 50)
returns table (id uuid, sender_is_me boolean, sender_id uuid, text text, created_at timestamptz, reply_to jsonb)
language sql stable security definer set search_path = public as $$
  select m.id, m.sender_id = auth.uid(), m.sender_id, m.text, m.created_at,
         private.dm_reply_quote(m.thread_id, m.reply_to_id, m.replied)
    from public.dm_messages m
   where m.thread_id = p_thread and private.can_read_dm_thread(p_thread)
     and m.created_at > now() - interval '7 days'
     and (p_before is null or m.created_at < p_before)
   order by m.created_at desc, m.id desc
   limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;
comment on function public.get_dm_messages(uuid, timestamptz, int) is
  'Privacy: messages younger than 7 days of a thread the caller belongs to and is still linked in; empty otherwise (a block or a dropped follow closes it at once); reply_to quotes a message of the same thread (author handle and first 80 characters) or says it is unavailable.';

-- ================================================================ notifications

-- From the latest definition (comment_likes_replies_chat_likes): `chat_reply`, no text, handle and room only.
create or replace function private.render_notification(p_locale text, p_kind text, p_count int, p_params jsonb)
returns table (title text, body text, url text)
language plpgsql immutable as $$
declare
  v_en boolean := p_locale = 'en';
  v_handle text := coalesce(p_params ->> 'handle', '');
  v_event text := coalesce(p_params ->> 'event_name', '');
  v_venue text := coalesce(p_params ->> 'venue_name', '');
  v_friends int := coalesce((p_params ->> 'count')::int, 1);
  v_others boolean := coalesce((p_params ->> 'senders')::int, 1) > 1;
  v_body text; v_url text;
begin
  if p_kind = 'chat_message' then
    v_url := 'rightplace://night/' || coalesce(p_params ->> 'room_id', '') || '/chat';
    v_body := case
      when p_count = 1 and v_en then 'New message in the ' || v_venue || ' chat'
      when p_count = 1 then 'Nuovo messaggio nella chat di ' || v_venue
      when v_en then p_count || ' new messages from @' || v_handle || case when v_others then ' and others' else '' end
      else p_count || ' nuovi messaggi da @' || v_handle || case when v_others then ' e altri' else '' end
    end;
  elsif p_kind = 'chat_reply' then
    v_url := 'rightplace://night/' || coalesce(p_params ->> 'room_id', '') || '/chat';
    v_body := case
      when p_count = 1 and v_en then '@' || v_handle || ' replied to your message'
      when p_count = 1 then '@' || v_handle || ' ha risposto al tuo messaggio'
      when v_en then p_count || ' new replies to your messages'
      else p_count || ' nuove risposte ai tuoi messaggi'
    end;
  elsif p_kind = 'comment_reply' then
    v_url := 'rightplace://post/' || coalesce(p_params ->> 'post_id', '') || '?comment=' || coalesce(p_params ->> 'comment_id', '');
    v_body := case
      when p_count = 1 and v_en then '@' || v_handle || ' replied to your comment'
      when p_count = 1 then '@' || v_handle || ' ha risposto al tuo commento'
      when v_en then p_count || ' new replies to your comment'
      else p_count || ' nuove risposte al tuo commento'
    end;
  elsif p_kind = 'comment_like' then
    v_url := 'rightplace://post/' || coalesce(p_params ->> 'post_id', '') || '?comment=' || coalesce(p_params ->> 'comment_id', '');
    v_body := case
      when p_count = 1 and v_en then '@' || v_handle || ' liked your comment'
      when p_count = 1 then '@' || v_handle || ' ha messo like al tuo commento'
      when v_en then p_count || ' likes on your comment'
      else p_count || ' like al tuo commento'
    end;
  elsif p_kind = 'chat_like' then
    v_url := 'rightplace://night/' || coalesce(p_params ->> 'room_id', '') || '/chat';
    v_body := case
      when p_count = 1 and v_en then '@' || v_handle || ' liked your message'
      when p_count = 1 then '@' || v_handle || ' ha messo like al tuo messaggio'
      when v_en then p_count || ' likes on your messages'
      else p_count || ' like ai tuoi messaggi'
    end;
  elsif p_kind = 'dm_message' then
    -- the text of a direct message never travels in the push: handle and thread id only
    v_url := 'rightplace://dm/' || coalesce(p_params ->> 'thread_id', '');
    v_body := case
      when p_count = 1 and v_en then '@' || v_handle || ' sent you a message'
      when p_count = 1 then '@' || v_handle || ' ti ha scritto'
      when v_en then p_count || ' new messages from @' || v_handle
      else p_count || ' nuovi messaggi da @' || v_handle
    end;
  elsif p_kind = 'follow_request' then
    v_url := 'rightplace://friends/requests';
    v_body := case
      when p_count = 1 and v_en then '@' || v_handle || ' wants to follow you'
      when p_count = 1 then '@' || v_handle || ' vuole seguirti'
      when v_en then p_count || ' new follow requests'
      else p_count || ' nuove richieste di follow'
    end;
  elsif p_kind = 'follow_accepted' then
    v_url := 'rightplace://u/' || v_handle;
    v_body := case when v_en then '@' || v_handle || ' accepted your request' else '@' || v_handle || ' ha accettato la tua richiesta' end;
  elsif p_kind = 'feed_digest' then
    v_url := 'rightplace://feed';
    v_body := case
      when v_en and v_friends = 1 then '1 friend posted photos from last night'
      when v_en then v_friends || ' friends posted photos from last night'
      when v_friends = 1 then '1 amico ha postato le foto di ieri'
      else v_friends || ' amici hanno postato le foto di ieri'
    end;
  elsif p_kind = 'attendance_band' then
    v_url := 'rightplace://creator';
    v_body := v_event || case when v_en then ': sign-ups ' else ': adesioni ' end || coalesce(p_params ->> 'band', '');
  elsif p_kind = 'event_cancelled' then
    v_url := 'rightplace://chat';
    v_body := v_event || case when v_en then ' has been cancelled' else ' è stata annullata' end;
  elsif p_kind = 'feedback_new' then
    v_url := 'rightplace://support/feedback';
    v_body := case
      when p_count = 1 and v_en then 'New feedback ' || private.rating_stars((p_params ->> 'rating')::int) || ' on ' || coalesce(p_params ->> 'screen', '')
      when p_count = 1 then 'Nuovo feedback ' || private.rating_stars((p_params ->> 'rating')::int) || ' su ' || coalesce(p_params ->> 'screen', '')
      when v_en then p_count || ' new feedback'
      else p_count || ' nuovi feedback'
    end;
  else
    return;
  end if;
  return query select 'RightPlace'::text, left(v_body, 200), v_url;
end $$;


-- limit, so a burst of likes becomes one push instead of one per minute.
create or replace function private.due_notification_groups(p_now timestamptz)
returns table (user_id uuid, category text, group_key text, kind text, n int, ids bigint[], params jsonb, locale text)
language sql stable security definer set search_path = public as $$
  select q.user_id, q.category, q.group_key, (array_agg(q.kind order by q.id desc))[1], count(*)::int,
         array_agg(q.id order by q.id),
         (array_agg(q.params order by q.id desc))[1] || jsonb_build_object('senders', count(distinct q.params ->> 'handle')),
         p.locale
    from private.notification_queue q join public.profiles p on p.id = q.user_id
   where q.sent_at is null
     and not ((q.group_key like any (array['room:%', 'reply:%', 'comment:%', 'chatlike:%']) or q.group_key = 'follow_requests') and exists (
           select 1 from private.push_log l
            where l.user_id = q.user_id and l.group_key = q.group_key and l.sent_at > p_now - interval '10 minutes'))
   group by q.user_id, q.category, q.group_key, p.locale
   order by min(q.id)
   limit 500
$$;

-- From the latest definition (comment_likes_replies_chat_likes): chat replies join the 10-minute limit per kind.
create or replace function private.due_notification_groups(p_now timestamptz)
returns table (user_id uuid, category text, group_key text, kind text, n int, ids bigint[], params jsonb, locale text)
language sql stable security definer set search_path = public as $$
  select q.user_id, q.category, q.group_key, (array_agg(q.kind order by q.id desc))[1], count(*)::int,
         array_agg(q.id order by q.id),
         (array_agg(q.params order by q.id desc))[1] || jsonb_build_object('senders', count(distinct q.params ->> 'handle')),
         p.locale
    from private.notification_queue q join public.profiles p on p.id = q.user_id
   where q.sent_at is null
     and not ((q.group_key like any (array['room:%', 'reply:%', 'comment:%', 'chatlike:%', 'chatreply:%']) or q.group_key = 'follow_requests') and exists (
           select 1 from private.push_log l
            where l.user_id = q.user_id and l.group_key = q.group_key and l.sent_at > p_now - interval '10 minutes'))
   group by q.user_id, q.category, q.group_key, p.locale
   order by min(q.id)
   limit 500
$$;

-- ================================================================ privileges

revoke all on function public.set_my_bio(text), public.get_profile_summary(uuid),
  public.send_chat_message(uuid, text, text, uuid), public.get_room_messages(uuid, timestamptz, int),
  public.send_dm(uuid, text, uuid), public.get_dm_messages(uuid, timestamptz, int), public.delete_my_account()
  from public, anon, authenticated;
grant execute on function public.set_my_bio(text), public.get_profile_summary(uuid),
  public.send_chat_message(uuid, text, text, uuid), public.get_room_messages(uuid, timestamptz, int),
  public.send_dm(uuid, text, uuid), public.get_dm_messages(uuid, timestamptz, int), public.delete_my_account()
  to authenticated, service_role;
revoke all on function private.check_chat_reply(), private.check_dm_reply(),
  private.chat_reply_quote(uuid, uuid, uuid, boolean), private.dm_reply_quote(uuid, uuid, boolean),
  private.notify_chat_message(), private.render_notification(text, text, int, jsonb),
  private.due_notification_groups(timestamptz) from public, anon, authenticated;
