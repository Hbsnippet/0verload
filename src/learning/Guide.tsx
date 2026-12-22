import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  BookOpen,
  Plus,
  X,
  Shapes,
  Target,
  Route,
  RotateCcw,
} from "lucide-react";
import { ModuleMark } from "../components/ModuleMark";
import { fmt } from "../components/Nodes";
import { doc, replace, set, useDoc } from "../stores";
import { preset } from "../templates";
import { useLab } from "./lab";
import { lessonGraph, type runLesson } from "./lesson";
import "./guide.css";

const path = ["Client", "API server", "Database"] as const;
const parts = [
  [
    "Who sends the request?",
    "You tap a photo on your phone. The app asks for that photo. The app making the request is the client.",
  ],
  [
    "Who handles the request?",
    "The API server receives the request. It checks what you asked for and looks for the photo’s details.",
  ],
  [
    "Where are the details?",
    "The database stores information, like which photos belong to you. Connect it to complete the path.",
  ],
  [
    "What happens when a photo goes viral?",
    "The system handles 1,000 reads a second. The API can handle 60,000 and the database can handle 12,000. Which will struggle at 20,000?",
  ],
  [
    "Why do requests fail?",
    "The database can finish 12,000 reads each second. Another 8,000 join a waiting line called a queue. Once all 24,000 spaces fill up, new requests get dropped.",
  ],
  [
    "Let repeated reads take a shortcut",
    "A cache keeps a copy of popular data. Here it answers 95 of every 100 reads. Only the remaining 5 need the database.",
  ],
  [
    "You cleared the queue",
    "The cache took enough work off the database for it to finish the waiting requests. Next, try fixing a bigger surge yourself.",
  ],
];
type Actions = { guide: () => void; challenge: () => void };
const seen = "overload.intro.dismissed";
function dismiss() {
  try {
    localStorage.setItem(seen, "1");
  } catch {
    /* optional preference */
  }
}
export function Welcome({ guide, challenge }: Actions) {
  const [show, change] = useState(() => {
    try {
      return (
        !localStorage.getItem(seen) &&
        !localStorage.getItem("overload") &&
        !location.hash
      );
    } catch {
      return true;
    }
  });
  const visible = useDoc((s) => !s.demo && !!s.g.nodes.length && !s.workspace);
  const practice = useLab((s) => !!s.session);
  if (!show || !visible || practice) return null;
  function hide() {
    dismiss();
    change(false);
  }
  return (
    <div className="start-strip">
      <div>
        <Route />
        <span>
          <strong>New to system design?</strong> Follow a request from a phone
          to a database.
        </span>
      </div>
      <button
        onClick={() => {
          if (
            confirm("Start with a blank canvas? Undo brings back this design.")
          ) {
            hide();
            replace(preset("Blank"));
          }
        }}
      >
        <Shapes />
        Build
      </button>
      <button className="start-guide" onClick={guide}>
        <BookOpen />
        First lesson
      </button>
      <button onClick={challenge}>
        <Target />
        Challenge
      </button>
      <button aria-label="Dismiss getting started" onClick={hide}>
        <X />
      </button>
    </div>
  );
}

export function Blank({
  guide,
  templates,
}: {
  guide: () => void;
  templates: () => void;
}) {
  const done = useLab((s) => !!s.session);
  if (done) return null;
  return (
    <section className="empty-board" aria-label="Start a design">
      <div className="empty-path">
        {path.map((type, i) => (
          <div key={type}>
            {i > 0 && <ArrowRight />}
            <span>
              <ModuleMark type={type} size={34} />
              {type}
            </span>
          </div>
        ))}
      </div>
      <h2>Build your first system</h2>
      <p>Start with a client. Connect it to an API server, then a database.</p>
      <div className="empty-actions">
        <button className="primary" onClick={guide}>
          Build step by step <ArrowRight />
        </button>
        <button onClick={templates}>Templates</button>
      </div>
      <small className="manual-desktop">
        Or add components from the library and drag between their dots.
      </small>
      <small className="manual-phone">
        Or tap Add, then Connect to link two components.
      </small>
    </section>
  );
}

