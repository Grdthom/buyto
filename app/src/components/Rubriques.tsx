/** Présentation des rubriques sur l'accueil : « cartes vivantes » sur fond vert. Uniquement de l'affichage. */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { Item, List, Profile } from '../lib/types';
import { Avatar, Icon, INK, onColor, T } from './ui';

export const DEEP = '#0a3d12', FRESH = '#4fbb08';
const INFO = 168; // hauteur de la zone blanche : la même pour toutes les cartes, « Nouvelle rubrique » comprise
export const coverHeight = (width: number) => Math.round(width * 0.86);

function Gradient({ stops, diagonal, children }: { stops: [string, string, string?]; diagonal?: boolean; children?: ReactNode }) {
  const id = 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
      <Defs><LinearGradient id={id} x1="0" y1="0" x2={diagonal ? '1' : '0'} y2="1">
        {stops.filter((c) => !!c).map((c, i, a) => <Stop key={i} offset={i / (a.length - 1)} stopColor={c} />)}
      </LinearGradient></Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
      {children}
    </Svg>
  );
}

/** Fond de l'accueil : du vert profond au vert Buyto, avec deux vagues discrètes. */
export function Backdrop() {
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      <Gradient diagonal stops={[DEEP, '#17650f', FRESH]}>
        <Path d="M0 66C22 58 40 78 64 70S90 52 100 58V100H0Z" fill="#fff" fillOpacity={0.06} />
        <Path d="M0 84C26 76 46 96 72 86S92 76 100 79V100H0Z" fill="#fff" fillOpacity={0.08} />
      </Gradient>
    </View>
  );
}

/** Carte qui s'enfonce légèrement sous le doigt. */
function Press({ width, onPress, onLongPress, onPressEnd, children }: { width: number; onPress: () => void; onLongPress?: () => void; onPressEnd?: () => void; children: ReactNode }) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, speed: 40, bounciness: 4, useNativeDriver: Platform.OS !== 'web' }).start();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} onPressIn={() => to(0.96)} onPressOut={() => { to(1); onPressEnd?.(); }} onLongPress={onLongPress} delayLongPress={380} style={{ width }}>
      <Animated.View style={[c.shadow, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Vrai pour un logo très allongé, à montrer en entier. */
function useWhole(uri?: string | null) {
  const [whole, setWhole] = useState(false);
  useEffect(() => {
    setWhole(false);
    if (uri) Image.getSize(uri, (w, h) => setWhole(w / h > 1.6 || h / w > 1.6), () => {});
  }, [uri]);
  return whole;
}

/** Dans la rubrique, la photo remplit tout le bandeau ; un voile sombre garde le texte lisible. */
export function PhotoHeader({ uri }: { uri: string }) {
  const whole = useWhole(uri), id = 'v' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: '#fff', pointerEvents: 'none' }]}>
      <Image source={{ uri }} resizeMode={whole ? 'contain' : 'cover'} style={{ width: '100%', height: '100%' }} />
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000" stopOpacity={0.5} />
          <Stop offset="0.22" stopColor="#000" stopOpacity={0} />
          <Stop offset="0.58" stopColor="#000" stopOpacity={0.05} />
          <Stop offset="0.76" stopColor="#000" stopOpacity={0.6} />
          <Stop offset="1" stopColor="#000" stopOpacity={0.82} />
        </LinearGradient></Defs>
        <Rect width="100" height="100" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** La photo couvre le haut de la carte ; un logo très allongé est montré en entier pour ne pas être coupé. */
function Cover({ list, height }: { list: List; height: number }) {
  const whole = useWhole(list.photo);
  if (list.photo) return <Image source={{ uri: list.photo }} resizeMode={whole ? 'contain' : 'cover'} style={{ width: '100%', height, backgroundColor: '#fff' }} />;
  const on = onColor(list.color);
  return (
    <View style={{ height, backgroundColor: list.color, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Path d="M0 70C24 54 48 88 74 72S94 58 100 60V100H0Z" fill="#fff" fillOpacity={0.16} />
        <Path d="M0 0H62C52 24 24 10 0 34Z" fill="#fff" fillOpacity={0.1} />
      </Svg>
      <View><Icon name={list.icon} color={on} size={Math.round(height * 0.42)} width={1.6} /></View>
    </View>
  );
}

export function ListCard({ list, width, locked, items, people, onPress, onLongPress, onPressEnd }: { list: List; width: number; locked: boolean; items: Item[]; people: Profile[]; onPress: () => void; onLongPress: () => void; onPressEnd: () => void }) {
  const left = items.filter((i) => !i.bought), urgent = left.filter((i) => i.priority).length;
  return (
    <Press width={width} onPress={onPress} onLongPress={onLongPress} onPressEnd={onPressEnd}>
      <View style={c.card}>
        <View style={{ pointerEvents: 'none' }}><Cover list={list} height={coverHeight(width)} /></View>
        {(list.is_private || locked) && <View style={c.lock}><Icon name="lock" color={INK} size={18} /></View>}
        <View style={c.info}>
          <T w={600} size={19} color={INK} lines={2} style={{ minHeight: 50 }}>{list.name}</T>
          <View style={[c.pill, width < 150 && { paddingHorizontal: 8 }]}><T size={width < 150 ? 13 : 15} w={600} color={INK} lines={1}>{locked ? 'Protégée' : left.length ? `${left.length} à acheter` : 'Rien à acheter'}</T></View>
          {!locked && urgent > 0 && <T size={14} w={500} color="#b3261e">{`dont ${urgent} prioritaire${urgent > 1 ? 's' : ''}`}</T>}
          <View style={c.people}>{list.is_private ? <T size={15} color="#4d6455">Vous seul</T> : people.slice(0, 5).map((p, i) => <Avatar key={p.id} p={p} first={!i} />)}</View>
        </View>
      </View>
    </Press>
  );
}

export function NewCard({ width, onPress }: { width: number; onPress: () => void }) {
  return (
    <Press width={width} onPress={onPress}>
      <View style={[c.card, { minHeight: coverHeight(width) + INFO, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 12 }]}>
        <View aria-hidden style={StyleSheet.absoluteFill}><Gradient diagonal stops={['#f0fbdd', '#c9f08f']} /></View>
        <View><Icon name="plus" color={INK} size={40} width={2.5} /></View>
        <T w={600} size={19} color={INK} style={{ textAlign: 'center' }}>Nouvelle rubrique</T>
      </View>
    </Press>
  );
}

const c = StyleSheet.create({
  shadow: { flex: 1, borderRadius: 22, boxShadow: '0px 8px 18px rgba(0, 0, 0, 0.3)' },
  card: { flex: 1, borderRadius: 22, overflow: 'hidden', backgroundColor: '#fff' },
  lock: { position: 'absolute', top: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: '#ffffffeb', alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, minHeight: INFO, padding: 12, gap: 6 },
  pill: { alignSelf: 'flex-start', backgroundColor: '#cdf59a', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 3 },
  people: { flexDirection: 'row', alignItems: 'center', minHeight: 30, marginTop: 'auto' },
});
