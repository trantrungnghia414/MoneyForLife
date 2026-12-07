# MoneyForLife V2 — Database Schema

## Storage

- Engine: IndexedDB.
- Database: `MoneyForLifeDB`.
- Version: `2` (upgraded from V1 without deleting existing stores).
- Key strategy: UUID primary keys, except singleton preference record (`settings.id = preferences`).
- Data ownership: one local browser profile; no account/user table because V2 is single-user and offline-first.

## Entity relationship overview

```mermaid
erDiagram
  ACCOUNTS ||--o{ TRANSACTIONS : source_account
  ACCOUNTS ||--o{ TRANSACTIONS : destination_account
  CATEGORIES ||--o{ TRANSACTIONS : classifies
  CATEGORIES ||--o{ BUDGETS : limits
  SETTINGS ||--o{ EXCHANGE_RATES : configures_base_currency
```

## Object stores

### `accounts`

| Field | Type | Notes |
|---|---|---|
| id | string | UUID primary key |
| name | string | Display name |
| type | string | cash, bank, wallet, credit, saving |
| currency | string | ISO 4217 currency code; e.g. VND, USD, EUR |
| openingBalance | number | Balance at the start of the ledger |
| createdAt | ISO string | Creation timestamp |

Balance is derived: `openingBalance + income - expense - transfers_out + transfers_in`. Do not persist a second mutable running balance.

### `transactions`

| Field | Type | Notes |
|---|---|---|
| id | string | UUID primary key |
| type | string | income, expense, transfer |
| amount | number | Amount in source account currency |
| currency | string | Currency snapshot at transaction time |
| category | string/null | Category ID; null for transfer |
| account | string | Source account ID |
| toAccount | string/null | Destination account ID for transfer |
| toAmount | number/null | Amount received in destination currency |
| transferRate | number/null | Source-to-destination conversion rate |
| date | YYYY-MM-DD | Transaction date |
| method | string | Cash, bank transfer, card, e-wallet |
| note | string | Optional memo |
| fxRate | number/undefined | Snapshot: 1 source currency = N base currency |
| baseAmount | number/undefined | Snapshot amount in base currency |
| baseCurrency | string/undefined | Base currency used for the snapshot |
| createdAt / updatedAt | ISO string | Audit timestamps |

A transfer is one ledger record with two account effects, not income or expense. Cross-currency transfers must store `toAmount` and `transferRate` explicitly.

### `categories`

`{ id, name, type, icon }`; `type` is `income` or `expense`.

### `budgets`

`{ id, category, limit, currency, period }`; the category/currency/period combination identifies the intended budget scope. V2 initial UI creates a monthly budget.

### `debts`

`{ id, person, amount, kind, currency, date, note }`; `kind` is `lend` (receivable) or `borrow` (payable). Payment installments and balance history are planned for a later iteration.

### `goals`

`{ id, name, target, saved, currency }`; target and saved must share the same currency.

### `assets`

`{ id, name, value, currency, type }`; value is an estimate, not a cash account balance.

### `settings`

Singleton record `{ id: 'preferences', baseCurrency }`. Base currency is the reporting currency, not a forced currency for all accounts.

### `exchangeRates`

`{ id, from, to, rate, date, source }`; `rate` means one unit of `from` equals `rate` units of `to`. Manual rates only in V2. Lookup uses the latest rate whose date is not later than the transaction date.

## Multi-currency calculation rules

1. Never sum raw amounts across different currencies.
2. Each account's balance is shown in its own currency.
3. The dashboard's combined balance and income/expense totals are converted to the selected base currency.
4. Prefer a transaction's FX snapshot only if its `baseCurrency` matches the currently selected base currency.
5. Otherwise use the latest manually entered rate on or before the transaction date.
6. If no valid rate exists, exclude that transaction from converted totals and make the missing-rate state visible in a future UX iteration; do not assume 1:1.
7. Changing the base currency does not mutate original transaction amounts.

## V1 migration

V1 stored a mutable `accounts.balance` that already included transaction effects. V2 calculates balances from the ledger, so the first V2 load derives `openingBalance = legacy balance - net transaction ledger` and persists it. This avoids counting V1 transactions twice. V1 records and object stores are retained.
