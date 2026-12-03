-- Friend rooms / invites: allow every online game id (applied 2026-12-03)
alter table bobo_friends.kids drop constraint if exists kids_room_game_check;
alter table bobo_friends.kids add constraint kids_room_game_check check (room_game is null or room_game = any (array['3d','worlds','heist','bees','blocks','booths','city','desert','fashion','garden','granny','hara','hide','kart','obby','park','pets','piano','prank3d','restaurant','snake','space','surprise','survive','tiny','town']));
alter table bobo_friends.invites drop constraint if exists invites_game_check;
alter table bobo_friends.invites add constraint invites_game_check check (game = any (array['3d','worlds','heist','bees','blocks','booths','city','desert','fashion','garden','granny','hara','hide','kart','obby','park','pets','piano','prank3d','restaurant','snake','space','surprise','survive','tiny','town']));
-- public.bobo_fr_set_room and public.bobo_fr_invite2 got the same list in their "p_game not in (...)" checks.
-- 2026-12-03: 'town' (Bobo Town) added to both lists above; NOT applied yet. When applying, add 'town' to the two functions' lists too.
