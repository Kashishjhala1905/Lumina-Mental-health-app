import { useCallback, useRef, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { Grip, LogIn, PanelLeftClose, PanelLeftOpen, UserPlus } from "lucide-react"
import { useAuth } from "@/context/AuthContext"
import ProfileDropdown from "@/components/ProfileDropdown"
import NotificationBell from "@/components/NotificationBell"
import { cn } from "@/lib/utils"
import FeatureLauncher from "./FeatureLauncher"
import { emergencyNav, isActive, primaryNav } from "./navigation"

export const RAIL_COLLAPSED = 76
export const RAIL_EXPANDED = 236

/** Hover / keyboard-focus tooltip, only while the rail is collapsed. */
function Tip({ children, show }) {
    if (!show) return null
    return (
        <span
            role="tooltip"
            className="pointer-events-none absolute left-full top-1/2 z-[70] ml-4 -translate-y-1/2 -translate-x-1 whitespace-nowrap rounded-xl border border-border bg-foreground px-3 py-1.5 text-xs font-bold text-background opacity-0 shadow-lift transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
        >
            {children}
        </span>
    )
}

function RailItem({ item, active, expanded, onClick }) {
    const Icon = item.icon
    const urgent = item.tone === "urgent"
    return (
        <Link
            to={item.to}
            onClick={onClick}
            aria-current={active ? "page" : undefined}
            aria-label={expanded ? undefined : item.label}
            className={cn(
                "group relative flex h-11 items-center gap-3 rounded-2xl px-[0.8rem] text-sm font-bold outline-none transition-[background-color,color,box-shadow] duration-200 [@media(max-height:820px)]:h-10",
                active
                    ? "bg-gradient-primary text-primary-foreground shadow-soft"
                    : urgent
                        ? "text-destructive hover:bg-destructive/10"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground",
                "focus-visible:ring-2 focus-visible:ring-ring"
            )}
        >
            {active && <span aria-hidden="true" className="absolute -left-[0.6rem] top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-primary" />}
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" strokeWidth={active ? 2.25 : 2} />
            <span className={cn("truncate transition-opacity duration-200", expanded ? "opacity-100" : "sr-only")}>{item.label}</span>
            <Tip show={!expanded}>{item.label}</Tip>
        </Link>
    )
}

/** Floating vertical navigation rail (tablet & desktop). */
export default function NavigationRail({ expanded, onToggleExpanded }) {
    const { user } = useAuth()
    const location = useLocation()
    const [launcherOpen, setLauncherOpen] = useState(false)
    const launcherBtn = useRef(null)
    const closeLauncher = useCallback(() => setLauncherOpen(false), [])
    const items = primaryNav(user)
    const width = expanded ? RAIL_EXPANDED : RAIL_COLLAPSED

    return (
        <>
            <nav
                aria-label="Main navigation"
                style={{ width }}
                className="fixed bottom-4 left-4 top-4 z-[60] hidden flex-col rounded-[1.75rem] border border-border bg-card/95 p-2.5 shadow-lift backdrop-blur-xl transition-[width] duration-300 ease-out md:flex"
            >
                {/* Expand / collapse labels */}
                <button
                    type="button"
                    onClick={onToggleExpanded}
                    aria-pressed={expanded}
                    aria-label={expanded ? "Collapse navigation labels" : "Expand navigation labels"}
                    className="group relative mb-2 flex h-10 items-center gap-3 rounded-2xl px-[0.8rem] text-faint transition-colors hover:bg-accent hover:text-foreground"
                >
                    {expanded ? <PanelLeftClose className="h-5 w-5 shrink-0" aria-hidden="true" /> : <PanelLeftOpen className="h-5 w-5 shrink-0" aria-hidden="true" />}
                    <span className={cn("text-xs font-bold uppercase tracking-[0.16em]", expanded ? "" : "sr-only")}>Menu</span>
                    <Tip show={!expanded}>{expanded ? "Collapse" : "Show labels"}</Tip>
                </button>

                {/* Primary destinations */}
                <ul className="flex flex-col gap-1 [@media(max-height:820px)]:gap-0.5">
                    {items.map((item) => (
                        <li key={item.key}>
                            <RailItem item={item} expanded={expanded} active={isActive(item, location)} onClick={closeLauncher} />
                        </li>
                    ))}
                </ul>

                <div className="my-2 h-px bg-border" role="separator" />

                {/* Feature launcher + emergency */}
                <div className="flex flex-col gap-1">
                    <button
                        ref={launcherBtn}
                        type="button"
                        onClick={() => setLauncherOpen((o) => !o)}
                        aria-expanded={launcherOpen}
                        aria-haspopup="dialog"
                        aria-label={expanded ? undefined : "All features"}
                        className={cn(
                            "group relative flex h-11 items-center gap-3 rounded-2xl px-[0.8rem] text-sm font-bold transition-colors [@media(max-height:820px)]:h-10",
                            launcherOpen ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                    >
                        <Grip className={cn("h-5 w-5 shrink-0 transition-transform duration-300", launcherOpen && "rotate-45")} aria-hidden="true" />
                        <span className={expanded ? "" : "sr-only"}>All features</span>
                        <Tip show={!expanded && !launcherOpen}>All features</Tip>
                    </button>
                    <RailItem item={emergencyNav} expanded={expanded} active={isActive(emergencyNav, location)} onClick={closeLauncher} />
                </div>

                {/* Account area, visually separated at the bottom */}
                <div className="mt-auto flex flex-col gap-2 border-t border-border pt-3">
                    {user ? (
                        <>
                            <div className={cn("flex", expanded ? "justify-start" : "justify-center")}><NotificationBell placement="rail" /></div>
                            <div className={cn("flex", expanded ? "" : "justify-center")}><ProfileDropdown align="rail" expanded={expanded} /></div>
                        </>
                    ) : (
                        <>
                            <Link to="/register" aria-label={expanded ? undefined : "Sign up"}
                                className="group relative flex h-11 items-center gap-3 rounded-2xl px-[0.8rem] text-sm font-bold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                                <UserPlus className="h-5 w-5 shrink-0" aria-hidden="true" />
                                <span className={expanded ? "" : "sr-only"}>Sign up</span>
                                <Tip show={!expanded}>Sign up</Tip>
                            </Link>
                            <Link to="/login" aria-label={expanded ? undefined : "Sign in"}
                                className="group relative flex h-11 items-center gap-3 rounded-2xl bg-gradient-primary px-[0.8rem] text-sm font-bold text-primary-foreground shadow-soft">
                                <LogIn className="h-5 w-5 shrink-0" aria-hidden="true" />
                                <span className={expanded ? "" : "sr-only"}>Sign in</span>
                                <Tip show={!expanded}>Sign in</Tip>
                            </Link>
                        </>
                    )}
                </div>
            </nav>

            <div className="hidden md:block">
                <FeatureLauncher open={launcherOpen} onClose={closeLauncher} triggerRef={launcherBtn} railWidth={width} />
            </div>
        </>
    )
}
