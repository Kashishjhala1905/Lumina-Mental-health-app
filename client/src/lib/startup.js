// Decides, once per full page load and BEFORE the router exists, which page the app starts on.
//
// Every full load (first visit, new tab, F5 / browser refresh) starts on the Home page, so the intro
// always reveals Home. Doing this before React renders means the page that was open before the
// refresh (/profile, /history, ...) is never mounted at all: no ProtectedRoute redirect to /login, no
// Login bounce back to a stored `from`, no page fetching data or crashing underneath the intro, and
// no navigation racing the intro. Nothing needs to navigate after the intro; it only fades out.

// Pages that must survive a reload: a password-reset email link carries its token in the URL.
const KEEP_ON_LOAD = ['/reset-password']

/** The route encoded in a HashRouter URL hash ("#/profile?x=1" → "/profile"). */
export const hashPath = (hash) => (hash.replace(/^#/, '').split('?')[0] || '/')

export function resolveStartupRoute() {
    const { pathname, search, hash } = window.location
    if (KEEP_ON_LOAD.includes(hashPath(hash))) return
    // replaceState (not a navigation): no reload, no extra history entry. Passing `null` also drops
    // history state left by the previous page (e.g. Login's stored `from`).
    window.history.replaceState(null, '', `${pathname}${search}#/`)
}
