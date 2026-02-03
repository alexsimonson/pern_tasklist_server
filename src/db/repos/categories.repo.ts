import db from "../knex";

export const UNCATEGORIZED_ID = 1;

export type CategoryRow = {
  id: number;
  name: string;
  sort_order: number | null;
  created_at: string; // timestamptz comes back as string in node-postgres by default
};

const CATEGORY_COLUMNS = ["id", "name", "sort_order", "created_at"] as const;

export async function listCategories(): Promise<CategoryRow[]> {
  return db("categories")
    .select<CategoryRow[]>(...CATEGORY_COLUMNS)
    .orderBy([
      { column: "sort_order", order: "asc", nulls: "last" },
      { column: "name", order: "asc" },
    ]);
}

export async function createCategory(input: {
  name: string;
  sortOrder?: number | null;
}): Promise<CategoryRow> {
  const [row] = await db("categories")
    .insert({
      name: input.name.trim(),
      sort_order: input.sortOrder ?? null,
    })
    .returning<CategoryRow[]>(CATEGORY_COLUMNS as unknown as string[]);

  return row;
}

export async function updateCategory(
  id: number,
  input: { name?: string; sortOrder?: number | null }
): Promise<CategoryRow | null> {
  if (id === UNCATEGORIZED_ID) throw new Error("Cannot modify Uncategorized.");

  const update: Record<string, unknown> = {};
  if (input.name !== undefined) update.name = input.name.trim();
  if (input.sortOrder !== undefined) update.sort_order = input.sortOrder;

  if (Object.keys(update).length === 0) {
    // Nothing to update; treat as "no-op" but still return current row if it exists
    const row = await db("categories")
      .select<CategoryRow[]>(...CATEGORY_COLUMNS)
      .where({ id })
      .first();
    return row ?? null;
  }

  const [row] = await db("categories")
    .where({ id })
    .update(update)
    .returning<CategoryRow[]>(CATEGORY_COLUMNS as unknown as string[]);

  return row ?? null;
}

export async function deleteCategory(id: number): Promise<boolean> {
  if (id === UNCATEGORIZED_ID) throw new Error("Cannot delete Uncategorized.");

  // FK ON DELETE SET DEFAULT in migration moves tasks to Uncategorized automatically
  const deleted = await db("categories").where({ id }).del();
  return deleted > 0;
}
