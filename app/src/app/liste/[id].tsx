import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ItemSheet } from '../../components/ItemSheet';
import { ListSheet } from '../../components/ListSheet';
import { Avatar, Btn, Field, Icon, IconBtn, INK, KINDS, PriorityChoice, s, Sheet, T, useTheme } from '../../components/ui';
import { norm, parse, recent, toBuy, when } from '../../lib/logic';
import { addItem, editItem, invite, say, setRegulars, useStore } from '../../lib/store';
import type { Item, Regular } from '../../lib/types';

const APP_URL = process.env.EXPO_PUBLIC_APP_URL ?? '';
const CAN_SHARE = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && 'share' in navigator);
const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function ListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const st = useStore(), t = useTheme(), inset = useSafeAreaInsets();
  const [text, setText] = useState(''), [prio, setPrio] = useState(false), [blocked, setBlocked] = useState(false), [all, setAll] = useState(false);
  const [repeat, setRepeat] = useState<Regular | null>(null), [managing, setManaging] = useState(false);
  const [edit, setEdit] = useState<string | null>(null), [settings, setSettings] = useState(false), [code, setCode] = useState<string | null>(null);
  const list = st.lists.find((l) => l.id === id);
  if (!list) return <View style={{ flex: 1, padding: 24, paddingTop: inset.top + 24, gap: 16, backgroundColor: t.bg }}><T size={20}>Cette rubrique n’est plus disponible.</T><Btn label="Retour aux rubriques" onPress={back} /></View>;

  const items = st.items.filter((i) => i.list_id === id), todo = toBuy(items), done = recent(items);
  const person = (u: string | null) => st.people.find((p) => p.id === u);
  const nameOf = (u: string | null) => (u === st.me ? 'moi' : person(u)?.name);
  const by = (u: string | null) => (list.is_private || !nameOf(u) ? '' : ` par ${nameOf(u)}`);
  const boughtText = (i: Item) => `acheté ${when(i.bought_at!)}${by(i.bought_by)}`;
  const people = st.members.filter((m) => m.list_id === id).map((m) => person(m.user_id)).filter((p) => !!p);
  const others = people.filter((p) => p.id !== st.me);

  const key = norm(parse(text).title);
  const already = key.length < 3 ? undefined : done.find((i) => (blocked ? norm(i.title) === key : norm(i.title).startsWith(key)));
  const ideas = (KINDS[list.icon]?.ideas ?? []).filter((x) => ![...todo, ...done].some((i) => norm(i.title) === norm(x)) && !st.regulars.some((r) => r.list_id === id && norm(r.title) === norm(x)));

  const regulars = st.regulars.filter((r) => r.list_id === id);
  const toAdd = regulars.filter((r) => !todo.some((i) => norm(i.title) === norm(r.title)));
  const boughtAlready = (r: Regular) => done.find((i) => norm(i.title) === norm(r.title));
  const waiting = repeat && toAdd.includes(repeat) ? boughtAlready(repeat) : undefined;
  function addRegular(r: Regular, force = false) {
    if (!force && boughtAlready(r)) return setRepeat(r);
    addItem({ list_id: id, title: r.title, qty: r.qty, note: r.note, priority: false });
    setRepeat(null);
    say(`${r.title} est ajouté`);
  }
  function dropRegular(r: Regular) {
    void setRegulars([r]).then((e) => { if (e) say(e); else say(`${r.title} n’est plus récurrent`, () => { void setRegulars([], r); }); });
  }

  function reset() { setText(''); setPrio(false); setBlocked(false); }
  function add(raw: string, force = false) {
    const { title, qty } = parse(raw), n = norm(title);
    if (!n) return;
    const same = todo.find((i) => norm(i.title) === n);
    if (same) {
      if (prio && !same.priority) { editItem(same.id, { priority: true }); say(`${same.title} passe en prioritaire`); } else say(`${same.title} est déjà dans la liste`);
      return reset();
    }
    if (!force && done.some((i) => norm(i.title) === n)) return setBlocked(true);
    addItem({ list_id: id, title, qty, priority: prio });
    reset();
  }
  function toggle(i: Item) {
    if (i.bought && todo.some((x) => norm(x.title) === norm(i.title))) return say(`${i.title} est déjà dans la liste`);
    editItem(i.id, { bought: !i.bought });
    say(i.bought ? `${i.title} est de retour dans la liste` : `${i.title} est acheté`, () => editItem(i.id, { bought: i.bought }));
  }
  async function askInvite() {
    const c = await invite(id);
    if (c) setCode(c); else say('Impossible de créer un code. Vérifiez votre connexion.');
  }
  const url = APP_URL && code ? `${APP_URL}?invitation=${code}` : '';
  const me = person(st.me)?.name ?? 'Un proche';
  const message = `${me} souhaite partager un panier avec vous, pour vous aider à coordonner vos achats.\n${url ? `${url}\n` : ''}(Code de secours dans BuyTo : ${code})`;
  async function copy() {
    try { await navigator.clipboard.writeText(message); say('Invitation copiée. Collez-la dans un message.'); }
    catch { say('La copie n’a pas marché. Utilisez le code affiché.'); }
  }

  const row = (i: Item) => {
    const sub = i.bought ? boughtText(i) : [i.note, by(i.added_by) && `ajouté${by(i.added_by)}`].filter(Boolean).join(' · ');
    return (
      <View key={i.id} style={[c.item, { borderColor: t.line }]}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: i.bought }} aria-checked={i.bought} accessibilityLabel={i.title} onPress={() => toggle(i)} style={c.check}>
          <View style={[c.box, { borderColor: i.bought ? list.color : t.dim }, i.bought && { backgroundColor: list.color }]}>{i.bought && <Icon name="ok" color="#fff" size={19} width={3.5} />}</View>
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
        <View style={{ position: 'absolute', top: -800, left: 0, right: 0, height: 800, backgroundColor: list.color }} />
        <View style={{ backgroundColor: list.color, paddingTop: inset.top + 8, paddingBottom: 20 }}><View style={c.inner}>
          <View style={[s.row, { justifyContent: 'space-between', marginHorizontal: -10 }]}><IconBtn name="back" label="Retour aux rubriques" color="#fff" onPress={back} /><IconBtn name="edit" label="Réglages de la rubrique" color="#fff" onPress={() => setSettings(true)} /></View>
          <View style={[s.row, { gap: 12 }]}>
            {list.photo && <Image source={{ uri: list.photo }} resizeMode="contain" style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: '#fff' }} />}
            <T role="header" size={38} w={600} color="#fff" style={{ flex: 1 }}>{list.name}</T>
          </View>
          <View style={[s.wrap, { marginTop: 12, alignItems: 'center' }]}>
            <View style={c.pill}>{list.is_private ? <Icon name="lock" color="#fff" size={20} /> : <View style={{ flexDirection: 'row' }}>{people.slice(0, 5).map((p, i) => <Avatar key={p.id} p={p} first={!i} />)}</View>}
              <T color="#fff" style={{ flexShrink: 1 }}>{list.is_private ? 'Visible par vous seul' : others.length ? `Avec ${others.map((p) => p.name).join(', ')}` : 'Vous seul pour l’instant'}</T></View>
            {!list.is_private && list.owner_id === st.me && <Pressable accessibilityRole="button" onPress={askInvite} style={[c.pill, { backgroundColor: '#fff' }]}><Icon name="plus" color={INK} size={20} /><T w={600} color={INK}>Inviter</T></Pressable>}
          </View>
        </View></View>
        <View style={[c.inner, { paddingTop: 18 }]}>
          <View style={[s.row, { gap: 8, marginBottom: 10 }]}>
            <View style={{ flex: 1 }}><Field label="Article à ajouter" value={text} onChangeText={(v) => { setText(v); setBlocked(false); }} placeholder="Ajouter, ex. 3 citrons" maxLength={80} returnKeyType="done" submitBehavior="submit" onSubmitEditing={() => add(text)} /></View>
            <Btn label="Ajouter" onPress={() => add(text)} />
          </View>
          <View style={[s.wrap, { marginBottom: 10 }]}><PriorityChoice on={prio} onPress={() => setPrio(!prio)} /></View>
          {already && <View style={[c.hint, { backgroundColor: t.warn }]}><T><T w={600}>{already.title}</T>{` : ${boughtText(already)}.`}</T>{blocked && <View style={{ alignItems: 'flex-start' }}><Btn label="Ajouter quand même" onPress={() => add(text, true)} /></View>}</View>}
          {(managing ? regulars : toAdd).length > 0 && <View style={{ marginBottom: 12 }}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <View style={[s.row, { gap: 7 }]}><Icon name="repeat" color={t.ink} size={20} /><T role="header" size={19} w={600}>Articles récurrents</T></View>
              <Pressable accessibilityRole="button" onPress={() => setManaging(!managing)} style={{ minHeight: 44, justifyContent: 'center', paddingLeft: 12 }}><T size={15} color={t.dim} style={{ textDecorationLine: 'underline' }}>{managing ? 'Terminé' : 'Modifier'}</T></Pressable>
            </View>
            <View style={s.wrap}>{(managing ? regulars : toAdd).map((r) => <Pressable key={r.title} accessibilityRole="button" accessibilityLabel={managing ? `Retirer ${r.title} des récurrents` : `Ajouter ${r.title}`} onPress={() => (managing ? dropRegular(r) : addRegular(r))}
              style={[c.idea, s.row, { gap: 7, borderWidth: 2, borderColor: managing ? t.danger : list.color }]}>
              <Icon name={managing ? 'close' : 'plus'} color={managing ? t.danger : t.ink} size={18} width={2.5} /><T w={500}>{r.title}{r.qty !== '1' ? ` · ${r.qty}` : ''}</T></Pressable>)}</View>
            {!managing && waiting && <View style={[c.hint, { backgroundColor: t.warn, marginTop: 10, marginBottom: 0 }]}><T><T w={600}>{repeat!.title}</T>{` : ${boughtText(waiting)}.`}</T><View style={{ alignItems: 'flex-start' }}><Btn label="Ajouter quand même" onPress={() => addRegular(repeat!, true)} /></View></View>}
          </View>}
          {ideas.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>
            {ideas.map((x) => <Pressable key={x} accessibilityRole="button" onPress={() => add(x)} style={[c.idea, { backgroundColor: t.field }]}><T>+ {x}</T></Pressable>)}</ScrollView>}
          {st.offline && <T size={15} color={t.dim} style={{ marginVertical: 6 }}>Hors connexion. Vos modifications seront envoyées au retour du réseau.</T>}
          {todo.length ? todo.map(row) : <T color={t.dim} style={{ paddingVertical: 30 }}>{done.length ? 'Tout est acheté.' : 'Le sac est vide. Ajoutez un premier article ci-dessus.'}</T>}
          {done.length > 0 && <>
            <T role="header" size={19} w={600} style={{ marginTop: 28 }}>Achetés récemment</T>
            <T size={15} color={t.dim} style={{ marginBottom: 4 }}>Gardés 14 jours. Décochez un article pour le remettre dans la liste.</T>
            {(all ? done : done.slice(0, 5)).map(row)}
            {done.length > 5 && <View style={{ alignItems: 'flex-start', marginLeft: -16 }}><Btn kind="plain" label={all ? 'Réduire' : `Voir les ${done.length} articles`} onPress={() => setAll(!all)} /></View>}
          </>}
        </View>
      </ScrollView>
      {editing && <ItemSheet item={editing} list={list} onClose={() => setEdit(null)} />}
      {settings && <ListSheet list={list} onClose={() => setSettings(false)} onDone={(x) => { setSettings(false); if (!x) back(); }} />}
      {code && <Sheet title="Inviter quelqu’un" onClose={() => setCode(null)}>
        <T style={{ marginTop: 10, marginBottom: 16 }}>Envoyez ce lien à la personne. En le touchant, elle pourra accepter ou refuser, sans rien taper.</T>
        <View style={{ gap: 10 }}>
          {CAN_SHARE && <Btn label="Envoyer le lien" onPress={() => { Share.share({ message }).catch(() => {}); }} />}
          {Platform.OS === 'web' && <Btn kind={CAN_SHARE ? 'plain' : 'main'} label="Copier le lien" onPress={copy} />}
        </View>
        <T size={15} color={t.dim} style={{ marginTop: 18 }}>En secours, avec « J’ai reçu un code » :</T>
        <T size={30} w={600} style={{ textAlign: 'center', marginVertical: 8, letterSpacing: 2, userSelect: 'text' }}>{code}</T>
        <T size={15} color={t.dim}>Le lien et le code donnent accès à « {list.name} » uniquement et expirent au bout de 7 jours. Ne les donnez qu’à des proches.</T>
      </Sheet>}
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
  idea: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center' },
  hint: { borderRadius: 14, padding: 13, gap: 9, marginBottom: 12 },
});
