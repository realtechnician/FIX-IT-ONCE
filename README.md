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

Account saves commit locally first and are queued for synchronization, including offline edits, deletions, and photo blobs. Libraries refresh on focus, reconnection, and every 30 seconds while visible. Refresh is also available manually. Each account has a separate IndexedDB cache for offline reading; local-only entries remain in their original store. Signing out switches back to that local library. The durable IndexedDB queue survives reloads. Pending counts distinguish local saves from completed syncs. Competing edits use revision checks and offer keep-as-copy or use-account resolution. Mutation IDs make network retries idempotent.

Auth configuration: Site URL and allowed redirect URL must include `https://realtechnician.github.io/FIX-IT-ONCE/`. A browser's app login is separate from your Supabase dashboard login. Supabase's built-in email service has recipient and rate limits; broader use may require configuring your own SMTP service.

### Sync verification

`tests/cloud-verification.ts` runs against temporary, confirmed test accounts, created only for verification and removed afterward. Supply `SYNC_TEST_PASSWORD` and run with Node 22.18+ or Node 26. The test verifies independent device sessions, identical photo bytes, reloading edited solutions, stale-edit rejection, cross-account row and photo isolation, and deletion propagation. It does not contain account passwords or privileged keys.


## Install and use offline

Open the live app once online and wait for **Ready to open offline**. For account data, also wait for **Up to date** so its text and photos have been downloaded. Use **Install app** on supported Android browsers; on iPhone use Safari → Share → Add to Home Screen. The manifest uses a standalone window, scoped start URL, and PNG icons including a maskable icon.

The generated service worker precaches the production HTML, bundled JavaScript, CSS, manifest, and icons. Navigation uses the cached shell, so it works without a server. No remote fonts are needed. New releases show **Update app** after the replacement shell finishes caching; apply updates after saving any open draft. Private API/auth responses and photos are never placed in Cache Storage. Fixes/photos and account-specific pending operations live in IndexedDB.

Offline: search, open photos, save, edit, and delete previously downloaded or new fixes. Sign in initially while online. When offline with an expired token, a remembered account can still read/write its local queue; server-side authorization is still required to sync. Pending changes sync while the app is open and connected, on return to the app, reconnection, or Refresh. Closed-app background sync is not promised on mobile browsers. Keep it open until **Up to date** before relying on another device. Clearing browser/site data removes unsynced local changes.

### Offline checks

Run `npm run build && npm run test:offline`. The tests cover durable queued photo saves, lost-response retry, account cache isolation, legacy cache migration, concurrent edits during upload, explicit conflict resolution, and the production service worker's cache-only navigation/assets with a failing network. Manifest and icon paths are also checked.

Browser verification: loaded the production app, waited for offline readiness, stopped its preview server, reopened the app, saved a fix with a photo and alternate phrase, reloaded, searched and opened it, edited its solution, and reloaded again to confirm persistence. The file upload used a generated app icon as disposable test photo.
