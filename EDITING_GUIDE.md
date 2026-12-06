# Editing Guide — where to change things

(The full illustrated version is **StudEval_Editing_Guide.pdf**.)

Every editable spot in the code is marked with a tag like `[EDIT: LOGO]`.
In VS Code press **Ctrl + Shift + F** and search for `[EDIT:` to see them all.

## Quick lookup

| I want to change… | File | Search for |
|---|---|---|
| **Logo** (image or the "UA" text box) | `src/config/organizationConfig.js` | `[EDIT: LOGO]` → `BRANDING.logoUrl` / `logoText` |
| Login page subtitle, footer text | `src/config/organizationConfig.js` | `[EDIT: LOGO]` → `BRANDING` |
| University name, motto, OSA director | `src/config/organizationConfig.js` | `[EDIT: UNIVERSITY]` |
| **Organization name**, short code, president, adviser, college, color | `src/config/organizationConfig.js` | `[EDIT: ORGS]` (then run `npm run seed`) |
| Student sign-up rules (on/off, school-email only, password length) | `src/config/organizationConfig.js` | `[EDIT: SIGNUP]` → `REGISTRATION` |
| Sign-up form fields / texts | `src/components/auth/SignUpForm.jsx` | — |
| Programs a student can choose at login | `src/config/organizationConfig.js` | `[EDIT: PROGRAMS]` |
| Which orgs every student sees (UACSC) | `src/config/organizationConfig.js` | `UNIVERSITY_WIDE_ORG_IDS` |
| Starting events | `src/config/organizationConfig.js` | `[EDIT: EVENTS]` (then run `npm run seed`) |
| Color palettes | `src/config/organizationConfig.js` | `[EDIT: COLORS]` |
| **Password of all accounts** | `.env` (copy `.env.example`) | `SEED_PASSWORD`, then `npm run seed` |
| Password of ONE account | `server/src/seed.js` | add `customPassword: '...'` to its block, then `npm run seed` |
| **Login accounts** (usernames, which org a president owns) | `server/src/seed.js` | `[EDIT: ACCOUNTS]` |
| Login page colors | `src/components/auth/LoginView.jsx` | `[EDIT: LOGIN-COLORS]` |
| Evaluation form questions | `src/components/student/EvaluationForm.jsx` | `[EDIT: QUESTIONS]` |
| Browser tab title / icon | `index.html` | `[EDIT: TAB-TITLE]` |
| Who can see which organization (the rules) | `server/src/access.js` | `getVisibleOrgIds` |
| Which dashboard opens after login | `src/App.jsx` | `getHomeTabForRole` |
| Login page layout | `src/components/auth/LoginView.jsx` | — |
| Top menu buttons | `src/components/common/Navbar.jsx` | — |
| Database tables | `prisma/schema.prisma` | — |
| Database connection | `.env` / Vercel Environment Variables | `DATABASE_URL`, `DIRECT_URL` |
| Putting the site online | `DEPLOY_VERCEL.md` | — |

### Using a real logo
1. Put the image in the `public/` folder, e.g. `public/ua-logo.png`.
2. In `src/config/organizationConfig.js` set `logoUrl: '/ua-logo.png'` inside `BRANDING`.
It will show on the login page and in the navbar.

### Renaming an organization
- **Permanent default:** edit `name` / `shortCode` in `INITIAL_ORGANIZATIONS`, then run `npm run seed`.
- **Live (no code):** log in as OSA → *RSO Registry* → edit. Or the president can use *Edit Profile* on their own dashboard.
- Do **not** change an org's `id`: accounts, events and evaluations point to it.

### Adding a program
Copy a line in `PROGRAMS` and change `code`, `name`, `college`.
The `college` text must be exactly the same as the organizations' `college`, or the student will only see UACSC.

## How the login works now

| Who logs in | Goes automatically to | Can see |
|---|---|---|
| OSA (`osa.admin`) | OSA Governance + **All Events** tab | every organization and every event |
| UACSC president (`uacsc.president`) | UACSC Council dashboard | council-wide rankings; can only manage UACSC |
| Org president (e.g. `ssite.president`) | their organization's dashboard | **only** their own organization |
| New student (self sign-up) | "Create an account" → back to Sign In | same as Student |
| Student (e.g. `student.leif`) | "What is your program?" → Campus Events | orgs of their program's college + UACSC |

The backend enforces these rules (`server/src/access.js`). A president can't reach another org's data even by calling the API directly.

## Setting up / resetting the database

```bash
npm install
npm run db:push         # creates/updates the tables in your Neon PostgreSQL database
npm run seed            # loads orgs, events and demo accounts
npm run dev             # backend :5000 + website :5173
```

You need a `.env` in the project root: copy `.env.example` and fill in the Neon links (see `DEPLOY_VERCEL.md`).

### Demo accounts (password: `password123`)

| Username | Role |
|---|---|
| `osa.admin` | OSA Director |
| `uacsc.president` | UACSC President |
| `aviane.delrosario` | AAA President |
| `bacc.president`, `bhs.president`, `batas.president`, `charms.president`, `create.president`, `icep.president`, `jpia.president`, `jppha.president`, `lead.president`, `ltsp.president`, `mcsa.president`, `nsc.president`, `pice.president`, `piie.president`, `psychsoc.president`, `ssite.president` | Org presidents |
| `student.leif`, `student.bea` | Students |

Change the password before you deploy. Set `SEED_PASSWORD` in `.env` and run `npm run seed`.

### Testing the access rules
```bash
npm run seed
node server/test/backend.test.js
npm run seed            # reset demo data afterwards
```
