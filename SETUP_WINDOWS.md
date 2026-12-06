# Setup (Windows) — get the system and student sign-up working

## A. One-time computer setup
1. Install **Node.js LTS** from nodejs.org (keep "Add to PATH" ticked). Close and reopen VS Code / the terminal.
2. If PowerShell says "running scripts is disabled", run once:

       Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned

   (If blocked on a school PC: use Command Prompt instead, or type `npm.cmd` instead of `npm`.)
3. Check:  `node -v`  and  `npm -v`  both show a version.

## B. Database (free, online: Neon)
1. neon.tech → create a project → click **Connect**.
2. Copy the POOLED link into `DATABASE_URL` and the DIRECT link into `DIRECT_URL` in the file `.env`
   (same folder as package.json). Follow the comments inside `.env`.
3. Check your links (never shows the password):

       npm run env:check

   Both lines must say ✅.

## C. Install, create tables, start
    npm install
    npm run setup        (= db:push, then seed demo accounts/organizations/events)
    npm run dev

- Backend: http://localhost:5050/api/health  → must say "database": "connected"
- Website: http://localhost:5173  → "Create an account" saves students in the database.

## D. If something fails
| Message | Meaning / fix |
|---|---|
| `npm is not recognized` | Install Node.js, reopen the terminal (A) |
| `running scripts is disabled` | Run the Set-ExecutionPolicy command (A2) or use `npm.cmd` |
| `❌ ... DATABASE_URL ...` from check-env | Your .env link is wrong; run `npm run env:check` |
| `P1013 / scheme is not recognized` | Link has extra characters or a bad password character (encode it) |
| `Can't reach database server` | Link is wrong/example host, or no internet |
| `Port 5050 / 5173 in use` | Close old terminals or run `taskkill /F /IM node.exe` |
| Sign-up shows 404 | An OLD backend is still running → close it, run `npm run dev` again |
