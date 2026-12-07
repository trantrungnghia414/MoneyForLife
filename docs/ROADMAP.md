# MoneyForLife V2 — Implementation Roadmap

## Current V2 baseline

- [x] IndexedDB schema version 2 and additive upgrade from V1.
- [x] Personal/local/multi-currency product decisions.
- [x] Currency per account and transaction.
- [x] Configurable base currency.
- [x] Manual dated FX rates and explicit cross-currency transfer rate.
- [x] Derived account balances and V1 opening-balance migration.
- [x] Mobile bottom navigation and bottom-sheet forms.
- [x] Dashboard, transactions, accounts, budgets, categories, debts, goals, assets, reports, settings.
- [x] JSON backup/restore.
- [x] PWA manifest and app-shell Service Worker.

## Phase 1 — Data correctness and reliability

1. Add automated unit tests for ledger calculations, transfers, FX rate lookup, and rounding.
2. Add visible missing-FX warnings and a list of transactions excluded from converted totals.
3. Add transaction deletion/edit confirmation and undo support.
4. Add database integrity checks and backup version migration tests.
5. Test V1-to-V2 migration with real V1 backup samples.

Acceptance: no mixed-currency arithmetic; editing/deleting any transaction recalculates every affected account correctly; backup restore round-trips all stores.

## Phase 2 — Daily money management

1. Add recurring income/expense templates and due dates.
2. Add transaction attachments/receipt images with storage quota warnings.
3. Add split transactions and tags.
4. Add calendar view and advanced filters.
5. Add scheduled/partial debt repayments and debt balance history.

Acceptance: recurring items are proposed/generated without duplicates; debt payments maintain an auditable balance history.

## Phase 3 — Planning and analytics

1. Monthly budgets scoped by category, currency, and month.
2. Carry-forward and budget rollover rules.
3. Monthly cash-flow trends and category comparisons.
4. Net-worth history snapshots (avoid treating estimates as cash).
5. CSV/XLSX import/export with preview and duplicate detection.

Acceptance: reports explain currency conversion and can be reconciled to source transactions.

## Phase 4 — Mobile/PWA polish

1. Test on small Android and iPhone viewports, landscape, safe areas, and virtual keyboards.
2. Add offline status and install guidance.
3. Cache third-party chart/font assets or replace them with local assets for deterministic offline use.
4. Add accessibility labels, keyboard support, and contrast checks.
5. Add optional local PIN/app lock only after a threat-model review.

Acceptance: core workflows work offline after initial app load; no horizontal overflow at 320px; tap targets and form validation are usable on mobile.

## Phase 5 — Optional intelligence (later)

1. Rule-based spending insights without uploading financial data.
2. Local search and natural-language transaction filters.
3. AI features only with explicit opt-in and a clear explanation of what data leaves the device.

Acceptance: AI is optional, disabled by default, and never silently sends private financial records to a remote service.
