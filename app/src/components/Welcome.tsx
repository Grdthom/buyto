import { useState, type ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { oldEnough, readDate, typeDate } from '../lib/logic';
import { saveAccount, signIn, useStore } from '../lib/store';
import { PrivacyText } from './PrivacyText';
import { BRAND, COLORS, ErrorText, Field, INK, isLight, Sheet, T } from './ui';

const field = { backgroundColor: '#fff', borderColor: INK, color: INK } as const;
const hint = '#4d6455';

function Page({ children }: { children: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: BRAND }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, paddingTop: inset.top + 20, paddingBottom: inset.bottom + 24 }}>
        <View style={{ width: '100%', maxWidth: 420, gap: 12 }}>
          <Image source={require('../../assets/logo.png')} accessibilityLabel="buyto" style={{ width: 120, height: 120, alignSelf: 'center' }} />
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const Err = ({ text }: { text: string | null }) => text ? <View style={{ backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 12, paddingBottom: 8 }}><ErrorText>{text}</ErrorText></View> : null;
const Main = ({ label, busy, onPress }: { label: string; busy: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" disabled={busy} onPress={onPress} style={{ minHeight: 52, borderRadius: 14, backgroundColor: INK, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1 }}><T w={600} color="#fff">{busy ? 'Un instant…' : label}</T></Pressable>
);
const Alt = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><T w={600} color={INK} style={{ textDecorationLine: 'underline', textAlign: 'center' }}>{label}</T></Pressable>
);
const Line = ({ name, children }: { name: string; children: ReactNode }) => <View style={{ gap: 4 }}><T w={500} size={16} color={INK}>{name}</T>{children}</View>;

function Invited() {
  return useStore().code ? <View style={{ backgroundColor: '#fff', borderRadius: 14, padding: 14 }}><T w={600} color={INK}>Quelqu’un souhaite partager un panier avec vous. Créez votre compte ou connectez-vous pour répondre.</T></View> : null;
}

function Form({ title, intro, button, footer }: { title: string; intro: string; button: string; footer: ReactNode }) {
  const st = useStore();
  const [first, setFirst] = useState(st.people.find((p) => p.id === st.me)?.name ?? ''), [last, setLast] = useState(''), [birth, setBirth] = useState('');
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const needsLogin = !st.email;
  async function go() {
    const date = readDate(birth);
    if (!first.trim() || !last.trim()) return setErr('Indiquez votre prénom et votre nom.');
    if (!date) return setErr('Indiquez votre date de naissance, par exemple 25/03/1985.');
    if (!oldEnough(date)) return setErr('Il faut avoir au moins 13 ans pour créer un compte.');
    if (needsLogin && !/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Indiquez une adresse e-mail valable.');
    if (needsLogin && password.length < 8) return setErr('Choisissez un mot de passe d’au moins 8 caractères.');
    setBusy(true); setErr(null);
    const colors = Object.keys(COLORS).filter((c) => !isLight(c)); // initiale en blanc : teintes foncées seulement
    const e = await saveAccount({ first: first.trim(), last: last.trim(), birth: date, email: email.trim().toLowerCase(), password }, colors[Math.floor(Math.random() * colors.length)]);
    setBusy(false); setErr(e);
  }
  return (
    <Page>
      <T role="header" size={29} w={600} color={INK}>{title}</T>
      <T color={INK}>{intro}</T>
      <Invited />
      <Line name="Prénom"><Field label="Prénom" value={first} onChangeText={setFirst} maxLength={24} autoComplete="given-name" style={field} /></Line>
      <Line name="Nom"><Field label="Nom" value={last} onChangeText={setLast} maxLength={60} autoComplete="family-name" style={field} /></Line>
      <Line name="Date de naissance"><Field label="Date de naissance" value={birth} onChangeText={(v) => setBirth(typeDate(v))} inputMode="numeric" maxLength={10} placeholder="JJ/MM/AAAA" placeholderTextColor={hint} style={field} /></Line>
      {needsLogin && <>
        <Line name="Adresse e-mail"><Field label="Adresse e-mail" value={email} onChangeText={setEmail} inputMode="email" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={200} style={field} /></Line>
        <Line name="Mot de passe (8 caractères minimum)"><Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" maxLength={72} onSubmitEditing={go} style={field} /></Line>
      </>}
      <T size={15} color={INK}>Vos proches ne voient que votre prénom. Votre date de naissance sert à vérifier votre âge et à établir des statistiques par tranche d’âge, sans votre nom. </T>
      <Alt label="En savoir plus sur vos données" onPress={() => setPrivacy(true)} />
      <Err text={err} />
      <Main label={button} busy={busy} onPress={go} />
      {footer}
      {privacy && <Sheet title="Vos données" onClose={() => setPrivacy(false)}><PrivacyText /></Sheet>}
    </Page>
  );
}

function Login({ onCreate }: { onCreate: () => void }) {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  async function go() {
    if (!email.trim() || !password) return setErr('Indiquez votre e-mail et votre mot de passe.');
    setBusy(true); setErr(null);
    const e = await signIn(email.trim().toLowerCase(), password);
    setBusy(false); setErr(e);
  }
  return (
    <Page>
      <T role="header" size={29} w={600} color={INK}>Se connecter</T>
      <Invited />
      <Line name="Adresse e-mail"><Field label="Adresse e-mail" value={email} onChangeText={setEmail} inputMode="email" autoCapitalize="none" autoCorrect={false} autoComplete="email" style={field} /></Line>
      <Line name="Mot de passe"><Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" onSubmitEditing={go} style={field} /></Line>
      <Err text={err} />
      <Main label="Se connecter" busy={busy} onPress={go} />
      <Alt label="Créer un compte" onPress={onCreate} />
    </Page>
  );
}

export function Welcome() {
  const [login, setLogin] = useState(false);
  return login ? <Login onCreate={() => setLogin(false)} />
    : <Form title="Créer un compte" intro="Vos listes d’achats, en famille ou entre amis." button="Créer mon compte" footer={<Alt label="J’ai déjà un compte" onPress={() => setLogin(true)} />} />;
}

/** Pour les personnes inscrites avec un simple prénom, ou dont l'inscription a été interrompue. */
export function Complete({ onLater }: { onLater?: () => void }) {
  return <Form title="Complétez votre compte" intro="Vous retrouverez ainsi vos listes si vous changez de téléphone. Tout ce que vous avez déjà créé est conservé." button="Enregistrer" footer={onLater && <Alt label="Plus tard" onPress={onLater} />} />;
}
