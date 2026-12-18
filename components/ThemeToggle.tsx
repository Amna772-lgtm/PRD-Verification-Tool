"use client";

export function ThemeToggle() {
  return (
    <button
      type="button"
      className="min-h-11 rounded-md px-3 font-medium hover:bg-white/15 focus-visible:outline-white"
      onClick={() => {
        const root = document.documentElement;
        root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
        try {
          localStorage.setItem("theme", root.dataset.theme);
        } catch {
          // Storage can be blocked; the theme then lasts until the page reloads.
        }
      }}
    >
      <span className="dark:hidden">Dark theme</span>
      <span className="hidden dark:inline">Light theme</span>
    </button>
  );
}
