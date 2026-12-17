import { Link } from "react-router-dom";
import BrandLogo from "./BrandLogo";
import ThemeToggle from "./ThemeToggle";
import { cn } from "@/lib/utils";

/**
 * Lumina brand header (replaces the old horizontal navbar).
 * Left: official logo + name. Right: theme toggle only. Navigation lives in the floating rail
 * (desktop/tablet) and the bottom bar (mobile); the profile menu is at the bottom of the rail.
 * Kept under the name `Navbar` so every existing page picks it up unchanged.
 */
export default function Navbar({ className }) {
  return (
    <header className={cn("relative z-30", className)}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-full focus:bg-gradient-primary focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="group flex items-center gap-3 rounded-2xl" aria-label="Lumina home">
          <BrandLogo size="md" alt="" className="transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105" />
          <span className="font-display text-2xl font-semibold tracking-tight text-foreground">Lumina</span>
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}

export { Navbar as BrandHeader };
