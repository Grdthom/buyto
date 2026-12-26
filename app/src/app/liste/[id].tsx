import { router, useLocalSearchParams } from 'expo-router';
import { useState, useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InviteSheet } from '../../components/InviteSheet';
import { LockScreen, useLocked } from '../../components/Lock';
import { PhotoHeader } from '../../components/Rubriques';
import { Coupons } from '../../components/Coupons';
import { ItemSheet } from '../../components/ItemSheet';
import { ListSheet } from '../../components/ListSheet';
import { Avatar, BRAND, Btn, Icon, IconBtn, INK, isLight, onColor, s, T, useTheme } from '../../components/ui';
import { norm, recent, toBuy, when } from '../../lib/logic';
import { dismiss, editItem, say, useStore } from '../../lib/store';
import type { Item } from '../../lib/types';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function ListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const st = useStore(), t = useTheme(), inset = useSafeAreaInsets(), { width, height } = useWindowDimensions();
  const [all, setAll] = useState(false), [adding, setAdding] = useState(false);
  const [edit, setEdit] = useState<string | null>(null), [settings, setSettings] = useState(false), [inviting, setInviting] = useState(false);
  const list = st.lists.find((l) => l.id === id);
  const { lock, open: unlock } = useLocked(id);
  // Un message resté à l'écran ne doit pas révéler ce qu'on a fait dans une rubrique protégée.
  const protege = useRef(false);
  protege.current = st.locks.some((l) => l.list_id === id);
  useEffect(() => () => { if (protege.current) dismiss(); }, []);
  if (!list) return <View style={{ flex: 1, padding: 24, paddingTop: inset.top + 24, gap: 16, backgroundColor: t.bg }}><T size={20}>Cette rubrique n’est plus disponible.</T><Btn label="Retour aux rubriques" onPress={back} /></View>;

  const on = list.photo ? '#fff' : onColor(list.color), mark = isLight(list.color) ? '#6b7a70' : list.color; // une case cochée claire serait invisible
  if (lock) return <LockScreen list={list} lock={lock} onOpen={unlock} onBack={back} />;

  const items = st.items.filter((i) => i.list_id === id), todo = toBuy(items), done = recent(items);
  const person = (u: string | null) => st.people.find((p) => p.id === u);
  const nameOf = (u: string | null) => (u === st.me ? 'moi' : person(u)?.name);
  const by = (u: string | null) => (list.is_private || !nameOf(u) ? '' : ` par ${nameOf(u)}`);
  const boughtText = (i: Item) => `acheté ${when(i.bought_at!)}${by(i.bought_by)}`;
  const people = st.members.filter((m) => m.list_id === id).map((m) => person(m.user_id)).filter((p) => !!p);
  const others = people.filter((p) => p.id !== st.me);

  function toggle(i: Item) {
    if (i.bought && todo.some((x) => norm(x.title) === norm(i.title))) return say(`${i.title} est déjà dans la liste`);
    editItem(i.id, { bought: !i.bought });
    say(i.bought ? `${i.title} est de retour dans la liste` : `${i.title} est acheté`, () => editItem(i.id, { bought: i.bought }));
  }
  const row = (i: Item) => {
    const sub = i.bought ? boughtText(i) : [i.note, by(i.added_by) && `ajouté${by(i.added_by)}`].filter(Boolean).join(' · ');
    return (
      <View key={i.id} style={[c.item, { borderColor: t.line }]}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: i.bought }} aria-checked={i.bought} accessibilityLabel={i.title} onPress={() => toggle(i)} style={c.check}>
          <View style={[c.box, { borderColor: i.bought ? mark : t.dim }, i.bought && { backgroundColor: mark }]}>{i.bought && <Icon name="ok" color="#fff" size={19} width={3.5} />}</View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Modifier ${i.title}`} onPress={() => setEdit(i.id)} style={{ flex: 1, paddingVertical: 9 }}>
          {i.priority && !i.bought && <View style={[s.row, { gap: 5 }]}><Icon name="flag" size={16} color={t.danger} fill={t.danger} /><T size={15} w={500} color={t.danger}>Prioritaire</T></View>}
          <T size={19} color={i.bought ? t.dim : undefined} style={i.bought && { textDecorationLine: 'line-through' }}>{i.title}{i.qty && i.qty !== '1' ? ` · ${i.qty}` : ''}</T>
          {!!sub && <T size={14} color={t.dim}>{sub}</T>}
        </Pressable>
        {!i.bought && others.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={i.taken_by ? `Pris en charge par ${nameOf(i.taken_by)}` : `Je m’occupe de ${i.title}`} style={c.take}
          onPress={() => (i.taken_by && i.taken_by !== st.me ? setEdit(i.id) : editItem(i.id, { taken_by: i.taken_by ? null : st.me }))}>{person(i.taken_by) ? <Avatar p={person(i.taken_by)} /> : <T size={15} color={t.dim}>Je prends</T>}</Pressable>}
      </View>
    );
  };
  const editing = items.find((i) => i.id === edit);

  return (
    <>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" style={{ backgroundColor: t.bg }} contentContainerStyle={{ paddingBottom: inset.bottom + 100 }}>
        <View style={{ position: 'absolute', top: -800, left: 0, right: 0, height: 800, backgroundColor: list.photo ? '#2b2b2b' : list.color }} />
        <View style={[{ backgroundColor: list.color, paddingTop: inset.top + 8, paddingBottom: 20 }, !!list.photo && { minHeight: inset.top + Math.round(Math.min(width * 1.08, height * 0.52, 460)) }]}>
          {list.photo && <PhotoHeader uri={list.photo} />}
          <View style={[c.inner, !!list.photo && { flex: 1 }]}>
          <View style={[s.row, { justifyContent: 'space-between', marginHorizontal: -10 }]}><IconBtn name="back" label="Retour aux rubriques" color={on} onPress={back} /><IconBtn name="edit" label="Réglages de la rubrique" color={on} onPress={() => setSettings(true)} /></View>
          {list.photo && <View style={{ flex: 1 }} />}
          <T role="header" size={list.photo ? (width < 360 ? 26 : 31) : 38} w={600} color={on}>{list.name}</T>
          <View style={[s.wrap, { marginTop: 12, alignItems: 'center' }]}>
            <View style={[c.pill, isLight(list.color) && { backgroundColor: '#0000001a' }, !!list.photo && { backgroundColor: '#00000073' }]}>{list.is_private ? <Icon name="lock" color={on} size={20} /> : <View style={{ flexDirection: 'row' }}>{people.slice(0, 5).map((p, i) => <Avatar key={p.id} p={p} first={!i} />)}</View>}
              <T color={on} style={{ flexShrink: 1 }}>{list.is_private ? 'Visible par vous seul' : others.length ? `Avec ${others.map((p) => p.name).join(', ')}` : 'Vous seul pour l’instant'}</T></View>
            {!list.is_private && list.owner_id === st.me && <Pressable accessibilityRole="button" onPress={() => setInviting(true)} style={[c.pill, { backgroundColor: '#fff' }]}><Icon name="plus" color={INK} size={20} /><T w={600} color={INK}>Inviter</T></Pressable>}
          </View>
        </View></View>
        <View style={[c.inner, { paddingTop: 18 }]}>
          <Pressable accessibilityRole="button" onPress={() => setAdding(true)} style={({ pressed }) => [s.row, { justifyContent: 'center', gap: 9, minHeight: 58, borderRadius: 16, marginBottom: 10, backgroundColor: BRAND }, pressed && { opacity: 0.75 }]}>
            <Icon name="plus" color={INK} size={24} width={3} /><T w={600} size={20} color={INK}>Ajouter un article</T>
          </Pressable>
          <Coupons list={list} kind="card" />
          <Coupons list={list} kind="coupon" />
          {st.offline && <T size={15} color={t.dim} style={{ marginVertical: 6 }}>Hors connexion. Vos modifications seront envoyées au retour du réseau.</T>}
          {todo.length ? todo.map(row) : <T color={t.dim} style={{ paddingVertical: 30 }}>{done.length ? 'Tout est acheté.' : 'Le sac est vide. Ajoutez un premier article.'}</T>}
          {done.length > 0 && <>
            <T role="header" size={19} w={600} style={{ marginTop: 28 }}>Achetés récemment</T>
            <T size={15} color={t.dim} style={{ marginBottom: 4 }}>Gardés 14 jours. Décochez un article pour le remettre dans la liste.</T>
            {(all ? done : done.slice(0, 5)).map(row)}
            {done.length > 5 && <View style={{ alignItems: 'flex-start', marginLeft: -16 }}><Btn kind="plain" label={all ? 'Réduire' : `Voir les ${done.length} articles`} onPress={() => setAll(!all)} /></View>}
          </>}
        </View>
      </ScrollView>
      {adding && <ItemSheet list={list} onClose={() => setAdding(false)} />}
      {editing && <ItemSheet item={editing} list={list} onClose={() => setEdit(null)} />}
      {settings && <ListSheet list={list} onClose={() => setSettings(false)} onDone={(x) => { setSettings(false); if (!x) back(); }} />}
      {inviting && <InviteSheet listId={id} onClose={() => setInviting(false)} />}
    </>
  );
}
const c = StyleSheet.create({
  inner: { width: '100%', maxWidth: 820, alignSelf: 'center', paddingHorizontal: 18 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44, borderRadius: 22, paddingLeft: 9, paddingRight: 15, backgroundColor: '#0003', flexShrink: 1 },
  item: { flexDirection: 'row', alignItems: 'center', minHeight: 64, borderBottomWidth: 1 },
  check: { width: 46, minHeight: 56, justifyContent: 'center' },
  box: { width: 30, height: 30, borderRadius: 10, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  take: { minHeight: 48, justifyContent: 'center', paddingLeft: 10 },
});
