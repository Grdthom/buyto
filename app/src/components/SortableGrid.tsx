/** Grille où l'on déplace une carte en gardant le doigt appuyé dessus. */
import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { PanResponder, Platform, useWindowDimensions, View, type ScrollView, type ViewStyle } from 'react-native';
import { move } from '../lib/order';

type Drag = { id: string; from: number; to: number; dx: number; dy: number };
export type Scroll = { ref: RefObject<ComponentRef<typeof ScrollView> | null>; y: number };

const EDGE = 110;
const WEB = Platform.OS === 'web';
/** Sur le web : l'appui long ne doit ni sélectionner le texte ni ouvrir le menu du navigateur. */
const STILL = (WEB ? { userSelect: 'none', WebkitTouchCallout: 'none', WebkitUserSelect: 'none' } : {}) as ViewStyle;

export function SortableGrid({ ids, cols, cardWidth, gap, scroll, onDragging, onReorder, render, children }: {
  ids: string[]; cols: number; cardWidth: number; gap: number; scroll: Scroll; onDragging: (on: boolean) => void; onReorder: (ids: string[]) => void;
  render: (id: string, lift: () => void, release: () => void, lifted: boolean) => ReactNode; children?: ReactNode;
}) {
  const { height } = useWindowDimensions();
  const [drag, setDrag] = useState<Drag | null>(null);
  // Les cartes ont toutes la même taille : la place de chacune se déduit de son rang.
  const cardHeight = useRef(0);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const live = useRef<Drag | null>(null);
  const finger = useRef({ x: 0, y: 0, startX: 0, startY: 0, scroll: 0, moving: false });
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const place = (i: number) => ({ x: (i % cols) * (cardWidth + gap), y: Math.floor(i / cols) * (cardHeight.current + gap) });
  const now = useRef({ ids, scroll, height, place, onDragging, onReorder });
  now.current = { ids, scroll, height, place, onDragging, onReorder };

  function show(d: Drag | null) { live.current = d; setDrag(d); }

  function follow() {
    const d = live.current, f = finger.current;
    if (!d || !f.moving) return;
    const home = now.current.place(d.from);
    const dx = f.x - f.startX, dy = f.y - f.startY + (now.current.scroll.y - f.scroll);
    // La place visée est celle qui est la plus proche de la carte tenue.
    let to = d.to, best = Infinity;
    now.current.ids.forEach((_, i) => {
      const b = now.current.place(i);
      const dist = Math.hypot(b.x - (home.x + dx), b.y - (home.y + dy));
      if (dist < best) { best = dist; to = i; }
    });
    show({ ...d, dx, dy, to });
  }

  function stop() { if (timer.current) clearInterval(timer.current); timer.current = null; }
  function drop() {
    const d = live.current;
    if (!d) return;
    stop(); show(null); finger.current.moving = false; now.current.onDragging(false);
    if (d.to !== d.from) now.current.onReorder(move(now.current.ids, d.from, d.to));
  }
  function lift(id: string) {
    const from = now.current.ids.indexOf(id);
    if (from < 0 || now.current.ids.length < 2) return;
    finger.current.moving = false;
    show({ id, from, to: from, dx: 0, dy: 0 });
    now.current.onDragging(true);
    // Près du haut ou du bas de l'écran, la page défile toute seule.
    stop();
    timer.current = setInterval(() => {
      const f = finger.current, s = now.current.scroll;
      if (!f.moving) return;
      const step = f.y > now.current.height - EDGE ? 9 : f.y < EDGE ? -9 : 0;
      if (step) { s.ref.current?.scrollTo({ y: Math.max(0, s.y + step), animated: false }); follow(); }
    }, 16);
  }
  /** Doigt levé sans avoir bougé : on repose la carte. */
  const release = () => setTimeout(() => { if (!finger.current.moving) drop(); }, 0);
  useEffect(() => stop, []);

  // Une fois la carte soulevée, le doigt ne doit plus faire défiler la page.
  useEffect(() => {
    const node = ref.current as unknown as HTMLElement | null;
    if (!WEB || !node) return;
    const block = (e: Event) => { if (live.current) e.preventDefault(); };
    const menu = (e: Event) => e.preventDefault();
    node.addEventListener('touchmove', block, { passive: false });
    node.addEventListener('contextmenu', menu);
    return () => { node.removeEventListener('touchmove', block); node.removeEventListener('contextmenu', menu); };
  }, []);

  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: () => !!live.current,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      Object.assign(finger.current, { x: pageX, y: pageY - (WEB ? window.scrollY : 0), moving: true });
      finger.current.startX = finger.current.x; finger.current.startY = finger.current.y; finger.current.scroll = now.current.scroll.y;
    },
    onPanResponderMove: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      finger.current.x = pageX; finger.current.y = pageY - (WEB ? window.scrollY : 0);
      follow();
    },
    onPanResponderRelease: () => drop(),
    onPanResponderTerminate: () => drop(),
  })).current;

  const order = drag ? move(ids, drag.from, drag.to) : ids;
  return (
    <View ref={ref} {...pan.panHandlers} style={[{ flexDirection: 'row', flexWrap: 'wrap', gap, zIndex: drag ? 5 : 0 }, STILL]}>
      {ids.map((id, i) => {
        const lifted = drag?.id === id;
        // Pendant le déplacement, les autres cartes glissent vers leur nouvelle place.
        const here = place(i), slot = place(order.indexOf(id));
        const x = lifted ? drag.dx : drag ? slot.x - here.x : 0, y = lifted ? drag.dy : drag ? slot.y - here.y : 0;
        return (
          <View key={id} testID={`rubrique-${i}`} onLayout={(e) => { cardHeight.current = e.nativeEvent.layout.height; }}
            style={[{ zIndex: lifted ? 10 : 0, transform: [{ translateX: x }, { translateY: y }, { scale: lifted ? 1.06 : 1 }] }, lifted && { opacity: 0.94 },
              (WEB && drag && !lifted ? { transitionProperty: 'transform', transitionDuration: '160ms' } : null) as unknown as ViewStyle]}>
            {render(id, () => lift(id), release, lifted)}
          </View>
        );
      })}
      {children}
    </View>
  );
}
