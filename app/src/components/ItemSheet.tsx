import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { norm, parse, recent, toBuy, when } from '../lib/logic';
import { addItem, deleteItem, editItem, say, setRegulars, useStore } from '../lib/store';
import type { Item, List, Regular } from '../lib/types';
import { Avatar, Btn, Choice, ErrorText, Field, Icon, Label, PriorityChoice, s, Sheet, T, useTheme } from './ui';

const SHOWN = 5;

/** La fiche d'un article : la même pour l'ajouter (sans `item`) et pour le modifier. */
export function ItemSheet({ item, list, onClose }: { item?: Item; list: List; onClose: () => void }) {
  const st = useStore(), t = useTheme();
  const [title, setTitle] = useState(item?.title ?? ''), [qty, setQty] = useState(item?.qty ?? ''), [note, setNote] = useState(item?.note ?? '');
  const [prio, setPrio] = useState(item?.priority ?? false), [taken, setTaken] = useState(item?.taken_by ?? null), [to, setTo] = useState(list.id);
  const [err, setErr] = useState('');
  const regularsOf = (lid: string, name: string) => st.regulars.filter((r) => r.list_id === lid && norm(r.title) === norm(name));
  const known = item ? regularsOf(list.id, item.title) : [];
  // null : la personne n'a pas touché au bouton, il suit ce qu'on sait de l'article.
  const [choice, setChoice] = useState<boolean | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  // À l'ajout, « 3 citrons » vaut quantité 3 et article Citrons.
  const typed = item ? { title: title.trim(), qty: '1' } : parse(title);
  // Un article récurrent retapé à la main garde sa quantité et sa note, si on n'en donne pas d'autres.
  const usual = item || picked === title ? undefined : regularsOf(to, typed.title)[0];
  const givenQty = qty.trim() || (typed.qty !== '1' ? typed.qty : '');
  const finalQty = givenQty || usual?.qty || '1';
  const finalNote = note.trim() || usual?.note || '';
  const items = st.items.filter((i) => i.list_id === to), todo = toBuy(items), done = recent(items);
  const same = item ? undefined : todo.find((i) => norm(i.title) === norm(typed.title));
  const bought = item || same ? undefined : done.find((i) => norm(i.title) === norm(typed.title));
  const again = choice ?? (item ? known.length > 0 : regularsOf(to, typed.title).length > 0);
  const members = st.people.filter((p) => st.members.some((m) => m.list_id === to && m.user_id === p.id));

  // Les articles récurrents qui correspondent à ce qui est tapé, par ordre alphabétique.
  const key = norm(typed.title);
  const found = item || picked === title ? [] : st.regulars
    .filter((r) => r.list_id === to && !todo.some((i) => norm(i.title) === norm(r.title)) && (!key || norm(r.title).startsWith(key) || norm(r.title).includes(` ${key}`)))
    .sort((a, b) => a.title.localeCompare(b.title, 'fr'));
  function pick(r: Regular) { setTitle(r.title); setPicked(r.title); setQty(r.qty === '1' ? '' : r.qty); setNote(r.note); setChoice(null); setErr(''); }

  function keep(name: string) {
    const next = again ? { list_id: to, title: name, qty: finalQty, note: finalNote } : undefined;
    // À l'ajout, on ne retire le repère que si la personne a désactivé le bouton.
    const before = item ? known : choice === null && !next ? [] : regularsOf(to, name);
    const unchanged = next && before.length === 1 && (['list_id', 'title', 'qty', 'note'] as const).every((k) => before[0][k] === next[k]);
    if ((!next && !before.length) || unchanged) return;
    // Dans la rubrique d'arrivée, on remplace aussi la même écriture sans majuscules ni accents.
    const old = next ? regularsOf(to, next.title).filter((r) => !before.includes(r)) : [];
    void setRegulars([...before, ...old], next).then((e) => { if (e) say('Article récurrent non enregistré : pas de connexion.'); });
  }

  function save() {
    if (!typed.title) return setErr('Indiquez un article.');
    keep(typed.title);
    onClose();
    if (item) {
      editItem(item.id, { title: typed.title, qty: finalQty, note: finalNote, priority: prio, taken_by: to === list.id ? taken : null, ...(to === list.id ? {} : { list_id: to }) });
      if (to !== list.id) say(`Déplacé dans ${st.lists.find((l) => l.id === to)?.name}`, () => editItem(item.id, { list_id: list.id, taken_by: item.taken_by }));
    } else if (same) {
      // Déjà dans la liste : on reporte ce qui vient d'être précisé, sans créer de doublon.
      editItem(same.id, { ...(prio && { priority: true }), ...(givenQty && { qty: givenQty }), ...(note.trim() && { note: note.trim() }), ...(taken && { taken_by: taken }) });
      say(`${same.title} est mis à jour`);
    } else {
      addItem({ list_id: to, title: typed.title, qty: finalQty, note: finalNote, priority: prio, taken_by: taken });
      say(`${typed.title} est ajouté${to === list.id ? '' : ` dans ${st.lists.find((l) => l.id === to)?.name}`}`);
    }
  }
  const boughtBy = bought && (list.is_private ? '' : bought.bought_by === st.me ? ' par moi' : st.people.find((p) => p.id === bought.bought_by)?.name.replace(/^/, ' par ') ?? '');

  return (
    <Sheet title={item ? 'Modifier l’article' : 'Ajouter un article'} onClose={onClose}>
      <Label>Article</Label><Field label="Article" value={title} onChangeText={(v) => { setTitle(v); setErr(''); }} maxLength={80} autoFocus={!item} placeholder={item ? undefined : 'Ex. Citrons'} returnKeyType="done" onSubmitEditing={save} />
      <ErrorText>{err}</ErrorText>
      {found.length > 0 && <View style={{ marginTop: 8 }}>
        <T size={15} color={t.dim}>Vos articles récurrents</T>
        {found.slice(0, SHOWN).map((r) => <Pressable key={r.title} accessibilityRole="button" accessibilityLabel={`Choisir ${r.title}`} onPress={() => pick(r)} style={[s.row, { gap: 10, minHeight: 48, borderBottomWidth: 1, borderColor: t.line }]}>
          <Icon name="repeat" color={t.dim} size={20} /><T style={{ flex: 1 }}>{r.title}{r.qty !== '1' ? ` · ${r.qty}` : ''}</T></Pressable>)}
        {found.length > SHOWN && <T size={15} color={t.dim} style={{ marginTop: 6 }}>Tapez les premières lettres pour voir les autres.</T>}
      </View>}
      {same && <View style={{ marginTop: 10, padding: 13, borderRadius: 14, backgroundColor: t.warn }}><T><T w={600}>{same.title}</T> est déjà dans la liste.</T></View>}
      {bought && <View style={{ marginTop: 10, padding: 13, borderRadius: 14, backgroundColor: t.warn }}><T><T w={600}>{bought.title}</T>{` : acheté ${when(bought.bought_at!)}${boughtBy}.`}</T></View>}
      <Label>Quantité</Label><Field label="Quantité" value={qty} onChangeText={setQty} maxLength={20} placeholder={item ? 'Ex. 2, 500 g' : `${finalQty} (ex. 2, 500 g)`} />
      <Label>Priorité</Label><View style={s.wrap}><PriorityChoice on={prio} onPress={() => setPrio(!prio)} /></View>
      <Label>Achat régulier</Label>
      <View style={s.wrap}><Choice on={again} onPress={() => setChoice(!again)}><Icon name="repeat" color={t.ink} size={20} /><T>Article récurrent</T></Choice></View>
      <T size={15} color={t.dim} style={{ marginTop: 8 }}>{again ? 'Il sera suggéré quand vous ajouterez un article.' : 'Activez-le pour retrouver facilement ce que vous achetez souvent.'}</T>
      <Label>Note</Label><Field label="Note" value={note} onChangeText={setNote} maxLength={120} placeholder={usual?.note || 'Marque, taille, magasin…'} />
      {members.length > 1 && <><Label>Qui s’en occupe ?</Label><View style={s.wrap}>
        <Choice on={!taken} onPress={() => setTaken(null)}><T>Personne</T></Choice>
        {members.map((p) => <Choice key={p.id} on={taken === p.id} onPress={() => setTaken(p.id)}><Avatar p={p} /><T>{p.id === st.me ? 'Moi' : p.name}</T></Choice>)}</View></>}
      {st.lists.length > 1 && <><Label>Rubrique</Label><View style={s.wrap}>{st.lists.filter((l) => l.id === list.id || !st.locks.some((x) => x.list_id === l.id)).map((l) => <Choice key={l.id} on={to === l.id} onPress={() => { setTo(l.id); setTaken(l.id === list.id ? item?.taken_by ?? null : null); }}>{l.is_private && <Icon name="lock" color={t.ink} size={18} />}<T>{l.name}</T></Choice>)}</View></>}
      <View style={[s.row, { justifyContent: 'space-between', marginTop: 24 }]}>
        {item ? <Btn kind="danger" label="Supprimer" onPress={() => { deleteItem(item); onClose(); }} /> : <Btn kind="plain" label="Annuler" onPress={onClose} />}
        <Btn label={item ? 'Enregistrer' : bought ? 'Ajouter quand même' : 'Ajouter'} onPress={save} />
      </View>
    </Sheet>
  );
}
