# Deploying StudEval to Vercel (website + backend + database)

How it works online:

| Part | Where it runs |
|---|---|
| Website (React) | Vercel, built from `dist/` |
| Backend (Express API) | Vercel serverless function: `api/index.js`, which uses `server/src/app.js` |
| Database | **Neon** (free hosted PostgreSQL). SQLite can't be used on Vercel because files there are not kept. |

`vercel.json` sends every `/api/...` request to the backend and every other page to the website.

---

## Step 1: Create the database (Neon)

1. Go to **neon.tech** and sign up (GitHub login is fine).
2. Create a project, e.g. `studeval`. Pick the region closest to the Philippines (Singapore, if offered).
3. Open **Connect** on the dashboard. You need **two** links:
   - **Pooled** link: the host has `-pooler` in it → this is `DATABASE_URL`
   - **Direct** link: turn connection pooling off → same link without `-pooler` → this is `DIRECT_URL`

## Step 2: Set up `.env` on your PC

Copy `.env.example`, rename the copy to `.env`, and fill in:

```
DATABASE_URL="(pooled link)&pgbouncer=true&connect_timeout=15"
DIRECT_URL="(direct link)"
JWT_SECRET=any-long-random-text-like-k8Fq2mZ9vX4tR7pL1sW6
SEED_PASSWORD=password123
SEED_KEY_PASSPHRASE=rso-secret-passphrase
```

Neon links already end in `?sslmode=require`. Add `&pgbouncer=true&connect_timeout=15` only to the end of the **pooled** link.

## Step 3: Create the tables and demo data (from your PC)

In the project folder (the one with `package.json`):

```powershell
npm install
npm run db:push
npm run seed
npm run dev
```

Test at http://localhost:5173. Your PC now uses the **online** Neon database, so everything you add locally also appears on the live site.

## Step 4: Push to GitHub

```powershell
git add -A
git commit -m "Deploy to Vercel with Neon PostgreSQL"
git push
```

Make sure `.env` is **not** in the list when you run `git status`. It's ignored on purpose.

## Step 5: Create the Vercel project

1. On **vercel.com**, click **Add New → Project** and import `senju-jeymz/student_event_evaluation`.
2. Framework: **Vite** (detected automatically). Leave Build Command and Output Directory as they are (`vercel.json` sets them).
3. Open **Environment Variables** and add these (same values as your `.env`):

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | pooled link + `&pgbouncer=true&connect_timeout=15` |
   | `DIRECT_URL` | direct link |
   | `JWT_SECRET` | your long random text |

   `SEED_PASSWORD`, `SEED_KEY_PASSPHRASE` and `PORT` are **not** needed on Vercel. The seed runs from your PC.
4. Click **Deploy**.

## Step 6: Check it

1. Open `https://YOUR-PROJECT.vercel.app/api/health`. You should see:
   ```json
   { "status": "online", "database": "connected", "accounts": 21, "jwtSecretSet": true }
   ```
2. Open `https://YOUR-PROJECT.vercel.app` and log in, e.g. `ssite.president` / `password123`.

---

## If something goes wrong

| You see | Meaning / fix |
|---|---|
| `/api/health` → `"database": "ERROR: ..."` | `DATABASE_URL` is wrong or missing in Vercel. Fix it, then **Deployments → ⋯ → Redeploy**. |
| `"accounts": 0` | Tables exist but there's no data. Run `npm run seed` on your PC (with the Neon links in `.env`). |
| Login says "JWT_SECRET is not set" | Add `JWT_SECRET` in Vercel → Settings → Environment Variables, then redeploy. |
| `/api/health` → 404 | `api/index.js` or `vercel.json` didn't get pushed to GitHub. Check `git status`, push again. |
| First login after a while is slow (a few seconds) | Normal on free plans. The Neon database "sleeps" when unused and wakes up on the first request. |
| `npm run db:push` → "Can't reach database server" | `DIRECT_URL` is wrong, or your Wi-Fi blocks port 5432 (some school networks do). Try mobile data. |
| Changed env variables but nothing changed | Vercel only reads them on deploy, so redeploy. |

## Updating the live site later

Edit → `git add -A` → `git commit -m "..."` → `git push`. Vercel redeploys automatically.
If you changed `prisma/schema.prisma`, also run `npm run db:push` on your PC first.
