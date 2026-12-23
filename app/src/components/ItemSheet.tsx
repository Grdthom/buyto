import { useState } from 'react';
import { View } from 'react-native';
import { norm } from '../lib/logic';
import { deleteItem, editItem, say, setRegulars, useStore } from '../lib/store';
import type { Item, List } from '../lib/types';
import { Avatar, Btn, Choice, ErrorText, Field, Icon, Label, PriorityChoice, s, Sheet, T, useTheme } from './ui';

export function ItemSheet({ item, list, onClose }: { item: Item; list: List; onClose: () => void }) {
  const st = useStore(), t = useTheme();
  const [title, setTitle] = useState(item.title), [qty, setQty] = useState(item.qty), [note, setNote] = useState(item.note);
  const [prio, setPrio] = useState(item.priority), [taken, setTaken] = useState(item.taken_by), [to, setTo] = useState(list.id);
  const [err, setErr] = useState('');
  const known = st.regulars.filter((r) => r.list_id === list.id && norm(r.title) === norm(item.title));
  const [again, setAgain] = useState(known.length > 0);
  const members = st.people.filter((p) => st.members.some((m) => m.list_id === list.id && m.user_id === p.id));

  function save() {
    if (!title.trim()) return setErr('Indiquez un article.');
    editItem(item.id, { title: title.trim(), qty: qty.trim() || '1', note: note.trim(), priority: prio, taken_by: to === list.id ? taken : null, ...(to === list.id ? {} : { list_id: to }) });
    onClose();
    const next = again ? { list_id: to, title: title.trim(), qty: qty.trim() || '1', note: note.trim() } : undefined;
    const unchanged = next && known.length === 1 && (['list_id', 'title', 'qty', 'note'] as const).every((k) => known[0][k] === next[k]);
    if ((next || known.length) && !unchanged) {
      // Dans la rubrique d'arrivée, on remplace aussi la même écriture sans majuscules ni accents.
      const old = next ? st.regulars.filter((r) => r.list_id === to && norm(r.title) === norm(next.title) && !known.includes(r)) : [];
      void setRegulars([...known, ...old], next).then((e) => { if (e) say('Article récurrent non enregistré : pas de connexion.'); });
    }
    if (to !== list.id) say(`Déplacé dans ${st.lists.find((l) => l.id === to)?.name}`, () => editItem(item.id, { list_id: list.id, taken_by: item.taken_by }));
  }
  return (
    <Sheet title="Modifier l’article" onClose={onClose}>
      <Label>Article</Label><Field label="Article" value={title} onChangeText={setTitle} maxLength={80} /><ErrorText>{err}</ErrorText>
      <Label>Quantité</Label><Field label="Quantité" value={qty} onChangeText={setQty} maxLength={20} placeholder="Ex. 2, 500 g" />
      <Label>Priorité</Label><View style={s.wrap}><PriorityChoice on={prio} onPress={() => setPrio(!prio)} /></View>
      <Label>Achat régulier</Label>
      <View style={s.wrap}><Choice on={again} onPress={() => setAgain(!again)}><Icon name="repeat" color={t.ink} size={20} /><T>Article récurrent</T></Choice></View>
      <T size={15} color={t.dim} style={{ marginTop: 8 }}>{again ? 'Il restera proposé en haut de la rubrique, pour le remettre en un toucher.' : 'Activez-le pour retrouver facilement ce que vous achetez souvent.'}</T>
      <Label>Note</Label><Field label="Note" value={note} onChangeText={setNote} maxLength={120} placeholder="Marque, taille, magasin…" />
      {members.length > 1 && to === list.id && <><Label>Qui s’en occupe ?</Label><View style={s.wrap}>
        <Choice on={!taken} onPress={() => setTaken(null)}><T>Personne</T></Choice>
        {members.map((p) => <Choice key={p.id} on={taken === p.id} onPress={() => setTaken(p.id)}><Avatar p={p} /><T>{p.id === st.me ? 'Moi' : p.name}</T></Choice>)}</View></>}
      {st.lists.length > 1 && <><Label>Rubrique</Label><View style={s.wrap}>{st.lists.map((l) => <Choice key={l.id} on={to === l.id} onPress={() => setTo(l.id)}>{l.is_private && <Icon name="lock" color={t.ink} size={18} />}<T>{l.name}</T></Choice>)}</View></>}
      <View style={[s.row, { justifyContent: 'space-between', marginTop: 24 }]}><Btn kind="danger" label="Supprimer" onPress={() => { deleteItem(item); onClose(); }} /><Btn label="Enregistrer" onPress={save} /></View>
    </Sheet>
  );
}
