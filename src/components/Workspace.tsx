import { RoutePicker, type RouteChoice } from "./RoutePicker";
import { NodeMenu, useNodeMenu } from "./NodeMenu";
import { Blank, Welcome, WiringTip } from "../learning/Guide";
import { LearningBadge } from "../learning";
type Navigation = { open: (panel: "gallery" | "lesson" | "learn") => void };
import { TouchTools } from "./TouchTools";
import { Chapters, Signal } from "./Signal";
import { transit } from "../engine";
import {
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  ConnectionLineType,
  type Node,
  type Edge,
} from "@xyflow/react";
import { useEffect, useState, useMemo, useRef } from "react";
import {
  Search,
  Undo2,
  Redo2,
  Boxes,
  ChevronDown,
  PanelLeft,
  Workflow,
  Trash2,
  Copy,
  GripVertical,
} from "lucide-react";
import { Card } from "./Nodes";
import { CanvasGrid, ZoomReadout } from "./CanvasGrid";
import { ModuleMark } from "./ModuleMark";
import { Inspector } from "./Fields";
import { Transport } from "./Transport";
import Flow from "../renderer/Flow";
import { issue, kinds, type Kind, type Item } from "../schemas";
import { node, layout, canInsert } from "../templates";
import { live, doc, edit, notify, set, undo, useDoc, reset } from "../stores";
const types = { card: Card };
function Editor({ open }: Navigation) {
  const [filter, search] = useState("");
  function highlight(id: string) {
    document
      .querySelectorAll<SVGGElement>(".react-flow__edge")
      .forEach((el) =>
        el.classList.toggle(
          "highlight",
          !!id && !!el.dataset.id?.split(">").includes(id),
        ),
      );
  }
  const [route, show] = useState<Edge>();
  const rate = live((x) => (route ? x.s?.flows[route.id] : 0));
  const dest = gTarget(route?.target);
  function gTarget(id?: string) {
    return doc().g.nodes.find((n) => n.id === id);
  }
  const { g, fit, demo, notice, past, future } = useDoc();
  const flow = useReactFlow<Node<Item>, Edge>();
  const [selected, select] = useState(""),
    [palette, toggle] = useState(innerWidth > 920);
  const pendingSelection = useRef<string[]>([]);
  const [source, connect] = useState<string | null>(null);
  const [choice, choose] = useState<RouteChoice>();
  function openRoute(index: number, type?: Kind) {
    if (demo || source !== null || index < 0) return;
    show(undefined);
    select("");
    if (innerWidth <= 920) toggle(false);
    choose({ index, type });
  }
  const actions = useNodeMenu(!demo && source === null);
  const target = g.nodes.find((n) => n.id === actions.menu?.id);
  const [portrait, rotate] = useState(innerWidth <= 600);
  useEffect(() => {
    const resize = () => {
      rotate(innerWidth <= 600);
      if (innerWidth <= 920) toggle(false);
      if (innerWidth <= 600 !== portrait) set({ fit: doc().fit + 1 });
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [portrait]);
  useEffect(() => {
    if (!portrait || demo || (source && !g.nodes.some((n) => n.id === source)))
      connect(null);
  }, [portrait, demo, source, g.nodes]);
  function tap(id: string) {
    if (demo) return;
    if (source === null) {
      select(id);
      return;
    }
    if (!source) {
      if (gTarget(id)?.type === "Database")
        return notify("A database cannot send traffic. Choose another source.");
      connect(id);
      return;
    }
    const edge = { source, target: id };
    const problem = issue(g, edge);
    if (problem) return notify(problem);
    edit((a) => a.edges.push(edge));
    connect(null);
  }
  const nodes = useMemo(
    () =>
      g.nodes.map((data) => ({
        id: data.id,
        data,
        type: "card",
        position: portrait
          ? { x: data.y, y: data.x * 0.76 }
          : { x: data.x, y: data.y },
      })),
    [g.nodes, portrait],
  );
  const edges = useMemo(() => {
    const offline = new Set(
      g.nodes
        .filter((n) => n.down || g.outages?.includes(n.region ?? "East"))
        .map((n) => n.id),
    );
    return g.edges.map((e) => ({
      ...e,
      id: e.source + ">" + e.target,
      className:
        offline.has(e.source) || offline.has(e.target) ? "disconnected" : "",
      type: "smoothstep",
      interactionWidth: portrait ? 46 : 28,
      pathOptions: { borderRadius: 16, offset: 10 },
    }));
  }, [g.edges, g.nodes, g.outages, portrait]);
  useEffect(() => {
    const ids = pendingSelection.current.length
      ? pendingSelection.current
      : flow
          .getNodes()
          .filter((n) => n.selected)
          .map((n) => n.id);
    pendingSelection.current = [];
    flow.setNodes(nodes.map((n) => ({ ...n, selected: ids.includes(n.id) })));
    flow.setEdges(edges);
  }, [nodes, edges, flow]);
  useEffect(() => {
    const timer = setTimeout(
      () =>
        flow.fitView({
          padding: 0.14,
          maxZoom: portrait
            ? Math.min(
                0.72,
                document.querySelector(".board")!.clientHeight /
                  (Math.max(...doc().g.nodes.map((n) => n.x), 0) * 0.76 + 185),
              )
            : Math.min(
                1.07,
                document.querySelector(".board")!.clientWidth /
                  (Math.max(...doc().g.nodes.map((n) => n.x), 0) -
                    Math.min(...doc().g.nodes.map((n) => n.x), 0) +
                    300),
              ),
        }),
      90,
    );
    return () => clearTimeout(timer);
  }, [fit, flow, palette, portrait]);
  useEffect(() => {
    if (
      demo ||
      (selected &&
        selected !== "settings" &&
        !g.nodes.some((n) => n.id === selected))
    )
      select("");
  }, [g, selected, demo]);
  function add(type: Kind, x?: number, y?: number) {
    const box = document.querySelector(".board")!.getBoundingClientRect();
    const p = flow.screenToFlowPosition({
      x: x ?? box.x + box.width / 2 - 80,
      y: y ?? box.y + box.height / 2 - 50,
    });
    if (portrait) Object.assign(p, { x: p.y / 0.76, y: p.x });
    while (
      g.nodes.some(
        (n) =>
          Math.abs(n.x - p.x) < 170 &&
          Math.abs(n.y - p.y) < (portrait ? 210 : 120),
      )
    )
      p.y += portrait ? 220 : 150;
    const id = crypto.randomUUID();
    edit((a) => a.nodes.push(node(type, id, p.x, p.y)), portrait);
    if (doc().g !== g && x === undefined) pendingSelection.current = [id];
    select(x === undefined ? id : "");
    if (innerWidth <= 920) toggle(false);
  }
  function change(copy = false, targetId?: string) {
    const ids = targetId
        ? [targetId]
        : flow
            .getNodes()
            .filter((n) => n.selected)
            .map((n) => n.id),
      links = targetId
        ? []
        : flow
            .getEdges()
            .filter((e) => e.selected)
            .map((e) => e.id);
    if (demo || (!ids.length && !links.length)) return;
    const copies = new Map(
      copy ? ids.map((id) => [id, crypto.randomUUID()] as const) : [],
    );
    const offset = portrait
      ? Math.max(...g.nodes.map((n) => n.y)) -
        Math.min(...g.nodes.map((n) => n.y)) +
        235
      : 150;
    edit((a) => {
      if (copy) {
        const map = copies;
        a.nodes.push(
          ...a.nodes
            .filter((n) => map.has(n.id))
            .map((n) => ({
              ...n,
              id: map.get(n.id)!,
              x: n.x + (portrait ? 0 : 40),
              y: n.y + offset,
            })),
        );
        a.edges.push(
          ...a.edges
            .filter((e) => map.has(e.source) && map.has(e.target))
            .map((e) => ({
              source: map.get(e.source)!,
              target: map.get(e.target)!,
            })),
        );
      } else {
        a.nodes = a.nodes.filter((n) => !ids.includes(n.id));
        a.edges = a.edges.filter(
          (e) =>
            !ids.includes(e.source) &&
            !ids.includes(e.target) &&
            !links.includes(e.source + ">" + e.target),
        );
      }
    }, portrait && copy);
    if (portrait && copy && doc().g !== g)
      pendingSelection.current = [...copies.values()];
    select("");
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && innerWidth <= 920) toggle(false);
      if (
        document.querySelector("dialog[open]") ||
        (e.target as Element).closest(
          "input,select,textarea,[contenteditable],dialog",
        ) ||
        demo
      )
        return;
      const k = e.key.toLowerCase(),
        mod = e.ctrlKey || e.metaKey;
      if (mod && k === "z") undo(e.shiftKey);
      else if (mod && k === "d") change(true);
      else if (k === "delete" || k === "backspace") change();
      else if (k === "escape") {
        select("");
        connect(null);
      } else if (
        k === " " &&
        !(e.target as Element).closest(
          "button, summary, a[href], [role=button]",
        )
      )
        set({ paused: !doc().paused });
      else if (!mod && k === "f") flow.fitView();
      else if (!mod && k === "r") reset();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <div className="workspace flex min-h-0">
      {palette && !demo && (
        <aside className="palette">
          <button className="dismiss" onClick={() => toggle(false)}>
            Close
          </button>
          <h3>
            <Boxes size={17} />
            Library
          </h3>
          <div className="library-search">
            <Search size={15} aria-hidden />
            <input
              type="search"
              aria-label="Filter library"
              placeholder="Find component"
              value={filter}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          {g.edges.length > 0 && (
            <button className="insert-route" onClick={() => openRoute(0)}>
              <Workflow size={16} />
              Insert on route
            </button>
          )}
          {["Compute & routing", "Storage & jobs", "Edge & resilience"].map(
            (label, index) => {
              const group = kinds.filter(
                (type, i) =>
                  (index === 0
                    ? i < 3
                    : index === 1
                      ? i >= 3 && i < 7
                      : i >= 7) &&
                  type.toLowerCase().includes(filter.toLowerCase()),
              );
              return (
                group.length > 0 && (
                  <details key={label} open={!!filter || index < 2}>
                    <summary>
                      {label}
                      <ChevronDown size={14} />
                    </summary>
                    {group.map((type) => {
                      return (
                        <button
                          key={type}
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData("component", type)
                          }
                          onClick={() => {
                            if (type === "Load balancer" && g.edges.length) {
                              const direct = g.edges.findIndex(
                                (e) =>
                                  gTarget(e.target)?.type === "API server" &&
                                  gTarget(e.source)?.type !== "Load balancer",
                              );
                              const first = g.edges.findIndex((e) =>
                                canInsert(g, e, type),
                              );
                              if (first >= 0)
                                return openRoute(
                                  direct >= 0 ? direct : first,
                                  type,
                                );
                            }
                            add(type);
                          }}
                        >
                          <ModuleMark type={type} size={23} />
                          {type}
                          <GripVertical className="ml-auto" size={14} />
                        </button>
                      );
                    })}
                  </details>
                )
              );
            },
          )}
          {filter &&
            !kinds.some((k) =>
              k.toLowerCase().includes(filter.toLowerCase()),
            ) && <p role="status">No components found.</p>}
          <div className="library-foot">
            <span>{g.nodes.length} nodes</span>
            <span>{g.edges.length} links</span>
          </div>
        </aside>
      )}
      <div className="flex flex-col min-w-0 flex-1">
        <div
          {...actions.gestures}
          className="board relative flex-1 min-h-0"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            const type = e.dataTransfer.getData("component") as Kind;
            if (demo || !kinds.includes(type)) return;
            const id = (e.target as Element)
              .closest(".react-flow__edge")
              ?.getAttribute("data-id");
            const index = edges.findIndex((edge) => edge.id === id);
            if (index >= 0 && canInsert(g, g.edges[index], type))
              openRoute(index, type);
            else add(type, e.clientX, e.clientY);
          }}
        >
          <ReactFlow<Node<Item>>
            key={String(portrait)}
            defaultNodes={nodes}
            defaultEdges={edges}
            connectionLineType={ConnectionLineType.SmoothStep}
            nodeTypes={types}
            snapToGrid
            snapGrid={[10, 10]}
            minZoom={0.08}
            deleteKeyCode={null}
            panActivationKeyCode={null}
            nodesDraggable={!demo && source === null}
            nodesConnectable={!demo && source === null}
            elementsSelectable={!demo}
            onNodeMouseEnter={(_, n) => highlight(n.id)}
            onNodeMouseLeave={() => highlight("")}
            onEdgeClick={(_, edge) =>
              openRoute(edges.findIndex((e) => e.id === edge.id))
            }
            onEdgeMouseEnter={(_, e) => show(e)}
            onEdgeMouseLeave={() => show(undefined)}
            onMove={(_, v) =>
              document
                .querySelector(".board")
                ?.classList.toggle("distant", v.zoom < 0.62)
            }
            onPaneClick={() => {
              select("");
              if (innerWidth <= 920) toggle(false);
            }}
            onNodeClick={(_, n) => !actions.menu && tap(n.id)}
            onNodeDragStart={actions.cancel}
            onNodeDragStop={(_, __, list) =>
              edit((a) =>
                list.forEach((n) =>
                  Object.assign(
                    a.nodes.find((v) => v.id === n.id)!,
                    portrait
                      ? { x: n.position.y / 0.76, y: n.position.x }
                      : n.position,
                  ),
                ),
              )
            }
            onConnect={(e) => {
              const problem = issue(g, e);
              if (problem) notify(problem);
              else
                edit((a) =>
                  a.edges.push({ source: e.source, target: e.target }),
                );
            }}
          >
            <CanvasGrid />
            <Controls showInteractive={false} orientation="horizontal">
              <ZoomReadout />
            </Controls>
            <MiniMap
              pannable
              zoomable
              nodeColor="var(--edge)"
              nodeBorderRadius={5}
              maskColor="color-mix(in srgb,var(--canvas) 68%,transparent)"
            />
          </ReactFlow>
          <Flow />
          {!demo && !selected && !g.nodes.length && (
            <Blank
              guide={() => open("lesson")}
              templates={() => open("gallery")}
            />
          )}
          {demo ? <Chapters /> : !selected && <Signal inspect={select} />}
          {route && dest && (
            <div className="route">
              → {dest.name} · {Math.round(rate || 0).toLocaleString()} rps ·{" "}
              {Math.ceil(
                (g.network +
                  dest.delay +
                  transit(g, gTarget(route.source) ?? dest, dest)) /
                  20,
              ) *
                20 +
                20}{" "}
              ms hop{!demo && " · Click to insert"}
            </div>
          )}
          {!demo && portrait && (
            <TouchTools
              library={palette}
              add={() => {
                select("");
                toggle(!palette);
              }}
              change={change}
              closeInspector={() => {
                select("");
                toggle(false);
              }}
              source={source}
              connect={connect}
            />
          )}
          {!demo && !portrait && (
            <div className="tools">
              <button
                aria-pressed={palette}
                title="Components"
                onClick={() => toggle(!palette)}
              >
                <PanelLeft />
              </button>
              <button title="Auto-layout" onClick={() => edit(layout, true)}>
                <Workflow />
                Layout
              </button>
              <span className="tool-rule" />
              <button
                title="Undo edit"
                disabled={!past.length}
                onClick={() => undo()}
              >
                <Undo2 />
              </button>
              <button
                title="Reapply edit"
                aria-label="Redo edit"
                disabled={!future.length}
                onClick={() => undo(true)}
              >
                <Redo2 />
              </button>
              <span className="tool-rule" />
              <button title="Duplicate" onClick={() => change(true)}>
                <Copy />
              </button>
              <button title="Delete selection" onClick={() => change()}>
                <Trash2 />
              </button>
            </div>
          )}
          {selected && !demo && (
            <Inspector key={selected} id={selected} close={() => select("")} />
          )}
          {choice && g.edges[choice.index] && !demo && (
            <RoutePicker
              g={g}
              choice={choice}
              close={() => choose(undefined)}
              standalone={add}
            />
          )}
          {actions.menu && target && !demo && (
            <NodeMenu
              anchor={actions.menu}
              node={target}
              close={actions.close}
              edit={() => {
                flow.setNodes((nodes) =>
                  nodes.map((n) => ({ ...n, selected: n.id === target.id })),
                );
                flow.setEdges((edges) =>
                  edges.map((e) => ({ ...e, selected: false })),
                );
                select(target.id);
              }}
              remove={() => change(false, target.id)}
            />
          )}
          {notice && <div role="alert">{notice}</div>}
        </div>
        {!demo && g.nodes.length > 0 && g.nodes.length <= 3 && (
          <WiringTip phone={portrait} />
        )}
        <Welcome guide={() => open("lesson")} challenge={() => open("learn")} />
        <LearningBadge open={() => open("learn")} />
        <Transport
          settings={() => {
            connect(null);
            select("settings");
          }}
        />
      </div>
    </div>
  );
}
export default function Workspace({ open }: Navigation) {
  return (
    <ReactFlowProvider>
      <Editor open={open} />
    </ReactFlowProvider>
  );
}
