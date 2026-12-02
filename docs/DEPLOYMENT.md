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
