import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent, MouseEvent } from "react";
import { Pencil, Trash2, X } from "lucide-react";
import type { Item } from "../schemas";
import { ModuleMark } from "./ModuleMark";
import "./node-menu.css";

type Anchor = { id: string; x: number; y: number; touch: boolean };

function targetNode(target: EventTarget) {
  if (
    !(target instanceof Element) ||
    target.closest("button, .react-flow__handle")
  )
    return;
  return target.closest<HTMLElement>(".react-flow__node")?.dataset.id;
}

export function useNodeMenu(enabled: boolean) {
  const [menu, show] = useState<Anchor>();
  const pending = useRef<{ timer: number; x: number; y: number } | null>(null);
  function cancel() {
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
  }
  useEffect(() => {
    window.addEventListener("blur", cancel);
    return () => {
      cancel();
      window.removeEventListener("blur", cancel);
    };
  }, [enabled]);

  const gestures = {
    onPointerDownCapture(e: PointerEvent) {
      cancel();
      const id = targetNode(e.target);
      if (!enabled || !id || !e.isPrimary || e.button !== 0) return;
      const { clientX: x, clientY: y, pointerType } = e;
      const timer = window.setTimeout(() => {
        pending.current = null;
        show({ id, x, y, touch: pointerType !== "mouse" });
      }, 500);
      pending.current = { timer, x, y };
    },
    onPointerMoveCapture(e: PointerEvent) {
      const start = pending.current;
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8)
        cancel();
    },
    onPointerCancelCapture: cancel,
    onPointerUpCapture: cancel,
    onPointerLeave: cancel,
    onContextMenuCapture(e: MouseEvent) {
      const id = targetNode(e.target);
      if (!id || !enabled) return;
      e.preventDefault();
      cancel();
      const native = e.nativeEvent;
      const touch = "pointerType" in native && native.pointerType === "touch";
      show({ id, x: e.clientX, y: e.clientY, touch });
    },
  };
  return { menu, gestures, cancel, close: () => show(undefined) };
}

export function NodeMenu({
  anchor,
  node,
  close,
  edit,
  remove,
}: {
  anchor: Anchor;
  node: Item;
  close: () => void;
  edit: () => void;
  remove: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Releasing a long press can synthesize a click on the newly opened sheet.
  // Only handle pointer clicks that began here. Keyboard clicks have detail 0.
  const pressedHere = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    function position() {
      el.style.left =
        Math.max(8, Math.min(anchor.x, innerWidth - el.offsetWidth - 8)) + "px";
      el.style.top =
        Math.max(8, Math.min(anchor.y, innerHeight - el.offsetHeight - 8)) +
        "px";
    }
    position();
    window.addEventListener("resize", position);
    return () => {
      window.removeEventListener("resize", position);
      el.close();
    };
  }, [anchor]);
  return (
    <dialog
      className="node-menu"
      ref={ref}
      data-touch={anchor.touch}
      aria-label={"Actions for " + node.name}
      onCancel={close}
      onPointerDownCapture={() => {
        pressedHere.current = true;
      }}
      onClickCapture={(e) => {
        if (e.detail && !pressedHere.current) {
          e.preventDefault();
          e.stopPropagation();
        }
        pressedHere.current = false;
      }}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <div className="node-menu-title">
          <ModuleMark type={node.type} size={30} />
          <strong className="truncate">{node.name}</strong>
          <button aria-label="Close node actions" onClick={close}>
            <X />
          </button>
        </div>
        <button
          onClick={() => {
            close();
            edit();
          }}
        >
          <Pencil />
          Edit
        </button>
        <button
          className="node-remove"
          onClick={() => {
            close();
            remove();
          }}
        >
          <Trash2 />
          Delete
        </button>
      </div>
    </dialog>
  );
}
