# MINDSET

Persian (RTL, Jalali calendar) web app for Dr. Abdi's therapy practice, with separate spaces for patients and therapists.

## Run it

Needs Node 22.18 or newer. No database to install: development uses an embedded PostgreSQL.

```sh
npm install
npm run build
npm start        # http://localhost:4000
```

`npm run dev` runs the API and the web app with live reload.

An empty development database is filled with fictional people. The sign-in page has one-tap buttons for both roles, or use:

| Role | Mobile | Password |
| --- | --- | --- |
| Patient | 09120000001 | mindset1405 |
| Lead therapist | 09120000100 | mindset1405 |

## What is inside

**Patients:** daily mood, plan and goals, exercises (breathing, guided, written), 12 mini-games including five psychology games, podcasts, music and soundscapes, private journal, appointments, progress charts and reports, notifications.

**Therapists:** overview, patient files, assigned exercises and multi-week programs, private clinical notes, reports, calendar and working hours, podcast publishing. The lead therapist also manages the team.

## Layout

| Path | Role |
| --- | --- |
| `packages/shared` | Dates, Persian digits, slot rules, types, and all exercise, game and audio content |
| `apps/api` | Fastify REST API under `/api/v1`, SQL migrations, reminders, demo data |
| `apps/web` | React app, served by the API once built |

A mobile app can use the same API: sign in with `client: "mobile"` to receive a bearer token instead of a cookie. State-changing requests need an `x-mindset-client` header.

## Production

```sh
export NODE_ENV=production
export DATABASE_URL=postgres://...
export DATA_KEY=$(openssl rand -base64 32)   # generate once, then keep it
npm run build
npm run create-lead -- "Dr. Abdi" 0912xxxxxxx   # prints a temporary password
npm start
```

Serve it over HTTPS, since session cookies are HTTPS-only. Behind a proxy, set `TRUST_PROXY=1` and allow 150 MB request bodies for podcast uploads. Back up the database, `DATA_DIR/media` and `DATA_KEY` (apart from the other two). All settings are in `.env.example`.

## Confidentiality

- A therapist can open a patient's file only while that patient grants access. Patients can withdraw it in settings. Anyone else gets "not found". Access is logged.
- Journal entries stay private unless the patient shares each one.
- Clinical notes are readable only by their author.
- Free text (notes, journals, reports) is encrypted with AES-256-GCM before it is stored. Mood scores, activity and appointments are not, so also encrypt the disk.
- Passwords use scrypt. Accounts lock for 15 minutes after six wrong attempts.

## Known limits

- No SMS provider is connected. Phone numbers are not verified, reminders appear inside the app only, and a forgotten password is reset by the therapist.
- Online sessions open the therapist's own meeting link. There is no built-in video.
- The four sample podcast episodes use synthetic voices (ElevenLabs) and say so in their transcripts.
- Mood signals and game scores are not clinical measures. Exercises, podcast scripts and emergency numbers need review by a clinician before real use.

## Checks

```sh
npm run typecheck
npm test                                  # embedded database
TEST_DATABASE_URL=postgres://... npm test # a real server
```
