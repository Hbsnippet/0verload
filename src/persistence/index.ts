import { documentSchema, type Graph } from "../schemas";
import { preset } from "../templates";
export function load(): Graph {
  try {
    return documentSchema.parse(JSON.parse(localStorage.overload));
  } catch {
    return preset();
  }
}
export function save(g: Graph) {
  try {
    localStorage.overload = JSON.stringify(g);
    return true;
  } catch {
    return false;
  }
}
