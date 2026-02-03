import knex, { Knex } from "knex";

const db: Knex = knex({
  client: "pg",
  connection: process.env.DATABASE_URL,
  pool: { min: 0, max: 10 },
});

export default db;
