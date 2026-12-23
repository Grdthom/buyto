import { useMemo, useRef, useState } from 'react';
import { Image, Modal, PanResponder, Platform, useWindowDimensions, View, type GestureResponderEvent, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Picture, Square } from '../lib/photo';
import { Btn, ErrorText, T, useTheme } from './ui';

const MAX = 5;
/** Sur le web : empêche la page de défiler ou de zoomer pendant qu'on déplace la photo. */
const NO_SCROLL = (Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none', cursor: 'move' } : {}) as ViewStyle;

/** Cadrage : on glisse la photo sous le rond, on zoome en pinçant ou avec les boutons. */
export function Cropper({ picture, logo, busy, error, onCancel, onDone }: { picture: Picture; logo?: boolean; busy: boolean; error: string | null; onCancel: () => void; onDone: (sq: Square) => void }) {
  const t = useTheme(), inset = useSafeAreaInsets(), win = useWindowDimensions();
  const frame = Math.round(Math.max(200, Math.min(win.width - 48, win.height - 340, 360)));
  const base = frame / Math.min(picture.width, picture.height); // à zoom 1, la photo remplit tout le carré
  // Pour un logo, on peut dézoomer jusqu'à le voir en entier.
  const min = logo ? Math.min(picture.width, picture.height) / Math.max(picture.width, picture.height) : 1;
  // x, y : décalage du centre de la photo par rapport au centre du carré.
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const size = useRef({ frame, base });
  size.current = { frame, base };

  function change(dx: number, dy: number, factor: number) {
    setView((v) => {
      const { frame: f, base: b } = size.current;
      const zoom = Math.min(MAX, Math.max(min, v.zoom * factor)), k = zoom / v.zoom;
      const keep = (value: number, length: number) => { const m = Math.max(0, (length * b * zoom - f) / 2); return Math.min(m, Math.max(-m, value)); };
      return { zoom, x: keep(v.x * k + dx, picture.width), y: keep(v.y * k + dy, picture.height) };
    });
  }

  const last = useRef<{ n: number; x: number; y: number; d: number } | null>(null);
  function fingers(e: GestureResponderEvent) {
    const all = e.nativeEvent.touches?.length ? e.nativeEvent.touches : [e.nativeEvent];
    const [a, b] = all;
    return b ? { n: 2, x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2, d: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) }
      : { n: 1, x: a.pageX, y: a.pageY, d: 0 };
  }
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { last.current = fingers(e); },
    onPanResponderMove: (e) => {
      const now = fingers(e), was = last.current;
      last.current = now;
      // Un doigt posé ou levé : on repart de la nouvelle position, sans saut.
      if (was && was.n === now.n) change(now.x - was.x, now.y - was.y, was.d > 0 && now.d > 0 ? now.d / was.d : 1);
    },
    onPanResponderRelease: () => { last.current = null; },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  const scale = base * view.zoom, w = picture.width * scale, h = picture.height * scale;
  const done = () => onDone({ x: picture.width / 2 - (view.x + frame / 2) / scale, y: picture.height / 2 - (view.y + frame / 2) / scale, side: frame / scale });
  const r = frame / 2;

  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', gap: 16, paddingTop: inset.top + 12, paddingBottom: inset.bottom + 16, paddingHorizontal: 20 }}>
        <T role="header" size={26} w={600}>{logo ? 'Cadrer l’image' : 'Cadrer la photo'}</T>
        <T color={t.dim} style={{ textAlign: 'center' }}>Glissez pour la placer. Pincez avec deux doigts pour zoomer.</T>
        <View {...pan.panHandlers} accessibilityLabel="Zone de cadrage" style={[{ width: frame, height: frame, overflow: 'hidden', borderRadius: 16, backgroundColor: logo ? '#fff' : '#000' }, NO_SCROLL]}>
          <View style={{ width: frame, height: frame, pointerEvents: 'none' }}>
            <Image source={{ uri: picture.uri }} style={{ position: 'absolute', width: w, height: h, left: (frame - w) / 2 + view.x, top: (frame - h) / 2 + view.y }} />
            {!logo && <Svg width={frame} height={frame} style={{ position: 'absolute', left: 0, top: 0 }}>
              <Path d={`M0 0H${frame}V${frame}H0ZM${r} 0a${r} ${r} 0 1 0 0.01 0Z`} fill="#000" fillOpacity={0.6} fillRule="evenodd" />
              <Circle cx={r} cy={r} r={r - 1} stroke="#fff" strokeWidth={2} fill="none" />
            </Svg>}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Btn label="−  Dézoomer" kind="plain" disabled={view.zoom <= min} onPress={() => change(0, 0, 1 / 1.25)} />
          <Btn label="+  Zoomer" kind="plain" disabled={view.zoom >= MAX} onPress={() => change(0, 0, 1.25)} />
        </View>
        <ErrorText>{error}</ErrorText>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <Btn kind="plain" label="Annuler" disabled={busy} onPress={onCancel} />
          <Btn label={busy ? 'Un instant…' : 'Valider'} disabled={busy} onPress={done} />
        </View>
      </View>
    </Modal>
  );
}
