import { z } from "zod";
export const summary = z.strictObject({
  demand: z.number().nonnegative().max(100000),
  p95: z.number().nonnegative().nullable(),
  errors: z.number().min(0).max(100),
  queued: z.number().int().nonnegative(),
});
// Only permit selection from predefined interventions supported by measured evidence.
export async function advise(config, input) {
  const stats = summary.parse(input);
  const candidates = ["baseline"];
  if (stats.errors > 0) candidates.push("loss");
  if (stats.queued > 0) candidates.push("backlog");
  if (stats.p95 > 200) candidates.push("latency");
  const url = new URL(config.endpoint);
  if (url.protocol !== "https:" || url.username || url.password)
    throw Error("Invalid provider URL");
  const r = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: "Bearer " + config.key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Select the most important issue from " +
            candidates.join(", ") +
            '. Return JSON {"issue":"..."}. p95 is in ms, errors are a percentage.',
        },
        { role: "user", content: JSON.stringify(stats) },
      ],
    }),
  });
  if (!r.ok) throw Error("Provider unavailable");
  const output = await r.json();
  const { issue } = z
    .strictObject({ issue: z.enum(candidates) })
    .parse(JSON.parse(output.choices[0].message.content));
  return { issue, stats };
}
