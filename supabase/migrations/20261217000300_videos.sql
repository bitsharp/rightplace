-- 0057 — Videos in the night chat and in posts (and so in stories), Miro Dec 2026.
-- A video is a media file like a photo: it lives in the same buckets and columns (posts.photo_path,
-- chat_messages.photo_path with kind 'photo'), goes through the same visibility RPCs and signed URLs, and is deleted
-- by the same TTL jobs. Only the accepted file shape changes: <my id>/<uuid>.jpg, .mp4 or .mov. The client strips the
-- location metadata of the file before the upload (principle 3) and only picks from the gallery (no microphone).

-- Supabase Free caps a single upload at 50 MB: the client refuses bigger files before uploading.
update storage.buckets
   set file_size_limit = 52428800,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'video/mp4', 'video/quicktime']
 where id in ('posts', 'chat-photos');

-- From the latest definition (posts_feed): only the file pattern changes.
create or replace function public.create_post(p_caption text default null, p_photo_path text default null, p_chat_photo_path text default null)
returns table (post_id uuid, visible_from timestamptz, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_caption text := nullif(btrim(p_caption), '');
  v_target record;
  v_path_pattern text := '^' || v_me::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|mp4|mov)$';
  v_post_id uuid;
begin
  select * into v_target from public.get_post_target();
  if v_target.venue_name is null then
    raise exception 'NO_RECENT_DECLARATION' using errcode = 'P0001';
  end if;
  if (v_caption is null and p_photo_path is null) or char_length(coalesce(v_caption, '')) > 500
     or (p_chat_photo_path is not null and p_photo_path is null) then
    raise exception 'INVALID_POST' using errcode = 'P0001';
  end if;
  -- both paths must be exactly <my id>/<uuid>.jpg|mp4|mov: nobody can attach somebody else's file
  if p_photo_path !~ v_path_pattern or p_chat_photo_path !~ v_path_pattern then
    raise exception 'INVALID_PHOTO_PATH' using errcode = 'P0001';
  end if;
  insert into public.posts (user_id, night_id, event_id, photo_path, caption)
  values (v_me, v_target.night_id, v_target.event_id, p_photo_path, v_caption)
  returning posts.id into v_post_id;
  -- the photo shows up in the night chat at once (a distinct file: the chat lives 2 days, the post 7)
  if p_chat_photo_path is not null and v_target.room_id is not null then
    insert into public.chat_messages (room_id, user_id, kind, photo_path)
    values (v_target.room_id, v_me, 'photo', p_chat_photo_path);
  end if;
  return query select po.id, po.visible_from, po.expires_at from public.posts po where po.id = v_post_id;
end $$;
comment on function public.create_post(text, text, text) is
  'Privacy: only about a declaration of the caller (active or expired < 24 h); files (photo or video) must be <caller id>/<uuid>.jpg|mp4|mov; the window (visible from the end of the night, +7 days) comes from the posts_set_window trigger; the only write path to posts.';

-- From the latest definition (profile_bio_chat_replies): only the file pattern changes.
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
  -- the path must be exactly <my id>/<uuid>.jpg|mp4|mov: nobody can attach somebody else's file to a message
  if p_photo_path is not null and p_photo_path !~ ('^' || v_me::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|mp4|mov)$') then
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
  'Privacy: members of a live room only; text 1-1000 chars or a photo/video whose path is exactly <caller id>/<uuid>.jpg|mp4|mov; an optional reply must quote a message of the same room whose author the caller may see (INVALID_REPLY otherwise); the only write path to chat_messages.';
