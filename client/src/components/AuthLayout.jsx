import { Link } from "react-router-dom"
import { ArrowLeft, Lock, Heart, Sparkles } from "lucide-react"
import LuminaMascot from "@/components/brand/LuminaMascot"
import ThemeToggle from "@/components/ThemeToggle"

/**
 * Calm, focused frame for sign-in, sign-up and password pages: a warm brand panel with the mascot
 * (large screens) beside the form card. Only presentation — each page keeps its own form logic.
 */
export default function AuthLayout({ children }) {
    return (
        <div className="relative min-h-screen px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-6xl items-center justify-between">
                <Link to="/" className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Lumina
                </Link>
                <ThemeToggle />
            </div>

            <main id="main-content" className="mx-auto mt-6 grid max-w-6xl items-center gap-10 lg:mt-10 lg:grid-cols-[1fr_minmax(0,28rem)] lg:gap-16">
                {/* Brand panel (hidden on small screens to keep the form first) */}
                <section aria-hidden="true" className="relative hidden overflow-hidden rounded-[2.5rem] border border-border bg-gradient-warm p-10 shadow-soft lg:block">
                    <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full"
                        style={{ background: "radial-gradient(closest-side, rgb(var(--glow) / 0.3), transparent 70%)" }} />
                    <p className="eyebrow relative">Lumina</p>
                    <p className="relative mt-3 max-w-md font-display text-4xl font-semibold leading-tight text-foreground">
                        A warm, safe space to <span className="gradient-text">care for your mind.</span>
                    </p>
                    <LuminaMascot size="md" float glow decorative className="relative my-8 w-64" />
                    <ul className="relative space-y-3 text-sm font-semibold text-muted-foreground">
                        <li className="flex items-center gap-3"><span className="icon-tile h-9 w-9"><Lock className="h-4 w-4" /></span> Your conversations and check-ins stay private to you</li>
                        <li className="flex items-center gap-3"><span className="icon-tile h-9 w-9"><Heart className="h-4 w-4" /></span> Go at your own pace, there's no right way to feel</li>
                        <li className="flex items-center gap-3"><span className="icon-tile h-9 w-9"><Sparkles className="h-4 w-4" /></span> Tools for calm, reflection and connection</li>
                    </ul>
                </section>

                <div className="flex justify-center [&>*]:w-full [&>*]:max-w-md">
                    {children}
                </div>
            </main>
        </div>
    )
}
