\set ON_ERROR_STOP 1
begin;
create function pg_temp.be(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', u)::text, true) $$;
create function pg_temp.ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'ECHEC : %', m; end if; raise notice 'ok : %', m; end $$;
create function pg_temp.denied(q text, m text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then raise notice 'ok : % (%)', m, sqlerrm; return; end; raise exception 'ECHEC : %', m; end $$;
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
insert into auth.users values (:'A'),(:'B');
set local role authenticated;
select pg_temp.be(:'A'); insert into profiles(name) values ('Alice'); insert into lists(name) values ('Courses');
update profiles set photo='data:image/jpeg;base64,/9j/4AAQ' where id=:'A';
select pg_temp.ok((select photo is not null and photo_at is not null from profiles), 'photo enregistrée et datée');
select pg_temp.denied('update profiles set photo=''https://exemple.test/x.jpg''', 'adresse externe refusée');
select pg_temp.denied('update profiles set photo=''data:image/jpeg;base64,''||repeat(''A'',90000)', 'photo trop lourde refusée');
select pg_temp.denied('update profiles set photo_at=now()', 'date non modifiable');
select create_invite((select id from lists)) as code \gset
select pg_temp.be(:'B'); insert into profiles(name) values ('Bob');
select pg_temp.ok((select count(*)=0 from profiles where photo is not null), 'un inconnu ne voit pas la photo');
update profiles set photo=null where id=:'A';
select join_list(:'code');
select pg_temp.ok((select count(*)=1 from profiles where photo is not null), 'un proche voit la photo, sans pouvoir l''effacer');
select pg_temp.be(:'A'); update profiles set photo=null where id=:'A';
select pg_temp.ok((select photo is null and photo_at is null from profiles where id=:'A'), 'photo retirée');
rollback;
