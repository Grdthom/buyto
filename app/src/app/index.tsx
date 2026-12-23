import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountSheet } from '../components/AccountSheet';
import { ListSheet } from '../components/ListSheet';
import { Avatar, BRAND, Btn, ErrorText, Field, Icon, INK, Sheet, T, useTheme, isLight, onColor } from '../components/ui';
import { join, refresh, useStore } from '../lib/store';
import type { List } from '../lib/types';

type Filter = 'all' | 'shared' | 'private';
const open = (id: string) => router.push({ pathname: '/liste/[id]', params: { id } });

function Bag({ l, width }: { l: List; width: number }) {
  const st = useStore();
  const left = st.items.filter((i) => i.list_id === l.id && !i.bought), urgent = left.filter((i) => i.priority).length;
  const on = onColor(l.color);
  const people = st.members.filter((m) => m.list_id === l.id).map((m) => st.people.find((p) => p.id === m.user_id)).filter((p) => !!p);
  return (
    <Pressable accessibilityRole="button" onPress={() => open(l.id)} style={({ pressed }) => [{ width, marginTop: 14 }, pressed && { transform: [{ scale: 0.97 }] }]}>
      <View style={[b.handle, { borderColor: l.color }]} />
      <View style={[b.bag, { backgroundColor: l.color }, isLight(l.color) && b.outline]}>
        {l.is_private && <View style={[b.flap, isLight(l.color) && { backgroundColor: '#0000001a' }]}><Icon name="lock" color={on} /></View>}
        {l.photo ? <Image source={{ uri: l.photo }} resizeMode="contain" style={b.photo} /> : <Icon name={l.icon} color={on} size={34} />}
        <View style={{ flex: 1, minHeight: 8 }} />
        <T w={600} size={21} color={on} lines={2}>{l.name}</T>
        <T size={15} color={on}>{left.length ? `${left.length} à acheter` : 'Rien à acheter'}</T>
        {urgent > 0 && <T size={15} color={on}>{`dont ${urgent} prioritaire${urgent > 1 ? 's' : ''}`}</T>}
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 30, marginTop: 6 }}>{l.is_private ? <T size={15} color={on}>Vous seul</T> : people.slice(0, 5).map((p, i) => <Avatar key={p.id} p={p} first={!i} />)}</View>
      </View>
    </Pressable>
  );
}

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
  const left = st.items.filter((i) => !i.bought), urgent = left.filter((i) => i.priority).length;
  const mine = st.people.find((p) => p.id === st.me);
  const lists = st.lists.filter((l) => filter === 'all' || (filter === 'private') === l.is_private);
  return (
    <>
      <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ paddingBottom: inset.bottom + 90 }}
        refreshControl={<RefreshControl refreshing={pull} tintColor={INK} progressViewOffset={inset.top} onRefresh={async () => { setPull(true); await refresh(); setPull(false); }} />}>
        <View style={{ position: 'absolute', top: -800, left: 0, right: 0, height: 800, backgroundColor: BRAND }} />
        <View style={{ backgroundColor: BRAND, paddingTop: inset.top + 14, paddingBottom: 20 }}>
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
        <View style={b.inner}>
          {st.offline && <T size={15} color={t.dim} style={{ marginTop: 12 }}>Hors connexion. Vos modifications seront envoyées au retour du réseau.</T>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
            {lists.map((l) => <Bag key={l.id} l={l} width={w} />)}
            <Pressable accessibilityRole="button" onPress={() => setSheet('new')} style={{ width: w, marginTop: 14 }}>
              <View style={[b.handle, { borderColor: t.ink, borderWidth: 3, borderStyle: 'dashed' }]} />
              <View style={[b.bag, { borderWidth: 3, borderStyle: 'dashed', borderColor: t.ink, alignItems: 'center', justifyContent: 'center', gap: 8 }]}><Icon name="plus" color={t.ink} size={34} /><T w={600} style={{ textAlign: 'center' }}>Nouvelle rubrique</T></View>
            </Pressable>
          </View>
          <View style={{ marginTop: 22, alignItems: 'flex-start' }}><Btn label="J’ai reçu un code" onPress={() => setSheet('join')} /></View>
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
  handle: { alignSelf: 'center', width: '42%', height: 35, borderWidth: 7, borderBottomWidth: 0, borderTopLeftRadius: 40, borderTopRightRadius: 40, marginBottom: -1 },
  photo: { width: 64, height: 64, borderRadius: 14, backgroundColor: '#fff' },
  bag: { minHeight: 190, padding: 15, borderRadius: 6, borderBottomLeftRadius: 18, borderBottomRightRadius: 18, overflow: 'hidden' },
  outline: { borderWidth: 1, borderColor: '#0000002e' },
  flap: { height: 40, margin: -15, marginBottom: 12, backgroundColor: '#0004', alignItems: 'center', justifyContent: 'center' },
});
