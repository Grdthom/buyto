import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import * as Linking from 'expo-linking';
import { makeLock, unlocked, type Lock } from './lock';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { KEEP } from './logic';
import { configured, supabase } from './supabase';
import type { Account, Invite, Item, ItemEdit, Pending, Regular, Coupon, List, Member, Op, Profile, Kept } from './types';

type Server = { lists: List[]; members: Member[]; items: Item[]; people: Profile[]; account: Account | null; pending_invites: Pending[]; invites: Invite[]; regulars: Regular[];
  /** Ordre choisi des rubriques ; `order_dirty` tant que le serveur ne l'a pas reçu. */
  order: string[]; order_dirty: boolean; locks: Lock[]; coupons: Coupon[] };
type State = Server & {
  ready: boolean; me: string | null; email: string | null; hasProfile: boolean; offline: boolean; pending: number;
  /** Code reçu par lien, et l'invitation correspondante une fois connecté. */
  code: string | null; link: Invite | null;
  notice: { text: string; undo?: () => void } | null;
};
type ListInput = Pick<List, 'name' | 'icon' | 'color' | 'is_private' | 'photo'>;

const EMPTY: Server = { lists: [], members: [], items: [], people: [], account: null, pending_invites: [], invites: [], regulars: [], order: [], order_dirty: false, locks: [], coupons: [] };
const CACHE = 'buyto-cache-v1';
const LINK = 'buyto-invitation';
const COUPON = 'buyto-coupon-';
const KEPT = 'buyto-coupons'; // les images gardées, de la plus récente à la plus ancienne
const ROOM = 2_000_000; // place réservée aux bons sur le téléphone
let keeping: Promise<unknown> = Promise.resolve();
function keepCoupon(id: string, photo: string) {
  keeping = keeping.then(async () => {
    const list: [string, number][] = JSON.parse((await AsyncStorage.getItem(KEPT)) || '[]');
    let size = 0;
    const next: [string, number][] = [];
    for (const [other, length] of [[id, photo.length] as [string, number], ...list.filter(([x]) => x !== id)]) {
      if (size + length > ROOM) await AsyncStorage.removeItem(COUPON + other);
      else { next.push([other, length]); size += length; }
    }
    await AsyncStorage.setItem(COUPON + id, photo);
    await AsyncStorage.setItem(KEPT, JSON.stringify(next));
  }).catch(() => {}); // plus de place : le bon reste lisible avec du réseau
  return keeping;
}
const NET = 'Pas de connexion. Réessayez dans un instant.';

let server: Server = EMPTY;
let ops: Op[] = []; // Modifications d'articles pas encore reçues par le serveur.
let state: State = { ...EMPTY, ready: false, me: null, email: null, hasProfile: false, offline: false, pending: 0, notice: null, code: null, link: null };
const listeners = new Set<() => void>();
let seq = 0;
// Écritures directes (récurrents, codes) : une réponse partie avant ne doit pas les effacer à l'écran.
let writing = 0, written = 0;
async function write<T>(run: () => Promise<T>): Promise<T> {
  writing++; written++;
  try { return await run(); } finally { writing--; written++; }
}
let flushing = false;
let live = false;

function applyOp(items: Item[], op: Op, me: string | null): Item[] {
  if (op.kind === 'del') return items.filter((i) => i.id !== op.item);
  const buy = (old: boolean): Partial<Item> =>
    op.v.bought === undefined || op.v.bought === old ? {} : op.v.bought ? { bought_at: op.at, bought_by: me } : { bought_at: null, bought_by: null };
  if (op.kind === 'edit') return items.map((i) => (i.id === op.item ? { ...i, ...op.v, ...buy(i.bought) } : i));
  if (items.some((i) => i.id === op.item)) return items;
  return [{
    id: op.item, list_id: '', title: '', qty: '1', note: '', priority: false, added_by: me, taken_by: null,
    bought: false, bought_at: null, bought_by: null, created_at: op.at, ...op.v, ...buy(false),
  }, ...items];
}

