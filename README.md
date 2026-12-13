# PlaylistForge

![PlaylistForge sign-in page](docs/PlaylistForge.png)

Manage YouTube playlists from a single interface. Browse any public playlist, select videos, then copy or move them into your own playlists, add new videos by link, or remove the ones you don't want — all without touching the YouTube UI.

## Features

- Browse any public YouTube playlist by URL
- Google OAuth2 login to act on your account
- Videos are listed in ascending order by title
- Hover a video to see its full title, channel and duration; every thumbnail shows a duration badge (or LIVE)
- Search the open playlist by title or channel (press `/`); select all matches in one click
- Copy selected videos into one of your playlists, or into a new one
- Move instead of copy: tick "Remove from … after adding" to also take the videos out of the source playlist
- On playlists you own: add videos by pasting links or IDs, and delete videos one at a time (trash icon on hover) or in bulk from the selection
- Every removal goes through a confirmation dialog that lists the videos and the quota cost
- Copies, moves and deletes run as background jobs: keep browsing while a progress card shows each one
- Notifications (bell in the navbar) report every job, with the failed videos and why; they are saved in the browser and survive a reload
- Playlists you don't own are read-only: editing controls are hidden
- Videos already in the target playlist are skipped, not added twice
- Quota indicator showing daily API usage (10,000 unit limit)

## System architecture

![PlaylistForge system architecture](docs/system-architecture.svg)

| Part | Runs on | Talks to |
|---|---|---|
| UI (React SPA) | Netlify static hosting + CDN, built from `ui/` with `npm run build` | The API on Render over HTTPS, cross-origin, with `Authorization: Bearer <session id>` |
| API (FastAPI) | Render web service (uvicorn, Python 3.13) | Google OAuth and the YouTube Data API, Upstash Redis, Supabase Postgres |
| Sessions, tokens, cache, quota | Upstash serverless Redis | Reached by the API through Upstash's REST API over HTTPS |
| Users and access history | Supabase managed Postgres | Reached by the API with psycopg2 over TLS (`sslmode=require`), one connection per request |
| Sign-in and YouTube data | Google Cloud (OAuth 2.0, YouTube Data API v3) | Consent screen in the user's browser; everything else from the API |

- **Configuration.** The UI only needs `VITE_API_BASE_URL` (the Render URL) at build time; Netlify rewrites every path to `index.html` so client-side routes work. All secrets (Google client secret, Redis token, database password) live in Render's environment.
- **Trust boundary.** Google tokens are stored server-side in Redis against a session id. The browser only ever holds that session id, and CORS (`ALLOWED_ORIGINS`) limits which sites can call the API.
- **Cold starts.** On Render's free tier an idle service sleeps. When Render sets `RENDER_EXTERNAL_URL`, the API pings itself every 14 minutes to stay awake.
- **Shared quota.** The 10,000 units/day YouTube quota belongs to the Google Cloud project, so every user of a deployment shares it.

## Application architecture

![PlaylistForge application architecture](docs/architecture.svg)

- **Browser (React SPA on Netlify).** The UI only ever holds a PlaylistForge session ID. It keeps it in `localStorage` and sends it as `Authorization: Bearer <session id>` on every request. Google tokens never reach the browser.
- **Backend (FastAPI on Render).** The auth router runs the Google OAuth 2.0 authorization code flow with PKCE. The YouTube router reads and edits playlists, using `TokenManager` to load (and refresh) the user's Google tokens and `QuotaGuard` to count API units before each YouTube call. Playlist items come back with their `playlist_item_id` (YouTube deletes by this, not by video ID) and `duration_seconds`.
- **Upstash Redis.** Holds sessions and Google tokens (7 days), short-lived OAuth state, cached YouTube responses, and the daily quota counter.
- **Supabase Postgres.** Stores users, playlists and which playlists each user opened, which powers the "recently accessed" list.
- **Google.** OAuth 2.0 for sign-in and the YouTube Data API v3 for reading and writing playlists.

### Sign-in flow

1. The UI calls `/api/auth/login`. The backend saves a random `state` and a PKCE verifier in Redis and returns the Google consent URL.
2. The user approves access on Google's consent screen.
3. Google redirects to `/api/auth/callback` with a code. The backend checks `state`, exchanges the code for tokens and stores them in a new Redis session.
4. The backend redirects to the UI at `/#token=<session id>`. The UI saves the session ID and removes it from the address bar.

### Copying or moving videos to a playlist

1. Pick a source playlist. Its videos load with their durations and are sorted by title, A to Z.
2. Select videos and open the editor.
3. For a new playlist, the backend creates it (50 units).
4. For an existing playlist, the UI fetches the playlist's video IDs once before adding anything. The source playlist is not offered as a target.
5. Each selected video already in the playlist is skipped. The rest are added one by one (50 units each).
6. **Move only** (the checkbox appears when you own the source playlist): after a confirmation, every selected video that is now in the target is removed from the source (50 units each). Videos that failed to add stay in the source.

This runs as a background job (see below), so the editor returns to the dashboard straight away.

### Editing a playlist you own

A playlist counts as yours when it is in your playlist list (including your Likes and Uploads). For those, the dashboard shows:

- **Add videos** — paste one or more YouTube links (`watch?v=`, `youtu.be/`, `shorts/`, `embed/`) or 11-character IDs. Duplicates and videos already in the playlist are skipped, then the list reloads.
- **Delete** — the trash icon on a card removes that entry; **Delete N** removes every selected video (all copies if a video appears more than once). Both open a confirmation dialog first, then run as a background job; cards waiting to be removed are dimmed.

### Signing out

