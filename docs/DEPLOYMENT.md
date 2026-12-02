# Cloudflare Pages preview deployment

The new application is a static, dependency-light dashboard in `web/index.html`. It loads the pinned Supabase JS client from esm.sh and reads only public datasets with the Supabase publishable key.

## Preview without changing the current production site

1. Keep the current Pages production project settings unchanged.
2. If the existing Pages project is connected to GitHub and preview deployments are enabled, select branch `build/nexora-production-foundation` in Cloudflare Pages and open its generated preview URL.
3. If branch previews are not enabled, create a separate Pages project connected to this repository and set its production branch to `build/nexora-production-foundation`; set the root directory to `web` and leave the build command empty. This is a separate preview project, not the existing production project.
4. Check the page on desktop and mobile. Confirm the status shows a live Supabase connection and that token, ecosystem and project tables load.
5. Verify the preview's network requests use only the public publishable key. Never add a service-role key to Pages environment variables or browser code.

## Promotion

Do not change the current Pages production branch or merge this branch into `main` until the preview, security SQL and workflows have been reviewed and approved. The new dashboard currently reads live public datasets but does not yet provide authenticated research editing, report publication, alerts or opportunity workflows.

## Supabase Auth redirect configuration

Before testing the email magic-link sign-in:
1. In Supabase Dashboard, open Authentication → URL Configuration.
2. Add the exact Cloudflare Pages preview origin plus `/research.html` and `/portfolio.html` to the allowed redirect URLs. If the preview hostname changes per deployment, use a narrowly scoped supported wildcard for the preview hostname, or use a stable separate preview project/domain.
3. Set the site URL to the stable public app origin when one exists.
4. Confirm the magic link returns to the page and the app can call `nexora_my_roles()`.

Do not allow broad arbitrary redirect patterns. The application must not be used for staff writes until both proposed SQL scripts have been reviewed and applied and the founder's admin role is assigned.
