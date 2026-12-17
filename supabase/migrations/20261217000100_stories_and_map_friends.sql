-- Miro, dic 2026 (feedback dei tester).
-- 1) "Non si vedono subito le nuove storie": get_stories datava ogni storia a visible_from, che per tutti i post di una
--    serata è la stessa ora (la fine della serata). Un secondo post scritto il giorno dopo non cambiava la data, quindi
--    l'anello restava "visto" e l'ordine della barra era casuale. Ora la data è il più tardi tra visible_from e
--    created_at: un post scritto durante la serata resta datato alla fine della serata (l'ora vera non trapela).
-- 2) "Non si vedono tutti gli amici che partecipano a una serata": la mappa amici tagliava handle e id ai primi 5.
--    Ora li restituisce tutti (sono solo follow accettati); il client sceglie quante facce disegnare.

create or replace function public.get_stories()
returns table (user_id uuid, handle text, latest_post_at timestamptz)
language sql stable security definer set search_path = public as $$
  select pr.id, pr.handle, max(greatest(po.visible_from, po.created_at))
    from public.posts po join public.profiles pr on pr.id = po.user_id and pr.deleted_at is null
   where private.is_following(private.require_user(), po.user_id)
     and not private.is_blocked_pair(private.require_user(), po.user_id)
     and now() >= po.visible_from and now() < po.expires_at
     and po.visible_from > now() - interval '24 hours'
   group by pr.id, pr.handle
   order by max(greatest(po.visible_from, po.created_at)) desc
$$;
comment on function public.get_stories() is
  'Privacy: accepted follows with a post published in the last 24 hours; latest_post_at is never earlier than the end of the night, so it never reveals when a post was written during the night.';

-- ---------------------------------------------------------------- city map
create or replace function public.get_city_map(p_city_slug text, p_view text default 'general')
returns table (
  venue_id uuid, name text, kind text, lat double precision, lng double precision,
  typical_level smallint, going_band text, maybe_band text, is_hot_spot boolean, is_sponsored boolean,
  friends_going text[], friends_going_ids uuid[], friends_count int, is_spot boolean, is_declarable boolean,
  is_estimate boolean
)
language plpgsql stable security definer set search_path = public, extensions as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_city uuid;
  v_night date;
begin
  if p_view not in ('general', 'friends') then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  v_city := private.active_city(p_city_slug);
  v_night := public.current_night_date(v_city);
  return query
  with tonight as (select * from private.tonight_declarations(v_city)),
  counts as (
    select t.venue_id, count(*) filter (where t.intent = 'going')::int as going,
           count(*) filter (where t.intent = 'maybe')::int as maybe
      from tonight t group by t.venue_id
  ),
  friends as (
    select t.venue_id, array_agg(p.handle order by p.handle) as handles, array_agg(p.id order by p.handle) as ids, count(*)::int as n
      from tonight t join public.profiles p on p.id = t.user_id
     where private.is_following(v_me, t.user_id) and not private.is_blocked_pair(v_me, t.user_id)
     group by t.venue_id
  ),
  base as (
    select v.id, v.name, v.kind, st_y(v.location::geometry) as lat, st_x(v.location::geometry) as lng,
           v.kind = 'spot' as spot,
           case when v.kind = 'spot' then 0::smallint else public.typical_level(v.id, now()) end as typical,
           coalesce(c.going, 0) as going, coalesce(c.maybe, 0) as maybe,
           -- estimated presence only on the general view: the friends map stays on real declarations
           case when p_view = 'general' then nb.going else 0 end as bot_going,
           case when p_view = 'general' then nb.maybe else 0 end as bot_maybe,
           f.handles, f.ids, f.n, private.venue_is_sponsored(v.id) as sponsored
      from public.venues v
      left join counts c on c.venue_id = v.id
      left join friends f on f.venue_id = v.id
      cross join lateral private.night_bot_counts(v.id, v_night) nb
     where v.city_id = v_city and v.is_active
       and private.spot_is_visible(v.kind, v.hidden_at, v.spot_expires_at)
       and private.spot_open_to(v.id, v_me)
  )
  select b.id, b.name, b.kind, b.lat, b.lng, b.typical,
         -- a spot below k = 3 shows no number at all, not even "pochi": its mere existence is the signal
         case when b.spot and b.going + b.maybe < 3 then null else public.attendance_band(b.going + b.bot_going) end,
         case when b.spot and b.going + b.maybe < 3 then null else public.attendance_band(b.maybe + b.bot_maybe) end,
         (b.going + b.maybe + b.bot_going + b.bot_maybe) >= 3, b.sponsored,
         case when p_view = 'friends' then b.handles end,
         case when p_view = 'friends' then b.ids end,
         case when p_view = 'friends' then b.n end,
         b.spot, b.spot,
         (b.bot_going + b.bot_maybe) > 0
    from base b
   where case
           -- below k = 3 a venue is at most a grey "typical dot" (principle 11), never a hot spot;
           -- a spot exists on the map only while someone has declared it
           when p_view = 'general' and b.spot then (b.going + b.maybe) >= 1
           when p_view = 'general' then (b.going + b.maybe + b.bot_going + b.bot_maybe) >= 3 or b.typical >= 1 or b.sponsored
           else coalesce(b.n, 0) > 0
         end;
end $$;
comment on function public.get_city_map(text, text) is
  'Privacy: turnout only as bands = real declarations + estimated presence (is_estimate, general view only); venues below 3 (real + estimated) are never hot spots; a spot below 3 has NULL bands and never has estimates; '
  'friends view lists handles and, aligned, the user ids of accepted follows only (ids serve avatar-urls, which re-checks visibility) and counts real declarations only; '
  'never returns the author of a spot; a friends-only spot reaches only its author, the author''s accepted followers and who declared it (principles 1, 2, 6, 11).';
revoke all on function public.get_city_map(text, text) from public, anon;
grant execute on function public.get_city_map(text, text) to authenticated, service_role;
