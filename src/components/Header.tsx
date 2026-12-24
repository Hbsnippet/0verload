import { useEffect, useRef, useState } from "react";
import {
  Command,
  Menu,
  X,
  Share2,
  Check,
  Maximize,
  Minimize,
  Search,
  GraduationCap,
  PanelsTopLeft,
} from "lucide-react";
import { documentSchema } from "../schemas";
import { preset } from "../templates";
import { edit, notify, replace, undo, useDoc, doc, set } from "../stores";
export type Panel =
  "share" | "gallery" | "export" | "link" | "learn" | "hosted" | "";
const repository = "https://github.com/Hbsnippet/0verload";
export function focusMode() {
  document.body.classList.toggle("focus");
  set({ fit: doc().fit + 1 });
}
export default function Header({ open }: { open: (m: Panel) => void }) {
  const { g, past, future, demo, saved } = useDoc();
  const menu = useRef<HTMLDialogElement>(null);
  const [compact, setCompact] = useState(
    () => matchMedia("(max-width: 700px)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(max-width: 700px)");
    const update = () => setCompact(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const file = useRef<HTMLInputElement>(null),
    commands = useRef<HTMLDialogElement>(null);
  const [q, query] = useState("");
  const focused = document.body.classList.contains("focus");
  const show = () => {
    query("");
    commands.current?.showModal();
  };
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !document.querySelector("dialog[open], .inspector") &&
        document.body.classList.contains("focus")
      )
        focusMode();
      if (
        !demo &&
        (e.metaKey || e.ctrlKey) &&
        e.key === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [demo]);
  const items: [string, string, () => void, boolean?][] = [
    ["Undo", "⌘ Z", () => undo(), !past.length],
    ["Redo", "⇧ ⌘ Z", () => undo(true), !future.length],
    ["Import JSON", "", () => file.current?.click()],
    [
      "Export JSON",
      "",
      () => {
        const a = document.createElement("a");
        a.download = "overload.json";
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(g, null, 2)], { type: "application/json" }),
        );
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      },
    ],
    ["Export SVG or PNG", "", () => open("export")],
    ...["Read heavy", "Async jobs", "Blank"].map(
      (name) =>
        [
          "Load " + name,
          "",
          () => {
            if (confirm("Replace this architecture?")) replace(preset(name));
          },
        ] as [string, string, () => void],
    ),
  ];
  if (import.meta.env.VITE_HOSTED === "1")
    items.unshift(["Hosted workspace", "", () => open("hosted")]);
  const matches = items.filter(([name]) =>
    name.toLowerCase().includes(q.toLowerCase()),
  );
  const focusButton = (
    <button title={focused ? "Exit focus" : "Focus mode"} onClick={focusMode}>
      {focused ? <Minimize /> : <Maximize />}
      {compact && !demo && "Focus mode"}
    </button>
  );
  const navigation = (
    <>
      {" "}
      <input
        className="name"
        aria-label="Architecture name"
        key={g.name}
        maxLength={64}
        defaultValue={g.name}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v && v !== g.name) edit((x) => (x.name = v));
          else e.target.value = g.name;
        }}
      />
      <button className="command" title="Commands and shortcuts" onClick={show}>
        <Command />
        {compact ? "Import, export & more" : "K"}
      </button>
      <button title="Scenarios" onClick={() => open("gallery")}>
        <PanelsTopLeft />
        <span>Scenarios</span>
      </button>
      <button title="Learn" onClick={() => open("learn")}>
        <GraduationCap />
        <span>Learn</span>
      </button>
      <small className="saved ml-auto">
        {saved ? (
          <>
            <Check size={13} />
            Saved
          </>
        ) : (
          "Local only"
        )}
      </small>
      <a
        className="star"
        href={repository}
        target="_blank"
        rel="noopener noreferrer"
        title="Star Overload on GitHub"
        aria-label="Star Overload on GitHub (opens in a new tab)"
      >
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
        </svg>
        <span>{compact ? "Star on GitHub" : "Star"}</span>
      </a>
      <button title="Share" onClick={() => open("share")}>
        <Share2 />
        <span>Share</span>
      </button>
    </>
  );
  return (
    <>
      {demo ? (
        <strong className="replay-title mr-auto">Incident replay</strong>
      ) : (
        <>
          {compact ? (
            <>
              <button
                className="menu-trigger"
                aria-haspopup="dialog"
                aria-label="Workspace menu"
                onClick={() => menu.current?.showModal()}
              >
                <Menu />
              </button>
              <dialog
                className="project-menu"
                aria-label="Workspace menu"
                ref={menu}
                onClick={(e) => {
                  if (e.target === menu.current) menu.current.close();
                }}
              >
                <div>
                  <div className="menu-heading">
                    Workspace
                    <button
                      aria-label="Close menu"
                      onClick={() => menu.current?.close()}
                    >
                      <X />
                    </button>
                  </div>
                  <div
                    className="project-actions"
                    onClickCapture={(e) => {
                      if ((e.target as Element).closest("a, button"))
                        menu.current?.close();
                    }}
                  >
                    {navigation}
                    {focusButton}
                  </div>
                </div>
              </dialog>
            </>
          ) : (
            navigation
          )}
          <input
            hidden
            type="file"
            accept=".json"
            ref={file}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                if (f.size > 500000) throw Error();
                const result = documentSchema.parse(JSON.parse(await f.text()));
                if (
                  confirm("Replace this architecture with the imported graph?")
                )
                  replace(result);
              } catch {
                notify("Invalid Overload JSON. Current graph preserved.");
              }
            }}
          />
          <dialog
            className="commands"
            ref={commands}
            onClick={(e) => {
              if (e.target === commands.current) commands.current.close();
            }}
          >
            <div>
              {compact && (
                <button
                  className="close-commands"
                  onClick={() => commands.current?.close()}
                >
                  Commands <X />
                </button>
              )}
              <label className="flex gap-2 items-center">
                <Search size={18} />
                <input
                  placeholder="Search commands"
                  autoFocus={!compact}
                  value={q}
                  onChange={(e) => query(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter")
                      commands.current?.querySelector("button")?.click();
                  }}
                />
              </label>
              {matches.map(([name, key, fn, disabled]) => (
                <button
                  title={name}
                  disabled={disabled}
                  key={name}
                  onClick={() => {
                    commands.current?.close();
                    fn();
                  }}
                >
                  {name}
                  <kbd>{key}</kbd>
                </button>
              ))}
              <p>
                Space · Play / pause　 R · Reset　 F · Fit
                <br />
                Shift-drag · Select　 Ctrl / ⌘ D · Duplicate
                <br />
                Delete · Remove selection　 Esc · Close
              </p>
            </div>
          </dialog>
        </>
      )}
      {(!compact || demo) && focusButton}
    </>
  );
}
