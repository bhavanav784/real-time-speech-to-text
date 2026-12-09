# SpeechFlow – Backend (PR 2)

Node.js + Express API foundation. It has **no database and no speech recognition yet**:
those arrive in later PRs. Transcription and settings-update routes exist but reply
`501 Not Implemented` until then.

## Requirements
- Node.js 18.11 or newer (`node -v`)

## Setup
```bash
cd backend
npm install
cp .env.example .env      # Windows (cmd): copy .env.example .env
```

## Run
```bash
npm run dev     # auto-restarts when you edit files
npm start       # plain start (use this in production)
```
The API listens on `http://localhost:4000` by default.

## Environment variables (`.env`)
| Variable      | Default                 | Purpose                                              |
|---------------|-------------------------|------------------------------------------------------|
| `PORT`        | `4000`                  | Port the API listens on                              |
| `NODE_ENV`    | `development`           | `production` hides error details                     |
| `CORS_ORIGIN` | `http://localhost:5173` | Frontend URL(s) allowed to call the API, comma-separated |

## Endpoints
| Method | URL                       | Status now                              |
|--------|---------------------------|-----------------------------------------|
| GET    | `/api/health`             | Works                                   |
| GET    | `/api/settings`           | Works (returns default settings)        |
| PUT    | `/api/settings`           | 501 – needs database                    |
| GET    | `/api/transcriptions`     | 501 – needs database                    |
| GET    | `/api/transcriptions/:id` | 501 – needs database                    |
| POST   | `/api/transcriptions`     | 501 – needs database                    |
| PUT    | `/api/transcriptions/:id` | 501 – needs database                    |
| DELETE | `/api/transcriptions/:id` | 501 – needs database                    |

Errors always return JSON: `{ "error": { "status": 404, "message": "..." } }`.

## Try it
```bash
curl http://localhost:4000/api/health
curl http://localhost:4000/api/settings
curl http://localhost:4000/api/transcriptions     # 501 for now
```

## Folder structure
```
backend/
├── .env.example
├── package.json
└── src/
    ├── server.js          # starts the server
    ├── app.js             # builds the Express app (CORS, JSON, routes, errors)
    ├── config/            # env.js (env vars), cors.js (CORS rules)
    ├── routes/            # URL -> controller mapping
    ├── controllers/       # request handling logic
    ├── middleware/        # notFound.js, errorHandler.js
    └── utils/             # httpError.js (throw errors with a status code)
```

## Adding a new feature
1. Add functions in `controllers/`.
2. Map URLs to them in `routes/<name>.routes.js`.
3. Mount the router in `routes/index.js`.

## Connecting the frontend
The frontend (`http://localhost:5173`) is already allowed by CORS. When it starts
calling the API (a later PR), use `http://localhost:4000/api/...`.
