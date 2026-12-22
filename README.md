# BuyTo

Listes d'achats partagées ou privées, pour iPhone et Android.

- `app/` : application (Expo, React Native). Copier `.env.example` en `.env`, puis `npm install` et `npx expo start`.
- `supabase/migrations/` : base de données et règles d'accès.
- `supabase/tests/` : contrôles de confidentialité. Sur un Postgres vide : `stub.sql`, les migrations, puis `rls.sql`, `accounts.sql` et `photos.sql`.
- `prototype/` : première maquette, sans partage réel.
- `design/` : logo d'origine.

Dans Supabase (Authentication > Sign In / Providers), `Confirm email` doit être désactivé tant qu'aucun service d'envoi d'e-mails n'est configuré.

Public par tranche d'âge : `select * from private.audience;`

Version web : dans `app/`, `npm run build:web`, puis publier le contenu de `dist/` sur la branche `gh-pages`.
