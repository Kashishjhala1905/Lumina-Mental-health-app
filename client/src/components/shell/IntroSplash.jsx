import { useEffect, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import BrandLogo from "@/components/BrandLogo"
import { useAuth } from "@/context/AuthContext"
import { homeFor } from "@/lib/roles"

const TAGLINE = "Prioritize your mental health".split(" ")
// Timeline (see .splash-* in index.css): logo 0.25s → name 0.85s → words from 1.45s → shine 2.35–4.35s
const FULL_MS = 4400
const REDUCED_MS = 900
const EXIT_MS = 550
// Sign-in flow pages keep the visitor where they are after the intro (a password-reset email link
// carries its token in the URL; the sign-in pages already send signed-in people onward themselves).
const STAY_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"]

// Module state lives exactly as long as the loaded document: every full page load (first visit,
// F5, Ctrl+R, browser refresh) starts with `false` and plays the intro once; client-side route changes
// keep the same module, so the intro never replays during normal navigation.
let introPlayed = false

/**
 * Lumina brand intro, shown on every full page load. It is an opaque overlay above the app, so
 * nothing underneath is visible while it plays. When it finishes (or is skipped with Escape/click)
 * it waits for the existing session check, then sends the visitor to the right place exactly once:
 * signed-in → their own dashboard, signed-out → the public home page (protected pages still go
 * through ProtectedRoute → /login). Sign-in flow pages are left as they are. No Continue button.
 * Reduced motion → a brief static frame.
 */
export default function IntroSplash() {
    const [phase, setPhase] = useState(() => (introPlayed ? "done" : "show"))
    const { user, loading } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    const redirected = useRef(false)

    useEffect(() => { introPlayed = true }, [])

    useEffect(() => {
        if (phase !== "show") return undefined
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        const finish = window.setTimeout(() => setPhase("finishing"), reduced ? REDUCED_MS : FULL_MS)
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

    // Animation over: once the session check has settled, route once, then fade out over the destination
    useEffect(() => {
        if (phase !== "finishing" || loading) return
        if (!redirected.current) {
            redirected.current = true
            const dest = homeFor(user)
            if (!STAY_PATHS.includes(location.pathname) && location.pathname !== dest) {
                navigate(dest, { replace: true })
            }
        }
        setPhase("leaving")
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
                {/* One soft shine across the whole composition (~2s) */}
                <span className="splash-shine" />
                <span className="splash-shine splash-shine--glint" />
            </div>
        </div>
    )
}
