# Fix It Once

Mobile-first React + TypeScript app with the supplied Glass Folder Cards.

## Run

```sh
npm ci
npm run dev
```

## Production

```sh
npm run build
npx vite preview --host 0.0.0.0
```

The production files are in `dist/` and can be served by any static web host.

## Local data

Fixes and photo blobs are stored in IndexedDB for this browser and origin. Clearing site data removes the library. A different browser, device, or origin has its own library. Four example fixes are seeded once. Unfiled is the default folder. Folder names can be typed in the save form.

Search matches the problem, solution, and alternate phrases without case sensitivity. Press `/` to focus search. Dialogs support Escape and keyboard focus containment. Reduced motion is supported.

## Verified

- Saved a fix with a photo and an alternate phrase, leaving folder blank.
- Reloaded; found the fix with the uppercase alternate phrase; opened it and confirmed its photo and Unfiled folder.
- Edited its solution, saved, reloaded, searched again, and confirmed the edited solution and photo persisted.
- Both “black screen” and “no signal” locate the monitor example.
- Selected the monitor file in the supplied folder component and confirmed the monitor solution opened without navigation.
- Production TypeScript check and Vite build passed.

Expanded folder file targets were adapted to avoid overlapping tap targets. Original artwork, glass structure, presets, and keyboard interactions are retained.

## Private account sync

The GitHub Pages app uses Supabase email/password authentication, the `fix_it_once_fixes` table, and the private `fix-it-once-photos` bucket. Only the publishable browser key is in the frontend. Ownership policies restrict both rows and files to the authenticated user. The applied schema is recorded in `supabase/schema.sql`.

Create an account in the app, confirm the email, and use the same account on each device. On each device with existing fixes, sign in and choose **Copy local fixes to account**. This copies personal entries and photos without deleting the local originals or replacing same-ID account entries. Untouched sample entries stay local.

Account saves require internet and are committed to the server before success is shown. Libraries refresh on focus, reconnection, and every 30 seconds while visible. Refresh is also available manually. Each account has a separate IndexedDB cache for offline reading; local-only entries remain in their original store. Signing out switches back to that local library. Offline account edits remain in the form if saving fails; there is no offline write queue. Competing edits use revision checks and show a conflict rather than overwriting another device. Use Refresh after closing a stale edit form.

Auth configuration: Site URL and allowed redirect URL must include `https://realtechnician.github.io/FIX-IT-ONCE/`. A browser's app login is separate from your Supabase dashboard login. Supabase's built-in email service has recipient and rate limits; broader use may require configuring your own SMTP service.

### Sync verification

`tests/cloud-verification.ts` runs against temporary, confirmed test accounts, created only for verification and removed afterward. Supply `SYNC_TEST_PASSWORD` and run with Node 22.18+ or Node 26. The test verifies independent device sessions, identical photo bytes, reloading edited solutions, stale-edit rejection, cross-account row and photo isolation, and deletion propagation. It does not contain account passwords or privileged keys.
