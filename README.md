# ServoLend

[Web app](https://servolend-ai.vercel.app) · [Deployment workflow](https://github.com/chahatkesh/servolend-hacktu/actions/workflows/production.yml) · [Flutter checks](https://github.com/chahatkesh/servolend-hacktu/actions/workflows/mobile.yml)

ServoLend is a lending prototype. Borrowers can sign in with Google, maintain a profile, submit loan details, check an estimated eligibility score and upload documents. A separate administrator area supports application and document review. **This is not a credit decision system.** The [training notes](research/README.md) describe limitations of the original model.

![ServoLend project cover](https://github.com/user-attachments/assets/27be34cb-fc0f-4a1a-8371-9d495ab0f74f)

## Repository layout

- `apps/web` — Next.js App Router. `src/app` contains page layouts and TypeScript route handlers, `src/server` contains database, session, validation, document and inference code, and `src/views` and `src/components` contain the React UI.
- `apps/ml` — Private FastAPI service with the original XGBoost classifier and scaler in `artifacts`. `/api/ml/predict` scores a loan. `/api/ml/analyse` adds a calculated summary of income, interest and loan size. It does not call a generative AI provider.
- `apps/mobile` — [Standalone Flutter client](apps/mobile/README.md). It calls the public Next.js API. It is not part of the JavaScript workspace or the Vercel upload.
- `research` — Historical notebook and CSV. Not needed in production.

## Run locally

Use Node.js 24, pnpm 10.34.10, Python 3.12 and a development MongoDB database. On macOS install OpenMP (`brew install libomp`) for XGBoost. Flutter is only needed for mobile development.

From the repository root:

```sh
pnpm install --frozen-lockfile
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r apps/ml/requirements-dev.txt
```

Create `apps/web/.env.local` with the following settings:

```dotenv
CLIENT_URL=http://localhost:3000
GOOGLE_CLIENT_ID=your-web-client-id.apps.googleusercontent.com
MONGODB_URI=mongodb://127.0.0.1:27017/servolend
JWT_SECRET=replace-with-a-random-secret
ML_URL=http://127.0.0.1:8000/
ML_SERVICE_TOKEN=replace-with-a-different-random-secret
```

In `apps/ml/.env.local`, set only `ML_SERVICE_TOKEN` to the **same** value as in `apps/web/.env.local`. Generate the two independent secrets with `openssl rand -hex 32`. Do not commit local env files. Register `http://localhost:3000` in the Google OAuth client's authorized JavaScript origins. The web app uses the same public client ID for the Google button and server-side ID-token validation.

```sh
pnpm dev         # Next.js on localhost:3000 and FastAPI on 127.0.0.1:8000
pnpm test        # Node API tests and Python inference tests
pnpm typecheck   # Next route types and TypeScript
pnpm build       # Production Next.js build
```

With both apps running, check routes and dependency readiness:

```sh
SMOKE_ORIGIN=http://localhost:3000 node .github/smoke.mjs
```

## Authentication and storage

Both web and Flutter use `/api/auth/google`, `/api/auth/status` and `/api/auth/logout`, with a seven-day, host-only HTTP-only session cookie. `/api/user/*` routes verify sessions and fetch current permissions from MongoDB. Admin access requires an existing Google account with the `ADMIN` role on its MongoDB `users` record. There is no demo password. New users receive the `USER` role.

Documents are uploaded in 4 MiB chunks up to 10 MiB per file, with metadata on `users` and owner-scoped bytes in `documentfiles`. Incomplete uploads expire. Old disk-only documents are not recoverable from database metadata; if no backup exists they must be uploaded again.

## Production

The repository root is one [Vercel Services](https://vercel.com/docs/services) project. `vercel.json` routes public requests to Next.js and injects the private `ML_URL` binding into the web service. No public ML endpoint, separate ML domain, AI Gateway credit or Gemini key is required. The public clients call `/api/user/predict` and `/api/user/analyse` with their existing login. `/health` checks liveness; `/api/ready` checks MongoDB and the private model.

1. Configure production `CLIENT_URL`, `GOOGLE_CLIENT_ID`, `MONGODB_URI`, `JWT_SECRET` and `ML_SERVICE_TOKEN` in Vercel. Store the last three as sensitive values. Do not override `ML_URL` in Vercel. Register the production origin with Google. Leave root-level build, install and output overrides unset.
2. In GitHub's `vercel-production` environment, set variables `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` and secret `VERCEL_TOKEN`. Restrict this environment to `main`. Use GitHub Actions as the only deploy trigger.
3. The production workflow checks the lockfile, types, tests and web build. Successful pushes to `main` deploy both services and verify the live commit and routes. Run the workflow manually on `main` to redeploy. Use `vercel promote <known-good-deployment-url>` to roll back both services together.
4. Mobile changes have separate Flutter CI. Rebuild and distribute the Flutter app to update installed clients; native binaries are not deployed by Vercel.

## Team Rio

- Frontend: [Harshvardhan Agarwal](https://github.com/Harshvardhan-91), [Chahat Kesharwani](https://github.com/chahatkesh)
- Backend: [Chahat Kesharwani](https://github.com/chahatkesh)
- Machine learning: [Ratinderdeep Singh](https://github.com/iamratinder)
- Mobile: [Jagjit Singh](https://github.com/jagjit0306)
- Presentation: [Saksham Gupta](https://github.com/saksham640)

Contact: ckesharwani4@gmail.com
