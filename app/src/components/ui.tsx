import type { ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text as RNText, TextInput, useColorScheme, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { Profile } from '../lib/types';

export const BRAND = '#48c203', INK = '#02290c', RED = '#cf3526';
export const COLORS: Record<string, string> = { '#23791a': 'Vert', '#cf3526': 'Rouge', '#1c69b0': 'Bleu', '#7a2f6b': 'Prune', '#0f6b70': 'Pétrole', '#a84c0c': 'Orange', '#e9dcc3': 'Beige', '#d9dde0': 'Gris clair' };
const LIGHT = ['#e9dcc3', '#d9dde0'];
export const isLight = (c: string) => LIGHT.includes(c);
/** Couleur du texte posé sur une rubrique : foncé sur les teintes claires. */
export const onColor = (c: string) => (isLight(c) ? '#02290c' : '#fff');
export const KINDS: Record<string, { label: string; ideas: string[] }> = {
  panier: { label: 'Alimentation', ideas: ['Lait', 'Pain', 'Œufs', 'Beurre', 'Pâtes', 'Tomates', 'Café', 'Yaourts'] },
  sante: { label: 'Pharmacie', ideas: ['Pansements', 'Dentifrice', 'Crème solaire', 'Sérum physiologique'] },
  brico: { label: 'Bricolage', ideas: ['Vis', 'Ampoules', 'Piles', 'Ruban adhésif'] },
  maison: { label: 'Maison', ideas: ['Lessive', 'Éponges', 'Sacs-poubelle', 'Papier toilette'] },
  mode: { label: 'Vêtements', ideas: ['Chaussettes', 'T-shirts'] },
  fete: { label: 'Fête', ideas: ['Ballons', 'Bougies', 'Gobelets', 'Glaçons'] },
  cadeau: { label: 'Cadeaux', ideas: ['Papier cadeau', 'Carte'] },
  pro: { label: 'Professionnel', ideas: ['Cartouches d’encre', 'Ramette de papier', 'Stylos'] },
};
const P: Record<string, string> = {
  panier: 'M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6M9 14v3M12 14v3M15 14v3',
  sante: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  brico: 'M4 4h11l4 3v2H4zM9 9h4v12H9z',
  cadeau: 'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C8 8 7 3 9.5 3S12 8 12 8s0-5 2.5-5S16 8 12 8',
  pro: 'M3 8h18v12H3zM9 8V4h6v4M3 13h18',
  maison: 'M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6',
  mode: 'M8 3L3 7l2 4 2-1v11h10V10l2 1 2-4-5-4a4 4 0 0 1-8 0z',
  fete: 'M12 15a5.5 6.5 0 1 0 0-13 5.5 6.5 0 0 0 0 13zM12 15v7M10.5 15h3',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', plus: 'M12 5v14M5 12h14', ok: 'M4 12l6 6L20 6', back: 'M15 5l-7 7 7 7',
  edit: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', flag: 'M5 21V4M5 4h13l-3 5 3 5H5', user: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM3.5 21c.5-4.5 4-6.5 8.5-6.5s8 2 8.5 6.5',
  close: 'M6 6l12 12M18 6L6 18',
  card: 'M3 6h18v12H3zM3 10h18M6 14.5h5',
  coupon: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v2M14 11v2M14 15v2',
  repeat: 'M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3',
  image: 'M3 8h4l2-3h6l2 3h4v12H3zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
};
export function Icon({ name, color, size = 24, width = 2, fill = 'none' }: { name: string; color: string; size?: number; width?: number; fill?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={P[name] ?? P.panier} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill={fill} /></Svg>;
}

export function useTheme() {
  return useColorScheme() === 'dark'
    ? { bg: '#04190a', ink: '#e9f9e2', dim: '#a9c4ac', line: '#24482d', field: '#0e2c16', danger: '#ff9d90', warn: '#4a3a08' }
    : { bg: '#ffffff', ink: INK, dim: '#4d6455', line: '#d5e4d2', field: '#effae9', danger: '#b3261e', warn: '#fff0c2' };
}

const FONT = { 400: 'Fredoka_400Regular', 500: 'Fredoka_500Medium', 600: 'Fredoka_600SemiBold' } as const;
export function T({ children, size = 17, w = 400, color, style, lines, role }: { children: ReactNode; size?: number; w?: keyof typeof FONT; color?: string; style?: StyleProp<TextStyle>; lines?: number; role?: 'header' | 'alert' }) {
  const t = useTheme();
  return <RNText numberOfLines={lines} accessibilityRole={role} style={[{ fontFamily: FONT[w], fontSize: size, lineHeight: Math.round(size * (size > 24 ? 1.1 : 1.3)), color: color ?? t.ink }, style]}>{children}</RNText>;
}

export const Avatar = ({ p, first = true, size = 30 }: { p?: Profile; first?: boolean; size?: number }) => p ? (
  <View aria-hidden style={[s.av, { width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: p.color, marginLeft: first ? 0 : -7 }]}>
    {p.photo ? <Image source={{ uri: p.photo }} style={{ width: '100%', height: '100%' }} />
      : <T size={Math.round(size * 0.46)} w={600} color="#fff">{[...p.name][0]?.toUpperCase()}</T>}
  </View>
) : null;

export function Btn({ label, onPress, kind = 'main', icon, disabled }: { label: string; onPress: () => void; kind?: 'main' | 'plain' | 'danger'; icon?: string; disabled?: boolean }) {
  const t = useTheme();
  const c = kind === 'main' ? INK : kind === 'danger' ? t.danger : t.ink;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [s.btn, kind === 'main' && { backgroundColor: BRAND }, { opacity: disabled ? 0.5 : pressed ? 0.75 : 1 }]}>
      {icon && <Icon name={icon} color={c} size={20} />}<T w={600} color={c}>{label}</T>
    </Pressable>
  );
}

