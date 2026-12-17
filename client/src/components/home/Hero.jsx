import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Reveal from "@/components/ui/Reveal";
import { ArrowRight, Sparkles, MessageCircleHeart, Lock, Clock, Flower2, Dumbbell, BookOpen } from "lucide-react";

/**
 * Existing homepage content ("Welcome to Lumina"), kept word-for-word and restyled.
 * Split into sections so the homepage can follow the requested order:
 * Welcome → Prioritize your mental wellbeing → AI Chat → Explore Resources → remaining sections.
 */

// Existing statistics tiles (unchanged values)
const STATS = [
  { value: "24/7", label: "Support Available" },
  { value: "100%", label: "Anonymous & Private" },
  { value: "50K+", label: "Students Supported" },
];

/** "Welcome to Lumina" — the original badge, introduction and statistics. */
export default function Hero() {
  return (
    <section aria-labelledby="welcome-title" className="px-4 py-10 sm:px-6 md:py-14 lg:px-8">
      <div className="mx-auto max-w-5xl text-center">
        <Reveal index={0} className="inline-flex">
          <p id="welcome-title" className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-card px-4 py-2 shadow-soft animate-float">
            <Sparkles className="h-4 w-4 text-honey" aria-hidden="true" />
            <span className="text-sm font-bold gradient-text">Welcome to Lumina</span>
          </p>
        </Reveal>

        <Reveal index={1}>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Explore a modern mental health platform that combines AI support,
            expert counseling, helpful tools, and a positive community.
          </p>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
          {STATS.map((s, i) => (
            <Reveal key={s.label} index={i}>
              <div className="surface surface-hover h-full p-6">
                <div className="mb-1 font-display text-4xl font-semibold text-primary">{s.value}</div>
                <p className="text-sm font-semibold text-muted-foreground">{s.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/** "Prioritize Your, Mental Wellbeing" — the original headline. */
export function PrioritizeSection() {
  return (
    <section aria-labelledby="prioritize-title" className="px-4 pb-4 pt-6 sm:px-6 lg:px-8">
      <Reveal index={0} className="mx-auto max-w-4xl text-center">
        <p className="eyebrow mb-4 justify-center">
          <span aria-hidden="true" className="h-px w-6 bg-primary/40" /> Your sanctuary <span aria-hidden="true" className="h-px w-6 bg-primary/40" />
        </p>
        <h2
          id="prioritize-title"
          className="hero-shine text-4xl font-semibold leading-[1.1] text-foreground md:text-6xl"
          data-shine="Prioritize Your, Mental Wellbeing"
        >
          Prioritize Your,{" "}
          <span className="gradient-text">Mental Wellbeing</span>
        </h2>
      </Reveal>
    </section>
  );
}

/** AI Chat — the original "Start Chat" call to action, presented as a feature section. */
export function AiChatSection() {
  const points = [
    { icon: Clock, text: "Reach out whenever you need to talk" },
    { icon: Lock, text: "Signed-in chats are private to your account and stored encrypted" },
    { icon: MessageCircleHeart, text: "Gentle, judgement-free conversation and suggestions" },
  ];
  return (
    <section aria-labelledby="ai-chat-title" className="px-4 py-8 sm:px-6 lg:px-8">
      <Reveal index={0} className="mx-auto max-w-6xl">
        <div className="relative overflow-hidden rounded-[2rem] border border-border bg-card p-7 shadow-soft md:p-12">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full"
            style={{ background: "radial-gradient(closest-side, rgb(var(--glow) / 0.22), transparent 70%)" }} />
          <div className="relative grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="eyebrow mb-3">AI support</p>
              <h2 id="ai-chat-title" className="text-3xl font-semibold leading-tight text-foreground md:text-4xl">
                Talk it through with <span className="gradient-text">Lumina</span>
              </h2>
              <p className="mt-4 max-w-xl text-muted-foreground md:text-lg">
                Talk to our AI about your feelings and get instant support and suggestions.
              </p>
              <Button asChild size="lg" className="mt-7 w-full sm:w-auto">
                <Link to="/chatbot">
                  Start Chat <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
            <ul className="space-y-3">
              {points.map(({ icon, text }) => { const Icon = icon; return (
                <li key={text} className="flex items-center gap-3 rounded-2xl border border-border bg-background-alt p-4">
                  <span className="icon-tile h-10 w-10 shrink-0"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <span className="text-sm font-semibold text-foreground">{text}</span>
                </li>
              ) })}
            </ul>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/** Explore Resources — the original "Explore Resources" call to action, with shortcuts to each tab. */
export function ExploreResourcesSection() {
  const tiles = [
    { to: "/resources?tab=meditation", icon: Flower2, title: "Meditation", text: "Calming audio sessions for focus, sleep and stress relief." },
    { to: "/resources?tab=exercises", icon: Dumbbell, title: "Exercises", text: "Guided, timed breathing and grounding exercises." },
    { to: "/resources?tab=strategies", icon: BookOpen, title: "Coping strategies", text: "Practical guides you can return to any time." },
  ];
  return (
    <section aria-labelledby="resources-title" className="px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl rounded-[2rem] border border-border/70 bg-card-alt/60 p-7 md:p-12">
        <Reveal index={1} className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow mb-3">Self care</p>
            <h2 id="resources-title" className="text-3xl font-semibold leading-tight text-foreground md:text-4xl">
              Explore <span className="gradient-text">Resources</span>
            </h2>
            <p className="mt-3 max-w-xl text-muted-foreground">Access meditation guides, breathing exercises, and coping strategies.</p>
          </div>
          <Button asChild size="lg" variant="outline" className="w-full shrink-0 sm:w-auto">
            <Link to="/resources">
              Explore Resources <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {tiles.map(({ to, icon, title, text }, i) => { const Icon = icon; return (
            <Reveal key={to} index={i}>
              <Link to={to} className="surface surface-hover group flex h-full flex-col p-6">
                <span className="icon-tile mb-4 h-12 w-12 transition-transform duration-300 group-hover:scale-105"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                <span className="font-display text-xl font-semibold text-foreground">{title}</span>
                <span className="mt-1.5 text-sm text-muted-foreground">{text}</span>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-primary">
                  Open <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </Link>
            </Reveal>
          ) })}
        </div>
      </div>
    </section>
  );
}
