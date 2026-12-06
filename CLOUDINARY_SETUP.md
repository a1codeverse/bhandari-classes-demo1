# Bhandari Classes – Cloudinary media setup

This branch adds a separate, unlinked faculty workspace at `/faculty-console/`.
It uses server-generated Cloudinary signatures and uploads media directly from the
browser to Cloudinary. The Cloudinary API secret never goes to the browser.

## Vercel environment variables

Add the following under **Vercel → Project → Settings → Environment Variables**:

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `ADMIN_PANEL_PASSWORD`
- `SESSION_SECRET`

Use Production and Preview environments as needed, then redeploy. Generate a unique,
long random value for `ADMIN_PANEL_PASSWORD` and a separate 32+ character random
value for `SESSION_SECRET`. Do not commit real credentials to GitHub.

## Cloudinary asset handling

- Videos are uploaded into `bhandari-classes/lessons`.
- Images are uploaded into `bhandari-classes/site-media`.
- Both use Cloudinary's `authenticated` delivery type.
- The owner can list and delete files from the separate faculty workspace.
- The browser receives only the upload signature and API key; the API secret stays
  on the Vercel server.

## Current boundary / remaining production work

This is the protected media-upload foundation, not yet a complete production LMS.
Student accounts, course enrolments, persistent lesson metadata, the no-code
homepage editor, and a server-side student playback authorization route still need
a database/auth layer (recommended: Supabase). The existing student demo area is
still a front-end prototype and must not be treated as real authentication.

Authenticated Cloudinary assets are not public, but the signed-delivery strategy,
adaptive HLS preparation, and expiring playback need to be completed and tested
against the actual Cloudinary plan before student playback is enabled. Cloudinary
token-based access is an Advanced-plan feature. Signed URLs are bearer links and
may be shared while valid; they are not DRM.

For a browser-only website, screenshot and screen recording prevention cannot be
guaranteed. Use student-specific visible watermarks, session/device controls,
auditing, and (where required) a dedicated DRM video service.
