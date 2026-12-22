import { useState } from 'react';
import { View } from 'react-native';
import { deleteItem, editItem, say, useStore } from '../lib/store';
import type { Item, List } from '../lib/types';
import { Avatar, Btn, Choice, ErrorText, Field, Icon, Label, PriorityChoice, s, Sheet, T, useTheme } from './ui';

export function ItemSheet({ item, list, onClose }: { item: Item; list: List; onClose: () => void }) {
  const st = useStore(), t = useTheme();
  const [title, setTitle] = useState(item.title), [qty, setQty] = useState(item.qty), [note, setNote] = useState(item.note);
  const [prio, setPrio] = useState(item.priority), [taken, setTaken] = useState(item.taken_by), [to, setTo] = useState(list.id);
  const [err, setErr] = useState('');
  const members = st.people.filter((p) => st.members.some((m) => m.list_id === list.id && m.user_id === p.id));

  function save() {
    if (!title.trim()) return setErr('Indiquez un article.');
    editItem(item.id, { title: title.trim(), qty: qty.trim() || '1', note: note.trim(), priority: prio, taken_by: to === list.id ? taken : null, ...(to === list.id ? {} : { list_id: to }) });
    onClose();
    if (to !== list.id) say(`Déplacé dans ${st.lists.find((l) => l.id === to)?.name}`, () => editItem(item.id, { list_id: list.id, taken_by: item.taken_by }));
  }
  return (
    <Sheet title="Modifier l’article" onClose={onClose}>
      <Label>Article</Label><Field label="Article" value={title} onChangeText={setTitle} maxLength={80} /><ErrorText>{err}</ErrorText>
      <Label>Quantité</Label><Field label="Quantité" value={qty} onChangeText={setQty} maxLength={20} placeholder="Ex. 2, 500 g" />
      <Label>Priorité</Label><View style={s.wrap}><PriorityChoice on={prio} onPress={() => setPrio(!prio)} /></View>
      <Label>Note</Label><Field label="Note" value={note} onChangeText={setNote} maxLength={120} placeholder="Marque, taille, magasin…" />
      {members.length > 1 && to === list.id && <><Label>Qui s’en occupe ?</Label><View style={s.wrap}>
        <Choice on={!taken} onPress={() => setTaken(null)}><T>Personne</T></Choice>
        {members.map((p) => <Choice key={p.id} on={taken === p.id} onPress={() => setTaken(p.id)}><Avatar p={p} /><T>{p.id === st.me ? 'Moi' : p.name}</T></Choice>)}</View></>}
      {st.lists.length > 1 && <><Label>Rubrique</Label><View style={s.wrap}>{st.lists.map((l) => <Choice key={l.id} on={to === l.id} onPress={() => setTo(l.id)}>{l.is_private && <Icon name="lock" color={t.ink} size={18} />}<T>{l.name}</T></Choice>)}</View></>}
      <View style={[s.row, { justifyContent: 'space-between', marginTop: 24 }]}><Btn kind="danger" label="Supprimer" onPress={() => { deleteItem(item); onClose(); }} /><Btn label="Enregistrer" onPress={save} /></View>
    </Sheet>
  );
}
