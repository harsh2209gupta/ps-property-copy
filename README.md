# Profile Panda Copier

Two versions are included:

1. Recommended: a Tampermonkey userscript that runs on `admin.zomans.com` and uses your existing logged-in browser session automatically.
2. Fallback: a localhost app that works by pasting an authenticated `Cookie` header manually.

## Recommended: Tampermonkey userscript

File: [tampermonkey/profile-panda-copy.user.js](/Users/g.harsh@zomato.com/Documents/vibe_code_10/tampermonkey/profile-panda-copy.user.js)

### Install

1. Install Tampermonkey in Chrome.
2. Open the userscript file above and copy its contents.
3. Create a new Tampermonkey script and paste the contents.
4. Save it.
5. Open `https://admin.zomans.com/admin/profile-panda/property_dashboard.php`.

### What it does

- Injects a floating UI directly into `property_dashboard.php`
- Reuses your existing `admin.zomans.com` login automatically
- Parses your raw get/set payload into fields
- Reads the source property from prod/default or another source `forceserver`
- Temporarily switches the `forceserver` cookie for the target request
- Fetches a fresh CSRF token in that environment before writing
- Restores your original `forceserver` cookie afterwards

### Main flow

1. Log into `admin.zomans.com`.
2. Open `property_dashboard.php`.
3. Paste an existing payload or fill the fields manually.
4. Click `Read Source Value` to inspect the live source value.
5. Click `Copy To Target` to set the same value on the target server.

### Note

The userscript changes the `forceserver` cookie briefly while it runs requests, then restores it. That keeps the workflow automatic, but if the site depends heavily on the active environment in other open tabs, it is safest to run the copy flow in one admin tab at a time.

## Fallback: localhost app

This version exists for cases where you want a separate local UI:

```bash
npm start
```

Open `http://127.0.0.1:3000` or another port if `3000` is busy.

### Why the login step is manual there

The localhost app cannot directly read `https://admin.zomans.com` cookies, so it requires you to paste the authenticated `Cookie` header from DevTools. Restarting the local server clears that in-memory session.
