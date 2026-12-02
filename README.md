# Kollector Frontend

## Run locally

```sh
npm install
npm run dev
```

Vite proxies `/api` requests to the configured backend in `vite.config.js`.

## Configure Google sign-in

The frontend sends the Google ID token to `POST /auth/google`. Set `VITE_GOOGLE_CLIENT_ID` in the local `.env` file to a Google OAuth 2.0 **Web application** client ID:

```env
VITE_GOOGLE_CLIENT_ID=your-real-client-id.apps.googleusercontent.com
```

In Google Cloud Console, add the app's local and deployed URLs to **Authorized JavaScript origins**. For local Vite development, add the origin shown in the terminal, such as `http://localhost:5173` or `http://localhost:5174`. Restart Vite after changing `.env`.

The backend must also have Google authentication configured. The frontend cannot create a valid client ID or ID token without Google OAuth configuration.

## Other commands

```sh
npm run build
npm run lint
```