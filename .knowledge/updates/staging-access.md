# Staging is only for the two owners

`stag.riyalog.com` sits behind its own Cloudflare Access application, and the staging API refuses requests without a valid token from it. The staging Worker passes `/api/*` to the staging API, so the staging web app calls only its own origin. Production is unchanged.

- API check: `autocare-be/src/staging/`. It turns on for the staging Vercel project only, and that API does not start or build with incomplete settings.
- Worker: `autocare-fe/cloudflare/staging-api.js`.
- Exceptions: the configured sandbox payment callbacks and the reminder job, by exact method and path. Each keeps its own signature or secret check. The staging admin site's token counts for `/api/admin/*`.
- Native builds cannot use the staging API directly any more.

Rollout: Access application, Vercel variables, removal of the `STAGING_API_URL` variable in GitHub, web, then API. See docs/STAGING_ACCESS.md.