Signing out removes everything PlaylistForge kept about you, so the next sign-in starts fresh:

- **Postgres:** your user row, your "recently accessed" history, and every stored playlist that no other user has opened (shared ones stay, since they back other users' history).
- **Redis:** your session, your playlist list, your access history, and the cached items and details of every playlist you opened or own.
- **Browser:** saved notifications and the session id.

Each step is best-effort: if one fails it is logged, and you are still signed out. If a background job is running, you are asked first, since signing out stops it.

### Background jobs and notifications

Copies, moves and deletes are queued in the browser and run one at a time, so they never race for quota or edit the same playlist at once. A card in the bottom-right corner shows each job's phase and progress, and you can keep browsing or queue more work.

- **Failures don't stop a job.** Each failed video is recorded with the reason (for example "Not found: the video may be deleted or private") and the job moves on. It stops early only when every later call would fail too: the network is down, the session expired, the server errors (often the daily quota), or three videos fail in a row.
- **Every job ends in a notification**: success, a warning listing the failed videos, or an error with how many were not attempted. A toast shows it for a few seconds; the bell keeps the last 50 in `localStorage`, with unread counts.
- **Jobs live in the tab.** The page asks before closing while a job runs. If it closes anyway, the next visit shows an "Interrupted" notification with how far the job got.

## Stack

| Layer | Choice |
|---|---|
| Backend | FastAPI (Python 3.13) |
| Frontend | React + Vite + Zustand + Tailwind CSS v4 (theme tokens in `ui/src/index.css`) |
| Auth | Google OAuth2 — Authorization Code Flow, tokens never exposed to browser |
| Session store | Upstash Redis — sessions, Google tokens, response cache, quota counter |
| Database | Supabase Postgres (SQLAlchemy) — users and recently accessed playlists |
| HTTP clients | httpx (async) for OAuth, google-api-python-client for YouTube |
| YouTube API | YouTube Data API v3 |
| Hosting | Netlify (UI), Render (API) |

## Local Setup

### Prerequisites

- Python 3.13+ and Node.js 20+
- Google Cloud project with YouTube Data API v3 enabled
- OAuth2 credentials (Web Application type)

### Google Cloud Console

1. Go to [console.cloud.google.com](https://console.cloud.google.com) → New Project
2. Enable **APIs & Services** → YouTube Data API v3
3. **Credentials** → Create Credentials → OAuth Client ID → Web Application
4. Add authorized redirect URI: `http://localhost:8000/api/auth/callback`
5. Download credentials, note `client_id` and `client_secret`

### Backend

```bash
cd backend
uv venv && source .venv/bin/activate
uv sync
```

Create `backend/.env`:

```env
CLIENT_ID=your-google-client-id
CLIENT_SECRET=your-google-client-secret
REDIRECT_URI=http://localhost:8000/api/auth/callback
UPSTASH_REDIS_REST_URL=upstash-url
UPSTASH_REDIS_REST_TOKEN=upstash-token
SESSION_SECRET=your-random-32-byte-hex
ALLOWED_ORIGINS=["http://localhost:5173"]

SUPABASE_USER=user
SUPABASE_PASSWORD=password
SUPABASE_HOST=host
SUPABASE_PORT=5432
SUPABASE_DB=database
```

```bash
python run.py
# API runs at http://localhost:8000
```

### Frontend

```bash
cd ui
npm install
npm run dev
# UI runs at http://localhost:5173
```

## API Endpoints

### Auth

| Endpoint | Method | Description |
|---|---|---|
| `/api/auth/login` | GET | Start Google OAuth flow |
| `/api/auth/callback` | GET | Exchange code, create session, redirect to UI with session ID |
| `/api/auth/logout` | POST | Delete the session and forget the user: their stored playlists and access history in Postgres, and their cached data in Redis |
| `/api/auth/me` | GET | Current user info |

### YouTube

| Endpoint | Method | Description |
|---|---|---|
| `/api/youtube/playlist` | GET | Fetch playlist items by `?playlist_id=`, with `playlist_item_id` and `duration_seconds` |
| `/api/youtube/playlists` | GET | List user's playlists |
| `/api/youtube/playlists/{id}` | GET | Playlist metadata |
| `/api/youtube/playlists/accessed` | GET | Playlists the user recently opened |
| `/api/youtube/playlists` | POST | Create a playlist |
| `/api/youtube/playlists/{id}/videos` | POST | Add video to playlist |
| `/api/youtube/playlists/{id}/items/{playlist_item_id}` | DELETE | Remove one entry from a playlist (204) |
| `/api/youtube/quota` | GET | Current quota usage |

Every endpoint except `/api/auth/login`, `/api/auth/callback`, `/api/youtube/quota` and `/api/health` needs `Authorization: Bearer <session id>`. `/api/health` returns `{"status": "ok"}`.

## Quota

YouTube Data API v3 gives 10,000 units/day per Google Cloud project.

| Operation | Cost |
|---|---|
| Read playlist items | 1 unit/page |
| Video durations (`videos.list`) | 1 unit per 50 videos |
| List playlists | 1 unit |
| Create playlist | 50 units |
| Add video | 50 units |
| Remove video | 50 units |

A move costs up to 100 units per video (add + remove). The confirmation dialogs show the cost before anything runs.

Reads are cached in Redis: playlist items, with durations, for 30 min (cleared when a video is added or removed), playlist metadata for 60 min and your playlists for 5 min (both also cleared when a video is removed, since item counts change), and the recently accessed list for 2 min. The backend counts units in Redis and refuses YouTube calls once the day's total would pass 10,000. The UI shows current usage in the navbar.