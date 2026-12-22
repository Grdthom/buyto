# BuyTo

Listes d'achats partagées ou privées, pour iPhone et Android.

- `app/` : application (Expo, React Native). Copier `.env.example` en `.env`, puis `npm install` et `npx expo start`.
- `supabase/migrations/` : base de données et règles d'accès.
- `supabase/tests/` : contrôles de confidentialité. Sur un Postgres vide : `stub.sql`, la migration, puis `rls.sql`.
- `prototype/` : première maquette, sans partage réel.
- `design/` : logo d'origine.

Les connexions anonymes doivent être activées dans Supabase (Authentication > Sign In / Providers).

Version web : dans `app/`, `npm run build:web`, puis publier le contenu de `dist/` sur la branche `gh-pages`.