function set(patch: Partial<State> = {}) {
  state = { ...state, ...server, items: ops.reduce((a, o) => applyOp(a, o, state.me), server.items), pending: ops.length, ...patch };
  listeners.forEach((f) => f());
}
const persist = () => {
  if (state.me) AsyncStorage.setItem(CACHE, JSON.stringify({ me: state.me, server, ops })).catch(() => {});
};
/** Erreur passagère (réseau, serveur, session à renouveler) : on garde et on réessaie. */
const transient = (status: number) => !status || status >= 500 || status === 401 || status === 408 || status === 429;

type Pictured = { id: string; photo?: string | null; photo_at?: string | null };
/** Les images déjà reçues sont gardées : on ne télécharge que les nouvelles. */
async function withPhotos<T extends Pictured>(table: 'profiles' | 'lists', rows: T[], before: Pictured[]): Promise<T[]> {
  const known = new Map(before.map((x) => [x.id, x]));
  const changed = rows.filter((x) => x.photo_at && known.get(x.id)?.photo_at !== x.photo_at).map((x) => x.id);
  const f = changed.length ? await supabase.from(table).select('id,photo').in('id', changed) : { data: [] };
  const fresh = new Map((f.data ?? []).map((x) => [x.id, x.photo as string | null]));
  return rows.map((x) => {
    const old = known.get(x.id);
    if (!x.photo_at) return { ...x, photo: null };
    if (fresh.has(x.id)) return { ...x, photo: fresh.get(x.id) };
    // Téléchargement raté : on garde l'ancienne image et on réessaiera.
    return { ...x, photo: old?.photo ?? null, photo_at: old?.photo_at ?? null };
  });
}

export async function refresh() {
  if (!state.me) return;
  const mine = ++seq;
  const since = new Date(Date.now() - KEEP).toISOString();
  await pushOrder();
  const before = written, busy = writing;
  const [l, m, i, p, a, w, v, g, o, k, c] = await Promise.all([
    supabase.from('lists').select('id,owner_id,name,icon,color,is_private,created_at,photo_at').order('created_at'),
    supabase.from('list_members').select('list_id,user_id').order('created_at'),
    supabase.from('items').select('*').or(`bought.eq.false,bought_at.gt.${since}`).order('created_at', { ascending: false }),
    supabase.from('profiles').select('id,name,color,photo_at'),
    supabase.from('accounts').select('first_name,last_name,birth_date'),
    supabase.from('invitations').select('list_id,user_id'),
    supabase.rpc('my_invitations'),
    supabase.from('regulars').select('list_id,title,qty,note').order('title'),
    supabase.from('list_orders').select('ids'),
    supabase.from('list_locks').select('list_id,salt,hash'),
    supabase.from('coupons').select('id,list_id,kind,added_by,created_at').order('created_at', { ascending: false }),
  ]);
  if (mine !== seq) return; // Une réponse plus récente existe.
  if (l.error || m.error || i.error || p.error || a.error || w.error || v.error || g.error || o.error || k.error || c.error) return set({ offline: true });
  const [people, lists] = await Promise.all([withPhotos('profiles', p.data, server.people), withPhotos('lists', l.data, server.lists)]);
  if (mine !== seq) return;
  const stale = busy > 0 || writing > 0 || written !== before;
  server = { lists, members: m.data, items: i.data, people, account: a.data[0] ?? null, pending_invites: w.data, invites: v.data as Invite[], regulars: stale ? server.regulars : g.data,
    order: server.order_dirty ? server.order : o.data[0]?.ids ?? [], order_dirty: server.order_dirty, locks: stale ? server.locks : k.data, coupons: c.data };
  set({ offline: false, hasProfile: p.data.some((x) => x.id === state.me) });
  persist();
  await preview();
}

