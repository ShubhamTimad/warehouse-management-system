export type SortDir = "asc" | "desc"

/** Toggle sort: same column flips dir; new column uses ``defaultDir``. */
export function nextColumnSort(
  currentBy: string,
  currentDir: string,
  columnKey: string,
  defaultDir: SortDir = "asc",
): { sort_by: string; sort_dir: SortDir } {
  if (currentBy === columnKey) {
    return { sort_by: columnKey, sort_dir: currentDir === "asc" ? "desc" : "asc" }
  }
  return { sort_by: columnKey, sort_dir: defaultDir }
}
