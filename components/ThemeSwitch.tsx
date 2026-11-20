"use client";
import { useEffect, useState } from "react";

const MODES = ["system", "light", "dark"] as const;
type Mode = (typeof MODES)[number];

// Runs in <head> before paint so a saved choice never flashes the other theme.
export const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export function ThemeSwitch({ className = "" }: { className?: string }) {
  const [mode, setMode] = useState<Mode>("system");
  useEffect(() => {
    // Watch <html> so the sidebar and Settings switches stay in step.
    const root = document.documentElement;
    const read = () => {
      const t = root.dataset.theme === "light" || root.dataset.theme === "dark" ? root.dataset.theme : undefined;
      setMode(t ?? "system");
      // Browser bar colour: the layout's two theme-color tags follow the device; a picked mode pins both to its own.
      const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
      metas.forEach((m) => { m.dataset.orig ??= m.content; });
      const forced = t && metas.find((m) => m.media.includes(t))?.dataset.orig;
      metas.forEach((m) => { m.content = forced || m.dataset.orig!; });
    };
    read();
    const obs = new MutationObserver(read);
    obs.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);
  const pick = (m: Mode) => {
    const root = document.documentElement;
    if (m === "system") delete root.dataset.theme; else root.dataset.theme = m;
    try { if (m === "system") localStorage.removeItem("theme"); else localStorage.setItem("theme", m); } catch {}
  };
  return (
    <div role="group" aria-label="Theme" className={`seg ${className}`}>
      {MODES.map((m) => (
        <button key={m} type="button" aria-pressed={mode === m} onClick={() => pick(m)} className="flex-1 px-1 capitalize">{m}</button>
      ))}
    </div>
  );
}
