import Header from "./components/Header";
import "@xyflow/react/dist/style.css";
import "./style.css";
import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import { motion, MotionConfig } from "motion/react";
import { Play } from "lucide-react";
import { demo, useDoc, doc, receive } from "./stores";
import type { Command, Reply } from "./workers/run";
import Workspace from "./components/Workspace";
import { Health, Telemetry } from "./components/Telemetry";
function App() {
  const running = useDoc((d) => !!d.demo);
  useEffect(() => {
    const w = new Worker(new URL("./workers/run.ts", import.meta.url), {
      type: "module",
    });
    function sync() {
      const { id, g, paused } = doc();
      w.postMessage({ id, g, paused } satisfies Command);
    }
    w.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.id === doc().id) receive(data.s);
    };
    sync();
    const off = useDoc.subscribe(sync);
    return () => {
      off();
      w.terminate();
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
          <Header />
          <Health />
          <motion.button
            whileTap={{ scale: 0.96 }}
            className="primary ml-auto"
            onClick={() => demo(running)}
          >
            <Play fill="currentColor" />
            {running ? "Exit demo" : "Run demo"}
          </motion.button>
        </header>
        <Workspace />
        <Telemetry />
      </main>
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
