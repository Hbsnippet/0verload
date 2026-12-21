import { type Graph, type Item } from "../schemas";
import { layout, node, preset } from "../templates";

function wire(g: Graph, nodes: Item[], routes: string[]) {
  g.nodes = nodes;
  g.edges = routes.map((route) => ({ source: route[0], target: route[1] }));
  layout(g);
}
type Scenario = {
  title: string;
  tags: string[];
  question: string;
  fault: string;
  fix: string;
  setup: (g: Graph) => void;
  breakIt: (g: Graph) => void;
  repair: (g: Graph) => void;
};
const addCache = (g: Graph) => {
  g.nodes.push(node("Redis cache", "r", 0, 0));
  for (const e of g.edges) if (e.target === "d") e.target = "r";
  g.edges.push({ source: "r", target: "d" });
  layout(g);
};
export const scenarios: Scenario[] = [
  {
    title: "Baseline API",
    tags: ["Read heavy", "Caching"],
    question: "When does the database stop keeping up?",
    fault: "Raise demand to 100k rps",
    fix: "Insert a shared cache",
    setup: () => {},
    breakIt: (g) => (g.rate = 100000),
    repair: addCache,
  },
  {
    title: "Flash sale",
    tags: ["Burst", "Compute"],
    question: "What happens when one server handles the whole sale?",
    fault: "Take one API offline",
    fix: "Add a healthy replica",
    setup: (g) => {
      g.rate = 90000;
      addCache(g);
    },
    breakIt: (g) => (g.nodes[2].down = true),
    repair: (g) => {
      g.nodes.push(node("API server", "z", 0, 0, "API 03"));
      g.edges.push({ source: "l", target: "z" }, { source: "z", target: "r" });
      layout(g);
    },
  },
  {
    title: "Video CDN",
    tags: ["Edge", "Caching"],
    question: "How much origin traffic does a cold cache create?",
    fault: "Lower edge hits to 10%",
    fix: "Increase edge hits to 90%",
    setup: (g) => {
      g.rate = 80000;
      wire(
        g,
        [
          g.nodes[0],
          node("CDN", "e", 0, 0, "Video edge"),
          g.nodes[2],
          g.nodes[4],
        ],
        ["ce", "ea", "ad"],
      );
    },
    breakIt: (g) => (g.nodes[1].ratio = 10),
    repair: (g) => (g.nodes[1].ratio = 90),
  },
  {
    title: "Social feed",
    tags: ["Write heavy", "Storage"],
    question: "Can more cache hits help when writes dominate?",
    fault: "Raise write share to 85%",
    fix: "Increase write capacity to 45k rps",
    setup: (g) => {
      g.rate = 44000;
      g.reads = 80;
      addCache(g);
    },
    breakIt: (g) => (g.reads = 15),
    repair: (g) => (g.nodes[4].capacity = 45000),
  },
  {
    title: "Hot partition",
    tags: ["Skew", "Storage"],
    question: "Why can one database overload while others sit idle?",
    fault: "Route a hot key to shard 1",
    fix: "Distribute the hot key evenly",
    setup: (g) => {
      g.rate = 28000;
      wire(
        g,
        [
          g.nodes[0],
          { ...node("Shard router", "s", 0, 0), skew: 0 },
          ...["d", "e", "f"].map((id, i) =>
            node("Database", id, 0, 0, "Shard " + (i + 1)),
          ),
        ],
        ["cs", "sd", "se", "sf"],
      );
    },
    breakIt: (g) => (g.nodes[1].skew = 85),
    repair: (g) => (g.nodes[1].skew = 0),
  },
  {
    title: "Multi-region checkout",
    tags: ["DNS", "Failover"],
    question: "How does DNS expiry affect regional recovery?",
    fault: "Take East offline",
    fix: "Restore East and wait for TTL",
    setup: (g) => {
      g.rate = 6000;
      g.reads = 25;
      g.latency = [
        [0, 80, 110],
        [80, 0, 140],
        [110, 140, 0],
      ];
      wire(
        g,
        [
          { ...g.nodes[0], region: "Europe" },
          { ...node("DNS", "s", 0, 0), ttl: 3000, region: "Europe" },
          { ...g.nodes[2], region: "East" },
          { ...g.nodes[3], region: "West" },
          { ...node("Database", "d", 0, 0, "Orders E"), region: "East" },
          { ...node("Database", "e", 0, 0, "Orders W"), region: "West" },
        ],
        ["cs", "sa", "sb", "ad", "be"],
      );
    },
    breakIt: (g) => (g.outages = ["East"]),
    repair: (g) => (g.outages = []),
  },
  {
    title: "Async jobs",
    tags: ["Queue", "Worker"],
    question: "How many jobs can the worker finish?",
    fault: "Take the worker offline",
    fix: "Restore at 2k jobs/s",
    setup: (g) => Object.assign(g, preset("Async jobs")),
    breakIt: (g) => (g.nodes[5].down = true),
    repair: (g) => Object.assign(g.nodes[5], { down: false, capacity: 2000 }),
  },
  {
    title: "Blank",
    tags: ["Canvas"],
    question: "What would you build first?",
    fault: "",
    fix: "",
    setup: (g) => Object.assign(g, preset("Blank")),
    breakIt: () => {},
    repair: () => {},
  },
];
export function buildScenario(s: Scenario, stage = 0) {
  const g = preset();
  s.setup(g);
  g.name = s.title;
  g.seed = 42;
  if (stage > 0) s.breakIt(g);
  if (stage > 1) s.repair(g);
  return g;
}
