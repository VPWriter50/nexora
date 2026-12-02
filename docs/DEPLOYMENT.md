# Cloudflare Pages preview deployment

The application is a static, dependency-light set of pages in `web/`. It loads the pinned Supabase JS client from esm.sh. Public dashboard data uses the publishable key; authenticated research, project/funding and personal workspace pages use Supabase Auth plus RLS.

## Preview without changing the current production site

1. Keep the current Pages production project settings unchanged.
2. If the existing Pages project is connected to GitHub and preview deployments are enabled, select branch `build/nexora-production-foundation` in Cloudflare Pages and open its generated preview URL.
3. If branch previews are not enabled, create a separate Pages project connected to this repository and set its production branch to `build/nexora-production-foundation`; set the root directory to `web` and leave the build command empty. This is a separate preview project, not the existing production project.
4. Check the page on desktop and mobile. Confirm the status shows a live Supabase connection and that token, ecosystem and project tables load.
5. Verify the preview's network requests use only the public publishable key. Never add a service-role key to Pages environment variables or browser code.

## Promotion

Do not change the current Pages production branch or merge this branch into `main` until the preview, security SQL and workflows have been reviewed and approved. The branch contains authenticated research editing, project/funding records and private watchlist/alert-rule storage. These depend on the proposed SQL being reviewed and applied. Alert-rule evaluation and notification delivery are not implemented yet.

## Supabase Auth redirect configuration

Before testing the email magic-link sign-in:
1. In Supabase Dashboard, open Authentication → URL Configuration.
2. Add the exact Cloudflare Pages preview origin plus `/research.html`, `/portfolio.html` and `/watchlists.html` to the allowed redirect URLs. If the preview hostname changes per deployment, use a narrowly scoped supported wildcard for the preview hostname, or use a stable separate preview project/domain.
3. Set the site URL to the stable public app origin when one exists.
4. Confirm the magic link returns to the page and the app can call `nexora_my_roles()`.

Do not allow broad arbitrary redirect patterns. The application must not be used for staff writes until both proposed SQL scripts have been reviewed and applied and the founder's admin role is assigned.


## Ingestion function authorization

The source for both existing scheduled Edge Functions is now versioned under `supabase/functions/`. The branch adds an application-level JWT claim check requiring `role=service_role`; Supabase gateway JWT verification must remain enabled. The current scheduled jobs use a Vault token whose JWT role was checked without exposing the token value and is `service_role`. The guarded function source is not deployed by this repository change. Deploying it is a separate production action; keep the existing schedules and Vault secrets unchanged until a controlled deployment is approved.