export function Guide({
  close,
  challenge,
}: {
  close: () => void;
  challenge: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, go] = useState(0);
  const [prediction, guess] = useState("");
  const [results, receive] = useState<ReturnType<typeof runLesson>>();
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    const worker = new Worker(new URL("./lesson.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = ({ data }) => {
      receive(data);
      worker.terminate();
    };
    worker.onerror = () => {
      fail(true);
      worker.terminate();
    };
    worker.postMessage(null);
    return () => worker.terminate();
  }, [attempt]);
  const cached = step === 6;
  const stats =
    step < 3 ? undefined : results?.[cached ? 2 : step >= 4 ? 1 : 0];
  const nodes = cached
    ? [...path.slice(0, 2), "Redis cache" as const, path[2]]
    : path;
  function advance(n: number) {
    go(n);
    if (n === 6) dismiss();
    dialog.current?.scrollTo(0, 0);
    dialog.current?.querySelector<HTMLElement>("h2")?.focus();
  }
  function keep() {
    if (
      doc().g.nodes.length &&
      !confirm(
        "Open this system in the editor? This replaces the current design. You can undo the change.",
      )
    )
      return;
    replace(lessonGraph(20000, true));
    set({ paused: false });
    close();
  }
  return (
    <dialog
      className="guide"
      ref={dialog}
      onCancel={close}
      aria-label="First lesson"
    >
      <div className="guide-head">
        <BookOpen /> First lesson <small>Step {step + 1} of 7</small>
        <button aria-label="Close lesson" onClick={close}>
          <X />
        </button>
      </div>
      <div className="guide-meter">
        {parts.map(([title], i) => (
          <i key={title} className={i <= step ? "lit" : ""} />
        ))}
      </div>
      <div className="guide-body">
        <h2 tabIndex={-1}>{parts[step][0]}</h2>
        <p>{parts[step][1]}</p>
        <div className="guide-path" data-running={step >= 3}>
          {nodes.map((type, i) => (
            <div className="guide-part" key={type}>
              {i > 0 && <span className={i < step ? "wire active" : "wire"} />}
              <div
                className={i < step ? "built" : i === step ? "next" : "future"}
              >
                <ModuleMark type={type} size={41} />
                {type}
                {i < step && (
                  <small>
                    {
                      [
                        "Sends",
                        "Handles",
                        cached ? "Reuses" : "Stores",
                        "Stores",
                      ][i]
                    }
                  </small>
                )}
              </div>
            </div>
          ))}
        </div>
        {failed ? (
          <button
            onClick={() => {
              fail(false);
              retry(attempt + 1);
            }}
          >
            Simulation unavailable · Retry
          </button>
        ) : (
          stats && (
            <>
              <div className="guide-readings">
                {(
                  [
                    ["Sent / sec", fmt(stats.rate)],
                    ["Done / sec", fmt(stats.ok)],
                    ["Waiting", fmt(stats.queued)],
                    ["Errors", stats.error.toFixed(0) + "%"],
                  ] as const
                ).map(([name, v]) => (
                  <div key={name}>
                    <small>{name}</small>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              <div className="guide-note">
                After{" "}
                {step === 3
                  ? "6 seconds"
                  : cached
                    ? "6 seconds with a cache"
                    : "6 seconds of heavy traffic"}{" "}
                · {fmt(stats.db)} reads/sec reach the database.
              </div>
            </>
          )
        )}
        {step === 4 && (
          <div className="answer" role="status">
            {prediction === "Database" ? "You got it." : "It’s the database."}{" "}
            The API still has room. The database hits its limit first.
          </div>
        )}
        {cached && stats && results && (
          <div className="answer">
            <Check /> Errors fell from {results[1].error.toFixed(0)}% to{" "}
            {stats.error.toFixed(0)}%. Try changing the read mix in the editor.
            Writes skip the cache.
          </div>
        )}
      </div>
      <div className="guide-foot">
        {step > 0 && (
          <button
            title={cached ? "Restart lesson" : "Previous step"}
            onClick={() => advance(cached ? 0 : step - 1)}
          >
            {cached ? <RotateCcw /> : <ArrowLeft />}
          </button>
        )}
        {step < 3 ? (
          <button className="primary" onClick={() => advance(step + 1)}>
            <Plus />
            {step === 0
              ? "Add client"
              : step === 1
                ? "Connect API server"
                : "Connect database"}
          </button>
        ) : step === 3 ? (
          ["API server", "Database"].map((name) => (
            <button
              key={name}
              disabled={!stats}
              onClick={() => {
                guess(name);
                advance(4);
              }}
            >
              {name}
            </button>
          ))
        ) : cached ? (
          <>
            <button onClick={keep}>Open in editor</button>
            <button className="primary" onClick={challenge}>
              Try a challenge <ArrowRight />
            </button>
          </>
        ) : (
          <button className="primary" onClick={() => advance(step + 1)}>
            {step === 4 ? "Explore a fix" : "Add cache and test"}
            <ArrowRight />
          </button>
        )}
      </div>
    </dialog>
  );
}

// Only coach a first, incomplete request path. Leave custom topologies alone.
export function WiringTip({ phone }: { phone: boolean }) {
  const g = useDoc((s) => s.g);
  const [hidden, hide] = useState(false);
  if (
    hidden ||
    g.nodes.length === 0 ||
    g.nodes.length > 3 ||
    !g.nodes.every((n) => path.some((kind) => kind === n.type))
  )
    return null;
  const [client, api, db] = path.map((kind) =>
    g.nodes.find((n) => n.type === kind),
  );
  const link = (from: string, to: string) =>
    g.edges.some((e) => e.source === from && e.target === to);
  if (client && db && link(client.id, db.id)) return null;
  const tip = !client
    ? "Add a Client. It sends the requests that make your system run."
    : !api && !db
      ? "Add an API server to handle the client’s requests."
      : api && !link(client.id, api.id)
        ? "Connect the client to the API server."
        : api && !db
          ? "Add a Database to store the data the API needs."
          : api && db && !link(api.id, db.id)
            ? "Connect the API server to the database."
            : !api && db && !link(client.id, db.id)
              ? "Connect the client to the database."
              : "";
  if (!tip) return null;
  return (
    <div className="wiring-tip">
      <Route />
      <span role="status">
        {tip}{" "}
        {tip.startsWith("Connect") &&
          (phone
            ? "Tap Connect, then tap the two nodes in order."
            : "Drag the right dot to the next node’s left dot.")}
      </span>
      <button title="Dismiss wiring tip" onClick={() => hide(true)}>
        <X />
      </button>
    </div>
  );
}
