# Expense Tracker — Frontend

Vite + React 19 frontend for the Expense Tracker. Styled to the supplied
reference UI (`Expense_Tracker_Screens.html`): Manrope font, indigo `#4f46e5`,
18px cards, gradient balance hero, desktop sidebar (248px) and a mobile
bottom tab bar (Overview / Analytics / + Add / Reports / Account).

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (proxies /api to http://localhost:8080)
npm run build      # production build -> dist/
npm run preview    # serve the production build
```

API requests use the same origin by default: Vite proxies them to
`http://localhost:8080` during development, and NGINX proxies them to the
backend in Docker. Set `VITE_API_URL` in `.env` only when the backend is hosted
at a separate URL. Start the Spring Boot backend first; every screen reads the
real API and shows an empty state when there is no data. Nothing is mocked.

## Screens

| Route | Screen |
| --- | --- |
| `/dashboard` | Overview — greeting, gradient balance hero (hide toggle), month Income / Expenses / Saved, week bar chart, "Where it went" donut (tap a legend item to open Analytics for that category), grouped recent transactions with search + All/Income/Expenses pills, editable monthly budget |
| `/analytics` | Week / Month / Year tabs with prev/next stepping (never past today), From–To dates (stacked full-width on mobile, no min/max block on past dates), category chips, Total spent / Daily average / Top category, daily strip in Month mode (one bar per day of the whole month, scrollable + synced range slider, tap a day for its total, future days dashed), category breakdown donut, insights, tappable category rows -> drill-down (total / average / share / transactions) |
| `/add` | Add transaction — Expense/Income toggle, big centred amount, category grid tiles (8 + New), inline create-category panel (name, 8 colours, 8 icons, duplicate check), title, date (defaults to today), Paid with, live preview, quick-add pills, saves via `POST /api/expenses` or `/api/income` |
| `/expenses`, `/income` | Lists with category pills, month filter, sort, edit/delete (confirm dialog), payment method, custom categories |
| `/reports` | Presets (This Month, Last Month, Last 3 Months, Last 7/30/90 Days), From–To, category select (optgroups, auto-sets Type), Income/Expenses/Saved cards, bucketed chart, By-category table with per-category PDF + Excel downloads, first 10 transactions preview |
| `/profile` | Account — profile card + edit name, Appearance Light/Dark/System, My wallets (net balance per payment method from real transactions), budget-alert / weekly-summary toggles, currency, Privacy -> Settings, Sign out, password change |
| `/settings` | Theme (incl. System), currency, compact mode, email alerts, budget alerts, weekly summary, default report type — all persisted and applied immediately |
| `/admin/users` | Admin user management (ADMIN role only) |

## Frontend-only features (no backend support)

- **Budgets** — monthly total + per-category budgets live in localStorage
  (`expense-tracker-budgets`, defaults total ₹32,000; Food ₹6,000, Transport
  ₹4,000, Shopping ₹6,000, Bills ₹14,000).
- **Custom category definitions** — created on `/add`, stored in localStorage
  (`expense-tracker-custom-categories`); the category *name* is sent to the
  backend, which stores it as a plain string.
- **Wallets by payment method** — net balance per method, computed in the
  browser from the fetched transactions.
- **Appearance / currency / toggles** — `expense-tracker-theme`,
  `expense-tracker-currency` (default INR), compact mode, alerts and
  weekly-summary flags in localStorage.

## Backend contract this frontend codes to

- `Expense.category`: string — `FOOD`, `TRAVEL`, `SHOPPING`, `BILLS`,
  `HEALTH`, `ENTERTAINMENT`, `EDUCATION`, `OTHER`, or a custom name.
  `Income.category`: string — `SALARY`, `FREELANCE`, `BUSINESS`, `INTEREST`,
  `RENTAL`, `INVESTMENT`, `REFUND`, `GIFT`, or a custom name.
- Both accept optional `paymentMethod`: `Bank account` | `Cash wallet` |
  `Credit card` | `UPI`.
- Reports/export accept optional `?category=`; dashboard chart endpoints
  accept optional `?startDate&endDate`.
- All previous endpoints and fields still work; currency is display-only
  (amounts are stored as plain numbers).

## Notes

- Dates are parsed as local dates (`src/utils/formatDate.js`) — "today"
  defaults never shift by one day (UTC off-by-one fix).
- Currency formatting reads `expense-tracker-currency` (INR/USD/EUR/GBP);
  dates display as "8 Dec 2026" (en-GB short).
- Excel exports are `.xlsx` (ExcelJS). PDF exports use jsPDF + autotable.
  The server export is tried first (with `?category=` when one is picked);
  the client-side builder is the fallback.
- The production bundle warns about chunk size (>500 kB, ExcelJS + jsPDF);
  this is expected and does not affect the build.
