import { createServer } from "vite";
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  optimizeDeps: { noDiscovery: true },
});
try {
  const { Engine } = await server.ssrLoadModule("/src/engine/index.ts");
  const { preset, cache, replica } = await server.ssrLoadModule(
    "/src/templates/index.ts",
  );
  const g = preset(),
    e = new Engine();
  g.rate = 100000;
  const start = performance.now();
  for (let i = 0; i < 2250; i++) {
    if (i === 650) cache(g);
    if (i === 1200) g.nodes[2].down = true;
    if (i === 1700) replica(g, "b");
    e.tick(g);
    if (i % 5 === 0) e.snapshot(g);
  }
  console.log({
    ms: performance.now() - start,
    served: e.snapshot(g).ok,
    generated: e.generated,
  });
} finally {
  await server.close();
}
