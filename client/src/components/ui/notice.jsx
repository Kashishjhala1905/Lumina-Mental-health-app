import { AlertCircle, CheckCircle2, Info, Loader2, AlertTriangle } from "lucide-react"
import { cn } from "@/lib/utils"
import LuminaMascot from "@/components/brand/LuminaMascot"

const STYLES = {
    error: { box: "border-destructive/30 bg-destructive/10 text-destructive", Icon: AlertCircle },
    success: { box: "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-300", Icon: CheckCircle2 },
    info: { box: "border-primary/25 bg-primary/[0.07] text-foreground [&_svg]:text-primary", Icon: Info },
    warning: { box: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300", Icon: AlertTriangle },
}

/** Inline status message (errors, success, info). Announced to screen readers. */
export function Notice({ type = "info", children, className, title }) {
    if (!children && !title) return null
    const { box, Icon } = STYLES[type] || STYLES.info
    return (
        <div role={type === "error" ? "alert" : "status"} className={cn("flex gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm", box, className)}>
            <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="space-y-0.5">
                {title && <p className="font-semibold">{title}</p>}
                {children && <div>{children}</div>}
            </div>
        </div>
    )
}

export function LoadingState({ label = "Loading...", className }) {
    return (
        <div className={cn("flex items-center justify-center gap-2 py-12 text-muted-foreground", className)} role="status" aria-live="polite">
            <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" />
            <span>{label}</span>
        </div>
    )
}

export function EmptyState({ icon = Info, title, children, action, className, mascot = false }) {
    const Icon = icon
    return (
        <div className={cn("flex flex-col items-center text-center py-10 px-4 text-muted-foreground", className)}>
            {mascot ? (
                <LuminaMascot size="sm" className="mb-4" decorative />
            ) : (
                <span className="icon-tile mb-4 h-14 w-14 rounded-2xl bg-card-alt">
                    <Icon className="w-6 h-6 opacity-80" aria-hidden="true" />
                </span>
            )}
            {title && <p className="font-display text-lg font-semibold text-foreground">{title}</p>}
            {children && <div className="text-sm mt-1.5 max-w-md">{children}</div>}
            {action && <div className="mt-5">{action}</div>}
        </div>
    )
}
