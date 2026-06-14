# PlaylistForge

Manage YouTube playlists from a single interface. Browse any public playlist, select videos, and add them to your own playlists — all without touching the YouTube UI.

## Features

- Browse any public YouTube playlist by URL
- Google OAuth2 login to act on your account
- Select videos from a source playlist and add them to your own
- Create, edit, and delete playlists
- Multi-account support — link and switch between Google accounts
- Quota indicator showing daily API usage (10,000 unit limit)

## Stack

| Layer | Choice |
|---|---|
| Backend | FastAPI (Python 3.13) |
| Frontend | React + Vite + Zustand + Tailwind CSS |
| Auth | Google OAuth2 — Authorization Code Flow, tokens never exposed to browser |
| Session store | Upstash Redis — token storage, session IDs, quota cache |
| Supabase | Supabase PGSQL DB — storage |
| HTTP client | httpx (async) |
| YouTube API | YouTube Data API v3 |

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
| `/api/auth/callback` | GET | Exchange code, set session cookie |
| `/api/auth/logout` | POST | Delete session |
| `/api/auth/me` | GET | Current user info |

### YouTube

| Endpoint | Method | Description |
|---|---|---|
| `/api/youtube/playlist` | GET | Fetch playlist items by `?playlist_id=` |
| `/api/youtube/playlists` | GET | List user's playlists |
| `/api/youtube/playlists` | POST | Create a playlist |
| `/api/youtube/playlists/{id}/videos` | POST | Add video to playlist |
| `/api/youtube/quota` | GET | Current quota usage |

## Quota

YouTube Data API v3 gives 10,000 units/day per Google Cloud project.

| Operation | Cost |
|---|---|
| Read playlist items | 1 unit/page |
| List playlists | 1 unit |
| Create playlist | 50 units |
| Add/remove/reorder video | 50 units |

Reads are cached in Redis (5 min TTL). The UI shows a quota indicator and blocks writes above 9,800 units.
