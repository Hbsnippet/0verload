import { useEffect, useRef } from "react";
import { live, doc } from "../stores";
export default function Flow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!,
      root = canvas.parentElement!;
    const paths = new WeakMap<
      SVGPathElement,
      { d: string | null; points: DOMPoint[] }
    >();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const style = getComputedStyle(document.documentElement);
    const ink = (name: string) => style.getPropertyValue(name).trim();
    let frame = 0,
      t = 0,
      last = 0;
    function paint(now: number) {
      frame = requestAnimationFrame(paint);
      if (!reduced.matches && !doc().paused) t += Math.min(50, now - last);
      last = now;
      const box = canvas.getBoundingClientRect(),
        r = devicePixelRatio;
      if (
        canvas.width !== Math.round(box.width * r) ||
        canvas.height !== Math.round(box.height * r)
      ) {
        canvas.width = Math.round(box.width * r);
        canvas.height = Math.round(box.height * r);
      }
      ctx.setTransform(r, 0, 0, r, 0, 0);
      ctx.clearRect(0, 0, box.width, box.height);
      const s = live.getState().s;
      const normal = ink("--blue"),
        fault = ink("--red"),
        busy = ink("--amber");
      let budget = 500;
      root
        .querySelectorAll<SVGPathElement>(".react-flow__edge-path")
        .forEach((path) => {
          const key = path.closest("[data-id]")?.getAttribute("data-id") || "",
            rate = s?.flows[key],
            matrix = path.getScreenCTM();
          if (!rate || !matrix) return;
          let data = paths.get(path);
          const d = path.getAttribute("d");
          if (!data || data.d !== d) {
            const length = path.getTotalLength();
            data = {
              d,
              points: Array.from({ length: 121 }, (_, i) =>
                path.getPointAtLength((i * length) / 120),
              ),
            };
            paths.set(path, data);
          }
          const m = s?.nodes[key.split(">")[1]];
          if (
            doc().g.nodes.some(
              (n) =>
                (n.down || doc().g.outages?.includes(n.region ?? "East")) &&
                key.split(">").includes(n.id),
            )
          )
            return;
          const color = m?.drops
            ? fault
            : m?.depth || (m?.util ?? 0) >= 90
              ? busy
              : normal;
          const count = Math.ceil(Math.log10(rate + 1) * 0.9);
          for (let i = 0; i < count && budget-- > 0; i++) {
            const p =
              data.points[
                Math.floor(((t / 1600 + i / count) % 1) * 120)
              ].matrixTransform(matrix);
            ctx.beginPath();
            ctx.fillStyle = color;
            ctx.arc(p.x - box.left, p.y - box.top, 2, 0, 2 * Math.PI);
            ctx.fill();
          }
        });
    }
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <canvas
      ref={ref}
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden
    />
  );
}
