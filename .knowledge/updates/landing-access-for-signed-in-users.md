# Public landing page access for signed-in users

The public landing page at `/` remains available to signed-in and guest users. Opening the page or following its navigation links no longer sends them automatically to `/home`. The site's sign-in and sign-up links still open the app explicitly.

Implementation: remove the local-storage-based redirect from the landing layout. No API or schema contract changes.

Verification: run `npm run typecheck`, `npm run lint`, and `npm run build` in `autocare-landing`; check `/` in a browser with `authToken` and `autocare:guestData` set separately, and verify that an explicit app link still opens the app.
