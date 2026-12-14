# SkillSwap

A responsive, single-page peer-to-peer student skill-exchange and time-credit demo.

## Run locally

Because the app uses JavaScript ES modules, run it from a local web server (rather than opening `index.html` directly).

### Option 1: VS Code
1. Extract this ZIP.
2. Open the `skillswap` folder in VS Code.
3. Install the **Live Server** extension if you do not already have it.
4. Right-click `index.html` → **Open with Live Server**.

### Option 2: Python
From the project folder, run:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Deploy on GitHub Pages
1. Create a new GitHub repository.
2. Upload the contents of this folder (make `index.html` the repository root file).
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select `main` and `/ (root)`, then Save.
6. Wait for GitHub Pages to publish your site.

## Features
- Four fictional demo students, each with a 10-credit starting balance.
- Twelve seeded skill offers across six categories and three skill levels.
- Search, category and level filters, and sorting.
- Slot booking with balance, slot-time, active-booking-limit, overlap, and self-booking checks.
- Cancellation with full or half refund depending on the two-hour cutoff.
- Mentor completion and credit transfer.
- One rating per completed session; offer averages update immediately.
- Chronological wallet ledger and balance reconciliation.
- `localStorage` persistence and Reset Demo Data action.

## Important notes
- This is a front-end demo. Data is stored in the current browser's `localStorage`; it is not shared between users or devices.
- Demo members are fictional. There is no authentication, server, database, or payment integration.
- The first-time seed includes a completed session so the rating flow can be tested immediately. The app also seeds a past slot and a slot within two hours of initialization for testing time-related rules.
- All balance mutations and business rules are centralized in `js/state.js`.
