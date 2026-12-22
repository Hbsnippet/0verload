import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

const key = "overload.theme";
const system = matchMedia("(prefers-color-scheme: dark)");
const preferred = () => (system.matches ? "dark" : "light");

function initial() {
  try {
    const saved = localStorage.getItem(key);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    /* Storage is optional in private sessions. */
  }
  return null;
}
const saved = initial();
document.documentElement.dataset.theme = saved ?? preferred();

export default function Theme() {
  const [choice, choose] = useState(saved);
  const [automatic, update] = useState(preferred);
  const theme = choice ?? automatic;
  useEffect(() => {
    const sync = () => update(preferred());
    system.addEventListener("change", sync);
    return () => system.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      title={`Switch to ${next} mode`}
      onClick={() => {
        choose(next);
        try {
          localStorage.setItem(key, next);
        } catch {
          /* Keep the in-memory choice. */
        }
      }}
    >
      {theme === "dark" ? <Sun /> : <Moon />}
    </button>
  );
}
