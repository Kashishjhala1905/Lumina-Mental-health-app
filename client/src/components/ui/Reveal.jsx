import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

// One shared IntersectionObserver for every <Reveal> on the page (cheap, no scroll listeners).
let observer = null
const callbacks = new WeakMap()

function observe(el, onEnter) {
    if (typeof IntersectionObserver === "undefined") { onEnter(); return () => {} }
    if (!observer) {
        observer = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue
                callbacks.get(entry.target)?.()
                callbacks.delete(entry.target)
                observer.unobserve(entry.target) // reveal only the first time
            }
        }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 })
    }
    callbacks.set(el, onEnter)
    observer.observe(el)
    return () => { callbacks.delete(el); observer?.unobserve(el) }
}

const prefersReducedMotion = () =>
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * Slides its content in from the left or right the first time it scrolls into view.
 * Use `index` to alternate automatically (even → left, odd → right), or set `from`.
 * Only opacity/transform animate, so there is no layout shift. Reduced motion → shown immediately.
 */
export default function Reveal({ as = "div", index = 0, from, delay = 0, className, children, ...props }) {
    const ref = useRef(null)
    const [revealed, setRevealed] = useState(prefersReducedMotion)
    const Tag = as
    const side = from || (index % 2 === 0 ? "left" : "right")

    useEffect(() => {
        if (revealed || !ref.current) return undefined
        return observe(ref.current, () => setRevealed(true))
    }, [revealed])

    return (
        <Tag
            ref={ref}
            data-from={side}
            data-revealed={revealed}
            style={delay ? { "--reveal-delay": `${delay}ms` } : undefined}
            className={cn("reveal", className)}
            {...props}
        >
            {children}
        </Tag>
    )
}
