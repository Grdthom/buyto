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
select pg_temp.be(:'A');
select save_order(array['10000000-0000-0000-0000-000000000001']::uuid[]);
select save_order(array['10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001']::uuid[]);
select pg_temp.ok((select cardinality(ids)=2 from list_orders), 'enregistré puis remplacé');
select pg_temp.be(:'B');
select pg_temp.ok((select count(*)=0 from list_orders), 'invisible pour les autres');
select pg_temp.denied(format('insert into list_orders values (%L, ''{}'')', :'A'), 'pas d''écriture pour un autre');
update list_orders set ids='{}';
select pg_temp.be(:'A'); select pg_temp.ok((select cardinality(ids)=2 from list_orders), 'un autre ne peut pas le modifier');
reset role; delete from auth.users where id=:'A';
select pg_temp.ok((select count(*)=0 from list_orders), 'effacé avec le compte');
set local role anon;
select pg_temp.denied('select save_order(''{}'')', 'visiteur bloqué');
rollback;
