import { useContext } from "react";
import { ThemeContext } from "../context/ThemeContext";
import { Sun, Moon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Icon-only theme switch: light ⇄ navy dark. */
const ThemeToggle = ({ className }) => {
  const { darkMode, setDarkMode } = useContext(ThemeContext);
  const label = darkMode ? "Switch to light theme" : "Switch to dark theme";

  return (
    <button
      type="button"
      onClick={() => setDarkMode(!darkMode)}
      aria-label={label}
      title={label}
      aria-pressed={darkMode}
      className={cn(
        "group relative grid h-11 w-11 place-items-center rounded-full border border-border bg-card text-foreground shadow-soft",
        "transition-[transform,box-shadow,background-color] duration-300 hover:-translate-y-0.5 hover:shadow-lift active:translate-y-0",
        className
      )}
    >
      <Sun
        className={cn("absolute h-5 w-5 text-yellow-400 transition-all duration-500",
          darkMode ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0")}
        aria-hidden="true"
      />
      <Moon
        className={cn("absolute h-5 w-5 text-purple-500 transition-all duration-500",
          darkMode ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100")}
        aria-hidden="true"
      />
    </button>
  );
};

export default ThemeToggle;
