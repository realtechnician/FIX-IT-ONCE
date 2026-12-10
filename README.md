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
