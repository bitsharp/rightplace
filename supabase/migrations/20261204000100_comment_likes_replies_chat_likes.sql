-- 0027 — Likes on feed comments, one level of replies, likes on night-chat messages (prompt 27).
-- Principles 1 (public identity = handle), 5 (likes and replies die with the post / the chat), 6 (visibility is the
-- content's own), 7 (a reply is a comment: report('comment', …) already covers it).

-- ---------------------------------------------------------------- replies: one level, same post

alter table public.post_comments
  add column parent_id uuid references public.post_comments (id) on delete cascade;
create index post_comments_parent_idx on public.post_comments (parent_id, created_at);

-- A reply hangs from a TOP-LEVEL comment of the SAME post. Also enforced here (not only in the RPC) so that no write
-- path, present or future, can build a second level or cross posts.
create or replace function private.check_comment_parent() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.post_comments c where c.id = new.parent_id and c.parent_id is null and c.post_id = new.post_id
  ) then
    raise exception 'INVALID_PARENT' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger post_comments_check_parent before insert on public.post_comments
  for each row execute function private.check_comment_parent();

-- ---------------------------------------------------------------- tables

create table public.post_comment_likes (
  comment_id uuid not null references public.post_comments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
create index post_comment_likes_recent_idx on public.post_comment_likes (comment_id, created_at desc);
alter table public.post_comment_likes enable row level security;
-- no policies and no grants: reads and writes go through the RPCs, which know who may see what
revoke all on public.post_comment_likes from anon, authenticated;

create table public.chat_message_likes (
  message_id uuid not null references public.chat_messages (id) on delete cascade,
  room_id uuid not null references public.chat_rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index chat_message_likes_room_idx on public.chat_message_likes (room_id);
alter table public.chat_message_likes enable row level security;
revoke all on public.chat_message_likes from anon, authenticated;
grant select on public.chat_message_likes to authenticated;

-- room_id is only there for the Realtime filter: it always comes from the message, never from the caller.
create or replace function private.set_chat_like_room() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.room_id := (select m.room_id from public.chat_messages m where m.id = new.message_id);
  return new;
end $$;
create trigger chat_message_likes_set_room before insert on public.chat_message_likes
  for each row execute function private.set_chat_like_room();

-- Realtime evaluates this per subscriber: a like reaches only members who can see both the message and the person who
-- liked it (chat rule of prompt 19, the block always wins). Counts and lists are re-read through the RPCs.
create policy chat_message_likes_read on public.chat_message_likes for select to authenticated
  using (
    private.is_room_member(room_id, auth.uid())
    and private.can_see_chat_author(room_id, user_id)
    and exists (select 1 from public.chat_messages m where m.id = message_id)
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_message_likes') then
    alter publication supabase_realtime add table public.chat_message_likes;
  end if;
end $$;

-- ---------------------------------------------------------------- shared rules (never exposed to clients)

create or replace function private.can_see_comment(p_comment_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.post_comments c join private.visible_posts() vp on vp.id = c.post_id
     where c.id = p_comment_id and not private.is_blocked_pair(private.require_user(), c.user_id)
  )
$$;

-- Likers of a comment as the viewer may see them: no blocked pair, no deleted account.
create or replace function private.visible_comment_likes(p_comment_id uuid, p_viewer uuid)
returns table (user_id uuid, handle text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.user_id, pr.handle, l.created_at
    from public.post_comment_likes l join public.profiles pr on pr.id = l.user_id
   where l.comment_id = p_comment_id and pr.deleted_at is null and not private.is_blocked_pair(p_viewer, l.user_id)
$$;

-- Likers of a chat message as the viewer may see them in that room (chat rule), no deleted account.
create or replace function private.visible_chat_likes(p_message_id uuid, p_room_id uuid, p_viewer uuid)
returns table (user_id uuid, handle text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.user_id, pr.handle, l.created_at
    from public.chat_message_likes l join public.profiles pr on pr.id = l.user_id
   where l.message_id = p_message_id and pr.deleted_at is null
     and private.can_see_chat_author_for(p_viewer, p_room_id, l.user_id)
$$;

-- ---------------------------------------------------------------- comments: write

drop function if exists public.add_post_comment(uuid, text);
create or replace function public.add_post_comment(p_post_id uuid, p_text text, p_parent_id uuid default null)
returns table (comment_id uuid, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_text text := nullif(btrim(p_text), '');
  v_parent uuid; v_parent_author uuid; v_target_author uuid;
  v_id uuid; v_at timestamptz;
begin
  if not exists (select 1 from private.visible_posts() vp where vp.id = p_post_id) then
    raise exception 'POST_NOT_FOUND' using errcode = 'P0001';
  end if;
  if v_text is null or char_length(v_text) > 300 then
    raise exception 'INVALID_COMMENT' using errcode = 'P0001';
  end if;
  if p_parent_id is not null then
    -- a reply to a reply hangs from the top-level comment: one level, like Instagram
    select top.id, top.user_id, c.user_id into v_parent, v_parent_author, v_target_author
      from public.post_comments c join public.post_comments top on top.id = coalesce(c.parent_id, c.id)
     where c.id = p_parent_id and c.post_id = p_post_id;
    if v_parent is null or private.is_blocked_pair(v_me, v_parent_author) or private.is_blocked_pair(v_me, v_target_author) then
      raise exception 'INVALID_PARENT' using errcode = 'P0001';
    end if;
  end if;
  insert into public.post_comments (post_id, user_id, text, parent_id) values (p_post_id, v_me, v_text, v_parent)
  returning id, created_at into v_id, v_at;
  if v_parent is not null then
    -- the push carries the handle and ids only, never the text of the reply
    perform private.enqueue_notification(v_parent_author, 'feed', 'comment_reply', 'reply:' || v_parent,
      jsonb_build_object('handle', (select p.handle from public.profiles p where p.id = v_me), 'post_id', p_post_id, 'comment_id', v_id), v_me);
  end if;
  return query select v_id, v_at;
end $$;
comment on function public.add_post_comment(uuid, text, uuid) is
  'Privacy: only on posts the caller can see; text 1-300 characters; a reply (p_parent_id) hangs from a top-level comment of the same post, never across a block; notifies the author of the top-level comment (handle only); the only write path to post_comments.';

-- ---------------------------------------------------------------- comments: read

drop function if exists public.get_post_comments(uuid, timestamptz, int);
create or replace function public.get_post_comments(p_post_id uuid, p_before timestamptz default null, p_limit int default 30)
returns table (
  comment_id uuid, parent_id uuid, user_id uuid, handle text, text text, created_at timestamptz, is_mine boolean,
  can_delete boolean, like_count int, liked_by_me boolean, reply_count int, top_liker jsonb
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_author uuid;
begin
  select vp.user_id into v_author from private.visible_posts() vp where vp.id = p_post_id;
  if v_author is null then
    raise exception 'POST_NOT_FOUND' using errcode = 'P0001';
  end if;
  return query
  with tops as (
    select c.id from public.post_comments c
     where c.post_id = p_post_id and c.parent_id is null and not private.is_blocked_pair(v_me, c.user_id)
       and (p_before is null or c.created_at < p_before)
     order by c.created_at desc, c.id desc
     limit least(greatest(coalesce(p_limit, 30), 1), 100)
  )
  select c.id, c.parent_id, c.user_id, pr.handle, c.text, c.created_at, c.user_id = v_me, (c.user_id = v_me or v_author = v_me),
         (select count(*)::int from private.visible_comment_likes(c.id, v_me)),
         exists (select 1 from public.post_comment_likes l where l.comment_id = c.id and l.user_id = v_me),
         (select count(*)::int from public.post_comments r
           where r.parent_id = c.id and not private.is_blocked_pair(v_me, r.user_id)),
         -- the avatar under the comment: the most recent liker, preferring someone linked to me
         (select jsonb_build_object('user_id', vl.user_id, 'handle', vl.handle)
            from private.visible_comment_likes(c.id, v_me) vl
           order by private.is_linked(v_me, vl.user_id) desc, vl.created_at desc limit 1)
    from public.post_comments c join public.profiles pr on pr.id = c.user_id
   where c.post_id = p_post_id and not private.is_blocked_pair(v_me, c.user_id)
     and (c.id in (select t.id from tops t) or c.parent_id in (select t.id from tops t))
   order by c.created_at desc, c.id desc;
end $$;
comment on function public.get_post_comments(uuid, timestamptz, int) is
  'Privacy: only for posts the caller can see; the limit counts top-level comments and their replies come with them; people blocked in either direction are left out of authors, likes and counts; top_liker is one visible liker (handle and id, the photo is only signed for linked users).';

create or replace function public.set_post_comment_like(p_comment_id uuid, p_liked boolean)
returns table (like_count int, liked_by_me boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_author uuid; v_post uuid; v_inserted int;
begin
  if not private.can_see_comment(p_comment_id) then
    raise exception 'COMMENT_NOT_FOUND' using errcode = 'P0001';
  end if;
  select c.user_id, c.post_id into v_author, v_post from public.post_comments c where c.id = p_comment_id;
  if p_liked then
    insert into public.post_comment_likes (comment_id, user_id) values (p_comment_id, v_me) on conflict do nothing;
    get diagnostics v_inserted = row_count;
    if v_inserted > 0 then
      perform private.enqueue_notification(v_author, 'feed', 'comment_like', 'comment:' || p_comment_id,
        jsonb_build_object('handle', (select p.handle from public.profiles p where p.id = v_me), 'post_id', v_post, 'comment_id', p_comment_id), v_me);
    end if;
  else
    delete from public.post_comment_likes where comment_id = p_comment_id and user_id = v_me;
  end if;
  return query select (select count(*)::int from private.visible_comment_likes(p_comment_id, v_me)), coalesce(p_liked, false);
end $$;
comment on function public.set_post_comment_like(uuid, boolean) is
  'Privacy: only on comments the caller can see (post visible, no block with the author); idempotent; pushes the author once per new like with the handle only.';

create or replace function public.get_post_comment_likers(p_comment_id uuid, p_before timestamptz default null, p_limit int default 50)
returns table (user_id uuid, handle text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_me uuid := private.require_user();
begin
  if not private.can_see_comment(p_comment_id) then
    raise exception 'COMMENT_NOT_FOUND' using errcode = 'P0001';
  end if;
  return query
  select vl.user_id, vl.handle, vl.created_at
    from private.visible_comment_likes(p_comment_id, v_me) vl
   where p_before is null or vl.created_at < p_before
   order by vl.created_at desc, vl.user_id
   limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $$;
comment on function public.get_post_comment_likers(uuid, timestamptz, int) is
  'Privacy: whoever can see the comment sees who liked it (handle only; blocked pairs and deleted accounts left out); the photo is only signed for linked users by avatar-urls.';

-- ---------------------------------------------------------------- night chat: likes

create or replace function public.set_chat_message_like(p_message_id uuid, p_liked boolean)
returns table (like_count int, liked_by_me boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_room uuid; v_author uuid; v_inserted int;
begin
  select m.room_id, m.user_id into v_room, v_author from public.chat_messages m where m.id = p_message_id;
  -- one error for "missing", "not a member", "expired" and "author not visible": nothing to probe
  if v_room is null or not private.is_room_member(v_room, v_me) or not private.can_see_chat_author_for(v_me, v_room, v_author) then
    raise exception 'MESSAGE_NOT_FOUND' using errcode = 'P0001';
  end if;
  if p_liked then
    insert into public.chat_message_likes (message_id, user_id) values (p_message_id, v_me) on conflict do nothing;
    get diagnostics v_inserted = row_count;
    -- the author is told only if they are still in the room and may see who liked (never reveals a stranger's handle)
    if v_inserted > 0 and private.is_room_member(v_room, v_author) and private.can_see_chat_author_for(v_author, v_room, v_me) then
      perform private.enqueue_notification(v_author, 'chat', 'chat_like', 'chatlike:' || v_room,
        jsonb_build_object('room_id', v_room, 'handle', (select p.handle from public.profiles p where p.id = v_me)), v_me);
    end if;
  else
    delete from public.chat_message_likes where message_id = p_message_id and user_id = v_me;
  end if;
  return query select (select count(*)::int from private.visible_chat_likes(p_message_id, v_room, v_me)), coalesce(p_liked, false);
end $$;
comment on function public.set_chat_message_like(uuid, boolean) is
  'Privacy: members of a live room who may see the message author (chat rule), idempotent; every failure looks like a missing message; the push carries the handle only and only reaches an author who can see the liker.';

drop function if exists public.get_room_messages(uuid, timestamptz, int);
create or replace function public.get_room_messages(p_room_id uuid, p_before timestamptz default null, p_limit int default 50)
returns table (
  message_id uuid, user_id uuid, handle text, kind text, text text, created_at timestamptz, is_mine boolean,
  like_count int, liked_by_me boolean, top_liker jsonb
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
           order by private.is_linked(v_me, vl.user_id) desc, vl.created_at desc limit 1)
    from public.chat_messages m join public.profiles p on p.id = m.user_id
   where m.room_id = p_room_id and private.can_see_chat_author(p_room_id, m.user_id)
     and (p_before is null or m.created_at < p_before)
   order by m.created_at desc, m.id desc
   limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $$;
comment on function public.get_room_messages(uuid, timestamptz, int) is
  'Privacy: members of a live room only; returns the messages of authors the caller may see in that room (self, linked, or linked through a friend declared in the same room; no blocked pairs); like_count and top_liker only count likers the caller may see in that room; never the photo path, photos are signed per message by chat-photo-urls.';

create or replace function public.get_chat_message_likers(p_message_id uuid, p_before timestamptz default null, p_limit int default 50)
returns table (user_id uuid, handle text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_room uuid; v_author uuid;
begin
  select m.room_id, m.user_id into v_room, v_author from public.chat_messages m where m.id = p_message_id;
  if v_room is null or not private.is_room_member(v_room, v_me) or not private.can_see_chat_author_for(v_me, v_room, v_author) then
    raise exception 'MESSAGE_NOT_FOUND' using errcode = 'P0001';
  end if;
  return query
  select vl.user_id, vl.handle, vl.created_at
    from private.visible_chat_likes(p_message_id, v_room, v_me) vl
   where p_before is null or vl.created_at < p_before
   order by vl.created_at desc, vl.user_id
   limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $$;
comment on function public.get_chat_message_likers(uuid, timestamptz, int) is
  'Privacy: members of a live room who may see the message; only likers the caller may see in that room (chat rule, no blocked pairs), handle only; the photo is only signed for linked users by avatar-urls.';

-- ---------------------------------------------------------------- notifications

-- From the latest definition (direct_messages): three kinds added, nothing else changed. No text of comments or messages.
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

-- From the latest definition (notifications): likes and replies join chat rooms and follow requests in the 10-minute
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

-- ---------------------------------------------------------------- privileges

revoke all on function public.add_post_comment(uuid, text, uuid), public.get_post_comments(uuid, timestamptz, int),
  public.set_post_comment_like(uuid, boolean), public.get_post_comment_likers(uuid, timestamptz, int),
  public.set_chat_message_like(uuid, boolean), public.get_room_messages(uuid, timestamptz, int),
  public.get_chat_message_likers(uuid, timestamptz, int) from public, anon, authenticated;
grant execute on function public.add_post_comment(uuid, text, uuid), public.get_post_comments(uuid, timestamptz, int),
  public.set_post_comment_like(uuid, boolean), public.get_post_comment_likers(uuid, timestamptz, int),
  public.set_chat_message_like(uuid, boolean), public.get_room_messages(uuid, timestamptz, int),
  public.get_chat_message_likers(uuid, timestamptz, int) to authenticated, service_role;
revoke all on function private.check_comment_parent(), private.set_chat_like_room(), private.can_see_comment(uuid),
  private.visible_comment_likes(uuid, uuid), private.visible_chat_likes(uuid, uuid, uuid),
  private.render_notification(text, text, int, jsonb), private.due_notification_groups(timestamptz)
  from public, anon, authenticated;