/** Qui invite, et à quoi : demandé au serveur une fois la personne connectée. */
async function preview() {
  const code = state.code;
  if (!code || state.link || !state.hasProfile) return;
  const { data, error } = await supabase.rpc('preview_invite', { code });
  if (error || state.code !== code) return; // Pas de réseau : on réessaiera.
  const found = (data as (Invite & { member: boolean })[])[0];
  if (found && !found.member) return set({ link: found });
  forget();
  say(found ? `Vous avez déjà le panier ${found.list_name}.` : 'Cette invitation n’est plus valable. Demandez un nouveau lien.');
}
function forget() {
  AsyncStorage.removeItem(LINK).catch(() => {});
  set({ code: null, link: null });
}
/** Retient le code d'un lien d'invitation, même le temps de créer un compte. */
async function readLink(url: string | null) {
  const code = url?.match(/[?&]invitation=([A-Za-z0-9-]{6,20})/)?.[1];
  if (!code) return;
  await AsyncStorage.setItem(LINK, code).catch(() => {});
  set({ code, link: null });
  if (Platform.OS === 'web') window.history.replaceState(null, '', window.location.pathname);
}

async function flush() {
  if (flushing || !state.me) return;
  flushing = true;
  let sent = false;
  try {
    while (ops.length) {
      const op = ops[0];
      const t = supabase.from('items');
      const r = op.kind === 'add' ? await t.upsert({ id: op.item, ...op.v }, { onConflict: 'id', ignoreDuplicates: true })
        : op.kind === 'edit' ? await t.update(op.v).eq('id', op.item)
        : await t.delete().eq('id', op.item);
      if (r.error && transient(r.status)) { set({ offline: true }); break; }
      ops = ops.slice(1);
      seq++; // Toute lecture déjà partie est périmée.
      sent = true;
      if (r.error) set({ notice: { text: 'Une modification a été refusée : vous n’avez plus accès à cette rubrique.' } });
      else { server = { ...server, items: applyOp(server.items, op, state.me) }; set({ offline: false }); }
      persist();
    }
  } finally { flushing = false; }
  if (sent) await refresh();
}

function push(op: Omit<Op, 'at'>) {
  ops = [...ops, { ...op, at: new Date().toISOString() }];
  set(); persist(); void flush();
}

const sync = async () => { await flush(); if (!ops.length) await refresh(); };

let timer: ReturnType<typeof setTimeout> | undefined;
const soon = () => { clearTimeout(timer); timer = setTimeout(() => void refresh(), 250); };

let connected = false;
function connect() {
  if (connected) return; // Le client se reconnecte seul.
  connected = true;
  const c = supabase.channel('buyto');
  for (const table of ['lists', 'list_members', 'items', 'invitations', 'regulars', 'coupons']) c.on('postgres_changes', { event: '*', schema: 'public', table }, soon);
  c.subscribe((s) => { live = s === 'SUBSCRIBED'; if (live) soon(); });
}

let started = false;
export async function start() {
  if (started) return;
  started = true;
  if (!configured) return set({ ready: true });
  set({ code: await AsyncStorage.getItem(LINK).catch(() => null) });
  await readLink(await Linking.getInitialURL().catch(() => null));
  Linking.addEventListener('url', (e) => { void readLink(e.url).then(preview); });
  const { data } = await supabase.auth.getSession();
  const me = data.session?.user.id ?? null;
  if (me) {
    try {
      const c = JSON.parse((await AsyncStorage.getItem(CACHE)) ?? 'null');
      if (c?.me === me) { server = { ...EMPTY, ...c.server }; ops = c.ops; }
    } catch { /* cache illisible : on repart du serveur */ }
    state = { ...state, me, email: data.session?.user.email || null };
    set({ hasProfile: server.people.some((p) => p.id === me) });
    if (!state.hasProfile) await refresh();
    connect(); void sync().then(preview);
  }
  set({ ready: true });
  AppState.addEventListener('change', (s) => {
    if (s === 'active') { supabase.auth.startAutoRefresh(); void sync(); } else supabase.auth.stopAutoRefresh();
  });
  // Filet de sécurité si le direct est coupé, et renvoi des modifications en attente.
  setInterval(() => { if (AppState.currentState !== 'background' && (!live || ops.length || state.offline)) void sync(); }, 10_000);
}

