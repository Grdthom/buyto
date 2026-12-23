import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { oldEnough, readDate, showDate, typeDate } from '../lib/logic';
import { cutPhoto, pickPhoto, type Picture, type Square } from '../lib/photo';
import { changePassword, deleteAccount, saveAccount, say, setPhoto, signOut, useStore } from '../lib/store';
import { Cropper } from './Cropper';
import { Avatar, Btn, ErrorText, Field, Label, Sheet, T, useTheme } from './ui';

export function AccountSheet({ onClose }: { onClose: () => void }) {
  const st = useStore(), t = useTheme(), a = st.account;
  const [first, setFirst] = useState(a?.first_name ?? ''), [last, setLast] = useState(a?.last_name ?? ''), [birth, setBirth] = useState(a ? showDate(a.birth_date) : '');
  const [password, setPassword] = useState(''), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false), [sure, setSure] = useState(false);
  const mine = st.people.find((p) => p.id === st.me);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const [picture, setPicture] = useState<Picture | null>(null);
  async function photo(work: () => Promise<string | null>) {
    setBusy(true); setPhotoErr(null);
    try { setPhotoErr(await work()); } catch { setPhotoErr('Cette image n’a pas pu être lue. Essayez-en une autre.'); }
    setBusy(false);
  }
  const choose = () => photo(async () => { setPicture(await pickPhoto()); return null; });
  const frame = (sq: Square) => photo(async () => {
    const e = await setPhoto(await cutPhoto(picture!, sq));
    if (!e) setPicture(null);
    return e;
  });
  async function run(f: () => Promise<string | null>, done?: string) {
    setBusy(true); setErr(null);
    const e = await f();
    setBusy(false);
    if (e) setErr(e); else { onClose(); if (done) say(done); }
  }
  function save() {
    const date = readDate(birth);
    if (!first.trim() || !last.trim()) return setErr('Indiquez votre prénom et votre nom.');
    if (!date) return setErr('Cette date de naissance n’est pas valable.');
    if (!oldEnough(date)) return setErr('Il faut avoir au moins 13 ans pour utiliser BuyTo.');
    if (password && password.length < 8) return setErr('Le mot de passe doit avoir au moins 8 caractères.');
    void run(async () => (await saveAccount({ first: first.trim(), last: last.trim(), birth: date, email: '', password: '' })) ?? (password ? changePassword(password) : null), 'Compte enregistré');
  }
  return (
    <Sheet title="Mon compte" onClose={onClose}>
      {a && st.email ? <>
        <View style={{ alignItems: 'center', gap: 8, marginTop: 8 }}>
          <Avatar p={mine} size={112} />
          <Btn disabled={busy} label={mine?.photo ? 'Changer de photo' : 'Ajouter une photo'} onPress={choose} />
          {!!mine?.photo && <Btn kind="plain" disabled={busy} label="Retirer la photo" onPress={() => photo(() => setPhoto(null))} />}
          <T size={14} color={t.dim} style={{ textAlign: 'center' }}>Visible par les personnes avec qui vous partagez une rubrique.</T>
        </View>
        <ErrorText>{photoErr}</ErrorText>
        {picture && <Cropper picture={picture} busy={busy} error={photoErr} onCancel={() => { setPicture(null); setPhotoErr(null); }} onDone={frame} />}
        <T color={t.dim} style={{ marginTop: 12 }}>{st.email}</T>
        <Label>Prénom</Label><Field label="Prénom" value={first} onChangeText={setFirst} maxLength={24} />
        <Label>Nom</Label><Field label="Nom" value={last} onChangeText={setLast} maxLength={60} />
        <Label>Date de naissance</Label><Field label="Date de naissance" value={birth} onChangeText={(v) => setBirth(typeDate(v))} inputMode="numeric" maxLength={10} />
        <Label>Nouveau mot de passe</Label><Field label="Nouveau mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" maxLength={72} placeholder="Laisser vide pour ne pas changer" />
        <View style={{ marginTop: 18 }}><Btn disabled={busy} label={busy ? 'Un instant…' : 'Enregistrer'} onPress={save} /></View>
      </> : <T style={{ marginTop: 10 }}>Votre compte n’est pas complet. Rouvrez BuyTo pour ajouter votre e-mail et retrouver vos listes sur un autre téléphone.</T>}
      <ErrorText>{err}</ErrorText>
      <View style={{ marginTop: 14, alignItems: 'flex-start', marginLeft: -16 }}>
        <Btn kind="plain" label="Vos données et la confidentialité" onPress={() => { onClose(); router.push('/confidentialite'); }} />
        {st.email && <Btn kind="plain" disabled={busy} label="Se déconnecter" onPress={() => run(signOut)} />}
        <Btn kind="danger" disabled={busy} label={sure ? 'Confirmer : tout supprimer' : 'Supprimer mon compte'} onPress={() => (sure ? run(deleteAccount) : setSure(true))} />
        {sure && <T size={15} color={t.dim} style={{ marginLeft: 16 }}>Votre compte et toutes vos rubriques seront effacés pour vous et vos proches. C’est définitif.</T>}
      </View>
    </Sheet>
  );
}
