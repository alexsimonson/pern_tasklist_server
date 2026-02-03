import db from "../knex";
import { UNCATEGORIZED_ID } from "./categories.repo";

export type TaskRow = {
  id: number;
  title: string;
  description: string | null;
  category_id: number;

  is_completed: boolean;
  completed_at: string | null;

  is_archived: boolean;
  archived_at: string | null;

  created_at: string;
  updated_at: string;
};

const TASK_COLUMNS = [
  "id",
  "title",
  "description",
  "category_id",
  "is_completed",
  "completed_at",
  "is_archived",
  "archived_at",
  "created_at",
  "updated_at",
] as const;

type ListTasksInput = {
  categoryId?: number;
  showCompleted?: boolean;
  showArchived?: boolean;
};

export async function listTasks(input: ListTasksInput): Promise<TaskRow[]> {
  const categoryId = input.categoryId ?? UNCATEGORIZED_ID;
  const showCompleted = input.showCompleted ?? false;
  const showArchived = input.showArchived ?? false;

  const q = db("tasks").select<TaskRow[]>(TASK_COLUMNS as unknown as string[]);

  // Category filter always applies
  q.where("category_id", categoryId);

  // Default filters: hide archived + completed unless toggled on
  if (!showArchived) q.andWhere("is_archived", false);
  if (!showCompleted) q.andWhere("is_completed", false);

  q.orderBy("created_at", "desc");
  return q;
}

export async function createTask(input: {
  title: string;
  categoryId?: number;
  description?: string | null;
}): Promise<TaskRow> {
  const [row] = await db("tasks")
    .insert({
      title: input.title.trim(),
      description: input.description ?? null,
      category_id: input.categoryId ?? UNCATEGORIZED_ID,
    })
    .returning<TaskRow[]>(TASK_COLUMNS as unknown as string[]);

  return row;
}

export async function updateTask(
  id: number,
  patch: {
    title?: string;
    description?: string | null;
    categoryId?: number;
    isCompleted?: boolean;
    isArchived?: boolean;
  }
): Promise<TaskRow | null> {
  const update: Record<string, unknown> = {};

  if (patch.title !== undefined) update.title = patch.title.trim();
  if (patch.description !== undefined) update.description = patch.description;
  if (patch.categoryId !== undefined) update.category_id = patch.categoryId;

  // Completion transition: sets/clears completed_at
  if (patch.isCompleted !== undefined) {
    const isCompleted = Boolean(patch.isCompleted);
    update.is_completed = isCompleted;
    update.completed_at = isCompleted ? db.fn.now() : null;

    // If uncompleting, also unarchive to stay consistent with Policy B constraint
    if (!isCompleted) {
      update.is_archived = false;
      update.archived_at = null;
    }
  }

  // Archive transition: sets/clears archived_at
  if (patch.isArchived !== undefined) {
    const isArchived = Boolean(patch.isArchived);
    update.is_archived = isArchived;
    update.archived_at = isArchived ? db.fn.now() : null;
  }

  if (Object.keys(update).length === 0) {
    const row = await db("tasks")
      .select<TaskRow[]>(TASK_COLUMNS as unknown as string[])
      .where({ id })
      .first();
    return row ?? null;
  }

  const [row] = await db("tasks")
    .where({ id })
    .update(update)
    .returning<TaskRow[]>(TASK_COLUMNS as unknown as string[]);

  return row ?? null;
}

export async function deleteTask(id: number): Promise<boolean> {
  const deleted = await db("tasks").where({ id }).del();
  return deleted > 0;
}
