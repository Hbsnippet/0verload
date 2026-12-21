import { useRef } from "react";
import {
  Undo2,
  Redo2,
  Download,
  Upload,
  Keyboard,
  X,
  Boxes,
} from "lucide-react";
import { documentSchema } from "../schemas";
import { preset } from "../templates";
import { edit, notify, replace, undo, useDoc } from "../stores";
export default function Header() {
  const { g, past, future, demo } = useDoc();
  const dialog = useRef<HTMLDialogElement>(null),
    file = useRef<HTMLInputElement>(null);
  if (demo) return <strong>Guided demo · 45s</strong>;
  return (
    <>
      <input
        aria-label="Architecture name"
        key={g.name}
        className="name"
        defaultValue={g.name}
        maxLength={64}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v && v !== g.name) edit((x) => (x.name = v));
          else e.target.value = g.name;
        }}
      />
      <label className="preset relative">
        <Boxes size={16} />
        Presets
        <select
          aria-label="Presets"
          value=""
          onChange={(e) => {
            if (confirm("Replace this architecture with a preset?"))
              replace(preset(e.target.value));
          }}
        >
          <option value="" disabled>
            Presets
          </option>
          {["Read heavy", "Async jobs", "Blank"].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <nav className="flex">
        <button title="Undo" disabled={!past.length} onClick={() => undo()}>
          <Undo2 />
        </button>
        <button
          title="Redo"
          disabled={!future.length}
          onClick={() => undo(true)}
        >
          <Redo2 />
        </button>
        <button title="Import JSON" onClick={() => file.current?.click()}>
          <Upload />
        </button>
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
              if (confirm("Replace this architecture with the imported graph?"))
                replace(result);
            } catch {
              notify("Invalid Overload JSON. Current graph preserved.");
            }
          }}
        />
        <button
          title="Export JSON"
          onClick={() => {
            const a = document.createElement("a");
            a.download = "overload.json";
            a.href = URL.createObjectURL(
              new Blob([JSON.stringify(g, null, 2)], {
                type: "application/json",
              }),
            );
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          }}
        >
          <Download />
        </button>
        <button title="Shortcuts" onClick={() => dialog.current?.showModal()}>
          <Keyboard />
        </button>
      </nav>
      <dialog ref={dialog}>
        <button
          className="float-right"
          title="Close help"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h3>Keyboard shortcuts</h3>
        <p>
          Space · Pause or resume
          <br />R · Reset simulation
          <br />F · Fit view
          <br />
          Shift + drag · Select multiple
          <br />
          Ctrl / ⌘ + D · Duplicate
          <br />
          Delete · Remove selected nodes or routes
          <br />
          Ctrl / ⌘ + Z · Undo · Shift to redo
          <br />
          Esc · Close inspector
        </p>
        <p>
          Drag from a right port to a left port to connect. Select a route and
          press Delete to disconnect. Select a node to edit limits or simulate
          failure.
        </p>
      </dialog>
    </>
  );
}