export type AccountInput = { first: string; last: string; birth: string; email: string; password: string };

const authError = (e: { code?: string; status?: number }) =>
  e.code === 'email_exists' || e.code === 'user_already_exists' ? 'Un compte existe déjà avec cette adresse. Connectez-vous.'
    : e.code === 'weak_password' ? 'Choisissez un mot de passe plus long ou moins courant.'
    : e.code === 'same_password' ? 'C’est déjà votre mot de passe actuel.'
    : e.code === 'email_address_invalid' || e.code === 'validation_failed' ? 'Cette adresse e-mail n’est pas valable.'
    : e.code === 'invalid_credentials' ? 'E-mail ou mot de passe incorrect.'
    : e.status === 429 ? 'Trop d’essais. Réessayez dans quelques minutes.'
    : e.status ? 'Le service est indisponible pour le moment.' : NET;

function enter(me: string, email: string | null) {
  if (me !== state.me) { server = EMPTY; ops = []; seq++; }
  state = { ...state, me, email };
}

/** Crée le compte, ou complète celui d'une personne inscrite avec un simple prénom : ses listes sont gardées. */
export async function saveAccount(v: AccountInput, color?: string): Promise<string | null> {
  if (!state.me) {
    const { data, error } = await supabase.auth.signUp({ email: v.email, password: v.password });
    if (error) return authError(error);
    if (!data.session || !data.user) return 'Le compte n’a pas pu être ouvert. Réessayez plus tard.';
    enter(data.user.id, data.user.email ?? v.email);
  } else if (!state.email) {
    const { data, error } = await supabase.auth.updateUser({ email: v.email, password: v.password });
    if (error) return authError(error);
    if (!data.user.email) return 'L’adresse n’a pas pu être enregistrée. Réessayez plus tard.';
    state = { ...state, email: data.user.email };
  }
  const { error } = await supabase.rpc('save_account', { first_name: v.first, last_name: v.last, birth_date: v.birth, color: color ?? '#23791a' });
  if (error) {
    set();
    return error.message === 'too_young' ? 'Il faut avoir au moins 13 ans pour créer un compte.' : error.message === 'birth_invalid' ? 'Cette date de naissance n’est pas valable.' : NET;
  }
  connect(); await refresh();
  return state.account ? null : NET;
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return authError(error);
  enter(data.user.id, data.user.email ?? email);
  connect(); await refresh(); set();
  return state.offline ? NET : null;
}

export async function setPhoto(photo: string | null): Promise<string | null> {
  const { error } = await supabase.from('profiles').update({ photo }).eq('id', state.me!);
  if (error) return NET;
  await refresh(); return null;
}

/** Ajoute et retire des articles récurrents d'une rubrique. */
export async function setRegulars(remove: Regular[], add?: Regular): Promise<string | null> {
  const same = (a: Regular, b: Regular) => a.list_id === b.list_id && a.title === b.title;
  server = { ...server, regulars: [...server.regulars.filter((x) => !remove.some((r) => same(x, r))), ...(add ? [add] : [])].sort((a, b) => a.title.localeCompare(b.title, 'fr')) };
  set();
  const failed = await write(async () => {
  let failed = false;
  for (const r of remove) failed = !!(await supabase.from('regulars').delete().eq('list_id', r.list_id).eq('title', r.title)).error || failed;
  if (add && !failed) { const { error } = await supabase.from('regulars').insert(add); failed = !!error && error.code !== '23505'; }
  return failed;
  });
  await refresh();
  return failed ? NET : null;
}

