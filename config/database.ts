export default ({ env }) => {
  const client = env('DATABASE_CLIENT', 'mysql');
  const baseConnection = {
    host: env('DATABASE_HOST', '127.0.0.1'),
    port: env.int('DATABASE_PORT', client === 'postgres' ? 5432 : 3306),
    database: env('DATABASE_NAME', 'cjpovrmy_shipme'),
    user: env('DATABASE_USERNAME', 'cjpovrmy_shipme'),
    password: env('DATABASE_PASSWORD', ''),
  };

  const connection = client === 'postgres'
    ? {
      ...baseConnection,
      schema: env('DATABASE_SCHEMA', 'public'),
      ssl: env.bool('DATABASE_SSL', false)
        ? {
          rejectUnauthorized: env.bool('DATABASE_SSL_REJECT_UNAUTHORIZED', false),
        }
        : false,
    }
    : {
      ...baseConnection,
      ssl: env.bool('DATABASE_SSL', false),
      charset: 'utf8mb4',
      collation: 'utf8mb4_unicode_ci',
    };

  return {
    connection: {
      client,
      connection,
    },
    // Production safety: skip destructive schema-sync drops/rewrites on boot.
    // Content-type changes that remove columns/tables will leave orphans until a
    // deliberate migration — preferable to Strapi auto-ALTER locking Supabase.
    settings: {
      forceMigration: false,
      runMigrations: true,
    },
  };
};
