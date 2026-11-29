# Estonic ID — connect the Lovable app to the Bolt Supabase project

This merged project keeps the Lovable UI and uses the **existing Bolt Supabase project**.
No credentials are included in this ZIP.

## 1. Apply the database migration to the Bolt Supabase project

1. Open the Bolt project's Supabase dashboard.
2. Open **SQL Editor**.
3. Open `supabase/migrations/20261128130000_lovable_compatibility.sql` from this project.
4. Paste the complete SQL into a new SQL query and run it.
5. Confirm it completes successfully.

This adds Lovable's `avatar_path` profile field, the profile creation trigger, and private avatar storage policies. It also removes Bolt's old public username-to-email lookup function; the merged app uses an Edge Function instead.

## 2. Deploy the username sign-in Edge Function

The Lovable version originally used a TanStack server function for username sign-in. GitHub Pages cannot run that server function, so this project calls a Supabase Edge Function hosted by the Bolt Supabase project.

Deploy this file as an Edge Function named `username-sign-in`:

`supabase/functions/username-sign-in/index.ts`

In the Bolt Supabase dashboard, create/deploy the function with that exact name. Make sure its environment has the standard Supabase values:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

The service-role key must remain inside Supabase Edge Function secrets. **Never put it in GitHub Secrets with a `VITE_` prefix, in frontend code, or in the repository.**

The `supabase/config.toml` sets `verify_jwt = false` for this sign-in endpoint because users call it before they are signed in. The function does not return account email addresses; it only returns session tokens after the supplied password is verified by Supabase Auth.

## 3. Configure GitHub Actions secrets

In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**.

Create these two secrets using the Bolt project's values:

- `VITE_SUPABASE_URL` = Bolt project's Project URL
- `VITE_SUPABASE_ANON_KEY` = Bolt project's anon/public key

Use the public anon/publishable key only. Do not use the service-role key.

The workflow builds the Lovable app and publishes the static output to GitHub Pages.

## 4. Configure Supabase Auth redirect URLs

In the Bolt Supabase dashboard, open **Authentication → URL Configuration**.

Set the Site URL to:

`https://estonichq.github.io`

Add these Redirect URLs:

- `https://estonichq.github.io/auth`
- `https://estonichq.github.io/reset-password`
- `https://estonichq.lovable.app/auth`
- `https://estonichq.lovable.app/reset-password`

Keep any other existing redirect URLs you still use for the Bolt/Lovable preview.

## 5. GitHub Pages settings

In the GitHub repository, open **Settings → Pages** and choose **GitHub Actions** as the Build and deployment source.

The workflow creates `index.html` and `404.html` from TanStack Start's SPA shell so direct visits to `/auth`, `/account`, and `/reset-password` are routed back into the client app.

## Important notes

- The Lovable project is still preserved as the starting point; this does not erase or migrate Bolt user accounts.
- Existing accounts in Bolt's Supabase Auth remain in Bolt's backend. The Lovable app will read/write profiles in that same backend after the migration is applied.
- The migration adds the profile trigger for future signups. Existing users should already have profile rows from the Bolt app; if any do not, they may need a profile repair before using the account page.
- GitHub Actions secrets are required for the build. Without them, the Supabase client will fail during startup.
- The first GitHub Actions build should be checked in the Actions tab. If the build reports that `dist/client/_shell.html` is missing, stop there rather than changing the workflow blindly; the output path needs to be matched to the installed Lovable/TanStack wrapper version.
- The Edge Function should be tested with both a correct username/password and an incorrect password before sharing the site. Supabase Auth applies its own password sign-in protections; add additional per-IP throttling if the endpoint sees abuse.
