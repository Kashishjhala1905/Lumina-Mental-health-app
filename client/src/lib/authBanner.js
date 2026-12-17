// Banner shown right after someone signs in, creates an account or signs out.
// AuthContext announces it; <AuthBanner /> (mounted once in App) displays it.
export const AUTH_BANNER_EVENT = 'lumina:auth-banner';

/**
 * @param {'login'|'signup'|'logout'} kind
 * @param {{ name?: string, username?: string } | null} user
 * @param {{ everywhere?: boolean }} [options]  everywhere: signed out on all devices
 */
export function showAuthBanner(kind, user, { everywhere = false } = {}) {
    const firstName = String(user?.name || user?.username || '').trim().split(/\s+/)[0].slice(0, 40);
    window.dispatchEvent(new CustomEvent(AUTH_BANNER_EVENT, { detail: { kind, firstName, everywhere } }));
}
