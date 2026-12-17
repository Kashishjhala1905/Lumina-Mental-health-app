import LuminaMascot from "@/components/brand/LuminaMascot"
import QuoteDisplay from "./QuoteDisplay"

function Sparkle({ className, size = 18, delay = "0s" }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} className={className} style={{ animationDelay: delay }}>
            <path d="M12 0c.6 5.6 3.4 8.6 12 12-8.6 3.4-11.4 6.4-12 12-.6-5.6-3.4-8.6-12-12C8.6 8.6 11.4 5.6 12 0Z" fill="currentColor" />
        </svg>
    )
}

/** Homepage hero: today's quote on the left, the Lumina mascot on the right. */
export default function HeroSection() {
    return (
        <section aria-labelledby="hero-title" className="px-4 pb-6 pt-2 sm:px-6 lg:px-8">
            <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] border border-border bg-gradient-warm shadow-soft">
                {/* Gentle light in the corner, like sun through a window */}
                <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-[28rem] w-[28rem] rounded-full"
                    style={{ background: "radial-gradient(closest-side, rgb(var(--glow) / 0.28), transparent 70%)" }} />
                <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full"
                    style={{ background: "radial-gradient(closest-side, rgb(var(--caramel) / 0.12), transparent 70%)" }} />

                <div className="relative grid items-center gap-6 px-6 py-10 sm:px-10 md:py-14 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10 lg:px-14 lg:py-16">
                    <div className="order-2 lg:order-1">
                        <p id="hero-title" className="eyebrow mb-8">
                            <span aria-hidden="true" className="h-px w-6 bg-primary/40" />
                            A thought for today
                        </p>
                        <QuoteDisplay />
                        <p className="mt-8 max-w-xl text-sm leading-relaxed text-muted-foreground">
                            Take a slow breath and give yourself a moment. Kind words can lift a day, and when things feel
                            heavy, talking to someone you trust or a professional can help too.
                        </p>
                    </div>

                    <div className="relative order-1 flex justify-center lg:order-2">
                        <Sparkle className="absolute left-[8%] top-[10%] text-honey animate-float" size={20} />
                        <Sparkle className="absolute right-[6%] top-[26%] text-honey/80 animate-float" size={14} delay="1.2s" />
                        <Sparkle className="absolute bottom-[14%] left-[16%] text-caramel/60 animate-float" size={12} delay="2.1s" />
                        <LuminaMascot size="hero" float glow priority />
                    </div>
                </div>
            </div>
        </section>
    )
}
