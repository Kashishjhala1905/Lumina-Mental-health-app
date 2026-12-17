import { cn } from "@/lib/utils"

// The official Lumina logo (client/public/logo.png, 275×192, opaque white background).
// Shown unmodified on a white rounded tile so it looks deliberate on the cream and espresso themes.
// Height drives the size; width follows the image's own aspect ratio (object-contain, never stretched).
const LOGO_SRC = `${import.meta.env.BASE_URL}logo.png`

const SIZES = {
    sm: "h-8",    // footer, rail
    md: "h-10",   // page header
    lg: "h-14",   // authentication pages
    xl: "h-24 sm:h-28", // intro splash
}

export default function BrandLogo({ size = "md", className, alt = "Lumina logo" }) {
    return (
        <span
            className={cn(
                "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ring-border shadow-soft",
                size === "xl" && "rounded-3xl",
                SIZES[size] || SIZES.md,
                className
            )}
            // The logo's own background is white, so the tile stays white in both themes
            style={{ backgroundColor: "#ffffff" }}
        >
            <img
                src={LOGO_SRC}
                alt={alt}
                width={275}
                height={192}
                decoding="async"
                className="h-full w-auto max-w-none object-contain"
            />
        </span>
    )
}
