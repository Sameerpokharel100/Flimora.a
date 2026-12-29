# Flimora

Flimora is a React + Vite discovery app for real movies and TV series, with Firebase account libraries and a Capacitor Android shell. It is a discovery and selection app; it does not stream films.

## Current implementation status

- React responsive web/PWA interface, Obsidian Cinema styling, discover filters, title details, watchlist/favorites/watched lists, saved presets.
- Firebase email/password, email verification, password reset, Google authentication plugin integration, and per-user Firestore document.
- TMDB catalog fetcher and daily/manual catalog workflow.
- Capacitor Android project generation and Android debug APK workflow.

The repository is a starter implementation and is **not yet certified production-ready or Google Play-ready**. Firebase project configuration, native Android Google sign-in configuration, TMDB secret, Android build verification, privacy policy, app signing, and real-device testing are still required. The initial catalog is intentionally empty until the TMDB workflow runs successfully; no fake titles or generated posters are included.

## 1. Firebase setup

1. Create a Firebase project at https://console.firebase.google.com/.
2. Add a Web app and copy its configuration into the GitHub Actions repository variables listed below (or a local `.env` file for local development).
3. In Firebase Authentication, enable **Email/Password** and **Google** providers.
4. Create a Cloud Firestore database. Deploy the included `firestore.rules` rules.
5. Add the Android app with package name `com.flimora.app`.
6. Download its `google-services.json`. Add it as the GitHub Actions secret `GOOGLE_SERVICES_JSON_BASE64` containing the base64-encoded file. For local Android builds, put the original file at `android/app/google-services.json` (do not commit it).
7. Add your Android signing certificate SHA-1 and SHA-256 fingerprints in Firebase Project settings. For local debug builds, obtain SHA-1 with `cd android && ./gradlew signingReport`. Add the SHA-1 to the Firebase Android app and Google Cloud OAuth configuration.
8. In Google Cloud Console, confirm the OAuth consent screen and Android OAuth client use package `com.flimora.app` and the same SHA-1. The native Google sign-in flow requires this configuration.

### GitHub repository variables

Under **Settings → Secrets and variables → Actions → Variables**, add:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

These are Firebase web-app configuration values, not TMDB credentials. They are embedded at web build time; secure Firestore access is enforced by the included user-scoped rules.

### GitHub repository secrets

Under **Settings → Secrets and variables → Actions → Secrets**, add:

- `TMDB_API_KEY` — TMDB API v3 key. Used only by the Python catalog workflow.
- `GOOGLE_SERVICES_JSON_BASE64` — base64-encoded Android `google-services.json`.

## 2. TMDB catalog

Set `TMDB_API_KEY` in GitHub Actions secrets, then open **Actions → Update movie catalog → Run workflow**. The script discovers movie and TV titles from 2020–2027, enriches them with IMDb IDs, genres, providers for India and the US, trailer keys, ratings, and image URLs, and writes compact real TMDB results to `public/data/releases.json`.

The workflow also runs daily at 02:00 UTC. The API key is read only from the process environment and is not bundled into the frontend.

TMDB attribution: “This product uses the TMDB API but is not endorsed or certified by TMDB.” See https://www.themoviedb.org/.

## 3. Local development

Requirements: Node.js 20+, npm, and Python 3.10+ for catalog refreshes.

```bash
npm install
cp .env.example .env
# Fill the VITE_FIREBASE_* values in .env
npm run dev
```

To refresh the catalog locally, set `TMDB_API_KEY` in the shell and run `python -m pip install requests && python fetch_movies.py`.

## 4. Android build

```bash
npm install
npm run build
npx cap add android
npx cap sync android
```

Place `google-services.json` at `android/app/google-services.json`, then build:

```bash
cd android
./gradlew assembleDebug
```

Or push to `main` / manually run **Actions → Build Flimora Android**. The workflow uses Node 20, Temurin Java 21 and attempts to set Android SDK 36. A successful build publishes an artifact named `flimora-debug-apk`.

For Google Play, configure a release signing key securely in GitHub Actions, validate target API requirements against the Play Console at release time, run device/permission/privacy testing, and create a signed AAB. The current workflow produces a debug APK only; it does not publish an AAB.

## Notes

- Do not commit `.env`, `google-services.json`, signing keys, or API secrets.
- Provider availability and catalog coverage depend on TMDB's data and regional availability.
- This app links to official IMDb/TMDB title pages and YouTube trailer embeds; it does not host or play copyrighted films.
