import { compare } from "./practice";
import type { Graph } from "../schemas";
self.onmessage = ({ data }: MessageEvent<Graph>) =>
  self.postMessage(compare(data));
