import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountSheet } from '../components/AccountSheet';
import { ListSheet } from '../components/ListSheet';
import { Backdrop, FRESH, ListCard, NewCard } from '../components/Rubriques';
import { SortableGrid } from '../components/SortableGrid';
import { merge, sortByOrder } from '../lib/order';
import { Avatar, BRAND, Btn, ErrorText, Field, Icon, INK, Sheet, T, useTheme } from '../components/ui';
import { join, refresh, setOrder, useStore } from '../lib/store';

type Filter = 'all' | 'shared' | 'private';
const open = (id: string) => router.push({ pathname: '/liste/[id]', params: { id } });

function JoinSheet({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function go() {
    if (!code.trim()) return setErr('Saisissez le code reçu.');
    setBusy(true); const r = await join(code); setBusy(false);
    if ('error' in r) setErr(r.error); else { onClose(); open(r.id); }
  }
  return (
    <Sheet title="Rejoindre une rubrique" onClose={onClose}>
      <T style={{ marginVertical: 12 }}>Entrez le code envoyé par votre proche.</T>
      <Field label="Code d’invitation" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={12} placeholder="ABCD-EFGH" onSubmitEditing={go} style={{ fontSize: 24, letterSpacing: 2 }} />
      <ErrorText>{err}</ErrorText>
      <View style={{ marginTop: 18 }}><Btn disabled={busy} label={busy ? 'Un instant…' : 'Rejoindre'} onPress={go} /></View>
    </Sheet>
  );
}

export default function Home() {
  const st = useStore(), t = useTheme(), inset = useSafeAreaInsets(), { width } = useWindowDimensions();
  const [filter, setFilter] = useState<Filter>('all'), [sheet, setSheet] = useState<'new' | 'join' | 'me' | null>(null), [pull, setPull] = useState(false);
  const inner = Math.min(width, 820) - 36, cols = Math.max(2, Math.floor((inner + 16) / 176)), w = Math.floor((inner - 16 * (cols - 1)) / cols);
  // Les rubriques protégées par un code ne comptent pas : l'accueil ne doit rien en dire.
  const locked = new Set(st.locks.map((l) => l.list_id));
  const left = st.items.filter((i) => !i.bought && !locked.has(i.list_id)), urgent = left.filter((i) => i.priority).length;
  const mine = st.people.find((p) => p.id === st.me);
  const all = sortByOrder(st.lists, st.order);
  const lists = all.filter((l) => filter === 'all' || (filter === 'private') === l.is_private);
  const [moving, setMoving] = useState(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null), scroll = useRef({ ref: scroller, y: 0 }).current;
  return (
    <>
      <ScrollView ref={scroller} scrollEnabled={!moving} scrollEventThrottle={16} onScroll={(e) => { scroll.y = e.nativeEvent.contentOffset.y; }} style={{ backgroundColor: FRESH }} contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={pull} tintColor={INK} progressViewOffset={inset.top} onRefresh={async () => { setPull(true); await refresh(); setPull(false); }} />}>
        <View style={{ position: 'absolute', top: -800, left: 0, right: 0, height: 800, backgroundColor: BRAND }} />
        <View style={{ backgroundColor: BRAND, paddingTop: inset.top + 14, paddingBottom: 20, borderBottomLeftRadius: 26, borderBottomRightRadius: 26, zIndex: 1 }}>
          <View style={b.inner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <Image source={require('../../assets/logo.png')} accessibilityLabel="buyto" style={{ width: 110, height: 110 }} />
              <T role="header" size={31} w={600} color={INK} style={{ flex: 1 }}>{urgent ? `${urgent} article${urgent > 1 ? 's' : ''} urgent${urgent > 1 ? 's' : ''}` : left.length ? 'Rien d’urgent' : 'Rien à acheter'}</T>
              <Pressable accessibilityRole="button" accessibilityLabel="Mon compte" onPress={() => setSheet('me')} hitSlop={6} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                {mine?.photo ? <Avatar p={mine} size={46} /> : <Icon name="user" color={INK} />}
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 16 }}>
              {([['all', 'Toutes'], ['shared', 'Partagées'], ['private', 'Privées']] as const).map(([k, v]) => (
                <Pressable key={k} accessibilityRole="button" aria-pressed={filter === k} onPress={() => setFilter(k)} style={[b.seg, filter === k && { backgroundColor: INK }]}><T color={filter === k ? '#fff' : INK}>{v}</T></Pressable>))}
            </View>
          </View>
        </View>
        <View style={{ flexGrow: 1, marginTop: -26, paddingTop: 26, paddingBottom: inset.bottom + 90 }}>
          <Backdrop />
          <View style={b.inner}>
            {st.offline && <T size={15} color="#fff" style={{ marginTop: 12 }}>Hors connexion. Vos modifications seront envoyées au retour du réseau.</T>}
            <View style={{ marginTop: 18 }}>
              <SortableGrid ids={lists.map((l) => l.id)} cols={cols} cardWidth={w} gap={16} scroll={scroll} onDragging={setMoving}
                onReorder={(next) => { void setOrder(merge(all.map((l) => l.id), next)); }}
                render={(id, lift, release, lifted) => {
                  const l = lists.find((x) => x.id === id)!;
                  return <ListCard list={l} width={w} locked={locked.has(l.id)} onPress={() => { if (!lifted) open(l.id); }} onLongPress={lift} onPressEnd={release}
                    items={st.items.filter((i) => i.list_id === l.id)}
                    people={st.members.filter((m) => m.list_id === l.id).map((m) => st.people.find((p) => p.id === m.user_id)).filter((p) => !!p)} />;
                }}>
                <NewCard width={w} onPress={() => setSheet('new')} />
              </SortableGrid>
            </View>
            {lists.length > 1 && <T size={15} color="#fff" style={{ marginTop: 14 }}>Gardez le doigt appuyé sur une rubrique pour la déplacer.</T>}
            <Pressable accessibilityRole="button" onPress={() => setSheet('join')} style={({ pressed }) => [b.join, pressed && { opacity: 0.8 }]}><T w={600} color={INK} style={{ textAlign: 'center' }}>J’ai reçu un code pour ajouter une nouvelle rubrique</T></Pressable>
          </View>
        </View>
      </ScrollView>
      {sheet === 'new' && <ListSheet onClose={() => setSheet(null)} onDone={(id) => { setSheet(null); if (id) open(id); }} />}
      {sheet === 'me' && <AccountSheet onClose={() => setSheet(null)} />}
      {sheet === 'join' && <JoinSheet onClose={() => setSheet(null)} />}
    </>
  );
}
const b = StyleSheet.create({
  inner: { width: '100%', maxWidth: 820, alignSelf: 'center', paddingHorizontal: 18 },
  seg: { borderWidth: 2, borderColor: INK, borderRadius: 22, paddingHorizontal: 15, minHeight: 44, justifyContent: 'center' },
  join: { alignSelf: 'flex-start', marginTop: 22, minHeight: 48, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24, maxWidth: '100%', backgroundColor: '#fff' },
});
