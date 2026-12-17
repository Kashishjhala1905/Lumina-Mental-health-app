import { useState } from "react"
import { RefreshCw } from "lucide-react"
import { QUOTES, nextQuoteIndex, pickQuoteIndex } from "@/lib/quotes"

/**
 * A randomly chosen uplifting quote. The choice is made once per visit (stable across re-renders and
 * in-app navigation); "Another thought" swaps it with a gentle fade. It never rotates on its own.
 */
export default function QuoteDisplay() {
    const [index, setIndex] = useState(pickQuoteIndex)
    const quote = QUOTES[index]
    const long = quote.text.length > 110

    return (
        <figure className="relative">
            <span aria-hidden="true" className="pointer-events-none absolute -left-2 -top-10 select-none font-display text-[7rem] leading-none text-primary/15 sm:-left-4 sm:text-[9rem]">“</span>
            <div key={index} className="quote-fade-enter" aria-live="polite">
                <blockquote
                    className={
                        "relative font-display font-medium leading-[1.12] tracking-tight text-foreground " +
                        (long ? "text-[1.85rem] sm:text-4xl xl:text-[2.75rem]" : "text-[2.1rem] sm:text-5xl xl:text-[3.6rem]")
                    }
                >
                    {quote.text}
                </blockquote>
                <figcaption className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span aria-hidden="true" className="h-px w-10 bg-primary/40" />
                    <span className="font-bold text-foreground">{quote.author}</span>
                    {quote.source && <cite className="not-italic text-muted-foreground">{quote.source}</cite>}
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary">{quote.topic}</span>
                </figcaption>
            </div>
            <button
                type="button"
                onClick={() => setIndex((i) => nextQuoteIndex(i))}
                className="group mt-7 inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-2 text-sm font-bold text-muted-foreground shadow-soft transition-colors hover:border-primary/40 hover:text-foreground"
            >
                <RefreshCw className="h-4 w-4 transition-transform duration-500 group-hover:rotate-180" aria-hidden="true" />
                Another thought
            </button>
        </figure>
    )
}
