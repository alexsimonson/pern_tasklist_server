import "dotenv/config";
import express, { Request, Response } from "express";
import cors from "cors";

import { parseBool, parseIntStrict } from "./utils/parse";
import * as categoriesRepo from "./db/repos/categories.repo";
import * as tasksRepo from "./db/repos/tasks.repo";

const app = express();

/* ---------------- middleware ---------------- */

app.use(cors());
app.use(express.json());

/* ---------------- health ---------------- */

app.get("/health", (_req: Request, res: Response) => {
  res.json({ ok: true });
});

/* ======================================================
   CATEGORIES (per design doc)
   GET    /categories
   POST   /categories
   PATCH  /categories/:id
   DELETE /categories/:id
   ====================================================== */

// GET /categories
app.get("/categories", async (_req, res) => {
  try {
    const categories = await categoriesRepo.listCategories();
    res.json(categories);
  } catch {
    res.status(500).json({ error: "Failed to fetch categories" });
  }
});

// POST /categories
app.post("/categories", async (req, res) => {
  try {
    const { name, sortOrder } = req.body as {
      name?: unknown;
      sortOrder?: unknown;
    };

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ error: "name is required" });
    }

    const created = await categoriesRepo.createCategory({
      name: name.trim(),
      sortOrder:
        sortOrder === undefined || sortOrder === null
          ? null
          : Number(sortOrder),
    });

    res.status(201).json(created);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// PATCH /categories/:id
app.patch("/categories/:id", async (req, res) => {
  try {
    const id = parseIntStrict(req.params.id);
    const { name, sortOrder } = req.body as {
      name?: unknown;
      sortOrder?: unknown;
    };

    const updated = await categoriesRepo.updateCategory(id, {
      name: typeof name === "string" ? name.trim() : undefined,
      sortOrder:
        sortOrder === undefined
          ? undefined
          : sortOrder === null
          ? null
          : Number(sortOrder),
    });

    if (!updated) {
      return res.status(404).json({ error: "Category not found" });
    }

    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /categories/:id
app.delete("/categories/:id", async (req, res) => {
  try {
    const id = parseIntStrict(req.params.id);
    const ok = await categoriesRepo.deleteCategory(id);

    if (!ok) {
      return res.status(404).json({ error: "Category not found" });
    }

    res.status(204).send();
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/* ======================================================
   TASKS (per design doc)
   GET    /tasks?categoryId=&showCompleted=&showArchived=
   POST   /tasks
   PATCH  /tasks/:id
   DELETE /tasks/:id (optional)
   ====================================================== */

// GET /tasks
app.get("/tasks", async (req, res) => {
  try {
    const categoryId = req.query.categoryId
      ? parseIntStrict(req.query.categoryId)
      : undefined;

    const showCompleted = parseBool(req.query.showCompleted, false);
    const showArchived = parseBool(req.query.showArchived, false);

    const tasks = await tasksRepo.listTasks({
      categoryId,
      showCompleted,
      showArchived,
    });

    res.json(tasks);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST /tasks
app.post("/tasks", async (req, res) => {
  try {
    const { title, categoryId, description } = req.body as {
      title?: unknown;
      categoryId?: unknown;
      description?: unknown;
    };

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ error: "title is required" });
    }

    const created = await tasksRepo.createTask({
      title: title.trim(),
      categoryId:
        categoryId === undefined ? undefined : parseIntStrict(categoryId),
      description:
        typeof description === "string"
          ? description
          : description === null
          ? null
          : undefined,
    });

    res.status(201).json(created);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// PATCH /tasks/:id
app.patch("/tasks/:id", async (req, res) => {
  try {
    const id = parseIntStrict(req.params.id);
    const body = req.body as Record<string, unknown>;

    const updated = await tasksRepo.updateTask(id, {
      title:
        typeof body.title === "string" ? body.title.trim() : undefined,
      description:
        body.description === null
          ? null
          : typeof body.description === "string"
          ? body.description
          : undefined,
      categoryId:
        body.categoryId === undefined
          ? undefined
          : parseIntStrict(body.categoryId),
      isCompleted:
        body.isCompleted === undefined
          ? undefined
          : Boolean(body.isCompleted),
      isArchived:
        body.isArchived === undefined
          ? undefined
          : Boolean(body.isArchived),
    });

    if (!updated) {
      return res.status(404).json({ error: "Task not found" });
    }

    res.json(updated);
  } catch (err: any) {
    // DB constraints enforce archive-only-if-completed
    res.status(400).json({ error: err.message });
  }
});

// DELETE /tasks/:id (optional)
app.delete("/tasks/:id", async (req, res) => {
  try {
    const id = parseIntStrict(req.params.id);
    const ok = await tasksRepo.deleteTask(id);

    if (!ok) {
      return res.status(404).json({ error: "Task not found" });
    }

    res.status(204).send();
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/* ---------------- startup ---------------- */

const PORT = Number(process.env.PORT ?? 3001);

app.listen(PORT, () => {
  console.log(`API running at http://localhost:${PORT}`);
});
