import Theme from "./components/Theme";
import { lazy, Suspense } from "react";
const Hosted =
  import.meta.env.VITE_HOSTED === "1" ? lazy(() => import("./hosted")) : null;
import Learning from "./learning";
import { Guide } from "./learning/Guide";
import Portable from "./portable";
import Header, { focusMode, type Panel } from "./components/Header";
import "@xyflow/react/dist/style.css";
import "./style.css";
import "./polish.css";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { motion, MotionConfig } from "motion/react";
import { Play, X } from "lucide-react";
import { demo, useDoc, doc, receive, set } from "./stores";
import type { Command, Reply } from "./workers/run";
import Workspace from "./components/Workspace";
import { Health, Telemetry } from "./components/Telemetry";
import "./industrial.css";
function App() {
  const [panel, open] = useState<Panel | "lesson">(
    location.hash.startsWith("#ol=") ? "link" : "",
  );
  const running = useDoc((d) => !!d.demo);
  useEffect(() => {
    const hash = () => {
      if (location.hash.startsWith("#ol=")) open("link");
    };
    window.addEventListener("hashchange", hash);
    const w = new Worker(new URL("./workers/run.ts", import.meta.url), {
      type: "module",
    });
    function sync() {
      const { id, g, paused, spike } = doc();
      w.postMessage({ id, g, paused, spike } satisfies Command);
    }
    w.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.id !== doc().id) return;
      if (data.finished && data.finished === doc().spike) set({ spike: 0 });
      receive(data.s);
    };
    sync();
    const off = useDoc.subscribe((next, previous) => {
      if (
        next.g !== previous.g ||
        next.id !== previous.id ||
        next.paused !== previous.paused ||
        next.spike !== previous.spike
      )
        sync();
    });
    return () => {
      off();
      w.terminate();
      window.removeEventListener("hashchange", hash);
    };
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <main>
        <header>
          <div className="logo">
            <i />
            Overload
          </div>
          <Header open={open} />
          <Theme />
          <Health />
          <motion.button
            whileTap={{ scale: 0.96 }}
            className="primary ml-auto"
            onClick={() => demo(running)}
          >
            {running ? <X /> : <Play fill="currentColor" />}
            {running ? "Exit demo" : "Run demo"}
          </motion.button>
        </header>
        <div className="recording">
          <button title="Leave focus" onClick={focusMode}>
            Esc · Exit focus
          </button>
          {!running && <button onClick={() => demo()}>Run demo</button>}
        </div>
        <Workspace open={open} />
        <Telemetry />
      </main>
      {panel === "hosted" && Hosted && (
        <Suspense>
          <Hosted close={() => open("")} />
        </Suspense>
      )}
      {panel === "lesson" ? (
        <Guide close={() => open("")} challenge={() => open("learn")} />
      ) : panel === "learn" ? (
        <Learning guide={() => open("lesson")} close={() => open("")} />
      ) : panel && panel !== "hosted" ? (
        <Portable mode={panel} close={() => open("")} />
      ) : null}
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
