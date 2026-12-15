-- Luca, Dec 2026: "when a friend declares the night I am at, I want a notification".
-- A new declaration (not a change of intent) notifies every person already declared on the same night or event who
-- follows the declarant with an accepted follow (principle 6, no block: enqueue_notification checks it). Category
-- "chat" (Chat e serate switch). One push per night every 10 minutes at most: friends joining together are grouped.

create function private.notify_friend_joined() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_venue_id uuid;
  v_venue text;
  v_handle text;
  v_user uuid;
begin
  select v.id, v.name into v_venue_id, v_venue
    from public.venues v
   where v.id = coalesce((select n.venue_id from public.nights n where n.id = new.night_id),
                         (select e.venue_id from public.events e where e.id = new.event_id));
  if v_venue_id is null then return new; end if;
  select handle into v_handle from public.profiles where id = new.user_id;
  for v_user in
    select distinct d.user_id from public.declarations d
     where d.user_id <> new.user_id and d.expires_at > now()
       and (d.night_id = new.night_id or d.event_id = new.event_id)
       and private.is_following(d.user_id, new.user_id)
  loop
    perform private.enqueue_notification(v_user, 'chat', 'friend_joined',
      'joined:' || coalesce(new.night_id, new.event_id),
      jsonb_build_object('venue_id', v_venue_id, 'venue_name', v_venue, 'handle', v_handle), new.user_id);
  end loop;
  return new;
end $$;
revoke all on function private.notify_friend_joined() from public, anon, authenticated;

create trigger declarations_notify_friend_joined after insert on public.declarations
  for each row execute function private.notify_friend_joined();

-- ---------------------------------------------------------------- render: + friend_joined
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

-- ---------------------------------------------------------------- grouping: + joined:% (10-minute throttle)
create or replace function private.due_notification_groups(p_now timestamptz)
returns table (user_id uuid, category text, group_key text, kind text, n int, ids bigint[], params jsonb, locale text)
language sql stable security definer set search_path = public as $$
  select q.user_id, q.category, q.group_key, (array_agg(q.kind order by q.id desc))[1], count(*)::int,
         array_agg(q.id order by q.id),
         (array_agg(q.params order by q.id desc))[1] || jsonb_build_object('senders', count(distinct q.params ->> 'handle')),
         p.locale
    from private.notification_queue q join public.profiles p on p.id = q.user_id
   where q.sent_at is null
     and not ((q.group_key like any (array['room:%', 'reply:%', 'comment:%', 'chatlike:%', 'chatreply:%', 'joined:%']) or q.group_key = 'follow_requests') and exists (
           select 1 from private.push_log l
            where l.user_id = q.user_id and l.group_key = q.group_key and l.sent_at > p_now - interval '10 minutes'))
   group by q.user_id, q.category, q.group_key, p.locale
   order by min(q.id)
   limit 500
$$;

revoke all on function private.render_notification(text, text, int, jsonb),
  private.due_notification_groups(timestamptz) from public, anon, authenticated;
