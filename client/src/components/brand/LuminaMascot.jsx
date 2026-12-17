import { cn } from "@/lib/utils"
import mascotWebp from "@/assets/mascot/lumina-mascot.webp"
import mascotPng from "@/assets/mascot/lumina-mascot.png"

// The official Lumina mascot: the user's own brain character, with only its dark background removed
// (transparent WebP + PNG fallback, 461×416). Never stretched: width follows the native aspect ratio.
const W = 461
const H = 416

const SIZES = {
    sm: "w-28",                                   // empty states
    md: "w-48",                                   // loading / small panels
    hero: "w-[15rem] sm:w-[19rem] md:w-[22rem] lg:w-[26rem] xl:w-[28rem]", // homepage hero
}

/**
 * @param {"sm"|"md"|"hero"} size
 * @param {boolean} float     gentle floating animation (disabled for reduced motion by CSS)
 * @param {boolean} glow      soft warm ambient glow behind the character
 * @param {boolean} decorative hide from screen readers when the image adds no information
 */
export default function LuminaMascot({ size = "md", float = false, glow = false, decorative = false, priority = false, className }) {
    return (
        <div className={cn("relative mx-auto shrink-0", SIZES[size] || SIZES.md, className)}>
            {glow && (
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[-12%] rounded-full animate-glow-breathe"
                    style={{
                        background:
                            "radial-gradient(closest-side, rgb(var(--glow) / 0.55), rgb(var(--highlight) / 0.18) 55%, transparent 75%)",
                        filter: "blur(8px)",
                    }}
                />
            )}
            <picture className={cn("relative block", float && "animate-mascot-float will-change-transform")}>
                <source srcSet={mascotWebp} type="image/webp" />
                <img
                    src={mascotPng}
                    width={W}
                    height={H}
                    alt={decorative ? "" : "Lumina mascot: a smiling lavender brain holding a glowing golden star"}
                    aria-hidden={decorative || undefined}
                    loading={priority ? "eager" : "lazy"}
                    fetchPriority={priority ? "high" : undefined}
                    decoding="async"
                    draggable={false}
                    className="relative h-auto w-full select-none drop-shadow-[0_18px_28px_rgb(var(--shadow)/0.18)]"
                />
            </picture>
        </div>
    )
}
