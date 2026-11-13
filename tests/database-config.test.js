const assert = require("assert")
const databaseConfig = require("../dist/config/database").default

function createEnv(values = {}) {
  const env = (name, fallback) => (
    Object.prototype.hasOwnProperty.call(values, name) ? values[name] : fallback
  )
  env.int = (name, fallback) => Number(env(name, fallback))
  env.bool = (name, fallback) => {
    const value = env(name, fallback)
    return value === true || value === "true" || value === "1"
  }
  return env
}

const mysql = databaseConfig({ env: createEnv() })
assert.strictEqual(mysql.connection.client, "mysql")
assert.strictEqual(mysql.connection.connection.port, 3306)
assert.strictEqual(mysql.connection.connection.password, "")
assert.strictEqual(mysql.connection.connection.charset, "utf8mb4")
assert.deepStrictEqual(mysql.settings, {
  forceMigration: false,
  runMigrations: true,
})

const postgres = databaseConfig({
  env: createEnv({
    DATABASE_CLIENT: "postgres",
    DATABASE_HOST: "pooler.example.com",
    DATABASE_PORT: "5432",
    DATABASE_NAME: "postgres",
    DATABASE_USERNAME: "postgres.project",
    DATABASE_PASSWORD: "secret",
    DATABASE_SCHEMA: "public",
    DATABASE_SSL: "true",
  }),
})
assert.deepStrictEqual(postgres, {
  connection: {
    client: "postgres",
    connection: {
      host: "pooler.example.com",
      port: 5432,
      database: "postgres",
      user: "postgres.project",
      password: "secret",
      schema: "public",
      ssl: {
        rejectUnauthorized: false,
      },
    },
  },
  settings: {
    forceMigration: false,
    runMigrations: true,
  },
})

console.log("database config tests passed")
