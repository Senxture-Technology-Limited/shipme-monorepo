SET @schema_name = DATABASE();

CREATE TABLE IF NOT EXISTS vendor_country_pss_versions (
  id int unsigned NOT NULL AUTO_INCREMENT,
  vendor varchar(255) NULL,
  service varchar(255) NULL,
  delivery_type varchar(255) NULL,
  version int NULL,
  effective_at date NULL,
  remarks longtext NULL,
  country_count int NULL,
  uploaded_by varchar(255) NULL,
  cancelled_at datetime(6) NULL,
  cancelled_by varchar(255) NULL,
  created_at datetime(6) NULL,
  updated_at datetime(6) NULL,
  created_by_id int unsigned NULL,
  updated_by_id int unsigned NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'vendor_country_psses' AND column_name = 'version_id') = 0,
  'ALTER TABLE vendor_country_psses ADD COLUMN version_id int NULL AFTER delivery_type',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.statistics
   WHERE table_schema = @schema_name AND table_name = 'vendor_country_psses'
     AND index_name = 'vendor_country_psses_version_country_index') = 0,
  'ALTER TABLE vendor_country_psses ADD KEY vendor_country_psses_version_country_index (version_id, country_alpha_2(8))',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.statistics
   WHERE table_schema = @schema_name AND table_name = 'vendor_country_pss_versions'
     AND index_name = 'vendor_country_pss_versions_lookup_index') = 0,
  'ALTER TABLE vendor_country_pss_versions ADD KEY vendor_country_pss_versions_lookup_index (vendor(32), service(64), delivery_type(16), effective_at)',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

-- Existing SQL-managed PSS becomes version 1 of each (vendor, service, delivery_type),
-- effective since 1970-01-01 so every past order and invoice still resolves to it.
INSERT INTO vendor_country_pss_versions (
  vendor,
  service,
  delivery_type,
  version,
  effective_at,
  remarks,
  country_count,
  uploaded_by,
  created_at,
  updated_at
)
SELECT
  p.vendor,
  p.service,
  p.delivery_type,
  1,
  '1970-01-01',
  'Imported from SQL-managed vendor_country_psses',
  COUNT(*),
  'migration',
  NOW(6),
  NOW(6)
FROM vendor_country_psses p
WHERE p.version_id IS NULL
AND NOT EXISTS (
  SELECT 1
  FROM vendor_country_pss_versions v
  WHERE v.vendor = p.vendor
    AND v.service = p.service
    AND v.delivery_type = p.delivery_type
)
GROUP BY p.vendor, p.service, p.delivery_type;

UPDATE vendor_country_psses p
JOIN vendor_country_pss_versions v
  ON v.vendor = p.vendor
 AND v.service = p.service
 AND v.delivery_type = p.delivery_type
 AND v.version = 1
SET p.version_id = v.id
WHERE p.version_id IS NULL;

-- Validation: both must return 0.
-- SELECT COUNT(*) FROM vendor_country_psses WHERE version_id IS NULL;
-- SELECT COUNT(*) FROM vendor_country_pss_versions v WHERE v.country_count <> (SELECT COUNT(*) FROM vendor_country_psses p WHERE p.version_id = v.id);
