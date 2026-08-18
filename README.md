# Mini Social — Full-Stack Social Media App

A small but complete social media app: user accounts, profiles, posts, comments,
likes, and a follow system.

- **Frontend:** plain HTML/CSS/JS (no build step, no framework)
- **Backend:** Express.js REST API with JWT auth
- **Database:** lightweight JSON-file store (`data/db.json`) — zero native
  dependencies, so `npm install` finishes in seconds. Swap in real SQL later
  (see "Upgrading the database" below) if you need to scale past a demo.

## Run it (takes ~2 minutes)

```bash
cd social-app
npm install
npm start
```

Then open **http://localhost:3000** in your browser.

That's it — one server serves both the API and the frontend.

## What's included

**Auth**
- `POST /api/auth/register` — create an account
- `POST /api/auth/login` — log in, returns a JWT

**Users / profiles**
- `GET /api/users?q=` — search users
- `GET /api/users/:id` — view a profile (bio, avatar, follower/following/post counts)
- `PUT /api/users/:id` — edit your own bio/avatar
- `GET /api/users/:id/posts` / `/followers` / `/following`
- `POST` / `DELETE /api/users/:id/follow` — follow/unfollow

**Posts**
- `GET /api/posts` — global feed (add `?feed=following` for a personalized feed)
- `POST /api/posts` — create a post (text + optional image URL)
- `DELETE /api/posts/:id` — delete your own post
- `POST` / `DELETE /api/posts/:id/like` — like/unlike

**Comments**
- `GET /api/posts/:id/comments`
- `POST /api/posts/:id/comments`
- `DELETE /api/comments/:id`

**Frontend**
- Login/signup screen
- Global feed + "following" feed toggle
- Post composer (text + optional image URL)
- Like, comment (inline thread), delete your own posts
- Explore/search users panel with follow buttons
- Click any username/avatar to view that user's profile card (bio + stats)

## Project structure

```
social-app/
├── server.js            # Express app entry point
├── db.js                # JSON-file "database" layer
├── data/db.json          # the actual data (auto-created if missing)
├── middleware/auth.js     # JWT verification
├── routes/
│   ├── auth.js            # register/login
│   ├── users.js           # profiles + follow system
│   ├── posts.js           # posts, likes, comments (nested)
│   └── comments.js        # comment deletion
└── public/               # frontend
    ├── index.html
    ├── css/style.css
    └── js/app.js
```

## Notes

- Passwords are hashed with bcrypt; sessions use JWT bearer tokens
  (stored in `localStorage` on the frontend).
- The JSON database persists to `data/db.json` after every write, so your
  data survives server restarts. It is not meant for concurrent production
  traffic — fine for a demo/portfolio project or local development.
- Set a real `JWT_SECRET` environment variable before deploying anywhere
  public (`middleware/auth.js` falls back to a dev secret otherwise).

## Upgrading the database (optional)

If you outgrow the JSON file, the API layer already isolates all data
access inside `db.js` and the route files' `data.users` / `data.posts` /
etc. arrays. Swapping in SQLite (`better-sqlite3`), PostgreSQL, or MongoDB
mainly means rewriting `db.js` and the array `.find()`/`.filter()` calls
in the route files as queries — the routes, auth, and frontend don't need
to change.
