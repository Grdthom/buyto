\set ON_ERROR_STOP 1
begin;
create function pg_temp.be(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', u)::text, true) $$;
create function pg_temp.ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'ECHEC : %', m; end if; raise notice 'ok : %', m; end $$;
create function pg_temp.denied(q text, m text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then raise notice 'ok : % (%)', m, sqlerrm; return; end; raise exception 'ECHEC : %', m; end $$;
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set L '10000000-0000-0000-0000-000000000001'
insert into auth.users values (:'A'),(:'B');
set local role authenticated;
select pg_temp.be(:'B'); insert into profiles(name) values ('Bob');
select pg_temp.be(:'A'); insert into profiles(name) values ('Alice');
insert into lists(id,name,photo) values (:'L','Courses','data:image/jpeg;base64,AAAA');
select pg_temp.ok((select photo_at is not null from lists), 'image posée à la création');
select pg_temp.denied('update lists set photo=''data:text/html;base64,AAAA''', 'autre format refusé');
select pg_temp.denied('update lists set photo=''data:image/jpeg;base64,''||repeat(''A'',310000)', 'trop lourde refusée');
select pg_temp.denied('update lists set photo_at=now()', 'date non modifiable');
select create_invite(:'L') as code \gset
select pg_temp.be(:'B');
select pg_temp.ok((select count(*)=0 from lists), 'invisible sans partage');
select join_list(:'code');
select pg_temp.ok((select photo is not null from lists), 'le proche la voit');
update lists set photo=null;
select pg_temp.ok((select photo is not null from lists), 'le proche ne peut pas la changer');
select pg_temp.be(:'A'); update lists set photo=null;
select pg_temp.ok((select photo is null and photo_at is null from lists), 'le propriétaire la retire');
rollback;
