import { useRef } from "react";
import { useReactFlow, useNodes, useEdges } from "@xyflow/react";
import {
  Plus,
  Waypoints,
  ChevronDown,
  Undo2,
  Redo2,
  Copy,
  Trash2,
  Workflow,
  BoxSelect,
  X,
} from "lucide-react";
import { edit, undo, useDoc } from "../stores";
import { layout } from "../templates";

type Props = {
  library: boolean;
  add: () => void;
  change: (copy?: boolean) => void;
  closeInspector: () => void;
  source: string | null;
  connect: (id: string | null) => void;
};

export function TouchTools({
  library,
  add,
  change,
  closeInspector,
  source,
  connect,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const flow = useReactFlow();
  const { g, past, future } = useDoc();
  const count = useNodes().filter((n) => n.selected).length;
  const links = useEdges().filter((e) => e.selected).length;
  function selectAll(selected: boolean) {
    closeInspector();
    flow.setNodes((nodes) => nodes.map((n) => ({ ...n, selected })));
    flow.setEdges((edges) => edges.map((e) => ({ ...e, selected: false })));
  }
  const all = count > 0 && count === g.nodes.length;
  return (
    <div className="tools touch-tools" role="group" aria-label="Canvas tools">
      {source !== null ? (
        <>
          <span role="status">
            {source
              ? "Tap destination for " +
                g.nodes.find((n) => n.id === source)?.name
              : "Tap a source node"}
          </span>
          <button onClick={() => connect(null)}>
            <X />
            Cancel
          </button>
        </>
      ) : (
        <>
          <button aria-pressed={library} onClick={add}>
            <Plus />
            Add
          </button>
          <button
            disabled={g.nodes.length < 2}
            onClick={() => {
              selectAll(false);
              connect("");
            }}
          >
            <Waypoints />
            Connect
          </button>
          <button onClick={() => dialog.current?.showModal()}>
            Edit{count + links > 0 ? " (" + (count + links) + ")" : ""}
            <ChevronDown />
          </button>
          <button
            aria-label="Undo edit"
            disabled={!past.length}
            onClick={() => undo()}
          >
            <Undo2 />
          </button>
        </>
      )}
      <dialog
        ref={dialog}
        className="edit-menu"
        aria-label="Edit canvas"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <div className="menu-heading">
            Edit canvas
            <button
              aria-label="Close edit menu"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <small>
            {count} of {g.nodes.length} nodes selected · {links} links selected
          </small>
          <div
            onClickCapture={(e) => {
              if ((e.target as Element).closest("button:not(:disabled)"))
                dialog.current?.close();
            }}
          >
            <button disabled={!g.nodes.length} onClick={() => selectAll(!all)}>
              <BoxSelect />
              {all ? "Clear selection" : "Select all nodes"}
            </button>
            <button disabled={!count} onClick={() => change(true)}>
              <Copy />
              Duplicate selection
            </button>
            <button
              disabled={!g.nodes.length}
              onClick={() => {
                closeInspector();
                edit(layout, true);
              }}
            >
              <Workflow />
              Auto-layout
            </button>
            <button disabled={!future.length} onClick={() => undo(true)}>
              <Redo2 />
              Redo edit
            </button>
            <button
              className="remove"
              disabled={!count && !links}
              onClick={() => {
                if (
                  count + links === 1 ||
                  confirm("Delete the selected nodes and links?")
                )
                  change();
              }}
            >
              <Trash2 />
              Delete selection
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