/** Enregistre l'ordre des rubriques ; hors connexion, il est envoyé au prochain rafraîchissement. */
export async function setOrder(order: string[]) {
  server = { ...server, order, order_dirty: true };
  set(); persist();
  await pushOrder();
}
async function pushOrder() {
  if (!server.order_dirty) return;
  const sent = server.order;
  const { error } = await supabase.rpc('save_order', { ids: sent });
  if (error || server.order !== sent) return;
  server = { ...server, order_dirty: false };
  set(); persist();
}

/** Pose (4 chiffres) ou retire (null) le code d'une rubrique. */
export async function setLock(list_id: string, code: string | null): Promise<string | null> {
  const next = code === null ? null : await makeLock(list_id, code);
  const done = await write(async () => {
    if ((await supabase.from('list_locks').delete().eq('list_id', list_id)).error) return false;
    if (next && (await supabase.from('list_locks').insert(next)).error) return false;
    if (next) unlocked.add(list_id); // on est dedans : elle se verrouillera en sortant
    server = { ...server, locks: [...server.locks.filter((x) => x.list_id !== list_id), ...(next ? [next] : [])] };
    return true;
  });
  if (!done) return NET;
  set(); persist(); return null;
}
/** Pour le code oublié : redemande le mot de passe du compte. */
export async function checkPassword(password: string): Promise<string | null> {
  if (!state.email) return 'Complétez d’abord votre compte.';
  const { error } = await supabase.auth.signInWithPassword({ email: state.email, password });
  return error ? authError(error) : null;
}

/** L'image d'un bon : gardée sur le téléphone pour la montrer en caisse, même sans réseau. */
export async function loadCoupon(id: string): Promise<string | null> {
  const kept = await AsyncStorage.getItem(COUPON + id).catch(() => null);
  if (kept) return kept;
  const { data } = await supabase.from('coupons').select('photo').eq('id', id);
  const photo: string | null = data?.[0]?.photo ?? null;
  if (photo) await keepCoupon(id, photo);
  return photo;
}
export async function addCoupon(list_id: string, photo: string, kind: Kept): Promise<string | null> {
  const id = randomUUID();
  const { error } = await supabase.from('coupons').insert({ id, list_id, photo, kind });
  if (error) return error.message === 'coupon_limit' ? `Trente ${kind === 'card' ? 'cartes' : 'bons'} au maximum par rubrique. Retirez les anciens.` : NET;
  await keepCoupon(id, photo);
  await refresh(); return null;
}
export async function deleteCoupon(id: string): Promise<string | null> {
  if ((await supabase.from('coupons').delete().eq('id', id)).error) return NET;
  await AsyncStorage.removeItem(COUPON + id).catch(() => {});
  server = { ...server, coupons: server.coupons.filter((x) => x.id !== id) };
  set(); persist(); await refresh(); return null;
}

export async function changePassword(password: string): Promise<string | null> {
  const { error } = await supabase.auth.updateUser({ password });
  return error ? authError(error) : null;
}

async function leave() {
  await supabase.auth.signOut({ scope: 'local' });
  await supabase.removeAllChannels();
  connected = false; live = false; server = EMPTY; ops = []; seq++;
  state = { ...state, link: null };
  await AsyncStorage.removeItem(CACHE).catch(() => {});
  const keys = await AsyncStorage.getAllKeys().catch(() => [] as readonly string[]);
  await Promise.all(keys.filter((key) => key.startsWith(COUPON) || key === KEPT).map((key) => AsyncStorage.removeItem(key))).catch(() => {});
  set({ me: null, email: null, hasProfile: false, offline: false, notice: null });
}
export async function signOut(): Promise<string | null> {
  await flush();
  if (ops.length) return 'Des modifications ne sont pas encore envoyées. Reconnectez-vous au réseau avant de vous déconnecter.';
  await leave(); return null;
}
export async function deleteAccount(): Promise<string | null> {
  const { error } = await supabase.rpc('delete_account');
  if (error) return NET;
  await leave(); return null;
}

