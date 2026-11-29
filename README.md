# Equipment Timesheet (PWA)

Installable web app for Android (and any modern browser). Works offline after the first load.

## Put it online (GitHub Pages, free, HTTPS)
1. Create a new GitHub repository (for example `timesheet`).
2. Upload ALL files and the `icons` folder from this package to the repository root.
3. Repository Settings > Pages > Source: "Deploy from a branch", Branch: `main`, folder `/ (root)`. Save.
4. After a minute GitHub shows your address: `https://<your-name>.github.io/timesheet/`

## Install on the phone
1. Open that address in Chrome on the Android phone.
2. Chrome menu (three dots) > "Install app" (or "Add to Home screen").
3. Open it from the new Timesheet icon. It runs full screen and works without internet.

## Updating
Upload a new `index.html`, and change the version in `sw.js` (`timesheet-v38` to `timesheet-v39`) so phones pick up the update.

## Data
Data is stored on each phone. Use Settings > Backup regularly. Each phone has its own data until a shared online database is added.
