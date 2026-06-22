# Relay

Relay is a MERN app for private, one-to-one messaging. The React inbox shows online presence, recent conversations, unread indicators while the inbox is open, and searchable contacts. Express and MongoDB store accounts and conversation history, while Socket.IO delivers updates to signed-in users.

## Run locally

Use Node.js 22.12 or later and a running MongoDB server. The sample configuration uses MongoDB on `127.0.0.1:27017`. A MongoDB Atlas connection string also works.

1. Copy `backend/.env.example` to `backend/.env`. Set `MONGODB_URL` and generate a session secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Set `JWT_SECRET` to the generated value.
2. In `backend`, run `npm ci` and then `npm run dev`.
3. In a second terminal, run `npm ci` and `npm run dev` in `frontend`.
4. Open the URL printed by Vite. Create two accounts in separate browser profiles or windows with independent cookies, then open a conversation from each account.

Vite forwards `/api` and `/socket.io` to port `5000`. If the backend uses another port, set `CHAT_API_TARGET` to its URL before starting Vite.

Set the three Cloudinary variables in `backend/.env` to enable image messages and profile pictures. Image uploads accept JPEG, PNG, WebP, and GIF files up to 5 MB. Image URLs are hosted by Cloudinary and viewable by anyone who has the URL. For chats that require private media storage, leave image uploads disabled.

## Production build

Run `npm run build` in `frontend`. Set `NODE_ENV=production` in the backend environment and run `npm start` in `backend`. Express serves the compiled frontend and the API on the same origin. Serve the app over HTTPS so that browsers accept the secure session cookie. Set `APP_ORIGIN` to the exact public origin, without a trailing slash, and forward WebSocket upgrades through the reverse proxy.

Run `npm run lint` and `npm run build` in `frontend` to check the code and build. `GET /api/health` confirms the backend is serving requests.
