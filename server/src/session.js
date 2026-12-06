/**
 * Decides if a login token is still valid for the account it was issued to.
 * Used on EVERY request, so when OSA hands an organization over to a new president
 * (or resets an account) the previous holder's old login stops working immediately —
 * even though the token itself has not expired yet.
 *
 * Also returns FRESH role / organization / name from the database, so the token's
 * (possibly outdated) claims are never trusted.
 */
export function checkSession(decoded, dbUser) {
  if (!dbUser) return { ok: false, error: 'Account not found. Please log in again.' };
  if ((decoded.tv ?? 0) !== (dbUser.tokenVersion ?? 0)) {
    return {
      ok: false,
      error: 'Your session has ended because this account was reassigned or its login details were changed. Please log in again.'
    };
  }
  return {
    ok: true,
    user: {
      ...decoded,
      id: dbUser.id,
      username: dbUser.username,
      email: dbUser.email,
      role: dbUser.role,
      organizationId: dbUser.organizationId,
      name: dbUser.name
    }
  };
}
