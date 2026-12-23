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
\set M '10000000-0000-0000-0000-000000000002'
insert into auth.users values (:'A'),(:'B'),(:'C');
set local role authenticated;
select pg_temp.be(:'B'); insert into profiles(name) values ('Bob');
select pg_temp.be(:'C'); insert into profiles(name) values ('Chloé');
select pg_temp.be(:'A'); insert into profiles(name) values ('Alice');
insert into lists(id,name) values (:'L','Courses'),(:'M','Fête');
select create_invite(:'L') as code \gset
select pg_temp.be(:'B');
select pg_temp.ok((select inviter='Alice' and list_name='Courses' and not member from preview_invite(:'code')), 'aperçu du lien : qui et quoi');
select pg_temp.ok((select count(*)=0 from lists), 'l''aperçu ne donne pas accès');
select pg_temp.ok((select count(*)=0 from preview_invite('ZZZZZZZZ')), 'lien faux : rien');
select join_list(:'code');
select pg_temp.be(:'A');
select pg_temp.denied(format('select invite_person(%L,%L)', :'M', :'C'), 'pas d''invitation d''un inconnu');
select pg_temp.denied(format('insert into list_members values (%L,%L)', :'M', :'B'), 'plus d''ajout direct');
select pg_temp.denied(format('insert into invitations values (%L,%L)', :'M', :'B'), 'pas d''écriture directe des invitations');
select invite_person(:'M', :'B');
select pg_temp.ok((select count(*)=1 from invitations), 'le propriétaire voit l''invitation en attente');
select pg_temp.be(:'C');
select pg_temp.ok((select count(*)=0 from invitations) and (select count(*)=0 from my_invitations()), 'un tiers ne la voit pas');
select pg_temp.denied(format('select respond_invitation(%L,true)', :'M'), 'un tiers ne peut pas l''accepter');
select pg_temp.be(:'B');
select pg_temp.ok((select inviter='Alice' and list_name='Fête' from my_invitations()) and (select count(*)=1 from lists), 'invité : voit la demande, pas encore la rubrique');
select pg_temp.denied(format('select invite_person(%L,%L)', :'L', :'A'), 'seul le propriétaire invite');
select respond_invitation(:'M', false);
select pg_temp.ok((select count(*)=1 from lists) and (select count(*)=0 from invitations), 'refus : rien n''est partagé');
select pg_temp.be(:'A'); select invite_person(:'M', :'B');
select pg_temp.be(:'B'); select respond_invitation(:'M', true);
select pg_temp.ok((select count(*)=2 from lists) and (select count(*)=0 from invitations), 'accepté : rubrique partagée');
delete from list_members where list_id=:'M' and user_id=:'B';
select pg_temp.be(:'A'); select invite_person(:'M', :'B'); update lists set is_private=true where id=:'M';
select pg_temp.ok((select count(*)=0 from invitations), 'passage en privé : invitation annulée');
set local role anon;
select pg_temp.denied('select * from my_invitations()', 'visiteur bloqué');
select pg_temp.denied('select * from preview_invite(''x'')', 'visiteur : aperçu bloqué');
rollback;
