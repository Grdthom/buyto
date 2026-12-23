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
insert into lists(id,name) values (:'L','Courses');
insert into regulars(list_id,title) values (:'L','Vin blanc');
select create_invite(:'L') as code \gset
select pg_temp.be(:'B');
select pg_temp.ok((select count(*)=0 from regulars), 'invisible sans partage');
select pg_temp.denied(format('insert into regulars(list_id,title) values (%L,''x'')', :'L'), 'pas d''ajout sans partage');
delete from regulars;
select join_list(:'code');
select pg_temp.ok((select count(*)=1 from regulars), 'le proche voit (et l''étranger n''avait rien effacé)');
delete from regulars;
select pg_temp.ok((select count(*)=0 from regulars), 'le proche peut retirer');
select pg_temp.be(:'A'); insert into regulars(list_id,title) values (:'L','Lait'); delete from lists;
reset role;
select pg_temp.ok((select count(*)=0 from regulars), 'effacés avec la rubrique');
set local role anon;
select pg_temp.denied('select * from regulars', 'visiteur bloqué');
rollback;
