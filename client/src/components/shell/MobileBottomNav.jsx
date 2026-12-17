import { useEffect, useId, useRef, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { LogIn, MoreHorizontal, UserPlus, X } from "lucide-react"
import { useAuth } from "@/context/AuthContext"
import { AccountMenuItems, AccountSummary } from "@/components/ProfileDropdown"
import NotificationBell from "@/components/NotificationBell"
import { cn } from "@/lib/utils"
import { LauncherGrid } from "./FeatureLauncher"
import { isActive, mobilePrimaryNav } from "./navigation"

/** Bottom sheet with every feature + account actions (mobile "More"). */
function MoreSheet({ open, onClose, returnFocusRef }) {
    const { user } = useAuth()
    const sheetRef = useRef(null)
    const titleId = useId()

    useEffect(() => {
        if (!open) return undefined
        const prev = document.body.style.overflow
        document.body.style.overflow = "hidden"
        sheetRef.current?.querySelector("button, a")?.focus()
        const onKey = (e) => {
            if (e.key === "Escape") { onClose(); returnFocusRef.current?.focus() }
            // Keep keyboard focus inside the sheet while it is open
            if (e.key === "Tab" && sheetRef.current) {
                const f = sheetRef.current.querySelectorAll("a[href], button:not([disabled])")
                if (!f.length) return
                const first = f[0], last = f[f.length - 1]
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
            }
        }
        document.addEventListener("keydown", onKey)
        return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey) }
    }, [open, onClose, returnFocusRef])

    return (
        <div className={cn("fixed inset-0 z-[80] md:hidden", open ? "visible" : "invisible")} aria-hidden={!open} inert={!open}>
            <div
                className={cn("absolute inset-0 bg-espresso/40 backdrop-blur-[2px] transition-opacity duration-300", open ? "opacity-100" : "opacity-0")}
                onClick={onClose}
            />
            <div
                ref={sheetRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className={cn(
                    "absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-[2rem] border-t border-border bg-background-alt px-4 pt-3 shadow-lift transition-transform duration-300 ease-out",
                    open ? "translate-y-0" : "translate-y-full"
                )}
                style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)" }}
            >
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-input" aria-hidden="true" />
                <div className="mb-4 flex items-center justify-between">
                    <h2 id={titleId} className="text-xl font-semibold text-foreground">Explore Lumina</h2>
                    <button type="button" onClick={() => { onClose(); returnFocusRef.current?.focus() }} aria-label="Close menu"
                        className="grid h-10 w-10 place-items-center rounded-full bg-card text-muted-foreground shadow-soft">
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </div>

                {user ? (
                    <div className="surface mb-5 p-3">
                        <div className="flex items-center justify-between gap-2 px-1 pb-2">
                            <AccountSummary />
                            <NotificationBell placement="down" />
                        </div>
                        <div className="border-t border-border pt-1"><AccountMenuItems onNavigate={onClose} /></div>
                    </div>
                ) : (
                    <div className="mb-5 grid grid-cols-2 gap-2">
                        <Link to="/login" onClick={onClose} className="flex h-12 items-center justify-center gap-2 rounded-full bg-gradient-primary text-sm font-bold text-primary-foreground shadow-soft">
                            <LogIn className="h-4 w-4" aria-hidden="true" /> Sign in
                        </Link>
                        <Link to="/register" onClick={onClose} className="flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-bold text-foreground">
                            <UserPlus className="h-4 w-4" aria-hidden="true" /> Sign up
                        </Link>
                    </div>
                )}

                {open && <LauncherGrid onNavigate={onClose} compact />}
            </div>
        </div>
    )
}

/** Compact bottom navigation for phones (replaces the rail below the md breakpoint). */
export default function MobileBottomNav() {
    const { user } = useAuth()
    const location = useLocation()
    const [moreOpen, setMoreOpen] = useState(false)
    const moreBtn = useRef(null)
    const items = mobilePrimaryNav(user)

    // Close the sheet whenever the route changes
    useEffect(() => { setMoreOpen(false) }, [location.pathname, location.search])

    return (
        <>
            <nav
                aria-label="Main navigation"
                className="fixed inset-x-2 bottom-2 z-[60] rounded-[1.6rem] border border-border bg-card/95 shadow-lift backdrop-blur-xl md:hidden"
                style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }}
            >
                <ul className="grid grid-cols-5 px-1 py-1.5">
                    {items.map((item) => {
                        const Icon = item.icon
                        const active = isActive(item, location)
                        return (
                            <li key={item.key}>
                                <Link to={item.to} aria-current={active ? "page" : undefined}
                                    className={cn("flex min-h-[3.25rem] flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-bold transition-colors",
                                        active ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
                                    <span className={cn("grid h-8 w-12 place-items-center rounded-full transition-colors", active && "bg-primary/10")}>
                                        <Icon className="h-5 w-5" aria-hidden="true" strokeWidth={active ? 2.3 : 2} />
                                    </span>
                                    <span className="max-w-full truncate px-0.5">{item.short}</span>
                                </Link>
                            </li>
                        )
                    })}
                    <li>
                        <button ref={moreBtn} type="button" onClick={() => setMoreOpen(true)} aria-expanded={moreOpen} aria-haspopup="dialog"
                            className={cn("flex min-h-[3.25rem] w-full flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-bold transition-colors",
                                moreOpen ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
                            <span className="relative grid h-8 w-12 place-items-center rounded-full">
                                {user
                                    ? <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-full bg-gradient-primary font-display text-xs font-semibold text-primary-foreground">{(user.name || "?").charAt(0).toUpperCase()}</span>
                                    : <MoreHorizontal className="h-5 w-5" aria-hidden="true" />}
                            </span>
                            More
                        </button>
                    </li>
                </ul>
            </nav>
            <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} returnFocusRef={moreBtn} />
        </>
    )
}
