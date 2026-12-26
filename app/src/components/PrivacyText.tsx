import { View } from 'react-native';
import { T } from './ui';

const owner = process.env.EXPO_PUBLIC_OWNER ?? '';
const TEXT: [string, string][] = [
  ['Ce que nous enregistrons', 'Votre prénom, votre nom, votre adresse e-mail, votre date de naissance, votre mot de passe sous forme chiffrée, ainsi que vos rubriques (leur image éventuelle l’ordre que vous leur donnez et, si vous mettez un code secret, son empreinte chiffrée), les bons de réduction et cartes de fidélité que vous ajoutez, vos articles et, si vous en ajoutez une, votre photo de profil.'],
  ['À quoi cela sert', 'L’e-mail et le mot de passe servent à vous connecter et à retrouver vos listes. La date de naissance sert à vérifier que vous avez au moins 13 ans et à savoir quelles tranches d’âge utilisent BuyTo. Ces statistiques ne contiennent aucun nom. Vos données ne sont ni vendues ni utilisées pour de la publicité.'],
  ['Qui voit quoi', 'Les personnes avec qui vous partagez une rubrique voient votre prénom, votre photo et le contenu de cette rubrique, jamais votre nom, votre e-mail ou votre date de naissance. Une personne que vous invitez voit, avant de répondre, votre prénom, votre photo et le nom de la rubrique. Vos rubriques privées ne sont visibles par aucun autre utilisateur. Le responsable de BuyTo gère le serveur et peut y accéder techniquement.'],
  ['Où elles sont gardées', 'Sur les serveurs de Supabase, en Irlande. L’application est hébergée par GitHub. Une copie de vos listes reste sur votre téléphone pour fonctionner sans réseau.'],
  ['Combien de temps', 'Tant que votre compte existe. Quand vous le supprimez, votre compte et vos rubriques sont effacés aussitôt. Les articles que vous avez ajoutés dans la rubrique d’un proche y restent, sans votre nom.'],
  ['Vos droits', 'La photo est facultative : vous pouvez la retirer à tout moment. Dans « Mon compte », vous pouvez corriger vos données ou tout supprimer. Vous pouvez aussi demander une copie de vos données, vous opposer aux statistiques, ou vous adresser à l’autorité de protection des données de votre pays.'],
];

export const PrivacyText = () => (
  <>
    {TEXT.map(([h, p]) => <View key={h} style={{ marginTop: 20, gap: 4 }}><T role="header" size={20} w={600}>{h}</T><T>{p}</T></View>)}
    {!!owner && <View style={{ marginTop: 20, gap: 4 }}><T role="header" size={20} w={600}>Responsable et contact</T><T>{owner}</T></View>}
  </>
);
