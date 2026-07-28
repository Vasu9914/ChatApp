# ChatApp

A full-stack real-time chat application. It includes authentication, Google sign-in, one-to-one messaging, image uploads, friend requests, blocking, profiles, password reset by OTP, and online-status updates.

The frontend is built with React and Vite. The backend uses Express, MongoDB, Socket.IO, Cloudinary, and Nodemailer.

## Requirements

- Node.js 20 or later
- MongoDB (local installation or MongoDB Atlas connection string)
- A Cloudinary account for profile and chat-image uploads
- A Gmail account with an app password for OTP emails
- A Google OAuth web client ID for Google sign-in

## Quick start

1. Clone the project and open its folder.

   ```bash
   git clone <your-repository-url>
   cd ChatApp
   ```

2. Install dependencies for both applications.

   ```bash
   cd backend
   npm install
   cd ../frontend
   npm install
   ```

3. Create the environment files from the included templates.

   ```bash
   # Run from the project root
   copy backend\.env.example backend\.env
   copy frontend\.env.example frontend\.env
   ```

   On macOS or Linux, use `cp` instead of `copy`.

4. Edit both `.env` files and replace every placeholder with your own credentials. See [Environment variables](#environment-variables) below.

5. Start the backend in one terminal.

   ```bash
   cd backend
   npm run server
   ```

6. Start the frontend in a second terminal.

   ```bash
   cd frontend
   npm run dev
   ```

7. Open the local URL printed by Vite (normally `http://localhost:5173`). The API runs at `http://localhost:5000` by default.

## Environment variables

Copy—not rename—the example files so that the examples remain available for other contributors. Real `.env` files are ignored by Git and must never be committed.

### Backend: `backend/.env`

| Variable | Purpose |
| --- | --- |
| `PORT` | API and Socket.IO port. Defaults to `5000`. |
| `MONGODB_URI` | MongoDB connection string. |
| `JWT_SECRET` | Long, random secret used to sign login and password-reset tokens. |
| `CLOUDINARY_NAME` | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | Cloudinary API key. |
| `CLOUDINARY_SECRET_KEY` | Cloudinary API secret. |
| `EMAIL_USERNAME` | Gmail address used to send OTP messages. `EMAIL_USER` is also supported. |
| `EMAIL_PASSWORD` | Gmail app password. `EMAIL_PASS` is also supported. |

For Gmail, enable two-step verification and create an [app password](https://support.google.com/accounts/answer/185833). Do not use your normal Gmail password.

### Frontend: `frontend/.env`

| Variable | Purpose |
| --- | --- |
| `VITE_BACKEND_URL` | URL of the backend API and Socket.IO server, such as `http://localhost:5000`. |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth web client ID used by the sign-in button. |

Vite exposes variables prefixed with `VITE_` to the browser. Never put server secrets in the frontend `.env` file.

## Run with Docker

The included Compose file starts both development containers.

```bash
docker compose up --build
```

Before starting it, create and configure `backend/.env` and `frontend/.env` as described above. The Compose configuration mounts the source folders, so file changes are reflected in the development containers.

## Useful commands

| Location | Command | Description |
| --- | --- | --- |
| `backend` | `npm run server` | Start the backend with Nodemon. |
| `backend` | `npm start` | Start the backend with Node. |
| `frontend` | `npm run dev` | Start the Vite development server. |
| `frontend` | `npm run build` | Build the production frontend. |
| `frontend` | `npm run lint` | Run ESLint. |

## API overview

The backend exposes these API groups under `/api`:

- `/auth` — signup and login
- `/otp` — forgot-password, OTP verification, and reset-password flow
- `/users` — current user profile, profile updates, and user list
- `/friends` — friend requests and friend management
- `/messages` — sending, reading, editing, deleting, and clearing messages
- `/block` — block and unblock users
- `/status` — online status checks

For detailed request examples, import `ChatApp_Backend.postman_collection.json` into Postman.

## Troubleshooting

- **MongoDB connection fails:** confirm `MONGODB_URI` is valid and your Atlas network access rules allow your IP address.
- **OTP email does not arrive:** verify `EMAIL_USERNAME` and use a Gmail app password for `EMAIL_PASSWORD`.
- **Images do not upload:** check all three Cloudinary variables.
- **Google sign-in fails:** ensure `VITE_GOOGLE_CLIENT_ID` is a Web application client and add `http://localhost:5173` to its authorized JavaScript origins.
- **Frontend cannot reach the API:** ensure the backend is running and `VITE_BACKEND_URL` exactly matches its URL. Restart Vite after changing `.env`.

## Security notes

Keep `.env` files private. If a credential is exposed, revoke or rotate it immediately. For a production deployment, restrict the backend CORS origin instead of allowing every origin.
