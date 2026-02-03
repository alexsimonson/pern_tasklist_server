/**
 * @param {import("knex").Knex} knex
 */
exports.up = async function up(knex) {
  await knex.raw(`
    -- Categories
    CREATE TABLE categories (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      sort_order INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    -- Seed "Uncategorized" as a sentinel row with id=1
    -- so tasks can safely default to it and onDelete can set default.
    INSERT INTO categories (id, name, sort_order)
    VALUES (1, 'Uncategorized', 0)
    ON CONFLICT (name) DO NOTHING;

    -- Keep the sequence in sync if we inserted id=1 manually
    SELECT setval(pg_get_serial_sequence('categories','id'),
                  GREATEST((SELECT COALESCE(MAX(id), 1) FROM categories), 1));

    -- Tasks
    CREATE TABLE tasks (
      id BIGSERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT, -- future
      category_id BIGINT NOT NULL DEFAULT 1
        REFERENCES categories(id)
        ON DELETE SET DEFAULT,

      is_completed BOOLEAN NOT NULL DEFAULT FALSE,
      completed_at TIMESTAMPTZ,

      is_archived BOOLEAN NOT NULL DEFAULT FALSE,
      archived_at TIMESTAMPTZ,

      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

      -- If completed, completed_at should be present; if not completed, it should be null
      CONSTRAINT tasks_completed_at_consistency
        CHECK (
          (is_completed = TRUE AND completed_at IS NOT NULL)
          OR
          (is_completed = FALSE AND completed_at IS NULL)
        ),

      -- Policy B: only archive if completed; also keep archived_at consistent
      CONSTRAINT tasks_archive_policy_b
        CHECK (
          (is_archived = TRUE AND is_completed = TRUE AND archived_at IS NOT NULL)
          OR
          (is_archived = FALSE AND archived_at IS NULL)
        )
    );

    -- Indexes for your filter/query patterns (category + flags + newest first)
    CREATE INDEX idx_tasks_category_flags_created_at
      ON tasks (category_id, is_archived, is_completed, created_at DESC);

    -- updated_at trigger
    CREATE OR REPLACE FUNCTION set_updated_at()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = now();
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    CREATE TRIGGER trg_tasks_set_updated_at
    BEFORE UPDATE ON tasks
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();
  `);
};

/**
 * @param {import("knex").Knex} knex
 */
exports.down = async function down(knex) {
  await knex.raw(`
    DROP TRIGGER IF EXISTS trg_tasks_set_updated_at ON tasks;
    DROP FUNCTION IF EXISTS set_updated_at();
    DROP TABLE IF EXISTS tasks;
    DROP TABLE IF EXISTS categories;
  `);
};