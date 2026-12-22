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
select pg_temp.be(:'A'); insert into profiles(name) values ('Al'); insert into lists(name) values ('Courses');
select save_account(' Alice ', 'Martin', '1985-03-02', '#23791a');
select pg_temp.ok((select name='Alice' from profiles) and (select last_name='Martin' from accounts) and (select count(*)=1 from lists), 'ancien profil complété, listes gardées');
select pg_temp.denied('insert into accounts values (auth.uid(),''x'',''x'',''2020-01-01'')', 'écriture directe refusée');
select pg_temp.denied('update accounts set birth_date=''2020-01-01''', 'modification directe refusée');
select pg_temp.denied('select * from private.audience', 'statistiques réservées au propriétaire de l''app');
select create_invite((select id from lists)) as code \gset
select pg_temp.be(:'B');
select pg_temp.denied(format('select save_account(''Bob'',''D'',%L,''#23791a'')', (current_date - interval '13 years' + interval '1 day')::date), 'moins de 13 ans refusé');
select pg_temp.denied('select save_account(''Bob'',''D'',current_date+1,''#23791a'')', 'date future refusée');
select save_account('Bob','Durand',(current_date - interval '13 years')::date,'#23791a');
select join_list(:'code');
select pg_temp.ok((select count(*)=2 from profiles) and (select count(*)=1 from accounts), 'un proche ne voit ni nom de famille ni naissance');
select pg_temp.be(:'A'); select delete_account();
select pg_temp.be(:'B');
select pg_temp.ok((select count(*)=0 from lists) and (select count(*)=1 from profiles), 'suppression : compte et rubriques effacés');
set local role anon;
select pg_temp.denied('select delete_account()', 'visiteur bloqué');
select pg_temp.denied('select * from accounts', 'visiteur : comptes illisibles');
reset role;
select pg_temp.ok((select string_agg(tranche||'='||personnes,',')='13-17=1' from private.audience), 'statistiques par âge');
rollback;
