import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, View } from 'react-native';
import { answerInvite, useStore } from '../lib/store';
import type { Invite } from '../lib/types';
import { Avatar, Btn, ErrorText, T, useTheme } from './ui';

/** « Thomas souhaite partager un panier avec vous » : une invitation à la fois. */
export function InvitePopup() {
  const st = useStore(), invite = st.link ?? st.invites[0];
  return invite ? <Ask key={invite.list_id} invite={invite} /> : null;
}

function Ask({ invite }: { invite: Invite }) {
  const t = useTheme();
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  async function answer(accept: boolean) {
    setBusy(true); setErr(null);
    const e = await answerInvite(invite, accept);
    setBusy(false); setErr(e);
    if (!e && accept) router.push({ pathname: '/liste/[id]', params: { id: invite.list_id } });
  }
  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#02140799', alignItems: 'center', justifyContent: 'center', padding: 22 }}>
        <View accessibilityViewIsModal style={{ width: '100%', maxWidth: 400, backgroundColor: t.bg, borderRadius: 24, padding: 22, alignItems: 'center', gap: 12 }}>
          <Avatar p={{ id: '', name: invite.inviter, color: '#23791a', photo: invite.photo }} size={84} />
          <T role="header" size={23} w={600} style={{ textAlign: 'center' }}>{`${invite.inviter} souhaite partager un panier avec vous, pour vous aider à coordonner vos achats.`}</T>
          <T color={t.dim} style={{ textAlign: 'center' }}>{`Panier : ${invite.list_name}`}</T>
          <ErrorText>{err}</ErrorText>
          <View style={{ flexDirection: 'row', gap: 14, marginTop: 6 }}>
            <Btn kind="plain" label="Refuser" disabled={busy} onPress={() => answer(false)} />
            <Btn label={busy ? 'Un instant…' : 'Accepter'} disabled={busy} onPress={() => answer(true)} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
