import { useEffect, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { invite, say, useStore } from '../lib/store';
import { Btn, Sheet, T, useTheme } from './ui';

const APP_URL = process.env.EXPO_PUBLIC_APP_URL ?? '';
const CAN_SHARE = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && 'share' in navigator);

/** Le lien à envoyer à une personne pour lui proposer la rubrique. */
export function InviteSheet({ listId, onClose }: { listId: string; onClose: () => void }) {
  const st = useStore(), t = useTheme();
  const [code, setCode] = useState<string | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { invite(listId).then((c) => (c ? setCode(c) : setFailed(true))); }, [listId]);

  const name = st.lists.find((l) => l.id === listId)?.name ?? '';
  const url = APP_URL && code ? `${APP_URL}?invitation=${code}` : '';
  const me = st.people.find((p) => p.id === st.me)?.name ?? 'Un proche';
  const message = `${me} souhaite partager un panier avec vous, pour vous aider à coordonner vos achats.\n${url ? `${url}\n` : ''}(Code de secours dans BuyTo : ${code})`;
  async function copy() {
    try { await navigator.clipboard.writeText(message); say('Invitation copiée. Collez-la dans un message.'); }
    catch { say('La copie n’a pas marché. Utilisez le code affiché.'); }
  }

  return (
    <Sheet title="Inviter quelqu’un" onClose={onClose}>
      {!code ? <T style={{ marginVertical: 18 }}>{failed ? 'Impossible de créer le lien. Vérifiez votre connexion.' : 'Préparation du lien…'}</T> : <>
        <T style={{ marginTop: 10, marginBottom: 16 }}>Envoyez ce lien à la personne. En le touchant, elle pourra accepter ou refuser, sans rien taper.</T>
        <View style={{ gap: 10 }}>
          {CAN_SHARE && <Btn label="Envoyer le lien" onPress={() => { Share.share({ message }).catch(() => {}); }} />}
          {Platform.OS === 'web' && <Btn kind={CAN_SHARE ? 'plain' : 'main'} label="Copier le lien" onPress={copy} />}
        </View>
        <T size={15} color={t.dim} style={{ marginTop: 18 }}>En secours, avec « J’ai reçu un code pour ajouter une nouvelle rubrique » :</T>
        <T size={30} w={600} style={{ textAlign: 'center', marginVertical: 8, letterSpacing: 2, userSelect: 'text' }}>{code}</T>
        <T size={15} color={t.dim}>Le lien et le code donnent accès à « {name} » uniquement et expirent au bout de 7 jours. Ne les donnez qu’à des proches.</T>
      </>}
    </Sheet>
  );
}
