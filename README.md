Here are some common commands to run
These should be run in this directory unless otherwise specified

Migrations to latest
npx knex migrate:latest --env development

Rollback the most recent batch of migrations
npx knex migrate:rollback --env development

Rollback database to a clean and empty state
npx knex migrate:rollback --env development --all

See migration status
npx knex migrate:status

npm run migrate
npm run rollback
npm run start
npm run build
npm run dev