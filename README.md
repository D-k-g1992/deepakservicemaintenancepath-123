# SMART MECH AI — Phase 1

Responsive construction machinery maintenance management starter project.

## Included
- Email/password login through Supabase Auth
- Dashboard with live counts from cloud database
- Equipment register (camp, asset code, type, make/model, meter reading, status)
- Service schedule register (KM or Hours)
- Maintenance history register
- Responsive desktop/mobile layout
- Supabase SQL schema with row-level security

## 1. Create cloud database
1. Create a project at https://supabase.com
2. Open SQL Editor and run `supabase/schema.sql`
3. In Authentication → Providers, enable Email.
4. Create your first user in Authentication → Users (or enable sign-up temporarily).

## 2. Configure app
Copy `.env.example` to `.env.local` and add your Supabase Project URL and anon/public key.
Never put the `service_role` key in this frontend project.

## 3. Run locally
```bash
npm install
npm run dev
```
Open the local URL shown by Vite.

## 4. Build and deploy
```bash
npm run build
```
Push this repository to GitHub, then import it into Vercel. Add the two environment variables in Vercel Project Settings → Environment Variables and redeploy.

## Important production notes
- This starter is Phase 1, not an OEM diagnostic tool.
- Add only trusted users in Supabase Auth. RLS currently restricts records to authenticated users.
- For a single-manager installation, create only your own login and do not enable public sign-up.
- Back up the database regularly. Configure MFA in Supabase before production use.
