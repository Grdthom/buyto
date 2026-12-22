import { useState } from 'react';
import { Image, KeyboardAvoidingView, View } from 'react-native';
import { signUp } from '../lib/store';
import { Btn, BRAND, COLORS, ErrorText, Field, INK, T } from './ui';

export function Welcome() {
  const [name, setName] = useState(''), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  async function go() {
    if (!name.trim()) return setErr('Indiquez votre prénom.');
    setBusy(true); setErr(null);
    const colors = Object.keys(COLORS);
    const e = await signUp(name.trim(), colors[Math.floor(Math.random() * colors.length)]);
    setBusy(false); setErr(e);
  }
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Image source={require('../../assets/logo.png')} accessibilityLabel="buyto" style={{ width: 180, height: 180 }} />
      <View style={{ width: '100%', maxWidth: 380, marginTop: 22, gap: 12 }}>
        <T role="header" size={28} w={600} color={INK}>Comment vous appelez-vous ?</T>
        <T color={INK}>Vos proches verront ce prénom à côté des articles que vous ajoutez.</T>
        <Field label="Prénom" value={name} onChangeText={setName} maxLength={24} placeholder="Prénom" placeholderTextColor="#4d6455" autoComplete="given-name" onSubmitEditing={go} style={{ backgroundColor: '#fff', borderColor: INK, color: INK }} />
        {err && <View style={{ backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 12, paddingBottom: 8 }}><ErrorText>{err}</ErrorText></View>}
        <View style={{ backgroundColor: '#fff', borderRadius: 14 }}><Btn kind="plain" disabled={busy} label={busy ? 'Un instant…' : 'Commencer'} onPress={go} /></View>
      </View>
    </KeyboardAvoidingView>
  );
}
