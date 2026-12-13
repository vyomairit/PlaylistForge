# PlaylistForge

Manage YouTube playlists from a single interface. Browse any public playlist, select videos, and add them to your own playlists — all without touching the YouTube UI.

## Features

- Browse any public YouTube playlist by URL
- Google OAuth2 login to act on your account
- Videos are listed in ascending order by title
- Select videos from a source playlist and add them to your own
- Videos already in the target playlist are skipped, not added twice
- Create, edit, and delete playlists
- Multi-account support — link and switch between Google accounts
- Quota indicator showing daily API usage (10,000 unit limit)

## Architecture

![PlaylistForge architecture](docs/architecture.svg)

- **Browser (React SPA on Netlify).** The UI only ever holds a PlaylistForge session ID. It keeps it in `localStorage` and sends it as `Authorization: Bearer <session id>` on every request. Google tokens never reach the browser.
- **Backend (FastAPI on Render).** The auth router runs the Google OAuth 2.0 authorization code flow with PKCE. The YouTube router serves playlist data, using `TokenManager` to load (and refresh) the user's Google tokens and `QuotaGuard` to count API units before each YouTube call.
- **Upstash Redis.** Holds sessions and Google tokens (7 days), short-lived OAuth state, cached YouTube responses, and the daily quota counter.
- **Supabase Postgres.** Stores users, playlists and which playlists each user opened, which powers the "recently accessed" list.
- **Google.** OAuth 2.0 for sign-in and the YouTube Data API v3 for reading and writing playlists.

### Sign-in flow

1. The UI calls `/api/auth/login`. The backend saves a random `state` and a PKCE verifier in Redis and returns the Google consent URL.
2. The user approves access on Google's consent screen.
3. Google redirects to `/api/auth/callback` with a code. The backend checks `state`, exchanges the code for tokens and stores them in a new Redis session.
4. The backend redirects to the UI at `/#token=<session id>`. The UI saves the session ID and removes it from the address bar.

### Adding videos to a playlist

1. Pick a source playlist. Its videos load and are sorted by title, A to Z.
2. Select videos and open the editor.
3. For a new playlist, the backend creates it (50 units).
4. For an existing playlist, the UI fetches the playlist's video IDs once before adding anything.
5. Each selected video already in the playlist is skipped. The rest are added one by one (50 units each).

## Stack

| Layer | Choice |
|---|---|
| Backend | FastAPI (Python 3.13) |
| Frontend | React + Vite + Zustand + Tailwind CSS |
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
| `/api/auth/logout` | POST | Delete session |
| `/api/auth/me` | GET | Current user info |

### YouTube

| Endpoint | Method | Description |
|---|---|---|
| `/api/youtube/playlist` | GET | Fetch playlist items by `?playlist_id=` |
| `/api/youtube/playlists` | GET | List user's playlists |
| `/api/youtube/playlists/{id}` | GET | Playlist metadata |
| `/api/youtube/playlists/accessed` | GET | Playlists the user recently opened |
| `/api/youtube/playlists` | POST | Create a playlist |
| `/api/youtube/playlists/{id}/videos` | POST | Add video to playlist |
| `/api/youtube/quota` | GET | Current quota usage |

Every endpoint except `/api/auth/login`, `/api/auth/callback`, `/api/youtube/quota` and `/api/health` needs `Authorization: Bearer <session id>`. `/api/health` returns `{"status": "ok"}`.

## Quota

YouTube Data API v3 gives 10,000 units/day per Google Cloud project.

| Operation | Cost |
|---|---|
| Read playlist items | 1 unit/page |
| List playlists | 1 unit |
| Create playlist | 50 units |
| Add/remove/reorder video | 50 units |

Reads are cached in Redis: playlist items for 30 min (cleared when a video is added), playlist metadata for 60 min, your playlists for 5 min and the recently accessed list for 2 min. The backend counts units in Redis and refuses YouTube calls once the day's total would pass 10,000. The UI shows current usage in the navbar.
