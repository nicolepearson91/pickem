/**
 * Supabase hands back at most 1,000 rows per request, and drops the rest without
 * an error. This asks page by page until everything has come back.
 * `page(from, to)` must build a fresh query with a stable `.order(...)` and `.range(from, to)`.
 */
export async function selectAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  size = 1000,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw error;
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length < size) return out;
  }
}
