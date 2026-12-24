import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { matches, unlocked, type Lock } from '../lib/lock';
import { checkPassword, say, setLock, useStore } from '../lib/store';
import type { List } from '../lib/types';
import { Btn, ErrorText, Field, Icon, IconBtn, Label, T, useTheme } from './ui';

const TRIES = 5, PAUSE = 30_000;
const misses = new Map<string, { n: number; until: number }>();
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 4);

function CodeField({ label, value, onChange, autoFocus }: { label: string; value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return <Field label={label} value={value} onChangeText={(v) => onChange(digits(v))} keyboardType="number-pad" inputMode="numeric" secureTextEntry autoComplete="off" maxLength={4} autoFocus={autoFocus} placeholder="4 chiffres" style={{ fontSize: 26, letterSpacing: 8, textAlign: 'center' }} />;
}

/** Vrai tant que la rubrique a un code qui n'a pas été saisi. Elle se referme quand on la quitte. */
export function useLocked(id: string) {
  const st = useStore(), [, redraw] = useState(0);
  const lock = st.locks.find((l) => l.list_id === id);
  useEffect(() => {
    let hidden = 0;
    // Aussi après plus de 30 secondes hors de l'application (le temps de choisir une photo ne compte pas).
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') { hidden ||= Date.now(); return; }
      if (hidden && Date.now() - hidden > PAUSE && unlocked.delete(id)) redraw((n) => n + 1);
      hidden = 0;
    });
    return () => { sub.remove(); unlocked.delete(id); };
  }, [id]);
  return { lock: lock && !unlocked.has(id) ? lock : null, open: () => { unlocked.add(id); redraw((n) => n + 1); } };
}

export function LockScreen({ list, lock, onOpen, onBack }: { list: List; lock: Lock; onOpen: () => void; onBack: () => void }) {
  const t = useTheme(), inset = useSafeAreaInsets();
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [forgot, setForgot] = useState(false);
  const [password, setPassword] = useState(''), [busy, setBusy] = useState(false);

  async function type(v: string) {
    setCode(v); setErr('');
    if (v.length < 4) return;
    const m = misses.get(list.id) ?? { n: 0, until: 0 };
    if (Date.now() < m.until) { setCode(''); return setErr('Trop d’essais. Attendez 30 secondes.'); }
    if (await matches(lock, v)) { misses.delete(list.id); return onOpen(); }
    const n = m.n + 1;
    misses.set(list.id, n >= TRIES ? { n: 0, until: Date.now() + PAUSE } : { n, until: 0 });
    setCode(''); setErr(n >= TRIES ? 'Trop d’essais. Attendez 30 secondes.' : 'Code incorrect.');
  }
  async function reset() {
    setBusy(true); setErr('');
    const e = (await checkPassword(password)) ?? (await setLock(list.id, null));
    setBusy(false);
    if (e) return setErr(e);
    say('Code retiré'); onOpen();
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: inset.top + 8, paddingHorizontal: 18 }}>
      <View style={{ marginLeft: -10, alignSelf: 'flex-start' }}><IconBtn name="back" label="Retour aux rubriques" color={t.ink} onPress={onBack} /></View>
      <View style={{ width: '100%', maxWidth: 340, alignSelf: 'center', alignItems: 'stretch', gap: 12, marginTop: 24 }}>
        <View style={{ alignSelf: 'center' }}><Icon name="lock" color={t.ink} size={56} /></View>
        <T role="header" size={26} w={600} style={{ textAlign: 'center' }}>{list.name}</T>
        {!forgot ? <>
          <T color={t.dim} style={{ textAlign: 'center' }}>Saisissez votre code pour ouvrir cette rubrique.</T>
          <CodeField label="Code de la rubrique" value={code} onChange={type} autoFocus />
          <ErrorText>{err}</ErrorText>
          <View style={{ alignItems: 'center' }}><Btn kind="plain" label="Code oublié ?" onPress={() => { setForgot(true); setErr(''); }} /></View>
        </> : <>
          <T color={t.dim} style={{ textAlign: 'center' }}>Saisissez le mot de passe de votre compte BuyTo pour retirer le code.</T>
          <Field label="Mot de passe du compte" value={password} onChangeText={setPassword} secureTextEntry autoComplete="off" onSubmitEditing={reset} placeholder="Mot de passe" />
          <ErrorText>{err}</ErrorText>
          <Btn label={busy ? 'Un instant…' : 'Retirer le code'} disabled={busy || !password} onPress={reset} />
          <View style={{ alignItems: 'center' }}><Btn kind="plain" label="Annuler" onPress={() => { setForgot(false); setErr(''); }} /></View>
        </>}
      </View>
    </View>
  );
}

/** Dans la fiche de la rubrique : poser ou retirer le code. Pris en compte tout de suite. */
export function LockSetting({ list }: { list: List }) {
  const st = useStore(), t = useTheme();
  const has = st.locks.some((l) => l.list_id === list.id);
  const [adding, setAdding] = useState(false), [code, setCode] = useState(''), [again, setAgain] = useState('');
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function apply(value: string | null) {
    if (value !== null && value.length < 4) return setErr('Le code doit avoir 4 chiffres.');
    if (value !== null && value !== again) return setErr('Les deux codes sont différents.');
    setBusy(true); setErr('');
    const e = await setLock(list.id, value);
    setBusy(false);
    if (e) return setErr(e);
    setAdding(false); setCode(''); setAgain('');
  }
  return (
    <>
      <Label>Code secret</Label>
      <T size={15} color={t.dim} style={{ marginBottom: 10 }}>{has ? 'Cette rubrique vous demande un code à chaque ouverture.' : 'Pour qu’on ne l’ouvre pas sur votre téléphone, par exemple une liste de cadeaux.'} Le code ne vaut que pour vous.</T>
      {has ? <View style={{ alignItems: 'flex-start' }}><Btn kind="plain" icon="lock" label="Retirer le code" disabled={busy} onPress={() => apply(null)} /></View>
        : !st.email ? <T size={15} color={t.dim}>Complétez d’abord votre compte pour pouvoir utiliser un code.</T>
          : !adding ? <View style={{ alignItems: 'flex-start' }}><Btn icon="lock" label="Ajouter un code secret" onPress={() => setAdding(true)} /></View>
            : <View style={{ gap: 10 }}>
              <CodeField label="Nouveau code" value={code} onChange={setCode} autoFocus />
              <CodeField label="Répétez le code" value={again} onChange={setAgain} />
              <Btn label={busy ? 'Un instant…' : 'Activer le code'} disabled={busy} onPress={() => apply(code)} />
            </View>}
      <ErrorText>{err}</ErrorText>
    </>
  );
}
