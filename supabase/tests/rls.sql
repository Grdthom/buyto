\set ON_ERROR_STOP 1
begin;
create function pg_temp.be(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', u)::text, true) $$;
create function pg_temp.ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'ECHEC : %', m; end if; raise notice 'ok : %', m; end $$;
create function pg_temp.denied(q text, m text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then raise notice 'ok : % (%)', m, sqlerrm; return; end; raise exception 'ECHEC : %', m; end $$;
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set C '00000000-0000-0000-0000-00000000000c'
\set L '10000000-0000-0000-0000-000000000001'
\set P '10000000-0000-0000-0000-000000000002'
insert into auth.users values (:'A'),(:'B'),(:'C');
set local role authenticated;
select pg_temp.be(:'A'); insert into profiles(name) values ('Alice');
select pg_temp.be(:'B'); insert into profiles(name) values ('Bob');
select pg_temp.be(:'C'); insert into profiles(name) values ('Chloé');
select pg_temp.be(:'A');
insert into lists(id,name) values (:'L','Courses') returning id;
insert into lists(id,name,is_private) values (:'P','Cadeaux',true);
insert into items(list_id,title) values (:'L','Lait'),(:'P','Surprise');
select create_invite(:'L') as code \gset
select pg_temp.ok(create_invite(:'L') = :'code', 'code d''invitation stable');
select pg_temp.denied(format('select create_invite(%L)', :'P'), 'pas d''invitation sur une rubrique privée');
select pg_temp.denied(format('insert into list_members values (%L,%L)', :'P', :'B'), 'pas de membre sur une rubrique privée');
select pg_temp.denied(format('insert into list_members(list_id,user_id) values (%L,%L)', :'L', :'B'), 'pas d''ajout d''un inconnu');
select pg_temp.be(:'B');
select pg_temp.ok((select count(*)=0 from lists) and (select count(*)=0 from items) and (select count(*)=1 from profiles), 'un inconnu ne voit rien');
select pg_temp.denied('select * from private.invites', 'codes illisibles');
select pg_temp.denied('select join_list(''AAAAAAAA'')', 'mauvais code refusé');
select pg_temp.ok(join_list(lower(substr(:'code',1,4)||'-'||substr(:'code',5))) = :'L', 'code accepté avec tiret et minuscules');
select pg_temp.ok((select count(*)=1 from lists) and (select string_agg(title,',')='Lait' from items), 'membre : voit la partagée, pas la privée');
select pg_temp.ok((select count(*)=2 from profiles), 'membre : voit son proche, pas les autres');
update lists set name='Piraté'; delete from lists; update lists set is_private=true;
select pg_temp.ok((select name='Courses' and not is_private from lists), 'membre : ne modifie pas la rubrique');
select pg_temp.denied(format('select create_invite(%L)', :'L'), 'membre : n''invite pas');
select pg_temp.denied(format('update lists set owner_id=%L', :'B'), 'propriétaire non modifiable');
select pg_temp.denied(format('insert into items(list_id,title) values (%L,''x'')', :'P'), 'pas d''ajout dans la privée d''autrui');
select pg_temp.denied(format('update items set list_id=%L', :'P'), 'pas de déplacement vers la privée d''autrui');
select pg_temp.denied(format('update items set bought_by=%L', :'A'), 'acheteur non falsifiable');
delete from list_members where user_id=:'A';
select pg_temp.ok((select count(*)=2 from list_members), 'membre : ne retire pas le propriétaire');
update items set bought=true, taken_by=:'B';
select pg_temp.ok((select bought_by=:'B' and bought_at is not null and taken_by=:'B' from items), 'achat daté et signé');
select pg_temp.be(:'C');
update items set title='x'; delete from items; delete from list_members;
select pg_temp.be(:'A');
select pg_temp.ok((select count(*)=2 from items where title<>'x') and (select count(*)=3 from list_members), 'un inconnu ne modifie rien');
update items set taken_by=:'C' where title='Lait';
select pg_temp.ok((select taken_by is null from items where title='Lait'), 'un non-membre ne peut pas être désigné');
update items set bought=false;
select pg_temp.ok((select bool_and(bought_by is null and bought_at is null) from items), 'achat annulé');
insert into lists(id,name) values ('10000000-0000-0000-0000-000000000003','Pharmacie');
select invite_person('10000000-0000-0000-0000-000000000003', :'B');
select pg_temp.be(:'B'); select respond_invitation('10000000-0000-0000-0000-000000000003', true); select pg_temp.be(:'A');
select pg_temp.ok((select count(*)=4 + 1 from list_members), 'proche connu ajouté après son accord');
update lists set is_private=true where id=:'L';
select pg_temp.be(:'B');
select pg_temp.ok((select count(*)=0 from items) and not exists(select 1 from lists where id=:'L'), 'passage en privé : accès coupé');
select pg_temp.denied(format('select join_list(%L)', :'code'), 'passage en privé : code annulé');
delete from list_members where user_id=:'B';
select pg_temp.ok((select count(*)=0 from lists), 'on peut quitter une rubrique');
set local role anon;
select pg_temp.denied('select * from lists', 'visiteur sans compte bloqué');
select pg_temp.denied('select join_list(''x'')', 'visiteur : fonction bloquée');
rollback;