export function IconBtn({ name, label, onPress, color }: { name: string; label: string; onPress: () => void; color: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={s.iconBtn}><Icon name={name} color={color} /></Pressable>;
}

export function Choice({ on, onPress, children, danger }: { on: boolean; onPress: () => void; children: ReactNode; danger?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} aria-pressed={on} onPress={onPress}
      style={[s.choice, { borderColor: on ? (danger ? RED : t.ink) : t.line, backgroundColor: on ? (danger ? RED : t.field) : 'transparent' }]}>{children}</Pressable>
  );
}
export function PriorityChoice({ on, onPress }: { on: boolean; onPress: () => void }) {
  const t = useTheme(); const c = on ? '#fff' : t.ink;
  return <Choice danger on={on} onPress={onPress}><Icon name="flag" color={c} size={20} fill={on ? c : 'none'} /><T color={c}>Prioritaire</T></Choice>;
}

export function Field({ label, style, ...p }: TextInputProps & { label: string }) {
  const t = useTheme();
  return <TextInput accessibilityLabel={label} placeholderTextColor={t.dim} style={[s.field, { color: t.ink, backgroundColor: t.field, borderColor: t.line }, style]} {...p} />;
}
export const Label = ({ children }: { children: ReactNode }) => <T w={600} style={{ marginTop: 18, marginBottom: 7 }}>{children}</T>;
export const ErrorText = ({ children }: { children?: string | null }) => { const t = useTheme(); return children ? <T role="alert" size={15} color={t.danger} style={{ marginTop: 8 }}>{children}</T> : null; };

/** Panneau qui monte du bas de l'écran. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useTheme(), inset = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modal}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fermer le panneau" />
        <View style={[s.sheet, { backgroundColor: t.bg, marginTop: inset.top + 24 }]}>
          <View style={[s.row, { justifyContent: 'space-between' }]}><T role="header" size={26} w={600} style={{ flex: 1 }}>{title}</T><IconBtn name="close" label="Fermer" color={t.ink} onPress={onClose} /></View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: inset.bottom + 22 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  av: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' } as ViewStyle,
  btn: { minHeight: 50, paddingHorizontal: 16, borderRadius: 14, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  choice: { minHeight: 46, paddingHorizontal: 12, borderRadius: 14, borderWidth: 2, flexDirection: 'row', gap: 8, alignItems: 'center' },
  field: { minHeight: 50, borderWidth: 2, borderRadius: 14, paddingHorizontal: 14, fontSize: 17, fontFamily: 'Fredoka_400Regular' },
  modal: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: '#02140799' },
  sheet: { width: '100%', maxWidth: 560, flexShrink: 1, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 14 },
});
