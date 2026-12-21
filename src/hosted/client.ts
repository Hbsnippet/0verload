import { create } from "zustand";
import { doc, replace } from "../stores";
import { documentSchema, type Graph } from "../schemas";

type Identity = {
  alias: string;
  teacher: boolean;
  moderator: boolean;
  ai: boolean;
};
type Room = { id: string; owner: string; revision: number; role: string };
type Point = [number, number] | null;
type State = {
  id: string;
  revision: number;
  role: string;
  members: { alias: string; role: string }[];
  people: { alias: string; cursor: Point }[];
};
export const session = create(() => ({
  me: null as Identity | null,
  room: null as State | null,
  rooms: [] as Room[],
  status: "",
  conflict: false,
}));
let token = "",
  interval: number | undefined,
  generation = 0,
  base: Graph | undefined,
  point: Point = null;
const update = session.setState;
class Failure extends Error {
  constructor(
    public code: number,
    reason: string,
  ) {
    super(reason);
  }
}
export async function api<T = unknown>(
  op: string,
  data: unknown = {},
): Promise<T> {
  const response = await fetch("/api/" + op, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(7000),
    redirect: "error",
  });
  const result = await response.json();
  if (!response.ok) throw new Failure(response.status, result.error);
  return result;
}
export async function login(key: string) {
  token = key;
  try {
    const me = await api<Identity>("me");
    update({ me, status: "" });
    await refresh();
  } catch (e) {
    logout();
    throw e;
  }
}
export async function refresh() {
  update({ rooms: await api<Room[]>("rooms") });
}
function viewport() {
  return document.querySelector<HTMLElement>(".react-flow__viewport");
}
function coordinates() {
  const el = viewport(),
    box = el?.getBoundingClientRect();
  if (!el || !box) return;
  const zoom = new DOMMatrix(getComputedStyle(el).transform).a;
  if (!zoom) return;
  return { box, zoom };
}
function move(e: PointerEvent) {
  const frame = coordinates();
  if (
    !frame ||
    !(e.target instanceof Element && e.target.closest(".react-flow")) ||
    doc().demo
  ) {
    point = null;
    return;
  }
  const { box, zoom } = frame;
  const x = (e.clientX - box.left) / zoom,
    y = (e.clientY - box.top) / zoom;
  point = innerWidth <= 600 ? [y / 0.76, x] : [x, y];
}
function removeCursors() {
  document.querySelectorAll(".ol-remote-cursor").forEach((c) => c.remove());
}
function draw(room: State) {
  removeCursors();
  if (doc().demo) return;
  const layer = viewport();
  for (const person of room.people) {
    if (!person.cursor || person.alias === session.getState().me?.alias)
      continue;
    const el = document.createElement("span");
    el.className = "ol-remote-cursor";
    el.textContent = "➤ " + person.alias;
    const [x, y] = person.cursor;
    el.style.left = (innerWidth <= 600 ? y : x) + "px";
    el.style.top = (innerWidth <= 600 ? x * 0.76 : y) + "px";
    layer?.append(el);
  }
}
export function leave() {
  generation++;
  clearInterval(interval);
  document.removeEventListener("pointermove", move);
  removeCursors();
  point = null;
  base = undefined;
  update({ room: null, status: "", conflict: false });
}
export function logout() {
  leave();
  token = "";
  update({ me: null, rooms: [] });
}
export async function connect(id: string, resuming = false) {
  if (!resuming) leave();
  const stamp = generation;
  let pending = false;
  async function poll() {
    if (pending || stamp !== generation) return;
    pending = true;
    try {
      const revision =
        session.getState().room?.revision ?? Number.MAX_SAFE_INTEGER;
      const incoming = await api<State & { graph?: Graph }>("poll", {
        id,
        revision,
        cursor: point,
      });
      if (stamp !== generation) return;
      const { graph, ...room } = incoming;
      if (graph) {
        if (doc().demo || (base && base !== doc().g)) {
          update({
            conflict: true,
            status: "Remote changes waiting. Reload or leave with local edits.",
          });
          return;
        }
        replace(documentSchema.parse(graph));
        base = doc().g;
      }
      update({ room, status: "Connected", conflict: false });
      draw(room);
    } catch (error) {
      if (stamp !== generation) return;
      if (
        error instanceof Failure &&
        (error.code === 403 || error.code === 401)
      ) {
        leave();
        update({ status: "Access revoked" });
        return;
      }
      update({ status: "Disconnected · retrying" });
    } finally {
      pending = false;
    }
  }
  document.addEventListener("pointermove", move);
  interval = window.setInterval(poll, 900);
  await poll();
}
export async function commit() {
  const room = session.getState().room;
  if (!room || doc().demo) return;
  const graph = doc().g,
    stamp = ++generation;
  clearInterval(interval);
  try {
    const { revision } = await api<{ revision: number }>("commit", {
      id: room.id,
      revision: room.revision,
      graph,
    });
    if (stamp !== generation) return;
    base = graph;
    update({ room: { ...room, revision } });
  } finally {
    if (stamp === generation) {
      // Resume polling while preserving the local draft if the room changed.
      await connect(room.id, true);
    }
  }
}
