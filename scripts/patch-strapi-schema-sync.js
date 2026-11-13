/**
 * Strapi 4.4.6's forceMigration:false only skips drops — it still runs
 * ALTER COLUMN type rewrites on every schema hash change, which locks
 * production Postgres (Supabase) for minutes.
 *
 * When forceMigration is false, keep additive updates only (new columns /
 * indexes / FKs) and skip column type rewrites / removals.
 */
const fs = require("fs")
const path = require("path")

const MARKER = "SHIPME_SKIP_NON_ADDITIVE_TABLE_UPDATES"
const scriptPath = __filename
const target = path.join(
  __dirname,
  "../node_modules/@strapi/database/lib/schema/builder.js",
)

// Docker builds copy package.json before ./scripts — postinstall must no-op then.
if (!fs.existsSync(scriptPath)) {
  process.exit(0)
}

if (!fs.existsSync(target)) {
  console.warn(`[patch-strapi-schema-sync] skip: missing ${target}`)
  process.exit(0)
}

const src = fs.readFileSync(target, "utf8")
if (src.includes(MARKER)) {
  console.log("[patch-strapi-schema-sync] already applied")
  process.exit(0)
}

const needle = `        for (const table of schemaDiff.tables.updated) {
          debug(\`Updating table: \${table.name}\`);
          // alter table
          const schemaBuilder = this.getSchemaBuilder(trx);

          await helpers.alterTable(schemaBuilder, table);
        }`

const replacement = `        // ${MARKER}
        for (const table of schemaDiff.tables.updated) {
          const schemaBuilder = this.getSchemaBuilder(trx);
          if (forceMigration) {
            debug(\`Updating table: \${table.name}\`);
            await helpers.alterTable(schemaBuilder, table);
            continue;
          }

          const additiveOnly = {
            name: table.name,
            columns: {
              added: (table.columns && table.columns.added) || [],
              updated: [],
              removed: [],
            },
            indexes: {
              added: (table.indexes && table.indexes.added) || [],
              updated: [],
              removed: [],
            },
            foreignKeys: {
              added: (table.foreignKeys && table.foreignKeys.added) || [],
              updated: [],
              removed: [],
            },
          };
          const hasAdditive =
            additiveOnly.columns.added.length > 0 ||
            additiveOnly.indexes.added.length > 0 ||
            additiveOnly.foreignKeys.added.length > 0;
          if (!hasAdditive) {
            debug(\`Skipping non-additive updates for table: \${table.name}\`);
            continue;
          }
          debug(\`Applying additive-only updates for table: \${table.name}\`);
          await helpers.alterTable(schemaBuilder, additiveOnly);
        }`

if (!src.includes(needle)) {
  console.error("[patch-strapi-schema-sync] target snippet not found — Strapi version changed?")
  process.exit(1)
}

fs.writeFileSync(target, src.replace(needle, replacement))
console.log("[patch-strapi-schema-sync] applied")
