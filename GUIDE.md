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
- The whole app opens and every screen loads without internet (all pages and libraries are inside the APK).
- Data kept on the phone by the app (entered students and scores in progress, generated reports) is available offline.
- Printing and saving PDF/Excel work offline (native print plugin, file saving and share sheet).

## What still needs internet
- First sign-in, sign-up, forgot password.
- Saving to or loading from Supabase (classes, school info, class list, attendance, timetable, publishing results, dashboard).
Work done offline is not queued to sync automatically. Reconnect and save again.

## Notes
- This is a debug APK, fine for your own use. Google Play needs a signed release build (ask me for that step).
- Google Fonts need internet; offline the app uses a standard font.
