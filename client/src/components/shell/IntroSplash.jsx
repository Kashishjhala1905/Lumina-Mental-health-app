import { useEffect, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import BrandLogo from "@/components/BrandLogo"
import { useAuth } from "@/context/AuthContext"

const TAGLINE = "Prioritize your mental health".split(" ")
// The intro stays fully visible for exactly this long (timeline in .splash-* in index.css fits inside it:
// logo 0.1s → name 0.35s → words from 0.55s → shine 1.1–1.9s)
const INTRO_MS = 2000
const EXIT_MS = 550
// If the router has not reached the destination this long after navigating, fade out anyway so the
// overlay can never stay up (the page underneath is then whatever the router settled on).
const ROUTE_SETTLE_MS = 1500
// Where every full page load ends up after the intro
const HOME_PATH = "/"
// Sign-in flow pages. A signed-out visitor who loaded one of these stays on it after the intro;
// a signed-in visitor is taken home instead (Login would otherwise follow a stale `from`, e.g. /profile).
const AUTH_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"]

// Module state lives exactly as long as the loaded document: every full page load (first visit,
// F5, Ctrl+R, browser refresh) starts with `false` and plays the intro once; client-side route changes
// keep the same module, so the intro never replays during normal navigation.
let introPlayed = false

/**
 * Where to go once the intro is over. Decided from the path the page was LOADED with (not the
 * current one), so redirects that happen underneath the overlay while the session is being checked
 * (ProtectedRoute → /login, Login → its stored `from` such as /profile) can never change the result.
 * Returns null to stay where the visitor is.
 */
function introDestination(startPath, user) {
    // A password-reset email link carries its token in the URL: never take the visitor away from it
    if (startPath === "/reset-password") return null
    if (AUTH_PATHS.includes(startPath)) return user ? HOME_PATH : null
    return HOME_PATH
}

/**
 * Lumina brand intro, shown on every full page load. It is an opaque overlay above the app, so
 * nothing underneath is visible while it plays. After exactly 2 seconds (or when skipped with
 * Escape/click) it waits for the session check to settle, decides the destination once (the Home
 * page; sign-in pages are kept for signed-out visitors), navigates there once, and fades out only
 * after the router has arrived, so the Home page is what is revealed. Protected pages keep their
 * own ProtectedRoute check. No Continue button. Reduced motion → a static frame for the same 2s.
 */
export default function IntroSplash() {
    const [phase, setPhase] = useState(() => (introPlayed ? "done" : "show"))
    const { user, loading } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    // The route the document was loaded with (refs survive StrictMode's simulated remount)
    const startPath = useRef(location.pathname)
    // undefined = not decided yet, null = stay, string = path to go to
    const destination = useRef(undefined)
    const navigated = useRef(false)

    useEffect(() => { introPlayed = true }, [])

    // Exactly INTRO_MS on screen. StrictMode's mount → cleanup → mount clears the first timer, so only
    // one is ever pending.
    useEffect(() => {
        if (phase !== "show") return undefined
        const finish = window.setTimeout(() => setPhase("finishing"), INTRO_MS)
        const onKey = (e) => { if (e.key === "Escape") setPhase("finishing") }
        document.addEventListener("keydown", onKey)
        return () => {
            window.clearTimeout(finish)
            document.removeEventListener("keydown", onKey)
        }
    }, [phase])

    // Keep the page underneath from scrolling while the overlay is up
    useEffect(() => {
        if (phase === "done") return undefined
        document.documentElement.style.overflow = "hidden"
        return () => { document.documentElement.style.overflow = "" }
    }, [phase])

    // Intro over: wait for the session check, decide once, navigate once, then fade out over the destination
    useEffect(() => {
        if (phase !== "finishing" || loading) return undefined
        if (destination.current === undefined) destination.current = introDestination(startPath.current, user)
        const dest = destination.current
        if (!dest || location.pathname === dest) {
            setPhase("leaving")
            return undefined
        }
        if (!navigated.current) {
            navigated.current = true
            // replace: the refreshed URL is swapped, not stacked, and stale history state (e.g. a
            // login `from`) is dropped, so Back cannot bounce through a redirect loop
            navigate(dest, { replace: true })
        }
        const fallback = window.setTimeout(() => setPhase("leaving"), ROUTE_SETTLE_MS)
        return () => window.clearTimeout(fallback)
    }, [phase, loading, user, location.pathname, navigate])

    useEffect(() => {
        if (phase !== "leaving") return undefined
        const t = window.setTimeout(() => setPhase("done"), EXIT_MS)
        return () => window.clearTimeout(t)
    }, [phase])

    if (phase === "done") return null

    return (
        <div
            className="splash-root fixed inset-0 z-[100] grid place-items-center px-6"
            data-leaving={phase === "leaving"}
            onClick={() => setPhase((p) => (p === "show" ? "finishing" : p))}
            role="status"
            aria-live="polite"
            aria-label="Lumina. Prioritize your mental health."
        >
            {/* Soft ambient light */}
            <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ background: "radial-gradient(closest-side, rgb(var(--glow) / 0.30), transparent 70%)" }} />

            <div aria-hidden="true" className="relative overflow-hidden rounded-[2.5rem] px-10 py-8 text-center">
                <div className="splash-logo flex justify-center">
                    <BrandLogo size="xl" alt="" />
                </div>
                <p className="splash-name mt-6 font-display text-5xl font-semibold text-foreground sm:text-6xl">
                    <span className="gradient-text">Lumina</span>
                </p>
                <p className="mt-3 text-base font-semibold tracking-wide text-muted-foreground sm:text-lg">
                    {TAGLINE.map((word, i) => (
                        <span key={word} className="splash-word" style={{ "--i": i }}>
                            {word}{i < TAGLINE.length - 1 ? "\u00a0" : ""}
                        </span>
                    ))}
                </p>
                {/* One soft shine across the whole composition, finishing inside the 2s intro */}
                <span className="splash-shine" />
                <span className="splash-shine splash-shine--glint" />
            </div>
        </div>
    )
}
