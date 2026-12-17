import { useEffect, useId, useRef } from "react"
import { Link, useLocation } from "react-router-dom"
import { X } from "lucide-react"
import { useAuth } from "@/context/AuthContext"
import { cn } from "@/lib/utils"
import { isActive, launcherGroups } from "./navigation"

/** Arrow keys / Home / End move between launcher tiles. */
function onGridKeyDown(e) {
    const keys = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"]
    if (!keys.includes(e.key)) return
    const items = Array.from(e.currentTarget.querySelectorAll("[data-launcher-item]"))
    const i = items.indexOf(document.activeElement)
    if (i === -1) return
    e.preventDefault()
    const next = e.key === "Home" ? 0
        : e.key === "End" ? items.length - 1
            : e.key === "ArrowDown" || e.key === "ArrowRight" ? (i + 1) % items.length
                : (i - 1 + items.length) % items.length
    items[next]?.focus()
}

/** The grouped list of every Lumina feature (shared by the desktop popover and the mobile sheet). */
export function LauncherGrid({ onNavigate, compact = false }) {
    const { user } = useAuth()
    const location = useLocation()
    const groups = launcherGroups(user)

    return (
        <div className={cn("grid gap-5", compact ? "grid-cols-1" : "sm:grid-cols-2")} onKeyDown={onGridKeyDown}>
            {groups.map((group) => (
                <section key={group.title} aria-labelledby={`lg-${group.title}`}>
                    <h3 id={`lg-${group.title}`} className="eyebrow mb-2 px-1 font-sans">{group.title}</h3>
                    <ul className="space-y-1">
                        {group.items.map((item) => {
                            const Icon = item.icon
                            const active = isActive(item, location)
                            const urgent = item.tone === "urgent"
                            return (
                                <li key={item.key}>
                                    <Link
                                        to={item.to}
                                        data-launcher-item
                                        onClick={onNavigate}
                                        aria-current={active ? "page" : undefined}
                                        className={cn(
                                            "group flex items-center gap-3 rounded-2xl border border-transparent p-2.5 transition-[background-color,border-color,transform] duration-200",
                                            "hover:border-border hover:bg-card focus-visible:border-border focus-visible:bg-card",
                                            active && "border-primary/25 bg-primary/[0.07]"
                                        )}
                                    >
                                        <span className={cn(
                                            "grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-transform duration-200 group-hover:scale-105",
                                            urgent ? "bg-destructive/10 text-destructive" : active ? "bg-gradient-primary text-primary-foreground" : "bg-primary/10 text-primary"
                                        )}>
                                            <Icon className="h-5 w-5" aria-hidden="true" />
                                        </span>
                                        <span className="min-w-0">
                                            <span className="flex items-center gap-2 text-sm font-bold text-foreground">
                                                {item.label}
                                                {active && <span className="rounded-full bg-primary/10 px-1.5 py-px text-[10px] font-bold uppercase tracking-wider text-primary">Here</span>}
                                            </span>
                                            <span className="block truncate text-xs text-muted-foreground">{item.hint}</span>
                                        </span>
                                    </Link>
                                </li>
                            )
                        })}
                    </ul>
                </section>
            ))}
        </div>
    )
}

/**
 * Desktop popover anchored beside the navigation rail.
 * Closes on click outside, on Escape (focus goes back to the trigger) and after choosing a page.
 */
export default function FeatureLauncher({ open, onClose, triggerRef, railWidth }) {
    const panelRef = useRef(null)
    const titleId = useId()

    useEffect(() => {
        if (!open) return undefined
        const first = panelRef.current?.querySelector("[data-launcher-item]")
        first?.focus()
        const onDown = (e) => {
            if (panelRef.current?.contains(e.target) || triggerRef?.current?.contains(e.target)) return
            onClose()
        }
        const onKey = (e) => {
            if (e.key === "Escape") { onClose(); triggerRef?.current?.focus() }
        }
        document.addEventListener("mousedown", onDown)
        document.addEventListener("keydown", onKey)
        return () => {
            document.removeEventListener("mousedown", onDown)
            document.removeEventListener("keydown", onKey)
        }
    }, [open, onClose, triggerRef])

    return (
        <div
            ref={panelRef}
            role="dialog"
            aria-labelledby={titleId}
            aria-hidden={!open}
            inert={!open}
            style={{ left: `calc(${railWidth}px + 2rem)` }}
            className={cn(
                "fixed top-4 z-[65] max-h-[calc(100vh-2rem)] w-[min(40rem,calc(100vw-8rem))] overflow-y-auto rounded-[1.75rem] border border-border bg-background-alt/95 p-5 shadow-lift backdrop-blur-xl",
                "origin-left duration-300 ease-out",
                // Visible immediately on open (so focus can move inside); visibility only fades out on close
                open ? "visible translate-x-0 scale-100 opacity-100 transition-[opacity,transform]" : "invisible -translate-x-3 scale-[0.98] opacity-0 transition-[opacity,transform,visibility]"
            )}
        >
            <div className="mb-4 flex items-start justify-between gap-4">
                <div>
                    <p className="eyebrow">Lumina</p>
                    <h2 id={titleId} className="mt-1 text-2xl font-semibold text-foreground">Everything in one place</h2>
                    <p className="text-sm text-muted-foreground">Choose where you'd like to go. Use the arrow keys to move between features.</p>
                </div>
                <button type="button" onClick={() => { onClose(); triggerRef?.current?.focus() }} aria-label="Close feature launcher"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                    <X className="h-4 w-4" aria-hidden="true" />
                </button>
            </div>
            {open && <LauncherGrid onNavigate={onClose} />}
        </div>
    )
}
