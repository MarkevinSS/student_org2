# President Handover (end of term) — how it works

**Who:** OSA (role ADMIN) only.  **Where:** OSA dashboard → **President Handover** tab.

## Handing an organization to a new president (example: SSITE)
1. Open **President Handover**, find **SSITE** (use the search box), click **End term & hand over**.
2. Type the new president's **full name, username, email, password** (the *Generate* button makes a strong password).
3. Tick the confirmation box and click **Complete handover**.
4. Copy the login details from the green slip and give them to the new president privately.

## What happens
- The official account (e.g. `ssite.president`) now belongs to the new president (new name / username / email / password).
- The organization's "president" name is updated.
- The OLD president is signed out immediately; their old login (even an already-open browser) stops working.
- An entry **PRESIDENT_TRANSITION** is written to the Audit Logs (password is never logged).

## The old president
- Opens the sign-in page → **Create Account** → registers with their own student details (student ID, program, year level).
- They are a normal STUDENT: no access to the organization dashboard, evaluations or Key Vault.

## Notes
- If you do not change the username, the new president simply keeps e.g. `ssite.president` with the new password.
- `npm run seed` will NOT undo a handover (reassigned accounts are skipped).
- Encrypted evaluations: the new president needs the organization's Key Vault passphrase to read old feedback.
- Forgot a password later? Run the handover form again for that organization (same person, new password) — it also signs out any old logins.
