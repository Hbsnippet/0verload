import { useState, useEffect, useRef } from "react";
import {
  X,
  GraduationCap,
  ChevronRight,
  Check,
  Lightbulb,
  BookOpen,
} from "lucide-react";
import { z } from "zod";
import { doc, edit, undo, useDoc } from "../stores";
import { byId, compare, grade, tasks } from "./practice";
import { begin, end, subscribe, update, useLab } from "./lab";
import "./lab.css";

function download(name: string, data: unknown) {
  const a = document.createElement("a");
  a.download = name + ".json";
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const assignment = z
  .object({
    version: z.literal(1),
    type: z.literal("overload-assignment"),
    index: z
      .number()
      .int()
      .min(0)
      .max(tasks.length - 1),
    interview: z.boolean(),
    minutes: z.union([
      z.literal(0),
      z.literal(5),
      z.literal(15),
      z.literal(30),
    ]),
  })
  .strict();
function key(i: number) {
  return "overload.practice.v1." + i;
}
function best(i: number) {
  try {
    return Math.min(
      100,
      Math.max(0, Number(localStorage.getItem(key(i))) || 0),
    );
  } catch {
    return 0;
  }
}
function Timer({ deadline }: { deadline: number }) {
  const [now, tick] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const s = Math.ceil((deadline - now) / 1000);
  return (
    <span>
      {s > 0
        ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0")
        : "Time up"}
    </span>
  );
}
const pointers = [
  ["cache", "Tap Insert cache below"],
  ["b", "Select API 02 and scale it"],
  ["w", "Select Worker and raise its capacity"],
  ["d", "Select Shard 01 and raise its capacity"],
  ["b", "Select API 02 and raise its capacity"],
] as const;

export function LearningBadge({ open }: { open: () => void }) {
  const session = useLab((x) => x.session);
  const demo = useDoc((x) => !!x.demo);
  const graph = useDoc((x) => x.g);
  useEffect(subscribe, []);
  if (!session || demo) return null;
  const [target, direction] = pointers[session.index];
  const solved = session.result?.score === 100 && session.graded === graph;
  const help =
    session.trigger &&
    !session.interview &&
    session.hints >= 2 &&
    !solved &&
    !session.recovery &&
    (target !== "cache" || !graph.nodes.some((n) => n.type === "Redis cache"));
  return (
    <button
      className="learning-badge"
      data-point={help ? target : undefined}
      title="Practice grade and incident timeline"
      onClick={open}
    >
      <GraduationCap />
      <span>{help ? direction : tasks[session.index].name}</span>
      <strong>
        {!session.trigger
          ? "Watch for the fault at 3s"
          : solved
            ? "Review score"
            : "Review & grade"}
      </strong>
      {session.deadline > 0 && <Timer deadline={session.deadline} />}
      <ChevronRight />
    </button>
  );
}
function Advisor() {
  const [out, setOut] = useState<ReturnType<typeof compare> | undefined>();
  const [error, setError] = useState(false);
  const [applied, mark] = useState(false);
  const graph = useDoc((s) => s.g);
  useEffect(() => {
    if (applied) return;
    const worker = new Worker(new URL("./advisor.worker.ts", import.meta.url), {
      type: "module",
    });
    setOut(undefined);
    setError(false);
    const stop = () => {
      worker.terminate();
      clearTimeout(timer);
    };
    const timer = setTimeout(() => {
      stop();
      setError(true);
    }, 10000);
    worker.onmessage = ({ data }) => {
      setOut(data);
      stop();
    };
    worker.onerror = () => {
      setError(true);
      stop();
    };
    worker.postMessage(graph);
    return stop;
  }, [graph, applied]);
  return (
    <div className="lab-card">
      <h2>Capacity advisor</h2>
      <p>
        Rules-based · Two isolated 5 s simulations with the same seed. Compares
        the last second and a sample hourly capacity tariff.
      </p>
      {error ? (
        "Could not finish the comparison. Try a smaller graph."
      ) : out === undefined ? (
        "Running local comparison…"
      ) : !out ? (
        "No saturated node eligible for resizing. Inspect routes, demand and outages."
      ) : (
        <>
          <h2>{out.name}</h2>
          <p>
            {out.input.toFixed(0)} rps in · {out.drops.toFixed(0)} drops/s ·{" "}
            {out.depth} queued
          </p>
          <p>
            Try {out.capacity} rps capacity instead of {out.old} rps. This
            targets the busiest constrained component. The next bottleneck can
            limit improvement.
          </p>
          <div className="lab-list">
            <div>
              Completed{" "}
              <b>
                {out.before} → {out.after} rps
              </b>
            </div>
            <div>
              p95{" "}
              <b>
                {out.p95 ?? "—"} → {out.next ?? "—"} ms
              </b>
            </div>
            <div>
              Capacity cost <b>+ ${out.change.toFixed(5)} USD/h</b>
            </div>
          </div>
          {applied ? (
            <button
              onClick={() => {
                undo();
                mark(false);
              }}
            >
              Undo change
            </button>
          ) : (
            <button
              className="primary"
              onClick={() => {
                edit((g) => (byId(g, out.id).capacity = out.capacity));
                mark(true);
              }}
            >
              Apply capacity
            </button>
          )}
        </>
      )}
    </div>
  );
}
export default function Learning({
  close,
  guide,
}: {
  close: () => void;
  guide: () => void;
}) {
  const s = useLab((x) => x.session);
  const g = useDoc((x) => x.g);
  const [index, pick] = useState(s?.index ?? 0);
  const [interview, toggle] = useState(s?.interview ?? false);
  const [minutes, time] = useState(0);
  const [tab, view] = useState("Practice");
  const [error, warn] = useState("");
  const [solution, show] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const task = tasks[index],
    active = s?.index === index ? s : null;
  const changed = active?.graded !== g;
  const result = active?.result;
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function launch() {
    if (
      confirm(
        "Open a fresh practice copy in the editor? Your initial workspace is available through Restore workspace until reload.",
      )
    ) {
      begin(index, interview, minutes);
      close();
    }
  }
  const scoreHeading = useRef<HTMLHeadingElement>(null);
  function assess() {
    try {
      const score = grade(index, doc().g);
      update({ result: score, graded: g });
      requestAnimationFrame(() =>
        scoreHeading.current?.scrollIntoView({ block: "center" }),
      );
      warn("");
      try {
        localStorage.setItem(
          key(index),
          String(Math.max(best(index), score.score)),
        );
      } catch {
        warn("Storage unavailable. Progress retained only for this session.");
      }
    } catch {
      warn(
        "Required endpoints or links changed. Restore the starter routes and retry.",
      );
      update({ result: undefined, graded: undefined });
    }
  }
  return (
    <dialog
      aria-label="Learning lab"
      className="lab"
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <div className="lab-title">
          <GraduationCap size={22} />
          Learning lab
          <button title="Close learning lab" onClick={close}>
            <X />
          </button>
        </div>
        <div className="lab-row">
          {["Practice", "Incidents", "Advisor", "Classroom"].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              disabled={t === "Advisor" && s?.interview}
              onClick={() => {
                view(t);
                warn("");
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "Advisor" ? (
          <Advisor />
        ) : tab === "Incidents" ? (
          <div className="lab-card">
            <h2>Incident review</h2>
            {!s ? (
              <p>
                Start a practice run to inject a fault after three simulated
                seconds. Use the live charts to diagnose the impact, then return
                for your postmortem.
              </p>
            ) : (
              <>
                <p>
                  First trigger ·{" "}
                  {s.trigger
                    ? tasks[s.index].fault +
                      " at " +
                      (s.trigger / 1000).toFixed(1) +
                      "s"
                    : "Pending"}
                </p>
                <p>First pressure · {s.culprit || "None observed"}</p>
                <p>
                  Impact · {s.impact} terminal failures through recovery or
                  latest sample
                </p>
                <p>
                  Recovery ·{" "}
                  {s.recovery
                    ? (s.recovery / 1000).toFixed(1) + "s after trigger"
                    : "Waiting for ≥99% demand, empty backlog and no errors"}
                </p>
                <div className="lab-list">
                  {s.timeline.map((event, i) => (
                    <div key={i}>{event}</div>
                  ))}
                </div>
                <button
                  onClick={() => {
                    pick(s.index);
                    view("Practice");
                  }}
                >
                  Review practice
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            {tab === "Practice" && !s && (
              <button className="lab-lesson" onClick={guide}>
                <BookOpen />
                <span>
                  New here? Build your first API
                  <small>
                    Follow one request, predict a failure and fix it with a
                    cache.
                  </small>
                </span>
                <ChevronRight />
              </button>
            )}
            <div className="lab-grid">
              <section>
                {tasks.map((t, i) => (
                  <button
                    className="lab-item"
                    key={t.name}
                    aria-pressed={i === index}
                    onClick={() => {
                      pick(i);
                      warn("");
                      show(false);
                    }}
                  >
                    <span>
                      {t.name}
                      <small>
                        {t.tag} · {best(i) ? best(i) + "/100 best" : "No score"}
                        {s?.index === i ? " · Active" : ""}
                      </small>
                    </span>
                    {best(i) === 100 ? <Check /> : <ChevronRight />}
                  </button>
                ))}
              </section>
              <div className="lab-card">
                <h2>{task.name}</h2>
                {tab === "Practice" && !interview && !active?.interview && (
                  <p className="challenge-story">
                    {
                      [
                        "A popular photo gets 100,000 views every second. Can you serve the same photo again without asking the database every time?",
                        "One server goes offline during a sale. Can the remaining servers handle every order?",
                        "Orders are coming in faster than the worker can process them. Can you empty the waiting line?",
                        "Most people are opening the same post. One database gets nearly all the reads. Can you find it and help it keep up?",
                        "A whole region loses power. Can another region take over the traffic?",
                      ][index]
                    }
                  </p>
                )}
                {tab === "Practice" && (
                  <div className="lab-coach">
                    {!active ? (
                      <>
                        <b>How to play</b>
                        <p>
                          Start the challenge. After 3 seconds, a fault hits
                          your system. Fix it on the canvas, then tap{" "}
                          <strong>Review &amp; grade</strong> to test your
                          design.
                        </p>
                      </>
                    ) : (
                      <>
                        <b>
                          {!active.trigger
                            ? "Waiting for the fault"
                            : changed && result
                              ? "Ready to test your changes"
                              : result?.score === 100
                                ? "Challenge solved"
                                : "Your turn"}
                        </b>
                        <p>
                          {!active.trigger
                            ? "Let the simulation run for 3 seconds."
                            : !changed && result?.score === 100
                              ? "Restore your workspace or pick another challenge."
                              : "Choose Grade snapshot to test this design. Every attempt uses the same traffic and fault."}
                        </p>
                        <button onClick={close}>Back to canvas</button>
                      </>
                    )}
                  </div>
                )}
                <p>
                  <strong>Rules</strong> · {task.constraint}
                </p>
                <p>
                  {task.fault} at 3 s · {task.load.toLocaleString()}{" "}
                  requests/sec · Budget ${task.cap.toFixed(2)} USD/h
                </p>
                <details>
                  <summary>Practice rubric · 100 points to pass</summary>
                  <p>
                    Seed 42 · Warm up 3 s, inject, settle 2 s, grade four 1 s
                    windows. The evaluator reconstructs the starter with only
                    permitted edits. Demand, faults, distribution and all other
                    settings stay fixed.
                  </p>
                  <p>
                    30 pts · Mean completion ≥99%
                    <br />
                    20 pts · Worst p95 ≤250 ms
                    <br />
                    20 pts · Errors ≤1% each window
                    <br />
                    20 pts · Completion ≥98% each window and no final backlog
                    <br />
                    10 pts · Hourly budget, $0.04 per node plus $0.50 per
                    million provisioned rps
                  </p>
                </details>
                <div className="lab-row">
                  <label>
                    <input
                      type="checkbox"
                      checked={interview}
                      onChange={(e) => toggle(e.target.checked)}
                    />{" "}
                    Interview on next start
                  </label>
                  {interview && (
                    <select
                      aria-label="Interview timer"
                      value={minutes}
                      onChange={(e) => time(+e.target.value)}
                    >
                      {[0, 5, 15, 30].map((m) => (
                        <option key={m} value={m}>
                          {m ? m + " min" : "No timer"}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {tab === "Classroom" ? (
                  <>
                    <p>
                      Assignments contain only a challenge ID and interview
                      settings. Each student opens an independent local copy.
                      Grade with Practice, then export the editable local
                      result.
                    </p>
                    <div className="lab-row">
                      <button
                        onClick={() =>
                          download("assignment", {
                            version: 1,
                            type: "overload-assignment",
                            index,
                            interview,
                            minutes,
                          })
                        }
                      >
                        Export assignment
                      </button>
                      <button onClick={() => file.current?.click()}>
                        Import assignment
                      </button>
                      <input
                        hidden
                        ref={file}
                        type="file"
                        accept=".json"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (!f) return;
                          try {
                            if (f.size > 2048) throw Error();
                            const a = assignment.parse(
                              JSON.parse(await f.text()),
                            );
                            pick(a.index);
                            toggle(a.interview);
                            time(a.minutes);
                            warn(
                              "Assignment loaded. Open a student copy to begin.",
                            );
                          } catch {
                            warn("Invalid assignment. Workspace unchanged.");
                          }
                        }}
                      />
                      <button className="primary" onClick={launch}>
                        Open student copy
                      </button>
                      {result && (
                        <button
                          disabled={changed}
                          onClick={() =>
                            download("practice-report", {
                              version: 1,
                              editable: true,
                              index,
                              ...result,
                            })
                          }
                        >
                          Export result
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="lab-row">
                      {active && (
                        <button className="primary" onClick={assess}>
                          Grade snapshot
                        </button>
                      )}
                      <button
                        className={active ? "" : "primary"}
                        onClick={launch}
                      >
                        {active ? "Retry" : "Start challenge"}
                      </button>
                      {active && !active.interview && active.hints < 2 && (
                        <button
                          onClick={() => update({ hints: active.hints + 1 })}
                        >
                          <Lightbulb />
                          Hint
                        </button>
                      )}
                    </div>
                    {active &&
                      !active.interview &&
                      task.hints
                        .slice(0, active.hints)
                        .map((t) => <p key={t}>{t}</p>)}
                    {active &&
                      active.hints >= 2 &&
                      !active.interview &&
                      (changed || result?.score !== 100) && (
                        <button onClick={close}>
                          Show me on the canvas <ChevronRight />
                        </button>
                      )}
                    {result && (
                      <>
                        <h2 ref={scoreHeading} aria-live="polite">
                          Practice score · {result.score}/100
                        </h2>
                        <progress
                          className="practice-progress"
                          aria-label="Practice score"
                          value={result.score}
                          max={100}
                        />
                        {!changed && result.score < 100 && (
                          <p>
                            Check the missed targets below. Edit the canvas and
                            grade again. Retry resets this challenge.
                          </p>
                        )}
                        {changed && (
                          <p>
                            Graph changed. Grade again for current evidence.
                          </p>
                        )}
                        <div className="lab-list">
                          {result.checks.map((c) => (
                            <div key={c.name}>
                              <span>
                                {c.name} · {c.pass ? c.weight : 0}/{c.weight}
                                <small>{c.goal}</small>
                                {!c.pass && <small>{c.tip}</small>}
                              </span>
                              <b className={c.pass ? "met" : "missed"}>
                                {c.value}
                              </b>
                            </div>
                          ))}
                        </div>
                        {!active.interview && (
                          <button onClick={() => show(!solution)}>
                            Solution explanation
                          </button>
                        )}
                        {solution && !active.interview && (
                          <p>{task.solution}</p>
                        )}
                      </>
                    )}
                  </>
                )}
                {error && <p role="status">{error}</p>}
              </div>
            </div>
          </>
        )}
        {s && (
          <div className="lab-row">
            <button
              onClick={() => {
                end(true);
                close();
              }}
            >
              Restore workspace
            </button>
            <button
              onClick={() => {
                end(false);
                close();
              }}
            >
              Finish and keep edits
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
