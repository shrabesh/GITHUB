# PocketLedger — Mobile Income & Expense Tracker

A clean, offline-first **mobile Progressive Web App (PWA)** to store, search, organize, and calculate daily income and expense records. Built with vanilla HTML, CSS, and JavaScript — no build step or backend required.

## Features

- **Overview Dashboard**: Live monthly net balance, all-time balance, income vs. expense totals, savings rate badge, monthly budget progress bar, interactive 6-month cashflow bar chart, and recent entries.
- **Built-in Expression Calculator**:
  - Type expressions like `450+120*2` or `(1800-300)/3` directly inside the Add/Edit amount field with live evaluation.
  - Toggle the tactile on-screen keypad calculator inside the form or launch the **Quick Calculator** from the header and log the result straight as an income or expense.
- **Records & Dynamic Totals**: Group entries by date, search by title/category/payment/note, filter by type (All / Income / Expense) and category, sort by newest/oldest/highest/lowest, and view real-time calculated `In`, `Out`, and `Net` totals for the active filter.
- **Stats & Insights**: Interactive SVG donut chart, category breakdown with percentages, payment method totals, daily average spend, record count, and largest transaction.
- **Custom Categories & Preferences**: Add/remove custom income and expense categories, switch currencies (`NPR Rs.`, `USD $`, `INR ₹`, `EUR €`, `GBP £`, `JPY ¥`), set a monthly expense budget, and toggle **Light / Dark / System** themes.
- **Offline Storage & Backup**: All data is saved automatically in `localStorage`, works offline via a service worker (`sw.js`), and supports one-tap **CSV Export** (Excel / Google Sheets ready), **JSON Backup**, and **JSON Restore**.

## Running Locally

Serve the folder with any static HTTP server (needed for service worker & PWA install):

```bash
# Using Python 3
python3 -m http.server 8080

# Or using Node.js
npx serve .
```

Then open `http://localhost:8080` in your browser.

## Installing on Mobile

### Android APK (Direct Install)
A prebuilt, signed Android APK is included at `releases/PocketLedger-v1.0.apk` (Android 7.0+, works 100% offline, ~50 KB):

1. Transfer or download `PocketLedger-v1.0.apk` onto your Android phone.
2. Tap the file and allow **Install unknown apps** if prompted by Android.
3. Open **PocketLedger** from your home screen.

To rebuild the APK after editing the web app:

```bash
./android/build-apk.sh
```

### Progressive Web App (Browser Install)
- **Android (Chrome)**: Open the hosted app URL → tap the menu (`⋮`) → **Add to Home screen** / **Install app**.
- **iOS (Safari)**: Open the hosted app URL → tap the Share button → **Add to Home Screen**.

## Project Structure

```text
├── index.html          # Mobile-first semantic shell, views & bottom sheets
├── styles.css          # Light & dark theme design tokens, animations & layout
├── app.js              # Safe math parser, localStorage store, SVG charts & CRUD
├── manifest.json       # Web App Manifest for home-screen installation
├── sw.js               # Offline-first service worker
├── icons/              # Vector (SVG) and PNG app icons (192x192, 512x512)
└── README.md
```

## Security Notes

- The calculator uses a safe recursive-descent arithmetic parser — no `eval()` or dynamic code execution.
- All user-entered text is HTML-escaped before rendering.
- CSV export neutralizes leading spreadsheet formula characters (`=`, `+`, `-`, `@`).
