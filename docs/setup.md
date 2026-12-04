# Setup and hosting

## Scope (v1)
- Web game (plain HTML/JS, see [architecture.md](architecture.md)) that runs in any browser, desktop and mobile. A later switch to React is an open question in the [roadmap](roadmap.md#tech-stack).
- English only.
- Later, maybe: iOS/Android app, more languages, Swiss-specific questions and cards.

## Phase 1: test with friends (decided 2026-12-04)
- Use **Firebase** for the test with friends, before moving to Infomaniak and an own domain.
- Firestore in region `europe-west6` (Zurich), anonymous auth (no login), to collect answers.
- Hosting for the test, e.g. GitHub Pages or Firebase Hosting (still open).
- Later: move to Infomaniak and an own domain (see below).

## Hosting & domain (later)
- **Provider:** Infomaniak (Swiss company, Swiss data centres).
- **Plan:** Web Hosting (approx. CHF 11/month), which includes PHP, MariaDB, SSH, free SSL and up to 20 sites. The free Starter plan is not enough because it has no PHP and no database.
- **Domain:** buy a new one (e.g. `myworldview.com` or `my-world-view.com`, approx. CHF 10–15/year) and attach it to the same hosting.
- **Deploy:** run `python3 game/build_data.py`, then upload the `game/` folder via SFTP (no build step needed). This can be automated later with git and a GitHub Action.

## Database: options
| Option | Data location | Company | Effort | Cost |
|---|---|---|---|---|
| **A. Infomaniak MariaDB + small PHP API** (recommended) | CH | CH | low–medium | included |
| B. Firebase, Firestore region `europe-west6` (Zurich) | CH (Auth: Google, global) | US | low | free tier |
| C. Supabase, region Zurich | CH | US | low | free tier |
| D. Self-hosted Supabase/PocketBase on Infomaniak Cloud | CH | CH | high | from approx. CHF 10/month |

Firebase cannot be made fully Swiss: the data can be stored in Zurich, but Google remains the operator, and Auth is not region-bound.

## Identifying players
- **v1: random browser ID** (UUID in `localStorage`). This is simple, requires no login and stores no personal data. The downside is that each device or browser counts as a separate player.
- **IP address: not recommended.** IPs change or are shared by many people, and they count as personal data.
- **Demographics do not require a login:** optional questions (age group, country, etc.) can be stored together with the browser ID.

## Login (later, optional)
Needed with option A:
- a `users` table in MariaDB
- PHP endpoints: register, login, logout, session (cookie)
- passwords hashed with `password_hash()`, HTTPS (included)
- email delivery for verification and password reset (Infomaniak mail is included)

An alternative is a **magic link** login (email only, no password), which is simpler and more secure.

Effort: roughly 1–3 days if done properly. You are responsible for its security.

## Data protection (Swiss FADP / GDPR)
- A short privacy policy is required in every case (browser storage, what is collected, purpose, where it is stored).
- **Caution:** philosophical, political and religious views count as **sensitive personal data**. As long as they are only linked to an anonymous browser ID, the risk is low. Once a login with email or demographics makes players identifiable, **explicit consent** is required.
- Data minimisation: collect only what is actually analysed.

## Next steps
1. Choose and buy a domain.
2. Book Infomaniak Web Hosting and attach the domain.
3. ~~Build the game~~ (done: plain HTML/JS in `game/`).
4. Write a PHP endpoint `save.php` and a MariaDB table (browser ID, timestamp, game data).
5. Publish a privacy policy and go live.
6. Later: login, demographics, more languages, apps.
