# QR Attribution System

A full-stack creator-marketing attribution platform. Influencers promote a local business and receive a unique signed QR code; customers show it at the venue; staff scan it with a mobile app; every redemption is attributed back to the specific creator and campaign in a real-time analytics dashboard.

Built to explore the hardest problem in influencer marketing: **tying online creator reach to offline, real-world revenue**.

## Architecture

```
┌─────────────────┐      ┌──────────────────┐      ┌───────────────┐
│  Flutter        │      │  Node.js +       │      │  PostgreSQL   │
│  Scanner App    │─────▶│  Express API     │─────▶│               │
│  (staff side)   │      │  (TypeScript)    │      │               │
└─────────────────┘      │                  │      └───────────────┘
                         │  - JWT auth      │
┌─────────────────┐      │  - HMAC-signed   │
│  React + TS     │─────▶│    QR tokens     │
│  Dashboard      │      │  - Replay-safe   │
│  (business)     │      │    redemptions   │
└─────────────────┘      │  - Funnel stats  │
                         └──────────────────┘
```

### Key technical pieces

- **HMAC-SHA256 signed QR tokens** (`backend/src/qr/sign.ts`) with expiry and per-token nonce. The payload is `base64url(JSON) + '.' + HMAC`, verified in constant time.
- **Replay protection** via a `UNIQUE` constraint on `redemptions.nonce`. A second scan of the same token fails at the DB level, not at application logic.
- **Repeat-visit detection** via optional customer fingerprint, so the dashboard can distinguish creator-driven first visits from repeat customers.
- **Conversion funnel** (scan → redemption → repeat) computed as a single SQL query per campaign.

## Repo layout

```
backend/         Node.js + Express + TypeScript API
web/             React + TypeScript + Vite dashboard
scanner/         Flutter mobile app (iOS + Android) for staff
docker-compose.yml   Postgres for local dev
```

## Getting started

### Prerequisites

- Node.js 18+
- Docker (for Postgres)
- Flutter 3.3+ (only needed to run the scanner app)

### 1. Start Postgres

```bash
docker compose up -d
```

### 2. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run migrate    # create tables
npm run seed       # load sample data
npm run dev        # starts API on :4000
```

Seeded accounts:

- Business: `owner@brewhouse.com` / `password123`
- Creator: `sam@example.com` / `password123`

### 3. Web dashboard

```bash
cd web
npm install
npm run dev        # :5173, proxies /api -> :4000
```

Open http://localhost:5173 and sign in as the business user.

### 4. Scanner app (optional)

```bash
cd scanner
flutter pub get
flutter run
```

The scanner defaults to `http://10.0.2.2:4000` for Android emulators (which maps to localhost on the host machine). For physical devices, set `API_BASE_URL`:

```bash
flutter run --dart-define=API_BASE_URL=http://<your-lan-ip>:4000
```

### Generating a test QR

The seed script enrolls creators in campaigns and gives each enrollment a `qr_code_id`. To get a real signed token for a creator, sign in as a creator via the API:

```bash
# Log in as creator
TOKEN=$(curl -s -X POST http://localhost:4000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"sam@example.com","password":"password123"}' | jq -r .token)

# List their campaigns (returns qr_code_id for each)
curl -H "Authorization: Bearer $TOKEN" http://localhost:4000/campaigns

# Get a signed token for a specific campaign
curl -H "Authorization: Bearer $TOKEN" http://localhost:4000/campaigns/1/my-qr
```

The `signed_token` in the response is what goes in the QR code. You can render it to a PNG with any QR library for testing, or just use a QR generator website and paste the token in.

## API surface

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/auth/login` | — | Exchange email/password for JWT |
| GET | `/campaigns` | user | List campaigns (business: owned; creator: enrolled) |
| POST | `/campaigns` | business | Create campaign |
| GET | `/campaigns/:id` | user | Campaign detail |
| POST | `/campaigns/:id/enroll` | business | Enroll a creator, returns signed QR token |
| GET | `/campaigns/:id/my-qr` | creator | Get a fresh signed token for display |
| POST | `/redemptions/redeem` | business | Verify and record a redemption |
| POST | `/redemptions/scan` | — | Log a QR view (not a redemption) |
| GET | `/analytics/overview` | business | Top-level stats + 30d series |
| GET | `/analytics/campaigns/:id/funnel` | business | Scan → redeem → repeat funnel |
| GET | `/analytics/campaigns/:id/creators` | business | Per-creator performance |
| GET | `/analytics/recent-redemptions` | business | Live feed |
| GET | `/creators` | business | Discover creators to enroll |

## Design decisions & tradeoffs

**Why HMAC not JWT for QR tokens?**
JWTs are a reasonable alternative, but HMAC with a compact custom payload is ~40% smaller in QR-encoded form, which matters for scan reliability at a distance. The custom format also keeps QR verification independent of the user-session JWT secret.

**Why nonce-based replay protection over short TTLs alone?**
A short TTL reduces the window but doesn't close it. Within the TTL, a screenshot of the QR is valid indefinitely for repeated redemptions. The nonce closes that hole — each token can only ever be consumed once.

**Why customer fingerprint is optional?**
Repeat-visit detection is a "nice-to-have" signal, not a correctness requirement. The redemption flow still works without a fingerprint; repeat detection just falls back to zero. This keeps the scanner UX simple (no mandatory customer info capture).

**What's not here (intentionally)**
- No payment integration — this system tracks attribution, not transactions. In production, redemption events would fan out to the POS for actual discount application.
- No fraud detection beyond replay blocking. Staff-side fraud (staff colluding with a creator to fake redemptions) needs separate controls.
- No push notifications to creators when they hit redemption milestones — straightforward to add but orthogonal to the core attribution problem.

## License

MIT
