# UA Student Organizations Event Evaluation System

React + Vite frontend, Express + Prisma backend, PostgreSQL (Neon) database. Deploys to Vercel: see **[DEPLOY_VERCEL.md](DEPLOY_VERCEL.md)**.

## Run it

```bash
# first: copy .env.example to .env and fill in DATABASE_URL / DIRECT_URL / JWT_SECRET
npm install
npm run db:push
npm run seed
npm run dev        # http://localhost:5173
```

## Who sees what

- **OSA** sees every organization and every event.
- **Organization presidents** are sent straight to their own organization's dashboard. They can't see any other organization.
- **Students** pick their program after logging in. They see the events of their department's organizations plus the UACSC.

## Where to edit things (logo, org names, programs, accounts)

See **[EDITING_GUIDE.md](EDITING_GUIDE.md)**. You can also search the code for `[EDIT:`.
