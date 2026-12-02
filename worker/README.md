# Hosted beta deployment

This is an experimental invitation-only alternative to the existing GitHub Pages template. Do not open public registration until refresh-token rotation, Nuvio policies, abuse limits, deletion, logging, and failure recovery have been reviewed and tested.

From a local checkout, run these commands from the worker directory with Node.js and npm installed:

    npx wrangler login
    npx wrangler deploy
    npx wrangler secret put SESSION_KEY
    npx wrangler secret put BETA_CODE

Generate SESSION_KEY locally using Node.js:

    node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"

Use a separate long random invitation code for BETA_CODE. Never commit either value. Wrangler creates the SQLite Durable Object binding via the migration and provisions the custom domain library-api.3hpm.ca if the zone belongs to the authorized Cloudflare account. Check for conflicting DNS records before deployment. Leave HOSTED_ENABLED=no until ready to test; then change it to yes in wrangler.toml and redeploy.

The public page is served separately by GitHub Pages. No credentials should be entered before the Worker health endpoint reports the beta enabled. Test only with your own account first. Confirm login, all six rows, pagination, additions/removals after the five-minute cache, refresh after access-token expiry, concurrent requests, deletion and expired sessions. The API assumes Nuvio supports the Supabase refresh-token grant; this has not been live verified.

Passwords are forwarded for initial login and are not intentionally stored. Session tokens and cached snapshots are encrypted with AES-GCM. Secret installation URLs grant catalog access; separate management keys authorize deletion. Do not log URLs, tokens, request bodies or headers. Review Cloudflare platform logs and retention independently; encryption does not protect against the operator or a compromised runtime. Sessions are removed after about 30 days without successful refresh. Deleting a hosted installation does not revoke upstream tokens or guarantee removal of external caches.

No public signup, billing or availability guarantees. Add rate limiting and appropriate abuse controls before broader testing. The GitHub option remains unchanged.
