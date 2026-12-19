-- Dec 2026 (Luca): the Friends tab becomes an Instagram-style grid of venues. Every venue of the city is always there;
-- opening one scrolls, newest first, the posts I may see there (private.visible_posts: mine, those of the people I
-- follow, the public ones and the ones I am tagged in, never across a block). Venues with posts I have not seen yet
-- come first. Who opened which venue stays in venue_feed_seen, readable by no client.

create table public.venue_feed_seen (
  user_id uuid not null references public.profiles (id) on delete cascade,
  venue_id uuid not null references public.venues (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (user_id, venue_id)
);
comment on table public.venue_feed_seen is
  'When a user last opened the posts of a venue (Instagram-style grid): only to tell new posts. RPC only.';
alter table public.venue_feed_seen enable row level security;
revoke all on public.venue_feed_seen from anon, authenticated;

-- The visible posts of the caller with the venue they belong to (night or event).
create function private.visible_venue_posts()
returns table (post_id uuid, venue_id uuid, user_id uuid, has_photo boolean, visible_from timestamptz)
language sql stable security definer set search_path = public as $$
  select vp.id, coalesce(n.venue_id, e.venue_id), vp.user_id, vp.photo_path is not null, vp.visible_from
    from private.visible_posts() vp
    join public.posts po on po.id = vp.id
    left join public.nights n on n.id = po.night_id
    left join public.events e on e.id = po.event_id
   where coalesce(n.venue_id, e.venue_id) is not null
$$;
revoke all on function private.visible_venue_posts() from public, anon, authenticated;

-- ---------------------------------------------------------------- the grid
create function public.get_venue_feed_grid(p_city_slug text default null, p_limit int default 300)
returns table (
  venue_id uuid, name text, kind text, post_count int, new_count int, last_post_at timestamptz,
  cover_post_id uuid, cover_photo_url text
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_city uuid;
begin
  if p_city_slug is null then
    select p.city_id into v_city from public.profiles p join public.cities c on c.id = p.city_id and c.is_active
     where p.id = v_me;
  end if;
  v_city := coalesce(v_city, private.active_city(coalesce(p_city_slug, 'milano')));
  return query
  with posts as (
    select vvp.*, (vvp.user_id <> v_me and vvp.visible_from > coalesce(s.seen_at, '-infinity')) as is_new
      from private.visible_venue_posts() vvp
      left join public.venue_feed_seen s on s.user_id = v_me and s.venue_id = vvp.venue_id
  ),
  per_venue as (
    select p.venue_id, count(*)::int as total, count(*) filter (where p.is_new)::int as fresh,
           max(p.visible_from) as last_at, max(p.visible_from) filter (where p.is_new) as last_new_at,
           (array_agg(p.post_id order by p.visible_from desc, p.post_id desc) filter (where p.has_photo))[1] as cover
      from posts p group by p.venue_id
  )
  select v.id, v.name, v.kind, coalesce(pv.total, 0), coalesce(pv.fresh, 0), pv.last_at, pv.cover,
         case when private.feature_enabled('venue_photo_apify') and v.photo_fetched_at > now() - interval '60 days'
              then v.photo_url end
    from public.venues v
    left join per_venue pv on pv.venue_id = v.id
   where v.city_id = v_city and v.is_active and v.kind <> 'spot'
   order by coalesce(pv.fresh, 0) > 0 desc, pv.last_new_at desc nulls last, pv.last_at desc nulls last, v.name
   limit least(greatest(coalesce(p_limit, 300), 1), 500);
end $$;
comment on function public.get_venue_feed_grid(text, int) is
  'Privacy: every active venue of the city (the caller''s, or p_city_slug) with counts of the posts the caller may '
  'see there (private.visible_posts: own, accepted follows, public, tagged; never across a block); new = not mine and '
  'visible after the caller last opened the venue; cover = id of the newest visible photo post (signed separately). '
  'Spots never appear. Venues with new posts first.';
revoke all on function public.get_venue_feed_grid(text, int) from public, anon;
grant execute on function public.get_venue_feed_grid(text, int) to authenticated;

-- ---------------------------------------------------------------- one venue's posts
create function public.get_venue_posts(
  p_venue_id uuid, p_before_visible timestamptz default null, p_before_id uuid default null, p_limit int default 20)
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
      select v.* from private.visible_posts() v
        join private.visible_venue_posts() vv on vv.post_id = v.id and vv.venue_id = p_venue_id
       where p_before_visible is null
          or v.visible_from < p_before_visible
          or (v.visible_from = p_before_visible and p_before_id is not null and v.id < p_before_id)
       order by v.visible_from desc, v.id desc
       limit least(greatest(coalesce(p_limit, 20), 1), 50)
    ) vp
   order by vp.visible_from desc, vp.id desc
$$;
comment on function public.get_venue_posts(uuid, timestamptz, uuid, int) is
  'Privacy: the posts of one venue that the caller may see (private.visible_posts: own, accepted follows, public, '
  'tagged; never across a block), newest first, keyset pagination on (visible_from, post_id); never the photo path.';
revoke all on function public.get_venue_posts(uuid, timestamptz, uuid, int) from public, anon;
grant execute on function public.get_venue_posts(uuid, timestamptz, uuid, int) to authenticated;

-- ---------------------------------------------------------------- opened
create function public.mark_venue_feed_seen(p_venue_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_me uuid := private.require_user();
begin
  if not exists (select 1 from public.venues v where v.id = p_venue_id and v.is_active and v.kind <> 'spot') then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
  insert into public.venue_feed_seen (user_id, venue_id) values (v_me, p_venue_id)
  on conflict (user_id, venue_id) do update set seen_at = now();
end $$;
comment on function public.mark_venue_feed_seen(uuid) is
  'Privacy: writes only the caller''s own "last opened" time for a venue; nobody else ever reads it.';
revoke all on function public.mark_venue_feed_seen(uuid) from public, anon;
grant execute on function public.mark_venue_feed_seen(uuid) to authenticated;
