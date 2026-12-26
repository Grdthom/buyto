export type Profile = { id: string; name: string; color: string; photo?: string | null; photo_at?: string | null };
export type Account = { first_name: string; last_name: string; birth_date: string };
export type List = { id: string; owner_id: string; name: string; icon: string; color: string; is_private: boolean; created_at: string; photo?: string | null; photo_at?: string | null };
export type Invite = { list_id: string; list_name: string; inviter: string; photo: string | null };
export type Pending = { list_id: string; user_id: string };
export type Regular = { list_id: string; title: string; qty: string; note: string };
export type Kept = 'coupon' | 'card';
export type Coupon = { id: string; kind: Kept; list_id: string; added_by: string | null; created_at: string };
export type Member = { list_id: string; user_id: string };
export type Item = {
  id: string; list_id: string; title: string; qty: string; note: string; priority: boolean;
  added_by: string | null; taken_by: string | null; bought: boolean; bought_at: string | null; bought_by: string | null; created_at: string;
};
/** Champs que l'application a le droit d'écrire ; le serveur remplit les autres. */
export type ItemEdit = Partial<Pick<Item, 'list_id' | 'title' | 'qty' | 'note' | 'priority' | 'taken_by' | 'bought'>>;
export type Op = { item: string; at: string; kind: 'add' | 'edit' | 'del'; v: ItemEdit };