export const addItem = (v: ItemEdit) => push({ item: randomUUID(), kind: 'add', v });
export const editItem = (item: string, v: ItemEdit) => push({ item, kind: 'edit', v });
export const deleteItem = (i: Item) => {
  push({ item: i.id, kind: 'del', v: {} });
  say(`${i.title} supprimé`, () => addItem({ list_id: i.list_id, title: i.title, qty: i.qty, note: i.note, priority: i.priority, taken_by: i.taken_by, bought: i.bought }));
};

/** Crée ou modifie une rubrique (nécessite une connexion). */
export async function saveList(v: ListInput, members: string[], id?: string): Promise<{ id: string } | { error: string }> {
  const lid = id ?? randomUUID();
  const r = id ? await supabase.from('lists').update(v).eq('id', id) : await supabase.from('lists').insert({ id: lid, ...v });
  if (r.error) return { error: NET };
  let failed = false;
  if (!v.is_private) {
    const now = server.members.filter((m) => m.list_id === lid && m.user_id !== state.me).map((m) => m.user_id);
    const asked = server.pending_invites.filter((x) => x.list_id === lid).map((x) => x.user_id);
    const drop = now.filter((u) => !members.includes(u)), cancel = asked.filter((u) => !members.includes(u));
    // Personne n'est ajouté d'office : chacun reçoit une demande à accepter ou refuser.
    for (const user_id of members.filter((u) => !now.includes(u) && !asked.includes(u))) {
      failed = !!(await supabase.rpc('invite_person', { list_id: lid, user_id })).error || failed;
    }
    if (drop.length) failed = !!(await supabase.from('list_members').delete().eq('list_id', lid).in('user_id', drop)).error || failed;
    if (cancel.length) failed = !!(await supabase.from('invitations').delete().eq('list_id', lid).in('user_id', cancel)).error || failed;
  }
  await refresh();
  if (failed) say('Rubrique enregistrée, mais les personnes n’ont pas pu être mises à jour.');
  return { id: lid };
}
export async function deleteList(id: string) {
  const { error } = await supabase.from('lists').delete().eq('id', id);
  if (error) return NET;
  await refresh(); return null;
}
export async function leaveList(id: string) {
  const { error } = await supabase.from('list_members').delete().eq('list_id', id).eq('user_id', state.me!);
  if (error) return NET;
  await refresh(); return null;
}
export async function answerInvite(invite: Invite, accept: boolean): Promise<string | null> {
  if (state.link?.list_id === invite.list_id) {
    if (accept) {
      const { error } = await supabase.rpc('join_list', { code: state.code! });
      if (error && error.message !== 'invite_invalid') return NET;
      forget();
      if (error) { say('Cette invitation n’est plus valable. Demandez un nouveau lien.'); return 'Invitation expirée.'; }
    } else {
      // La même invitation a pu aussi arriver dans l'application : on l'écarte.
      await supabase.from('invitations').delete().eq('list_id', invite.list_id).eq('user_id', state.me!);
      forget();
    }
  } else {
    const { error } = await supabase.rpc('respond_invitation', { list_id: invite.list_id, accept });
    if (error && error.message !== 'invite_invalid') return NET;
  }
  server = { ...server, invites: server.invites.filter((x) => x.list_id !== invite.list_id) };
  set();
  await refresh(); return null;
}

export async function invite(list_id: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('create_invite', { list_id });
  return error ? null : `${data.slice(0, 4)}-${data.slice(4)}`;
}
export async function join(code: string): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase.rpc('join_list', { code });
  if (error) return { error: error.message === 'invite_invalid' ? 'Ce code n’est pas valable ou a expiré.' : NET };
  await refresh(); return { id: data };
}

let hide: ReturnType<typeof setTimeout> | undefined;
export function say(text: string, undo?: () => void) {
  clearTimeout(hide);
  set({ notice: { text, undo } });
  hide = setTimeout(() => set({ notice: null }), 6000);
}
export const dismiss = () => set({ notice: null });

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const useStore = () => useSyncExternalStore(subscribe, () => state, () => state);
