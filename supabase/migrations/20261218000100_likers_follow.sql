-- Dec 2026 (Luca): likes like Instagram. Whoever sees a post sees who liked it and can follow them from there; the
-- feed carries one "top liker" for the line "Piace a @x e altri N". Chat likers get the same follow data.
-- Principle 6: the likers of a post are accepted followers of its author (only they can see and like it), a list
-- already open to the same audience through get_user_connections; nothing new is revealed. Rows carry public identity
-- only (handle, age band, gender, creator flag) plus the caller's own follow state; blocked pairs never appear.

-- The follow data the caller may know about another person: their public identity and my follow toward them.
create or replace function private.liker_identity(p_viewer uuid, p_user uuid)
returns table (age_band text, gender text, is_creator boolean, follow_state text, follows_me boolean, is_me boolean)
language sql stable security definer set search_path = public as $$
  select public.age_band(p.birth_date), p.gender, p.is_creator,
         coalesce((select f.status from public.follows f where f.follower_id = p_viewer and f.followee_id = p.id), 'none'),
         private.is_following(p.id, p_viewer),
         p.id = p_viewer
    from public.profiles p
   where p.id = p_user
$$;
revoke all on function private.liker_identity(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- post likers: everyone who sees the post

drop function if exists public.get_post_likers(uuid, int);
create function public.get_post_likers(p_post_id uuid, p_limit int default 100)
returns table (
  user_id uuid, handle text, liked_at timestamptz,
  age_band text, gender text, is_creator boolean, follow_state text, follows_me boolean, is_me boolean
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_me uuid := private.require_user();
begin
  -- same answer for "missing", "expired" and "not allowed to see it": nothing to probe
  if not exists (select 1 from private.visible_posts() vp where vp.id = p_post_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
  return query
  select l.user_id, p.handle, l.created_at, i.age_band, i.gender, i.is_creator, i.follow_state, i.follows_me, i.is_me
    from public.post_likes l
    join public.profiles p on p.id = l.user_id and p.deleted_at is null
    cross join lateral private.liker_identity(v_me, l.user_id) i
   where l.post_id = p_post_id and not private.is_blocked_pair(v_me, l.user_id)
   -- like Instagram: the people I follow first, then the most recent
   order by (i.follow_state = 'accepted') desc, l.created_at desc, l.user_id
   limit least(greatest(coalesce(p_limit, 100), 1), 200);
end $$;
comment on function public.get_post_likers(uuid, int) is
  'Privacy: whoever may see the post (author or accepted follower inside its window) sees who liked it: accepted '
  'followers of the author, the same people get_user_connections already shows them; NOT_FOUND otherwise; public '
  'identity only plus the caller''s own follow state; no blocked pairs, no deleted accounts, max 200.';
revoke all on function public.get_post_likers(uuid, int) from public, anon;
grant execute on function public.get_post_likers(uuid, int) to authenticated, service_role;

-- ---------------------------------------------------------------- chat likers: same rule as before, plus follow data

drop function if exists public.get_chat_message_likers(uuid, timestamptz, int);
create function public.get_chat_message_likers(p_message_id uuid, p_before timestamptz default null, p_limit int default 50)
returns table (
  user_id uuid, handle text, created_at timestamptz,
  age_band text, gender text, is_creator boolean, follow_state text, follows_me boolean, is_me boolean
)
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
  select vl.user_id, vl.handle, vl.created_at, i.age_band, i.gender, i.is_creator, i.follow_state, i.follows_me, i.is_me
    from private.visible_chat_likes(p_message_id, v_room, v_me) vl
    cross join lateral private.liker_identity(v_me, vl.user_id) i
   where p_before is null or vl.created_at < p_before
   order by vl.created_at desc, vl.user_id
   limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $$;
comment on function public.get_chat_message_likers(uuid, timestamptz, int) is
  'Privacy: members of a live room who may see the message; only likers the caller may see in that room (chat rule, '
  'no blocked pairs); public identity only plus the caller''s own follow state; the photo is only signed for linked '
  'users by avatar-urls.';
revoke all on function public.get_chat_message_likers(uuid, timestamptz, int) from public, anon;
grant execute on function public.get_chat_message_likers(uuid, timestamptz, int) to authenticated, service_role;

-- ---------------------------------------------------------------- feed and single post: the top liker

-- One liker to name under the post: never me, never across a block; people I follow first, then the latest.
create or replace function private.post_top_liker(p_post_id uuid, p_viewer uuid)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('user_id', l.user_id, 'handle', p.handle)
    from public.post_likes l
    join public.profiles p on p.id = l.user_id and p.deleted_at is null
   where l.post_id = p_post_id and l.user_id <> p_viewer and not private.is_blocked_pair(p_viewer, l.user_id)
   order by private.is_following(p_viewer, l.user_id) desc, l.created_at desc, l.user_id
   limit 1
$$;
revoke all on function private.post_top_liker(uuid, uuid) from public, anon, authenticated;

drop function if exists public.get_feed(timestamptz, uuid, int);
create function public.get_feed(p_before_visible timestamptz default null, p_before_id uuid default null, p_limit int default 20)
returns table (
  post_id uuid, author_id uuid, author_handle text, venue_name text, night_date date, caption text, has_photo boolean,
  visible_from timestamptz, expires_at timestamptz, like_count int, comment_count int, liked_by_me boolean, is_mine boolean,
  top_liker jsonb
)
language sql stable security definer set search_path = public as $$
  select vp.id, vp.user_id, vp.handle, vp.venue_name, vp.night_date, vp.caption, vp.photo_path is not null,
         vp.visible_from, vp.expires_at,
         (select count(*)::int from public.post_likes l where l.post_id = vp.id),
         (select count(*)::int from public.post_comments c
           where c.post_id = vp.id and not private.is_blocked_pair(private.require_user(), c.user_id)),
         exists (select 1 from public.post_likes l where l.post_id = vp.id and l.user_id = private.require_user()),
         vp.user_id = private.require_user(),
         private.post_top_liker(vp.id, private.require_user())
    from (
      select * from private.visible_posts() v
       where p_before_visible is null
          or v.visible_from < p_before_visible
          or (v.visible_from = p_before_visible and p_before_id is not null and v.id < p_before_id)
       order by v.visible_from desc, v.id desc
       limit least(greatest(coalesce(p_limit, 20), 1), 50)
    ) vp
   order by vp.visible_from desc, vp.id desc
$$;
comment on function public.get_feed(timestamptz, uuid, int) is
  'Privacy: the caller''s posts and those of accepted follows inside their window (day after → +7 days), never across '
  'blocks; keyset pagination on (visible_from, post_id); never returns the photo path; top_liker is one liker other '
  'than the caller (handle and id only, no blocked pairs), the people the caller follows first.';
revoke all on function public.get_feed(timestamptz, uuid, int) from public, anon;
grant execute on function public.get_feed(timestamptz, uuid, int) to authenticated, service_role;

drop function if exists public.get_post(uuid);
create function public.get_post(p_post_id uuid)
returns table (
  post_id uuid, author_id uuid, author_handle text, venue_name text, night_date date, caption text, has_photo boolean,
  visible_from timestamptz, expires_at timestamptz, like_count int, comment_count int, liked_by_me boolean, is_mine boolean,
  top_liker jsonb
)
language sql stable security definer set search_path = public as $$
  select vp.id, vp.user_id, vp.handle, vp.venue_name, vp.night_date, vp.caption, vp.photo_path is not null,
         vp.visible_from, vp.expires_at,
         (select count(*)::int from public.post_likes l where l.post_id = vp.id),
         (select count(*)::int from public.post_comments c
           where c.post_id = vp.id and not private.is_blocked_pair(private.require_user(), c.user_id)),
         exists (select 1 from public.post_likes l where l.post_id = vp.id and l.user_id = private.require_user()),
         vp.user_id = private.require_user(),
         private.post_top_liker(vp.id, private.require_user())
    from private.visible_posts() vp
   where vp.id = p_post_id
$$;
comment on function public.get_post(uuid) is
  'Privacy: one post, only if the caller may see it (their own, or an accepted follow inside its window, no block, not '
  'expired); otherwise no rows, so existence is not revealed; same columns as get_feed, never the photo path.';
revoke all on function public.get_post(uuid) from public, anon;
grant execute on function public.get_post(uuid) to authenticated, service_role;
