export default ({ env }) => ({
  connection: {
    client: 'mysql',
    connection: {
      host: env('DATABASE_HOST', '127.0.0.1'),
      port: env.int('DATABASE_PORT', 3306),
      database: env('DATABASE_NAME', 'cjpovrmy_shipme'),
      user: env('DATABASE_USERNAME', 'cjpovrmy_shipme'),
      password: env('DATABASE_PASSWORD', '3k66r?h=cRiDU^R3=QjE'),
      ssl: env.bool('DATABASE_SSL', false),
      charset   : 'utf8mb4',
      collation : 'utf8mb4_unicode_ci',
    },
  },
});
