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
                      if ((e.target as Element).closest("button"))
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
