import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Check, Copy, Download, GitFork, Search, X } from "lucide-react";
import { type Graph } from "../schemas";
import { live, replace, useDoc } from "../stores";
import { diagram, download, vector, raster } from "./render";
import { shareURL, readFragment, anonymous } from "./share";
import { scenarios, buildScenario } from "./scenarios";
import "./styles.css";

const titles = {
  link: "Review shared experiment",
  gallery: "Scenario gallery",
  share: "Share experiment",
  export: "Export architecture",
};
type Props = { mode: keyof typeof titles; close: () => void };

function json(g: Graph) {
  download(
    new Blob([JSON.stringify(g, null, 2)], { type: "application/json" }),
    "json",
  );
}
// SVG images render in a separate document and cannot inherit the app palette.
function subscribeTheme(update: () => void) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}
const isLight = () => document.documentElement.dataset.theme === "light";

function GraphPreview({ graph }: { graph: Graph }) {
  const light = useSyncExternalStore(subscribeTheme, isLight);
  return <Preview svg={diagram(graph, light, undefined, true).svg} />;
}
function Preview({ svg }: { svg: string }) {
  return (
    <img
      className="olPreview"
      alt="Architecture preview"
      src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)}
    />
  );
}
function launch(g: Graph, close: () => void) {
  if (confirm("Replace the current architecture? You can undo this change.")) {
    replace(structuredClone(g));
    close();
  }
}
function Gallery({ close }: Pick<Props, "close">) {
  const [query, setQuery] = useState(""),
    [chosen, choose] = useState(0),
    [stage, selectStage] = useState(0);
  const results = scenarios.filter((s) =>
    [s.title, s.question, ...s.tags]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const s = results[chosen];
  const g = s && buildScenario(s, stage);
  return (
    <>
      <div className="olSearch">
        <Search size={16} />
        <input
          type="search"
          placeholder="Find a scenario or tag"
          aria-label="Find a scenario or tag"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            choose(0);
            selectStage(0);
          }}
        />
      </div>
      {s && g ? (
        <div className="olLibrary">
          <div className="olOptions">
            {results.map((option, i) => (
              <button
                key={option.title}
                aria-pressed={i === chosen}
                onClick={() => {
                  choose(i);
                  selectStage(0);
                }}
              >
                {option.title}
                <small>{option.tags.join(" · ")}</small>
              </button>
            ))}
          </div>
          <div className="olDetails">
            <GraphPreview graph={g} />
            <h2>{s.title}</h2>
            <p>{s.question}</p>
            {s.fault && (
              <div className="olStages">
                {["Original workload", s.fault, s.fix].map((label, i) => (
                  <button
                    key={label}
                    aria-pressed={stage === i}
                    onClick={() => selectStage(i)}
                  >
                    <span>{["Start", "Fault", "Fix"][i]}</span>
                    {label}
                  </button>
                ))}
              </div>
            )}
            <div className="olActions">
              <button className="primary" onClick={() => launch(g, close)}>
                <GitFork />
                Fork scenario
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p>No scenarios found. Try “Caching” or “Queue”.</p>
      )}
    </>
  );
}
function Incoming({ close }: Pick<Props, "close">) {
  const [g] = useState(() => {
    try {
      return readFragment(location.hash);
    } catch {
      return null;
    }
  });
  if (!g)
    return (
      <p role="status">
        Invalid, unsupported or oversized experiment. Your workspace is
        unchanged.
      </p>
    );
  return (
    <>
      <GraphPreview graph={g} />
      <p>
        Seed {g.seed} · {g.speed}× speed · {g.timeout} ms deadline · {g.network}{" "}
        ms per link
      </p>
      <div className="olActions">
        <button onClick={close}>Keep current</button>
        <button className="primary" onClick={() => launch(g, close)}>
          Open shared graph
        </button>
      </div>
    </>
  );
}
function Share({ g }: { g: Graph }) {
  const [copy, setCopy] = useState(""),
    link = useMemo(() => shareURL(location.href, g), [g]);
  return (
    <>
      <GraphPreview graph={anonymous(g)} />
      <p>
        Anyone with the link can preview your topology and settings. Titles,
        node names, identifiers and live metrics are excluded. The fragment
        stays in the browser.
      </p>
      {link ? (
        <input
          className="olURL"
          aria-label="Share URL"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
      ) : (
        <p>
          Too large for a share link. Download an anonymous JSON file instead.
        </p>
      )}
      <div className="olActions">
        <button onClick={() => json(anonymous(g))}>
          <Download />
          Anonymous JSON
        </button>
        {link && (
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopy("Copied");
              } catch {
                setCopy(
                  "Clipboard unavailable. Select the link to copy it manually or download JSON.",
                );
              }
            }}
          >
            {copy === "Copied" ? <Check /> : <Copy />}
            {copy === "Copied" ? "Copied" : "Copy link"}
          </button>
        )}
      </div>
      <div role="status">{copy}</div>
    </>
  );
}
function Export({ g }: { g: Graph }) {
  const [light, theme] = useState(isLight),
    [legend, toggle] = useState(true),
    [stats] = useState(() => live.getState().s),
    [error, message] = useState(""),
    [busy, setBusy] = useState(false);
  const image = useMemo(
    () => diagram(g, light, legend ? stats : undefined),
    [g, stats, legend, light],
  );
  return (
    <>
      <Preview svg={image.svg} />
      <div className="olChecks">
        <label>
          <input
            type="checkbox"
            checked={light}
            onChange={(e) => theme(e.target.checked)}
          />
          Light background
        </label>
        <label>
          <input
            type="checkbox"
            checked={legend && !!stats}
            disabled={!stats}
            onChange={(e) => toggle(e.target.checked)}
          />
          Metric snapshot
        </label>
      </div>
      <p>
        Images include the full graph and its labels. PNG uses 2× resolution up
        to 8,192 px per side and 16 megapixels. JSON saves editable settings
        only.
      </p>
      <div className="olActions">
        <button onClick={() => json(g)}>JSON</button>
        <button onClick={() => download(vector(image.svg), "svg")}>SVG</button>
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              download(await raster(image), "png");
              message("");
            } catch {
              message("Could not create a PNG. Try the vector export.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <Download />
          {busy ? "Rendering…" : "PNG"}
        </button>
      </div>
      <div role="status">{error}</div>
    </>
  );
}
export default function Portable({ mode, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const g = useDoc((d) => d.g);
  function dismiss() {
    if (mode === "link")
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
    dialog.current?.close();
    close();
  }
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={titles[mode]}
      className={"olPortable ol" + mode}
      onCancel={dismiss}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="olTitle">
        <h2>{titles[mode]}</h2>
        <button title="Close" onClick={dismiss}>
          <X />
        </button>
      </div>
      {mode === "gallery" ? (
        <Gallery close={dismiss} />
      ) : mode === "link" ? (
        <Incoming close={dismiss} />
      ) : mode === "share" ? (
        <Share g={g} />
      ) : (
        <Export g={g} />
      )}
    </dialog>
  );
}
