# SplitMate · INT-03

A shared trip ledger for jStack’s Full Stack Intern assessment. Three demo users can sign in, create private groups, split expenses equally and record repayments. The service uses MongoDB with Mongoose, Express 5, React 19 and Node.js. Vite and Tailwind build the UI.

![Group spending, member balances and payment suggestions](docs/trip1440.png)

[Login](docs/login1440.png) · [Groups](docs/dashboard1440.png) · [Mobile group](docs/trip390.png) · [Split preview](docs/split390.png)

## Try it locally

Use Node.js 22.12+ or 24 and npm. Run commands from the repository root. Ports 5000 and 5173 must be available.

~~~sh
npm ci
npm run demo
~~~

Open http://localhost:5173 and select a demo account. Enter the temporary password printed in the terminal. Each run creates a new local MongoDB replica set, seeds three users and starts both servers. The first run and API tests download a MongoDB 7.0.24 binary. If you already have a compatible mongod executable, set MONGOMS_SYSTEM_BINARY to its absolute path. Stop with Ctrl+C. Demo records disappear when the process stops.

| Account | Email |
| --- | --- |
| Rishabh | rishabh@example.com |
| Muskan | muskan@example.com |
| Aditya | aditya@example.com |

## Keep data between runs

1. Stop the demo. Copy server/.env.example to server/.env and client/.env.example to client/.env. Leave the example files unchanged.
2. Use a dedicated MongoDB Atlas database or a local replica set. For a new local setup create an empty data directory outside the repo, run mongod --replSet rs0 --dbpath /absolute/path/to/data and execute rs.initiate() once in mongosh. The default example URI targets rs0. A standalone server cannot run the write transactions.
3. Set MONGODB_URI, a private DEMO_PASSWORD (8 characters minimum, 72 bytes maximum) and JWT_SECRET. Generate the latter with the command below. Keep the default browser and API origins unless you change both corresponding settings. Never put secrets in client variables.
4. Run the remaining commands below. The seed creates missing accounts and indexes without resetting existing passwords. The same password is used for these fictional accounts only.

~~~sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
npm run seed
npm run dev
~~~

For separate terminals use npm start for Express and npx vite client for React. The API defaults to http://localhost:5000. The browser uses sessionStorage so a refresh preserves login within that tab. Logging out clears that copy. A copied token remains valid until expiry (default one day).

## Walkthrough

Sign in as Rishabh and create Goa Trip with Muskan and Aditya. Record dinner ₹900 paid by Rishabh, hotel ₹1,500 by Muskan and taxi ₹600 by Aditya. Each share totals ₹1,000. Rishabh owes ₹100 and Aditya owes ₹400. Muskan gets ₹500. Confirm each suggested payment only after it happens externally. Balances become zero while spending remains ₹3,000.

## Design and code map

~~~mermaid
flowchart TD
    A[React forms] --> B[Axios with bearer token]
    B --> C[Express authentication]
    C --> D[Group membership check]
    D --> E[Validate and split]
    E --> F[MongoDB transaction]
    F --> G[Group history]
    G --> H[Calculate balances and suggestions]
    H --> A
~~~

- client/src/main.jsx contains Auth context, login, group list, group details and the editor dialog. Balance.jsx renders status text. money.js converts rupee strings to paise and formats currency.
- server/src/app.js handles routes, JWT verification, validation, membership and transactions. db.js defines the four collections. seed.js initializes accounts. demo.js runs the temporary environment.
- User stores a unique email and bcrypt hash. Group holds ordered user IDs, creator and revision. Expense records the group, payer, recorder, amount and exact shares. Settlement stores the group, sender, recipient, amount and recorder. Each history collection has a group and date index.
- server/src/money.js holds pure functions. server/tests contains service and HTTP tests. The React tests live beside Balance.jsx.

## JSON API

Use Content-Type application/json and Authorization Bearer followed by the login token on every protected route. IDs are lowercase MongoDB ID strings. All monetary fields use integer paise.

| Method | Route | Body or result |
| --- | --- | --- |
| POST | /login | email and password → token and user |
| GET | /users | Demo profiles without hashes |
| POST | /groups | name and memberIds array → created group |
| GET | /groups | Membership-filtered summaries with the viewer’s balance |
| GET | /groups/:id | Members, newest expenses first, totals, balances, settlements and suggestions |
| POST | /groups/:id/expenses | description, amount and paidBy → saved expense with splits |
| POST | /groups/:id/settlements | from, to and amount → recorded payment |

Example expense body using a placeholder ID

~~~json
{"description":"Dinner","amount":90000,"paidBy":"<memberId>"}
~~~

Successful reads and login return 200. Creates return 201. An error has a message field. Invalid input returns 400, missing or expired credentials 401, non-members 403, missing resources 404 and login throttling 429.

## Assessment questions

### How do you split an amount that does not divide equally, and why must shares add up exactly?

Divide the integer paise total by the member count and round down. Give one extra paisa to each of the first remainder members in stored order, starting with the creator. ₹100 among three becomes 3,334 + 3,333 + 3,333 paise. Rounding everyone to ₹33.33 would lose one paisa and leave an unexplained credit. The exact split keeps group balances at zero in aggregate. The same people can repeatedly receive the extra paisa, a trade-off for predictable ordering.

### Do you store balances or calculate them each time?

I store exact expense shares and payments. I derive each balance as paid minus share plus repayments sent minus repayments received. A positive number means the member should receive money. This avoids synchronizing a second set of totals, but reads must process the full history. For larger groups I would paginate history and use reconciled balance snapshots or transactionally maintained totals.

## Rules and assumptions

- The creator is first, followed by unique selected members. At least two valid people are required. Membership stays fixed. Any member can record expenses paid by another member, from ₹1 to ₹1,00,000 inclusive.
- All four extras are included. The interface adapts to mobile, tests exercise the money logic, suggested payments match each debtor with available creditors, and Settle up records a full or partial payment. The greedy suggestions clear balances without guaranteeing the fewest transfers.
- Any member may record an external repayment between a debtor and creditor. It cannot exceed either outstanding amount. Every write increments the group revision inside the same transaction. Concurrent writers contend on that document, so retrying a conflicting payment checks fresh balances.
- No real payment processing, registration, edits, subscriptions or bank integrations. Other open tabs need a refresh. A future release could add request idempotency keys for network retries, stronger session protection and pagination. The server reads each group separately for this small assignment.

## Verification

~~~sh
npm test
npm run lint
npm run build
~~~

Vitest includes pure calculation tests, React rendering tests and Supertest requests against an isolated temporary replica set. The browser check needs a fresh running demo, its temporary DEMO_PASSWORD in the second terminal environment and a Playwright Chromium installation (npx playwright install chromium). Run npm run browser in that terminal. It creates sample records and saves screenshots under screenshots/. Use a disposable database only. The build outputs client/dist.

Verified locally with Node 24 and MongoDB 7.0.24. All 52 tests passed (28 money, 21 API, 3 React). Lint, production build and the Chromium walkthrough passed. Widths checked were 320, 375, 390, 768, 1024 and 1440 CSS pixels.
