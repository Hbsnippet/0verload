import { useEffect, useRef } from "react";
import { live, doc } from "../stores";

// Keep the dash on the actual SVG route, even through a rounded corner.
function sample(path: SVGPathElement, d: string | null) {
  const length = path.getTotalLength();
  const count = Math.max(2, Math.min(1024, Math.ceil(length / 3)));
  const points = Array.from({ length: count + 1 }, (_, i) =>
    path.getPointAtLength((i * length) / count),
  );
  return { length, points, d, phase: 0.25 };
}

export default function Flow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!,
      root = canvas.parentElement!;
    const paths = new WeakMap<SVGPathElement, ReturnType<typeof sample>>();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const style = getComputedStyle(document.documentElement);
    const ink = (name: string) => style.getPropertyValue(name).trim();
    let frame = 0,
      last = 0;
    function paint(now: number) {
      frame = requestAnimationFrame(paint);
      const still = reduced.matches || doc().paused;
      const dt = still ? 0 : Math.min(50, now - last) / 1000;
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
      ctx.lineCap = ctx.lineJoin = "round";
      const s = live.getState().s;
      if (!s) return;
      const normal = ink("--blue"),
        fault = ink("--red"),
        busy = ink("--amber");
      const { g } = doc();
      const offline = new Set(
        g.nodes
          .filter((n) => n.down || g.outages?.includes(n.region ?? "East"))
          .map((n) => n.id),
      );
      let budget = 500;
      for (const path of root.querySelectorAll<SVGPathElement>(
        ".react-flow__edge-path",
      )) {
        const key = path.closest("[data-id]")?.getAttribute("data-id") || "";
        const rate = s.flows[key];
        if (!rate) continue;
        const [source, target] = key.split(">");
        if (offline.has(source) || offline.has(target)) continue;
        const m = path.getScreenCTM();
        if (!m) continue;
        const d = path.getAttribute("d");
        let data = paths.get(path);
        if (!data || data.d !== d) {
          const previous = data?.phase;
          data = sample(path, d);
          if (previous != null) data.phase = previous;
          paths.set(path, data);
        }
        const { points, length } = data;
        const pixels = length * Math.hypot(m.a, m.b);
        if (pixels < 10) continue;
        const node = s.nodes[target];
        ctx.strokeStyle = node?.drops
          ? fault
          : node?.depth || (node?.util ?? 0) >= 90
            ? busy
            : normal;
        ctx.lineWidth = 2.8;
        // Interpolate between samples for smooth subpixel movement at every zoom.
        const point = (progress: number) => {
          const index = progress * (points.length - 1);
          const i = Math.min(Math.floor(index), points.length - 2);
          const a = points[i],
            b = points[i + 1];
          const x = a.x + (b.x - a.x) * (index - i),
            y = a.y + (b.y - a.y) * (index - i);
          return {
            x: m.a * x + m.c * y + m.e - box.left,
            y: m.b * x + m.d * y + m.f - box.top,
          };
        };
        const count = still ? 1 : Math.min(4, 1 + Math.floor(length / 230));
        const speed = 50 + Math.log10(rate + 1) * 12;
        // Integrate velocity. Recomputing a phase from total elapsed time
        // would make packets jump whenever demand or path length changes.
        data.phase = (data.phase + dt / Math.max(1.25, length / speed)) % 1;
        for (let i = 0; i < count && budget > 0; i++, budget--) {
          const phase = still ? 0.5 : (data.phase + i / count) % 1;
          const width = Math.min(10 / pixels, 0.23);
          const start = phase * (1 - width);
          ctx.globalAlpha = Math.min(1, phase * 8, (1 - phase) * 8);
          const a = point(start),
            b = point(start + width);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          if (still) {
            const dx = (b.x - a.x) * 0.45,
              dy = (b.y - a.y) * 0.45;
            ctx.moveTo(b.x - dx + dy * 0.7, b.y - dy - dx * 0.7);
            ctx.lineTo(b.x, b.y);
            ctx.lineTo(b.x - dx - dy * 0.7, b.y - dy + dx * 0.7);
          } else {
            for (let j = 1; j <= 4; j++) {
              const p = point(start + (width * j) / 4);
              ctx.lineTo(p.x, p.y);
            }
          }
          ctx.stroke();
        }
      }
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
