# Build the School Manager Android app (GitHub Codespaces + GitHub Actions)

Codespaces has no Android SDK or emulator, so the Codespace is where you edit, and
GitHub Actions (free) builds the APK for you.

## 1. Create the repository
1. github.com > New repository > name it `school-manager-app` > Create.
2. Open the repo, press the `.` key (or Code > Codespaces > Create codespace on main).
3. In the Codespace, drag the contents of this kit (including the hidden `.github` folder) into the
   file explorer so these sit at the repo root: `web/`, `scripts/`, `android-extras/`,
   `.github/`, `package.json`, `capacitor.config.json`, `.gitignore`.
   Tip: upload `android-kit.zip`, then run `unzip android-kit.zip -d tmp && cp -r tmp/android-kit/. . && rm -rf tmp android-kit.zip`.

## 2. Add your Supabase details
Edit `web/config.js`: SUPABASE_URL, SUPABASE_KEY, and SITE_URL (the address of your hosted site, ending with `/`).
Password-reset emails open that address, so keep your website hosted too.

## 3. (Optional) Preview offline-ready files in the Codespace
```
npm install
node scripts/prepare.js
npx http-server www -p 8080
```
Open the forwarded port 8080 to check the app. The libraries now load from `www/vendor`, not the internet.

## 4. Build the APK
```
git add -A
git commit -m "Android app"
git push
```
Repo > Actions > "Build Android APK" > wait about 5 to 8 minutes > open the run >
Artifacts > `school-manager-apk` > download, unzip, and send `app-debug.apk` to your phone.
Install it (allow "install unknown apps" when asked).
To rebuild later: Actions > Build Android APK > Run workflow.

## 5. Updating the app
Change files in `web/`, commit and push. Each push builds a new APK. Install it over the old one.

## What works offline
- The whole app opens and every screen loads without internet (pages and libraries are inside the APK).
- You stay signed in: sign in once while online and the app opens offline afterwards.
- Everything you have opened before is kept on the phone and can be viewed offline.
- Changes (classes, school info, class list, attendance, scores, timetable, generated-report records) are saved on the
  phone and uploaded automatically when the internet returns. A small badge at the bottom-left shows
  "Offline", "waiting to sync", or "Syncing", and a message appears when everything is uploaded.
- Printing and saving PDF/Excel work offline.

## What still needs internet
- First sign-in, sign-up, forgot password.
- Publishing results (the PIN is created by the server), uploading school logo and student photos.
- Opening a section for the very first time (nothing saved on the phone yet).
If two devices change the same record, the one that syncs last wins. If the server rejects a change,
the badge turns red; tap it to see why.

## Notes
- This is a debug APK, fine for your own use. Google Play needs a signed release build (ask me for that step).
- Google Fonts need internet; offline the app uses a standard font.

## App icon
Your icon is already included: `assets/icon.png` is the source and the Android sizes are in `android-extras/res/`.
The build installs them automatically, so the APK uses your icon on the home screen and app list.
To change it later, replace the files in `android-extras/res/mipmap-*` and push again.
