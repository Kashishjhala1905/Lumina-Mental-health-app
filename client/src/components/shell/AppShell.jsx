import { useCallback, useEffect, useState } from "react"
import { useLocation } from "react-router-dom"
import NavigationRail, { RAIL_COLLAPSED, RAIL_EXPANDED } from "./NavigationRail"
import MobileBottomNav from "./MobileBottomNav"
import IntroSplash from "./IntroSplash"

const EXPANDED_KEY = "lumina:rail-expanded"
// Focused, distraction-free authentication pages (no app navigation)
const BARE_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"]

/**
 * Application frame: intro splash, floating navigation rail (md+), mobile bottom navigation (< md).
 * Pages keep their own layout; the shell only reserves room for the navigation.
 */
export default function AppShell({ children }) {
    const location = useLocation()
    const bare = BARE_PATHS.includes(location.pathname)
    const [expanded, setExpanded] = useState(() => {
        try { return localStorage.getItem(EXPANDED_KEY) === "1" } catch { return false }
    })
    const toggleExpanded = useCallback(() => {
        setExpanded((e) => {
            try { localStorage.setItem(EXPANDED_KEY, e ? "0" : "1") } catch { /* ignore */ }
            return !e
        })
    }, [])

    // New page → start at the top (HashRouter does not do this on its own)
    useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" }) }, [location.pathname])

    const railSpace = (expanded ? RAIL_EXPANDED : RAIL_COLLAPSED) + 32 // rail + its 1rem gutters

    return (
        <>
            <IntroSplash />
            {!bare && <NavigationRail expanded={expanded} onToggleExpanded={toggleExpanded} />}
            {!bare && <MobileBottomNav />}
            <div
                id="app-content"
                className={bare ? "" : "app-with-nav pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-0"}
                style={bare ? undefined : { "--rail-space": `${railSpace}px` }}
            >
                {children}
            </div>
        </>
    )
}
