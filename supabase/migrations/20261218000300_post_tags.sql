-- Miro, Dec 2026: "poter taggare le persone nelle storie". A story is a post of the last 24 hours, so the tag lives on
-- the post. Principle 6:
--  * I can tag only people I follow with an accepted follow (the "amici" of the UI), at most 10, never across a block;
--  * the tagged person always sees the post (the author chose to show it to them) and gets a push (category feed);
--  * a viewer of the post sees a tag only if the tagged person is themself, or someone they follow (accepted), or the
--    viewer is the author: a tag never reveals to strangers where somebody went.

create table public.post_tags (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_tags_user_idx on public.post_tags (user_id);
alter table public.post_tags enable row level security;
revoke all on public.post_tags from anon, authenticated;
comment on table public.post_tags is
  'People tagged in a post (stories). No client access: written by create_post, read by get_post_tags.';

-- ---------------------------------------------------------------- who sees a post: + the people tagged in it
create or replace function private.visible_posts()
returns table (
  id uuid, user_id uuid, handle text, venue_name text, night_date date, caption text, photo_path text,
  visible_from timestamptz, expires_at timestamptz, created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select po.id, po.user_id, pr.handle, v.name, coalesce(n.night_date, public.night_date_at(v.city_id, e.starts_at)),
         po.caption, po.photo_path, po.visible_from, po.expires_at, po.created_at
    from public.posts po
    join public.profiles pr on pr.id = po.user_id and pr.deleted_at is null
    left join public.nights n on n.id = po.night_id
    left join public.events e on e.id = po.event_id
    left join public.venues v on v.id = coalesce(n.venue_id, e.venue_id)
   where po.expires_at > now()
     and (po.user_id = private.require_user()
          or (exists (select 1 from public.post_tags t where t.post_id = po.id and t.user_id = private.require_user())
              and not private.is_blocked_pair(private.require_user(), po.user_id))
          or (private.is_following(private.require_user(), po.user_id)
              and now() >= po.visible_from
              and not private.is_blocked_pair(private.require_user(), po.user_id)))
$$;
revoke all on function private.visible_posts() from public, anon, authenticated;

-- ---------------------------------------------------------------- create_post: + p_tagged
drop function public.create_post(text, text, text);
create function public.create_post(
  p_caption text default null, p_photo_path text default null, p_chat_photo_path text default null,
  p_tagged uuid[] default null)
returns table (post_id uuid, visible_from timestamptz, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_caption text := nullif(btrim(p_caption), '');
  v_target record;
  v_path_pattern text := '^' || v_me::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|mp4|mov)$';
  v_tagged uuid[] := array(select distinct u from unnest(coalesce(p_tagged, '{}')) u where u <> v_me);
  v_post_id uuid;
  v_handle text;
  v_user uuid;
begin
  select * into v_target from public.get_post_target();
  if v_target.venue_name is null then
    raise exception 'NO_RECENT_DECLARATION' using errcode = 'P0001';
  end if;
  if (v_caption is null and p_photo_path is null) or char_length(coalesce(v_caption, '')) > 500
     or (p_chat_photo_path is not null and p_photo_path is null) then
    raise exception 'INVALID_POST' using errcode = 'P0001';
  end if;
  if p_photo_path !~ v_path_pattern or p_chat_photo_path !~ v_path_pattern then
    raise exception 'INVALID_PHOTO_PATH' using errcode = 'P0001';
  end if;
  -- only people I follow (accepted), no block, at most 10: one error for every refusal, nothing to probe
  if cardinality(v_tagged) > 10 or exists (
    select 1 from unnest(v_tagged) u
     where not private.is_following(v_me, u) or private.is_blocked_pair(v_me, u)
  ) then
    raise exception 'INVALID_TAGS' using errcode = 'P0001';
  end if;
  insert into public.posts (user_id, night_id, event_id, photo_path, caption)
  values (v_me, v_target.night_id, v_target.event_id, p_photo_path, v_caption)
  returning posts.id into v_post_id;
  if p_chat_photo_path is not null and v_target.room_id is not null then
    insert into public.chat_messages (room_id, user_id, kind, photo_path)
    values (v_target.room_id, v_me, 'photo', p_chat_photo_path);
  end if;
  insert into public.post_tags (post_id, user_id) select v_post_id, u from unnest(v_tagged) u;
  select handle into v_handle from public.profiles where id = v_me;
  foreach v_user in array v_tagged loop
    perform private.enqueue_notification(v_user, 'feed', 'post_tag', 'tag:' || v_post_id,
      jsonb_build_object('post_id', v_post_id, 'handle', v_handle), v_me);
  end loop;
  return query select po.id, po.visible_from, po.expires_at from public.posts po where po.id = v_post_id;
end $$;
comment on function public.create_post(text, text, text, uuid[]) is
  'Privacy: only about a declaration of the caller (active or expired < 24 h); files (photo or video) must be <caller id>/<uuid>.jpg|mp4|mov; '
  'p_tagged: at most 10 people the caller follows with an accepted follow, no block (INVALID_TAGS otherwise), who may then see the post and get a push; '
  'the window (visible from the end of the night, +7 days) comes from the posts_set_window trigger; the only write path to posts.';
revoke all on function public.create_post(text, text, text, uuid[]) from public, anon;
grant execute on function public.create_post(text, text, text, uuid[]) to authenticated;

-- ---------------------------------------------------------------- tags of the posts I see
create function public.get_post_tags(p_post_ids uuid[])
returns table (post_id uuid, user_id uuid, handle text)
language sql stable security definer set search_path = public as $$
  select t.post_id, p.id, p.handle
    from private.visible_posts() vp
    join public.post_tags t on t.post_id = vp.id
    join public.profiles p on p.id = t.user_id and p.deleted_at is null
   where vp.id = any (p_post_ids[1:100])
     and not private.is_blocked_pair(private.require_user(), t.user_id)
     and (t.user_id = private.require_user()
          or vp.user_id = private.require_user()
          or private.is_following(private.require_user(), t.user_id))
   order by t.post_id, p.handle
$$;
comment on function public.get_post_tags(uuid[]) is
  'Privacy: tags of posts the caller may see (visible_posts), max 100 posts; a tag is shown only to the tagged person, '
  'the author, or accepted followers of the tagged person, never across a block: it never tells a stranger where someone went.';
revoke all on function public.get_post_tags(uuid[]) from public, anon;
grant execute on function public.get_post_tags(uuid[]) to authenticated;

-- ---------------------------------------------------------------- push text: + post_tag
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
  elsif p_kind = 'friend_joined' then
    -- a friend picked the same night as me: venue page, never who else is there
    v_url := 'rightplace://venue/' || coalesce(p_params ->> 'venue_id', '');
    v_body := case
      when not v_others and v_en then '@' || v_handle || ' is also going to ' || v_venue || ' tonight'
      when not v_others then 'Anche @' || v_handle || ' ha scelto ' || v_venue || ' per stasera'
      when v_en then '@' || v_handle || ' and other friends are also going to ' || v_venue
      else '@' || v_handle || ' e altri amici hanno scelto anche loro ' || v_venue
    end;
  elsif p_kind = 'post_tag' then
    -- tagged in a post (and so in a story): opens the post, which the tagged person may always see
    v_url := 'rightplace://post/' || coalesce(p_params ->> 'post_id', '');
    v_body := case
      when p_count = 1 and v_en then '@' || v_handle || ' tagged you in a story'
      when p_count = 1 then '@' || v_handle || ' ti ha taggato in una storia'
      when v_en then p_count || ' new tags in stories'
      else p_count || ' nuovi tag nelle storie'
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
