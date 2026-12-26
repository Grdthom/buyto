import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { when } from '../lib/logic';
import { couponPhoto, pickPhoto } from '../lib/photo';
import { addCoupon, deleteCoupon, loadCoupon, useStore } from '../lib/store';
import type { Coupon, List } from '../lib/types';
import { Btn, ErrorText, Icon, IconBtn, Sheet, T, useTheme } from './ui';

function useCoupon(id: string) {
  const [photo, setPhoto] = useState<string | null>(null), [missing, setMissing] = useState(false);
  useEffect(() => { loadCoupon(id).then((p) => (p ? setPhoto(p) : setMissing(true))); }, [id]);
  return { photo, missing };
}

/** Le bouton dans la rubrique et la fiche des bons de réduction. */
export function Coupons({ list }: { list: List }) {
  const st = useStore(), t = useTheme();
  const coupons = st.coupons.filter((c) => c.list_id === list.id);
  const [open, setOpen] = useState(false), [seen, setSeen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const shown = coupons.find((c) => c.id === seen);

  async function add(camera: boolean) {
    setErr(null);
    try {
      const picture = await pickPhoto(camera);
      if (!picture) return;
      setBusy(true);
      setErr(await addCoupon(list.id, await couponPhoto(picture)));
    } catch { setErr('Cette image n’a pas pu être lue. Essayez-en une autre.'); }
    setBusy(false);
  }
  const by = (c: Coupon) => (list.is_private ? '' : c.added_by === st.me ? ' par moi' : st.people.find((p) => p.id === c.added_by)?.name.replace(/^/, ' par ') ?? '');

  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => { setErr(null); setOpen(true); }}
        style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, minHeight: 52, paddingHorizontal: 14, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: '#48c203', backgroundColor: '#48c20314', marginBottom: 10 }, pressed && { opacity: 0.7 }]}>
        <Icon name="coupon" color={t.ink} size={24} /><T w={600} style={{ flexShrink: 1 }}>J’ai un bon de réduction</T>
        {coupons.length > 0 && <View style={{ minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: 7, backgroundColor: '#48c203', alignItems: 'center', justifyContent: 'center' }}><T size={15} w={600} color="#02290c">{coupons.length}</T></View>}
      </Pressable>
      {open && <Sheet title="Bons de réduction" onClose={() => setOpen(false)}>
        <T color={t.dim} style={{ marginBottom: 14 }}>{list.is_private ? 'Gardez ici vos bons pour les retrouver en caisse.' : 'Visibles par toutes les personnes de la rubrique.'}</T>
        {coupons.length === 0 && <T style={{ marginBottom: 14 }}>Aucun bon pour l’instant.</T>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: coupons.length ? 18 : 0 }}>
          {coupons.map((c, i) => <Thumb key={c.id} coupon={c} label={`Voir le bon ${i + 1}`} by={by(c)} onPress={() => setSeen(c.id)} />)}
        </View>
        <View style={{ gap: 10 }}>
          <Btn icon="image" label={busy ? 'Un instant…' : 'Prendre le bon en photo'} disabled={busy} onPress={() => add(true)} />
          <Btn kind="plain" icon="plus" label="Choisir une image" disabled={busy} onPress={() => add(false)} />
        </View>
        <ErrorText>{err}</ErrorText>
        {shown && <Viewer key={shown.id} coupon={shown} onClose={() => setSeen(null)} />}
      </Sheet>}
    </>
  );
}

function Thumb({ coupon, label, by, onPress }: { coupon: Coupon; label: string; by: string; onPress: () => void }) {
  const t = useTheme(), { photo, missing } = useCoupon(coupon.id);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: '47%', gap: 5 }}>
      <View style={{ height: 130, borderRadius: 14, borderWidth: 1, borderColor: t.line, backgroundColor: '#fff', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {photo ? <Image source={{ uri: photo }} resizeMode="contain" style={{ width: '100%', height: '100%' }} /> : <T size={14} color="#4d6455">{missing ? 'Image indisponible' : 'Chargement…'}</T>}
      </View>
      <T size={14} color={t.dim}>{`Ajouté ${when(coupon.created_at)}${by}`}</T>
    </Pressable>
  );
}

/** Le bon en plein écran sur fond blanc, pour le présenter en caisse. */
function Viewer({ coupon, onClose }: { coupon: Coupon; onClose: () => void }) {
  const inset = useSafeAreaInsets(), { photo, missing } = useCoupon(coupon.id);
  const [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  async function remove() {
    if (!sure) return setSure(true);
    setBusy(true);
    const e = await deleteCoupon(coupon.id);
    setBusy(false);
    if (e) setErr(e); else onClose();
  }
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: inset.top + 8, paddingBottom: inset.bottom + 12, paddingHorizontal: 12 }}>
        <View style={{ alignItems: 'flex-end' }}><IconBtn name="close" label="Fermer le bon" color="#02290c" onPress={onClose} /></View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {photo ? <Image source={{ uri: photo }} accessibilityLabel="Bon de réduction" resizeMode="contain" style={{ width: '100%', height: '100%' }} />
            : <T color="#02290c">{missing ? 'Image indisponible sans connexion.' : 'Chargement…'}</T>}
        </View>
        <ErrorText>{err}</ErrorText>
        <Pressable accessibilityRole="button" disabled={busy} onPress={remove} style={{ alignSelf: 'center', minHeight: 48, justifyContent: 'center', paddingHorizontal: 18 }}>
          <T w={600} color="#b3261e">{sure ? 'Confirmer : retirer ce bon' : 'Bon utilisé : le retirer'}</T>
        </Pressable>
      </View>
    </Modal>
  );
}
