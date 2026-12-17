import { createContext, useCallback, useEffect, useRef, useState } from "react";

// eslint-disable-next-line react-refresh/only-export-components
export const ThemeContext = createContext();

const readSaved = () => {
  try { return localStorage.getItem("theme") !== "light"; } catch { return true; }
};

/**
 * Navy dark is the default Lumina theme; "light" is the lavender-white theme.
 * The choice is saved in localStorage ("theme") and applied before first paint by index.html.
 * API unchanged: { darkMode, setDarkMode } (+ toggleTheme).
 */
export const ThemeProvider = ({ children }) => {
  const [darkMode, setDarkModeState] = useState(readSaved);
  const firstRun = useRef(true);

  useEffect(() => {
    const root = document.documentElement;
    // Smooth colour cross-fade only when the user switches (not on first load)
    let timer;
    if (!firstRun.current) {
      root.classList.add("theme-transition");
      timer = window.setTimeout(() => root.classList.remove("theme-transition"), 400);
    }
    firstRun.current = false;

    root.classList.toggle("dark", darkMode);
    try { localStorage.setItem("theme", darkMode ? "dark" : "light"); } catch { /* private mode */ }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", darkMode ? "#0b0f1a" : "#fbf9fe");
    return () => window.clearTimeout(timer);
  }, [darkMode]);

  // Keep several open tabs in sync
  useEffect(() => {
    const onStorage = (e) => { if (e.key === "theme") setDarkModeState(e.newValue === "dark"); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setDarkMode = useCallback((value) => setDarkModeState(value), []);
  const toggleTheme = useCallback(() => setDarkModeState((d) => !d), []);

  return (
    <ThemeContext.Provider value={{ darkMode, setDarkMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};
