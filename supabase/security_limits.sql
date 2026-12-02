-- Bobo Land security hardening (2026-12-02): server-side rate limits against spam / table bloat.
-- Idempotent (create index if not exists / create or replace). Applied as migration «bobo_security_rate_limits».
-- 1) bobo_fr_me: at most 60 NEW accounts per minute for the whole app (the busiest real minute so far had 5).
-- 2) bobo_fr_set_name / bobo_fr_set_playing: the change itself always works, but the admin event log keeps at most
--    10 name events and 60 play events per kid per hour (a script can no longer flood the events table).
-- 3) bobo_trial: at most 10 different trial maps per kid (today only 'castle' exists).

create index if not exists kids_created_at_idx on bobo_friends.kids (created_at desc);
create index if not exists events_kid_kind_at_idx on bobo_friends.events (kid_id, kind, at desc);

create or replace function public.bobo_fr_me(p_secret text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare h bytea; k bobo_friends.kids; c text; b bytea; i int; tries int := 0; fresh boolean := false;
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if p_secret is null or length(p_secret) < 43 or length(p_secret) > 128 or p_secret !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'bad_secret' using errcode = '22023';
  end if;
  h := pg_catalog.sha256(convert_to(p_secret, 'UTF8'));
  update bobo_friends.kids set last_seen = now() where secret_hash = h returning * into k;
  if not found then
    -- flood guard: a script making thousands of accounts gets 'slow_down' (real kids: a handful per minute)
    if (select count(*) from bobo_friends.kids where created_at > now() - interval '1 minute') >= 60 then
      raise exception 'slow_down' using errcode = '54000';
    end if;
    loop
      tries := tries + 1;
      b := extensions.gen_random_bytes(6); c := '';
      for i in 0..5 loop c := c || substr(abc, (get_byte(b, i) % 32) + 1, 1); end loop;
      begin
        insert into bobo_friends.kids(secret_hash, code) values (h, c) returning * into k;
        fresh := true;
        exit;
      exception when unique_violation then
        select * into k from bobo_friends.kids where secret_hash = h;
        if found then exit; end if;
        if tries > 8 then raise; end if;
      end;
    end loop;
    if fresh then insert into bobo_friends.events(kid_id, kind) values (k.id, 'join'); end if;
  end if;
  return bobo_friends.card(k) || bobo_friends.counts(k.id);
end $function$;

create or replace function public.bobo_fr_set_name(p_secret text, p_name text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare k bobo_friends.kids; n text; old text;
begin
  k := bobo_friends.kid_of(p_secret); old := k.name;
  n := nullif(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'), '');
  if n is not null then
    if char_length(n) > 14 or n !~ '^[[:alpha:] ]+$' then raise exception 'bad_name' using errcode = '22023'; end if;
    if lower(n) ~ '(sex|fuck|shit|bitch|dick|porn|kahpe|orospu|siktir|amk|piç|sikis|كس|زب|شرموط|عاهر|منيك|نيك|طيز|قحب|خرا)' then
      raise exception 'bad_name' using errcode = '22023';
    end if;
  end if;
  update bobo_friends.kids set name = n, last_seen = now() where id = k.id returning * into k;
  if n is distinct from old
     and (select count(*) from bobo_friends.events where kid_id = k.id and kind = 'name' and at > now() - interval '1 hour') < 10 then
    insert into bobo_friends.events(kid_id, kind, data) values (k.id, 'name', coalesce(old, '') || ' → ' || coalesce(n, ''));
  end if;
  return bobo_friends.card(k);
end $function$;

create or replace function public.bobo_fr_set_playing(p_secret text, p_game text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare k bobo_friends.kids;
begin
  k := bobo_friends.kid_of(p_secret);
  if p_game is not null and p_game !~ '^[a-z0-9_]{2,16}$' then raise exception 'bad_game' using errcode = '22023'; end if;
  if p_game is not null and (k.playing is distinct from p_game or k.playing_at is null or k.playing_at < now() - interval '10 minutes')
     and (select count(*) from bobo_friends.events where kid_id = k.id and kind = 'play' and at > now() - interval '1 hour') < 60 then
    insert into bobo_friends.events(kid_id, kind, data) values (k.id, 'play', p_game);
  end if;
  update bobo_friends.kids set playing = p_game, playing_at = case when p_game is null then null else now() end, last_seen = now() where id = k.id;
  return bobo_friends.counts(k.id);
end $function$;

create or replace function public.bobo_trial(p_secret text, p_map text, p_add_sec integer)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare k bobo_friends.kids; used int; lim constant int := 300; add int;
begin
  k := bobo_friends.kid_of(p_secret);
  if p_map is null or p_map !~ '^[a-z_]{2,24}$' then raise exception 'bad_map' using errcode = '22023'; end if;
  if not exists(select 1 from bobo_friends.trials where kid_id = k.id and map = p_map)
     and (select count(*) from bobo_friends.trials where kid_id = k.id) >= 10 then
    raise exception 'bad_map' using errcode = '22023';
  end if;
  add := greatest(0, least(coalesce(p_add_sec, 0), 60));
  insert into bobo_friends.trials(kid_id, map, used_sec) values (k.id, p_map, add)
  on conflict (kid_id, map) do update set used_sec = least(lim, bobo_friends.trials.used_sec + add), updated_at = now()
  returning used_sec into used;
  return jsonb_build_object('used', used, 'left', greatest(0, lim - used), 'limit', lim);
end $function$;
