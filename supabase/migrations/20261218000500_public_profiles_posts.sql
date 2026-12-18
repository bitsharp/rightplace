-- Miro, Dec 2026: "possibilità di mettere privato/pubblico al profilo, e post si può scegliere se metterlo
-- privato/pubblico". Decision (Luca asked for it; principle 6 updated in CLAUDE.md):
--  * profiles.is_public (default false = private, as before). A public profile shows bio, photo, counters and its
--    public posts to every signed-in user (no block). Follows still need acceptance: following also unlocks where
--    someone goes tonight, the night chat and the map, which stay for accepted followers only.
--  * posts.audience: 'followers' (as before) or 'public' (any signed-in user, no block, same window). Chosen per post;
--    when not chosen it follows the profile. Public posts appear on the author's profile, never in strangers' feeds.

alter table public.profiles add column is_public boolean not null default false;
comment on column public.profiles.is_public is
  'Public profile: bio, photo, counters and public posts visible to any signed-in user (no block). Follows still need acceptance. Written only by set_profile_public.';

alter table public.posts add column audience text not null default 'followers' check (audience in ('followers', 'public'));
comment on column public.posts.audience is
  'followers: accepted followers of the author; public: any signed-in user (no block). Both only inside the window.';

-- ---------------------------------------------------------------- the switch
create function public.set_profile_public(p_public boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_me uuid := private.require_user();
begin
  if p_public is null then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  update public.profiles set is_public = p_public where id = v_me;
  return p_public;
end $$;
comment on function public.set_profile_public(boolean) is
  'Privacy: writes only the caller''s own is_public; the only write path to profiles.is_public.';
revoke all on function public.set_profile_public(boolean) from public, anon;
grant execute on function public.set_profile_public(boolean) to authenticated;

-- ---------------------------------------------------------------- who sees a post: + public posts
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
          or ((private.is_following(private.require_user(), po.user_id) or po.audience = 'public')
              and now() >= po.visible_from
              and not private.is_blocked_pair(private.require_user(), po.user_id)))
$$;
revoke all on function private.visible_posts() from public, anon, authenticated;

-- ---------------------------------------------------------------- create_post: + p_audience
drop function public.create_post(text, text, text, uuid[]);
create function public.create_post(
  p_caption text default null, p_photo_path text default null, p_chat_photo_path text default null,
  p_tagged uuid[] default null, p_audience text default null)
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
  v_audience text;
  v_handle text;
  v_user uuid;
begin
  if p_audience is not null and p_audience not in ('followers', 'public') then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  -- not chosen: like the profile (public profile → public post)
  v_audience := coalesce(p_audience,
    (select case when is_public then 'public' else 'followers' end from public.profiles where id = v_me));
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
  insert into public.posts (user_id, night_id, event_id, photo_path, caption, audience)
  values (v_me, v_target.night_id, v_target.event_id, p_photo_path, v_caption, v_audience)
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
comment on function public.create_post(text, text, text, uuid[], text) is
  'Privacy: only about a declaration of the caller (active or expired < 24 h); files (photo or video) must be <caller id>/<uuid>.jpg|mp4|mov; '
  'p_tagged: at most 10 people the caller follows with an accepted follow, no block (INVALID_TAGS otherwise), who may then see the post and get a push; '
  'p_audience: followers (accepted followers only) or public (any signed-in user, no block), default from the profile; '
  'the window (visible from the end of the night, +7 days) comes from the posts_set_window trigger; the only write path to posts.';
revoke all on function public.create_post(text, text, text, uuid[], text) from public, anon;
grant execute on function public.create_post(text, text, text, uuid[], text) to authenticated;

-- ---------------------------------------------------------------- feed: still only mine, follows and tags
create or replace function public.get_feed(p_before_visible timestamptz default null, p_before_id uuid default null, p_limit int default 20)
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
       -- public posts do not flood the feed: it stays mine, the people I follow and the posts I am tagged in
       where (v.user_id = private.require_user()
              or private.is_following(private.require_user(), v.user_id)
              or exists (select 1 from public.post_tags t where t.post_id = v.id and t.user_id = private.require_user()))
         and (p_before_visible is null
              or v.visible_from < p_before_visible
              or (v.visible_from = p_before_visible and p_before_id is not null and v.id < p_before_id))
       order by v.visible_from desc, v.id desc
       limit least(greatest(coalesce(p_limit, 20), 1), 50)
    ) vp
   order by vp.visible_from desc, vp.id desc
$$;
comment on function public.get_feed(timestamptz, uuid, int) is
  'Privacy: the caller''s posts, those of accepted follows inside their window (day after → +7 days) and the posts the '
  'caller is tagged in, never across blocks (public posts of strangers never enter the feed); keyset pagination on (visible_from, post_id); never returns the photo path; top_liker is one liker other '
  'than the caller (handle and id only, no blocked pairs), the people the caller follows first.';
revoke all on function public.get_feed(timestamptz, uuid, int) from public, anon;
grant execute on function public.get_feed(timestamptz, uuid, int) to authenticated, service_role;

-- ---------------------------------------------------------------- profile summary: public profiles are open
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
  -- a public profile opens to everyone like an accepted follow does (counts, bio, posts), never across a block
  v_full := p_user_id = v_me or private.is_following(v_me, p_user_id)
    or exists (select 1 from public.profiles o where o.id = p_user_id and o.is_public);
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
         -- also for a private profile when the caller may see some of its posts (public posts, tags)
         case when v_full or exists (select 1 from private.visible_posts() vp where vp.user_id = p.id)
              then (select count(*)::int from private.visible_posts() vp where vp.user_id = p.id) end,
         p.id = v_me,
         coalesce((select f.status::text from public.follows f where f.follower_id = v_me and f.followee_id = p.id), 'none'),
         -- same rule as the photo (private.can_see_avatar): the owner and anyone linked by an accepted follow
         case when p.id = v_me or private.is_linked(v_me, p.id) or p.is_public then p.bio end
    from public.profiles p
   where p.id = p_user_id and p.deleted_at is null
     and (p.id = v_me or not private.is_blocked_pair(v_me, p.id));
end $$;
comment on function public.get_profile_summary(uuid) is
  'Privacy: public identity (handle, age band, gender, creator flag) for anyone; follower and following counts for the caller themself, accepted followers and anyone when the profile is public; post count (of the posts the caller may see) also when the caller may see at least one; bio for the caller themself, users linked by an accepted follow in either direction and anyone when the profile is public, otherwise null; blocked pairs and deleted profiles return no row.';

-- ---------------------------------------------------------------- photo: public profiles show it to everyone
-- From the latest definition (avatar_linked): + a public profile shows its photo to everyone, never across a block.
create or replace function private.can_see_avatar(p_viewer uuid, p_owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles o where o.id = p_owner and o.deleted_at is null)
     and (p_viewer = p_owner
          or private.is_linked(p_viewer, p_owner)
          or (exists (select 1 from public.profiles o where o.id = p_owner and o.is_public)
              and not private.is_blocked_pair(p_viewer, p_owner)))
$$;
comment on function private.can_see_avatar(uuid, uuid) is
  'Privacy: true for the owner, for anyone with an accepted follow with the owner in either direction (private.is_linked) and, when the profile is public, for any signed-in user; never across a block, never for deleted profiles.';
revoke all on function private.can_see_avatar(uuid, uuid) from public, anon, authenticated;
