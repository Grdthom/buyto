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
insert into coupons(list_id,photo) values (:'L','data:image/jpeg;base64,AAAA');
select pg_temp.denied(format('insert into coupons(list_id,photo) values (%L,''data:text/html;base64,AAAA'')', :'L'), 'autre format refusé');
select pg_temp.denied(format('insert into coupons(list_id,photo,added_by) values (%L,''data:image/jpeg;base64,AAAA'',%L)', :'L', :'B'), 'auteur non falsifiable');
select create_invite(:'L') as code \gset
select pg_temp.be(:'B');
select pg_temp.ok((select count(*)=0 from coupons), 'invisible sans partage');
select pg_temp.denied(format('insert into coupons(list_id,photo) values (%L,''data:image/jpeg;base64,AAAA'')', :'L'), 'pas d''ajout sans partage');
delete from coupons;
select join_list(:'code');
select pg_temp.ok((select count(*)=1 from coupons), 'le proche voit le bon');
delete from coupons;
select pg_temp.ok((select count(*)=0 from coupons), 'le proche peut le retirer');
select pg_temp.be(:'A');
insert into coupons(list_id,photo) select :'L','data:image/jpeg;base64,AAAA' from generate_series(1,30);
select pg_temp.denied(format('insert into coupons(list_id,photo) values (%L,''data:image/jpeg;base64,AAAA'')', :'L'), 'pas plus de 30 bons');
insert into coupons(list_id,photo,kind) values (:'L','data:image/jpeg;base64,AAAA','card');
select pg_temp.ok((select count(*)=1 from coupons where kind='card'), 'une carte de fidélité malgré 30 bons');
select pg_temp.denied(format('insert into coupons(list_id,photo,kind) values (%L,''data:image/jpeg;base64,AAAA'',''autre'')', :'L'), 'autre sorte refusée');
delete from lists; reset role; select pg_temp.ok((select count(*)=0 from coupons), 'effacés avec la rubrique');
set local role anon;
select pg_temp.denied('select * from coupons', 'visiteur bloqué');
rollback;
