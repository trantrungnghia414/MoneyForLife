# MoneyForLife V2 — Architecture

## Product decisions

- Personal-only, single-user.
- Local-only storage; no login, server database, cloud sync, or bank connection.
- Multi-currency accounts and transactions.
- User-selected reporting/base currency.
- Mobile-first PWA; desktop remains supported.

## Runtime layers

```mermaid
flowchart TD
  UI[Responsive UI: mobile tabs + bottom sheets] --> APP[Application modules: rendering, forms, validation]
  APP --> DOMAIN[Finance domain: ledger, balances, FX conversion]
  DOMAIN --> REPO[IndexedDB repository]
  REPO --> IDB[(MoneyForLifeDB)]
  APP --> BACKUP[JSON import/export]
  BACKUP --> FILE[User-managed backup file]
  SW[Service Worker: app shell cache] --> UI
```

## Source layout

```text
MoneyForLife/
├── index.html
├── manifest.json
├── sw.js
├── server.mjs
├── package.json
├── README.md
├── icon.svg
├── css/style.css
├── js/
│   ├── app.js
│   └── db.js
└── docs/
    ├── DATABASE.md
    ├── ARCHITECTURE.md
    └── ROADMAP.md
```

## UI information architecture

- Mobile primary navigation: Dashboard, Transactions, Add, Accounts, Settings.
- Secondary modules remain reachable from the navigation drawer: Budgets, Categories, Debts, Savings Goals, Assets, Reports.
- Transaction/account forms use bottom sheets on narrow screens and centered dialogs on larger screens.
- Tap targets target at least 44px; inputs use mobile-friendly sizing and decimal input mode.
- Responsive breakpoints: 760px mobile, 1050px tablet/compact desktop.

## Important domain boundaries

- `amount` is always expressed in the source account currency.
- Transfer records have source and destination amounts; cross-currency conversion is never inferred silently.
- Reporting conversion is centralized in `toBase()` and `rateFor()`.
- Account balances are derived from opening balance plus ledger events, so editing a transaction does not require reversing stale balance mutations.
- Backup/restore includes every object store and a schema version.

## Privacy and operational limits

- Browser IndexedDB is isolated by origin and browser profile.
- Clearing site data, changing browser, or changing device can remove access to local records.
- JSON export is the user-controlled portability/backup path.
- Service Worker caches the app shell only; user financial records are not copied into Cache Storage.
- Chart.js and Google Fonts are loaded from CDNs in the current build; offline chart/font availability depends on whether those assets have previously loaded and been cached by the browser.

## Security notes

- No secrets or API keys are embedded.
- All user-entered text is HTML-escaped before rendering.
- Backup import validates the app marker and required collections before replacing data.
- This is a personal record-keeping tool, not an accounting ledger or bank-grade encrypted vault. Device/browser security and backups remain the user's responsibility.
