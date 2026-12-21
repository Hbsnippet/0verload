import { useEffect, useRef, useState } from "react";
import { tasks, starter, grade } from "../learning/practice";
import { documentSchema, type Graph } from "../schemas";
import { doc, live, replace } from "../stores";
import {
  api,
  commit,
  connect,
  leave,
  login,
  logout,
  refresh,
  session,
} from "./client";
import "./style.css";
type Listing = { id: string; name: string; version: number; owner: string };
type Ticket = { id: string; template: string; reason: string };
type Assignment = {
  id: string;
  teacher: string;
  student: string;
  challenge: string;
  submitted: number;
};

export default function Hosted({ close }: { close: () => void }) {
  const { me, room, status, conflict, rooms } = session();
  const [note, show] = useState(""),
    [busy, wait] = useState(false),
    [page, setPage] = useState("Rooms");
  const [items, list] = useState<Listing[]>([]),
    [tickets, report] = useState<Ticket[]>([]),
    [assignments, assign] = useState<Assignment[]>([]);
  const [code, setCode] = useState(""),
    [query, search] = useState(""),
    [invite, share] = useState(""),
    [student, choose] = useState(""),
    [challenge, pick] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  async function run(fn: () => Promise<unknown>) {
    if (busy) return;
    wait(true);
    show("");
    try {
      await fn();
    } catch (e) {
      show(e instanceof Error ? e.message : "Please reconnect.");
    } finally {
      wait(false);
    }
  }
  function resetState() {
    logout();
    setPage("Rooms");
    list([]);
    report([]);
    assign([]);
    share("");
    show("");
    setCode("");
    choose("");
  }
  async function catalog() {
    list(await api("find", { query }));
    if (me?.moderator) report(await api("reports"));
  }
  async function classroom() {
    assign(await api("tasks"));
  }
  function load(graph: Graph) {
    if (!confirm("Leave the room and replace the local graph?")) return;
    leave();
    replace(documentSchema.parse(graph));
    close();
  }
  async function open(id: string) {
    share("");
    await connect(id);
    await refresh();
  }
  async function publish(id?: string) {
    if (
      !confirm(
        "Publish the current graph, including all labels, to everyone on this server?",
      )
    )
      return;
    await api("publish", { id, graph: doc().g });
    search("");
    list(await api("find", { query: "" }));
    show("Published");
  }
  return (
    <dialog
      className="ol-hosted"
      ref={dialog}
      onCancel={close}
      aria-label="Self-hosted workspace"
    >
      <div className="ol-row">
        <strong>Shared workspace</strong>
        <span>{me?.alias}</span>
        {me && (
          <button disabled={busy} onClick={resetState}>
            Sign out
          </button>
        )}
        <button onClick={close}>Close</button>
      </div>
      {!me ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              const key = code;
              setCode("");
              await login(key);
            });
          }}
        >
          <p>
            Use the access token issued by the server administrator. It stays in
            memory for this tab.
          </p>
          <div className="ol-row">
            <input
              aria-label="Access token"
              placeholder="Access token"
              type="password"
              required
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button className="primary" disabled={busy}>
              Sign in
            </button>
          </div>
        </form>
      ) : (
        <>
          <fieldset disabled={busy}>
            <div className="ol-row">
              {[
                "Rooms",
                "Exchange",
                "Classroom",
                ...(me.ai ? ["AI review"] : []),
              ].map((label) => (
                <button
                  key={label}
                  aria-pressed={page === label}
                  onClick={() =>
                    run(async () => {
                      setPage(label);
                      if (label === "Exchange") await catalog();
                      if (label === "Classroom") await classroom();
                      if (label === "Rooms") await refresh();
                    })
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            {page === "Rooms" && (
              <>
                <p>
                  {status}{" "}
                  {room && " · " + room.role + " · revision " + room.revision}
                </p>
                {room ? (
                  <>
                    <div className="ol-row">
                      <span>
                        Here · {room.people.map((p) => p.alias).join(", ")}
                      </span>
                      {room.role !== "viewer" && (
                        <button
                          className="primary"
                          disabled={conflict}
                          onClick={() => run(commit)}
                        >
                          Commit edits
                        </button>
                      )}
                      <button
                        onClick={() =>
                          confirm("Discard local edits and reload?") &&
                          run(() => open(room.id))
                        }
                      >
                        Reload room
                      </button>
                      <button
                        onClick={() => {
                          leave();
                          share("");
                        }}
                      >
                        Leave
                      </button>
                    </div>
                    <p>
                      Close this panel to edit. Edits remain local until
                      committed. Everyone runs the simulation independently.
                      Cursor sharing stays active until you leave.
                    </p>
                    {room.role === "owner" && (
                      <>
                        <div className="ol-row">
                          {["editor", "viewer"].map((role) => (
                            <button
                              key={role}
                              onClick={() =>
                                run(async () =>
                                  share(
                                    (
                                      await api<{ invite: string }>("invite", {
                                        id: room.id,
                                        role,
                                      })
                                    ).invite,
                                  ),
                                )
                              }
                            >
                              Invite {role}
                            </button>
                          ))}
                        </div>
                        {invite && (
                          <label>
                            Single use · 10 minutes
                            <input
                              aria-label="Invite code"
                              readOnly
                              value={invite}
                              onFocus={(e) => e.target.select()}
                            />
                          </label>
                        )}
                        {room.members
                          .filter((m) => m.alias !== me.alias)
                          .map((m) => (
                            <div key={m.alias} className="ol-row">
                              {m.alias} · {m.role}
                              <button
                                onClick={() =>
                                  run(async () => {
                                    await api("revoke", {
                                      id: room.id,
                                      alias: m.alias,
                                    });
                                    share("");
                                  })
                                }
                              >
                                Revoke
                              </button>
                            </div>
                          ))}
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <p>
                      Create a private room with the current graph. Joining or
                      reopening a room loads its current revision and shares
                      your cursor.
                    </p>
                    <div className="ol-row">
                      <button
                        onClick={() =>
                          run(async () =>
                            open(
                              (
                                await api<{ id: string }>("create", {
                                  graph: doc().g,
                                })
                              ).id,
                            ),
                          )
                        }
                      >
                        Create room
                      </button>
                      <input
                        aria-label="Join code"
                        placeholder="Invitation code"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                      />
                      <button
                        disabled={!code}
                        onClick={() =>
                          confirm("Replace local graph?") &&
                          run(async () => {
                            const { id } = await api<{ id: string }>("join", {
                              invite: code,
                            });
                            setCode("");
                            await open(id);
                          })
                        }
                      >
                        Join
                      </button>
                    </div>
                    {rooms.map((r) => (
                      <button
                        key={r.id}
                        onClick={() =>
                          confirm("Load this room instead of local graph?") &&
                          run(() => open(r.id))
                        }
                      >
                        {r.owner} · {r.id.slice(0, 8)} · {r.role} · r
                        {r.revision}
                      </button>
                    ))}
                  </>
                )}
              </>
            )}
            {page === "Exchange" && (
              <>
                <p>Free community templates. Fork creates a local copy.</p>
                <div className="ol-row">
                  <input
                    aria-label="Search templates"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                    placeholder="Find templates"
                  />
                  <button onClick={() => run(catalog)}>Search</button>
                  <button onClick={() => run(() => publish())}>
                    Publish current
                  </button>
                </div>
                {items.map((i) => (
                  <div className="ol-row" key={i.id}>
                    <strong>{i.name}</strong>
                    {i.owner} · v{i.version}
                    <button
                      onClick={() =>
                        run(async () =>
                          load(
                            (await api<{ graph: Graph }>("fork", { id: i.id }))
                              .graph,
                          ),
                        )
                      }
                    >
                      Fork
                    </button>
                    {i.owner === me.alias ? (
                      <button onClick={() => run(() => publish(i.id))}>
                        Publish update
                      </button>
                    ) : (
                      <button
                        onClick={() =>
                          run(async () => {
                            const reason = prompt(
                              "Reason for review, up to 64 characters",
                            )?.trim();
                            if (reason) {
                              await api("report", { id: i.id, reason });
                              show("Report filed");
                            }
                          })
                        }
                      >
                        Report
                      </button>
                    )}
                    {(me.moderator || me.alias === i.owner) && (
                      <button
                        onClick={() =>
                          confirm("Remove all published versions?") &&
                          run(async () => {
                            await api("unpublish", { id: i.id });
                            await catalog();
                          })
                        }
                      >
                        Unpublish
                      </button>
                    )}
                  </div>
                ))}
                {tickets.map((t) => (
                  <div className="ol-row" key={t.id}>
                    Reported ·{" "}
                    {items.find((i) => i.id === t.template)?.name || t.template}{" "}
                    · {t.reason}
                    <button
                      onClick={() =>
                        run(async () => {
                          await api("dismiss", { id: t.id });
                          await catalog();
                        })
                      }
                    >
                      Dismiss
                    </button>
                    <button
                      onClick={() =>
                        run(async () => {
                          await api("unpublish", { id: t.template });
                          await catalog();
                        })
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </>
            )}
            {page === "Classroom" && (
              <>
                {me.teacher && (
                  <div className="ol-row">
                    <input
                      aria-label="Student alias"
                      placeholder="Student alias"
                      value={student}
                      onChange={(e) => choose(e.target.value)}
                    />
                    <select
                      aria-label="Challenge"
                      value={challenge}
                      onChange={(e) => pick(+e.target.value)}
                    >
                      {tasks.map((t, i) => (
                        <option key={t.name} value={i}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() =>
                        run(async () => {
                          await api("assign", {
                            alias: student,
                            challenge: tasks[challenge].name,
                          });
                          await classroom();
                        })
                      }
                    >
                      Assign
                    </button>
                  </div>
                )}
                <p>
                  Submissions are visible only to the assigning teacher.
                  Submitting again replaces your prior graph.
                </p>
                {assignments.map((a) => {
                  const i = tasks.findIndex((t) => t.name === a.challenge);
                  return (
                    <div key={a.id} className="ol-row">
                      <strong>{a.challenge}</strong>
                      {a.teacher} → {a.student} ·{" "}
                      {a.submitted ? "Submitted" : "Assigned"}
                      {i < 0 ? (
                        "Upgrade to open"
                      ) : me.alias === a.student ? (
                        <>
                          <button onClick={() => load(starter(i))}>
                            Open starter
                          </button>
                          <button
                            onClick={() =>
                              confirm("Send current graph to your teacher?") &&
                              run(async () => {
                                await api("submit", {
                                  id: a.id,
                                  graph: doc().g,
                                });
                                await classroom();
                              })
                            }
                          >
                            Submit graph
                          </button>
                        </>
                      ) : (
                        <button
                          disabled={!a.submitted}
                          onClick={() =>
                            run(async () => {
                              const { graph } = await api<{ graph: Graph }>(
                                "result",
                                { id: a.id },
                              );
                              const result = grade(
                                i,
                                documentSchema.parse(graph),
                              );
                              show(
                                "Practice score · " +
                                  result.score +
                                  "/100 · " +
                                  result.checks
                                    .map((c) => c.name + " " + c.value)
                                    .join(" · "),
                              );
                            })
                          }
                        >
                          Grade
                        </button>
                      )}
                    </div>
                  );
                })}
              </>
            )}
            {page === "AI review" && me.ai && (
              <>
                <p>
                  Optional external provider. Sends only demand, error
                  percentage, queue depth and p95. Your provider may bill the
                  operator.
                </p>
                <button
                  onClick={() =>
                    run(async () => {
                      const s = live.getState().s;
                      if (
                        !s ||
                        !confirm(
                          "Send these four aggregate measurements for AI review now?",
                        )
                      )
                        return;
                      const { issue } = await api<{ issue: string }>("advice", {
                        summary: {
                          demand: s.offered,
                          errors: s.error,
                          queued: s.depth,
                          p95: s.p95,
                        },
                        optIn: true,
                      });
                      const messages: Record<string, string> = {
                        loss:
                          s.error.toFixed(1) +
                          "% failures · inspect dropped requests",
                        baseline:
                          s.offered + " rps · compare a second load level",
                        latency: s.p95 + " ms p95 · inspect slow routes",
                        backlog: s.depth + " pending · inspect capacity",
                      };
                      show("Provider priority · " + messages[issue]);
                    })
                  }
                >
                  Send aggregate metrics
                </button>
              </>
            )}
          </fieldset>
        </>
      )}
      <output role="status">{busy ? "Working…" : note}</output>
    </dialog>
  );
}
