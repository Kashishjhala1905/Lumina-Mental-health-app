import { cn } from "@/lib/utils"

/** Consistent section heading: optional eyebrow, display title (with optional highlighted part), subtitle. */
export default function SectionHeader({ eyebrow, title, highlight, subtitle, align = "center", as = "h2", className, children }) {
    const H = as
    return (
        <div className={cn("mb-10 md:mb-12", align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl", className)}>
            {eyebrow && (
                <p className={cn("eyebrow mb-3", align === "center" && "justify-center")}>
                    <span aria-hidden="true" className="h-px w-6 bg-primary/40" />
                    {eyebrow}
                    <span aria-hidden="true" className={cn("h-px w-6 bg-primary/40", align !== "center" && "hidden")} />
                </p>
            )}
            <H className="text-3xl font-semibold leading-[1.15] text-foreground md:text-[2.6rem]">
                {title}{highlight && <> <span className="gradient-text">{highlight}</span></>}
            </H>
            {subtitle && <p className="mt-4 text-base text-muted-foreground md:text-lg">{subtitle}</p>}
            {children}
        </div>
    )
}
