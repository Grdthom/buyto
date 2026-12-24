import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { deleteList, leaveList, saveList, say, useStore } from '../lib/store';
import { cutPhoto, LIST_SIZE, pickPhoto, type Picture, type Square } from '../lib/photo';
import type { List } from '../lib/types';
import { Cropper } from './Cropper';
import { InviteSheet } from './InviteSheet';
import { LockSetting } from './Lock';
import { Avatar, Btn, Choice, COLORS, ErrorText, Field, Icon, KINDS, Label, s, Sheet, T, useTheme, INK, isLight } from './ui';

export function ListSheet({ list, onClose, onDone }: { list?: List; onClose: () => void; onDone: (id: string | null) => void }) {
  const st = useStore(), t = useTheme();
  const owner = !list || list.owner_id === st.me;
  const [name, setName] = useState(list?.name ?? '');
  const [priv, setPriv] = useState(list?.is_private ?? false);
  const [icon, setIcon] = useState(list?.icon ?? 'panier');
  const [color, setColor] = useState(list?.color ?? Object.keys(COLORS)[st.lists.length % 6] /* les teintes neutres ne sont pas attribuées d'office */);
  const asked = st.pending_invites.filter((x) => x.list_id === list?.id).map((x) => x.user_id);
  const [who, setWho] = useState(() => [...st.members.filter((m) => m.list_id === list?.id && m.user_id !== st.me).map((m) => m.user_id), ...asked]);
  const [photo, setPhoto] = useState(list?.photo ?? null);
  const [changed, setChanged] = useState(false);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  async function image(work: () => Promise<void>) {
    setBusy(true); setPhotoErr(null);
    try { await work(); } catch { setPhotoErr('Cette image n’a pas pu être lue. Essayez-en une autre.'); }
    setBusy(false);
  }
  const choose = () => image(async () => setPicture(await pickPhoto()));
  const frame = (sq: Square) => image(async () => { setPhoto(await cutPhoto(picture!, sq, LIST_SIZE)); setChanged(true); setPicture(null); });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const known = st.people.filter((p) => p.id !== st.me);
  const [inviting, setInviting] = useState<string | null>(null);

  async function save(thenInvite = false) {
    if (!name.trim()) return setErr('Donnez un nom à la rubrique.');
    setBusy(true);
    const r = await saveList({ name: name.trim(), icon, color, is_private: priv, ...(changed && { photo }) }, who, list?.id);
    setBusy(false);
    if ('error' in r) setErr(r.error); else if (thenInvite) setInviting(r.id); else onDone(r.id);
  }
  async function remove() {
    if (!sure) return setSure(true);
    setBusy(true);
    const e = await (owner ? deleteList(list!.id) : leaveList(list!.id));
    setBusy(false);
    if (e) setErr(e); else { onDone(null); say(owner ? `${list!.name} supprimée` : `Vous avez quitté ${list!.name}`); }
  }

  if (!owner) return (
    <Sheet title={list.name} onClose={onClose}>
      <Label>Qui la voit</Label>
      <View style={s.wrap}>{st.people.filter((p) => st.members.some((m) => m.list_id === list.id && m.user_id === p.id)).map((p) => <View key={p.id} style={[s.row, { marginRight: 8 }]}><Avatar p={p} /><T>{p.id === st.me ? 'Moi' : p.name}</T></View>)}</View>
      <LockSetting list={list} />
      <ErrorText>{err}</ErrorText>
      <View style={{ marginTop: 22, alignItems: 'flex-start' }}><Btn kind="danger" disabled={busy} label={sure ? 'Confirmer : quitter' : 'Quitter la rubrique'} onPress={remove} /></View>
    </Sheet>
  );

  // La rubrique est enregistrée d'abord : on ne peut inviter que dans une rubrique partagée.
  if (inviting) return <InviteSheet listId={inviting} onClose={() => onDone(inviting)} />;

  return (
    <Sheet title={list ? 'Modifier la rubrique' : 'Nouvelle rubrique'} onClose={onClose}>
      <Label>Nom</Label><Field label="Nom de la rubrique" value={name} onChangeText={setName} maxLength={40} placeholder="Ex. Animalerie" />
      <Label>Qui peut la voir ?</Label>
      <View style={s.wrap}><Choice on={!priv} onPress={() => setPriv(false)}><T>Partagée</T></Choice><Choice on={priv} onPress={() => setPriv(true)}><Icon name="lock" color={t.ink} size={20} /><T>Privée</T></Choice></View>
      <T size={15} color={t.dim} style={{ marginTop: 8 }}>{priv
        ? list && !list.is_private && who.length ? 'Les personnes avec qui vous la partagez n’y auront plus accès.' : 'Vous seul la verrez.'
        : known.length ? 'Choisissez parmi vos proches : ils pourront accepter ou refuser.' : 'Envoyez un lien à la personne de votre choix.'}</T>
      {!priv && known.length > 0 && <View style={[s.wrap, { marginTop: 10 }]}>{known.map((p) => <Choice key={p.id} on={who.includes(p.id)} onPress={() => setWho(who.includes(p.id) ? who.filter((x) => x !== p.id) : [...who, p.id])}><Avatar p={p} /><T>{p.name}{asked.includes(p.id) ? ' (en attente)' : ''}</T></Choice>)}</View>}
      {!priv && <View style={{ marginTop: 12 }}><Btn icon="plus" disabled={busy} label="Inviter quelqu’un de nouveau" onPress={() => save(true)} /></View>}
      {!priv && <ErrorText>{err}</ErrorText>}
      <Label>Type d’achats</Label>
      <View style={s.wrap}>{Object.entries(KINDS).map(([k, v]) => <Choice key={k} on={icon === k} onPress={() => setIcon(k)}><Icon name={k} color={t.ink} size={20} /><T>{v.label}</T></Choice>)}</View>
      <Label>Image (facultatif)</Label>
      <Pressable accessibilityRole="button" accessibilityLabel={photo ? 'Changer d’image' : 'Ajouter une image'} disabled={busy} onPress={choose}
        style={({ pressed }) => [{ alignItems: 'center', gap: 10, padding: 18, borderRadius: 20, borderWidth: 2.5, borderStyle: 'dashed', borderColor: '#49c208', backgroundColor: '#49c20818' }, (pressed || busy) && { opacity: 0.7 }]}>
        {photo
          ? <Image source={{ uri: photo }} accessibilityLabel="Image de la rubrique" resizeMode="contain" style={{ width: 104, height: 104, borderRadius: 18, backgroundColor: '#fff' }} />
          : <View style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: '#49c208', alignItems: 'center', justifyContent: 'center' }}><Icon name="image" color={INK} size={36} /></View>}
        <View style={[s.row, { gap: 8, minHeight: 48, paddingHorizontal: 22, borderRadius: 14, backgroundColor: '#49c208' }]}>
          <Icon name={photo ? 'edit' : 'plus'} color={INK} size={22} width={2.5} /><T w={600} size={19} color={INK}>{photo ? 'Changer d’image' : 'Ajouter une image'}</T>
        </View>
        <T size={15} color={t.dim} style={{ textAlign: 'center' }}>Logo du magasin ou photo de votre choix</T>
      </Pressable>
      {photo && <View style={{ alignItems: 'center', marginTop: 8 }}><Btn kind="plain" label="Retirer l’image" disabled={busy} onPress={() => { setPhoto(null); setChanged(true); }} /></View>}
      <ErrorText>{photoErr}</ErrorText>
      {picture && <Cropper logo picture={picture} busy={busy} error={photoErr} onCancel={() => { setPicture(null); setPhotoErr(null); }} onDone={frame} />}
      {list && <LockSetting list={list} />}
      <Label>Couleur</Label>
      <View style={s.wrap}>{Object.entries(COLORS).map(([c, n]) => <Pressable key={c} accessibilityRole="button" accessibilityLabel={n} aria-pressed={c === color} onPress={() => setColor(c)} style={{ padding: 3, borderRadius: 16, borderWidth: 3, borderColor: c === color ? t.ink : 'transparent' }}><View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: c, borderWidth: isLight(c) ? 1 : 0, borderColor: '#0000003d' }} /></Pressable>)}</View>
      {priv && <ErrorText>{err}</ErrorText>}
      <View style={[s.row, { justifyContent: 'space-between', marginTop: 24 }]}>
        {list ? <Btn kind="danger" disabled={busy} label={sure ? 'Confirmer' : 'Supprimer'} onPress={remove} /> : <Btn kind="plain" label="Annuler" onPress={onClose} />}
        <Btn disabled={busy} label={busy ? 'Un instant…' : list ? 'Enregistrer' : 'Créer'} onPress={() => save()} />
      </View>
    </Sheet>
  );
}
