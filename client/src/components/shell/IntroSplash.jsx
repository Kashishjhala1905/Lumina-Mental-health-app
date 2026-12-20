import { useEffect } from "react"

// The intro stays fully visible for exactly this long, counted from when it first appeared on screen
// (index.html paints it before any JavaScript loads and records the time in `__luminaIntroStart`).
// Its animation timeline (logo 0.1s → name 0.35s → words from 0.55s → shine 1.1–1.9s) fits inside it.
const INTRO_MS = 3000
// Fade-out duration; matches the transition on .lumina-intro[data-leaving] in index.html
const EXIT_MS = 550

/**
 * Ends the Lumina intro. The intro itself is static markup in index.html (#lumina-intro), so it is the
 * first thing every visitor sees, even before the app's JavaScript has downloaded, and it never
 * restarts or flickers when React mounts. The app renders underneath it from the start, on the Home
 * page (lib/startup.js picks the start route before the router mounts), so once 3 seconds have passed
 * this only fades the intro out and removes it. Nothing here navigates and nothing waits for the
 * session check: Home is public and handles the signed-in and signed-out states itself.
 *
 * StrictMode-safe: its simulated unmount clears the timers and the second run schedules them again
 * from the same start time. The intro element is removed once, so the intro plays once per page load.
 */
export default function IntroSplash() {
    useEffect(() => {
        const el = document.getElementById("lumina-intro")
        if (!el) return undefined

        let exitTimer
        const remove = () => {
            el.remove()
            document.documentElement.classList.remove("lumina-intro-active")
        }
        const leave = () => {
            el.dataset.leaving = "true"
            exitTimer = window.setTimeout(remove, EXIT_MS)
        }

        if (el.dataset.leaving === "true") {
            // Already fading (effect re-run during the exit): just finish
            exitTimer = window.setTimeout(remove, EXIT_MS)
            return () => window.clearTimeout(exitTimer)
        }

        const started = typeof window.__luminaIntroStart === "number" ? window.__luminaIntroStart : 0
        const remaining = Math.max(0, INTRO_MS - (performance.now() - started))
        const showTimer = window.setTimeout(leave, remaining)
        return () => {
            window.clearTimeout(showTimer)
            window.clearTimeout(exitTimer)
        }
    }, [])

    return null
}
