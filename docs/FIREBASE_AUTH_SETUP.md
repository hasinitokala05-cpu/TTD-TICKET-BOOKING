# DarshanEase Firebase email authentication

DarshanEase uses Firebase Authentication Email/Password accounts. New accounts are created with a display name and can use the app immediately; email verification is not required. The backend still verifies Firebase ID tokens and creates or retrieves a MongoDB profile from the signed UID, name, and email.

## Firebase Console setup

1. Select the existing Firebase project and register/confirm the DarshanEase **Web app**.
2. In **Authentication → Sign-in method**, enable **Email/Password**.
3. Configure the password-reset template under **Authentication → Templates** if password recovery is enabled. Email verification is not part of signup or login.
4. In **Authentication → Settings → Authorized domains**, add the hostname serving the app. Add `localhost` for local development and use HTTPS in production.
5. Copy the Web app config values `apiKey`, `authDomain`, `projectId`, and `appId`. These browser config values are public project identifiers, not service-account credentials.

## Local server configuration

1. Copy `backend/.env.example` to `backend/.env` if it does not already exist. Preserve the existing Firebase Web app values and set `PORT=4174`.
2. Local development (`NODE_ENV=development`) verifies Firebase ID-token signatures, issuer, audience, and expiry without requiring Google credentials. Production enables token-revocation checks and must use Google Application Default Credentials or `GOOGLE_APPLICATION_CREDENTIALS` pointing to a service-account JSON file stored **outside the repository**. Never put service-account JSON or its private key in frontend code, `.env.example`, or source control.
3. Install backend dependencies from `backend` with `npm install`, then install the React frontend dependencies with `npm --prefix ../frontend install`.
4. From `backend`, run `npm run start:catalog`. This builds the React JSX frontend and starts the app server.
5. Open `http://localhost:4174`. The web origin must match a Firebase authorized domain.

For frontend development with Vite, start the backend with `npm run dev:catalog` from `backend`, then run `npm run dev` from `frontend` and open the local Vite URL. Vite proxies `/api` requests to the backend.

The browser continues to fetch Web app config from `/api/firebase-config`; missing config returns an error rather than simulating authentication. Sign-in and account creation are handled by Firebase; submitting either while another Firebase session is active first signs out that session so failed credentials cannot retain the previous account. The backend verifies the Firebase ID-token signature in all environments and checks token revocation in production. Successful password sign-in opens the dashboard without an email-verification step; booking ownership remains tied to the Firebase UID. Firebase profile synchronization and DarshanEase bookings are stored in MongoDB. Configure `MONGODB_URI` in `backend/.env`; local MongoDB should use the replica set provided by the project Compose file.

## Verify the flows

- Register with a name, email, and password. Signup should create the Firebase account and open the dashboard immediately.
- Sign out, then log in using the new credentials.
- Use **Forgot password?** and confirm the reset email arrives.
- Reload to verify the persistent session, then sign out.
- Confirm that an unauthenticated `POST /api/bookings` returns `401`, and that a signed-in account can call `/api/profile` and reserve a DarshanEase slot.

Password-reset email delivery and token-protected requests require the configured Firebase project. Firebase Console test accounts may be used for development only when explicitly configured there; do not add fixed credentials or auth bypasses to the app.
