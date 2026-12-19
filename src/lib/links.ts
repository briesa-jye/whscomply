import type { Action } from "./data";

/**
 * Whether an action came out of a given record. Actions raised now carry the record's id, so renaming the record
 * or having two with the same title cannot mix them up. Older actions only have the title, so they still match by it.
 */
export function actionFrom(
  a: Pick<Action, "source" | "sourceLabel" | "sourceId" | "projectId">,
  source: Action["source"],
  rec: { id: string; title: string; projectId: string },
): boolean {
  if (a.source !== source) return false;
  if (a.sourceId) return a.sourceId === rec.id;
  return a.sourceLabel === rec.title && a.projectId === rec.projectId;
}
