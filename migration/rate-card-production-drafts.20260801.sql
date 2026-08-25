SET @schema_name = DATABASE();

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.tables
   WHERE table_schema = @schema_name AND table_name = 'rate_card_groups'
     AND engine <> 'InnoDB') > 0,
  'ALTER TABLE rate_card_groups ENGINE=InnoDB ROW_FORMAT=DYNAMIC',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.tables
   WHERE table_schema = @schema_name AND table_name = 'rate_card_group_members'
     AND engine <> 'InnoDB') > 0,
  'ALTER TABLE rate_card_group_members ENGINE=InnoDB ROW_FORMAT=DYNAMIC',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.tables
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_jobs'
     AND engine <> 'InnoDB') > 0,
  'ALTER TABLE rate_card_import_jobs ENGINE=InnoDB ROW_FORMAT=DYNAMIC',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.tables
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_worksheets'
     AND engine <> 'InnoDB') > 0,
  'ALTER TABLE rate_card_import_worksheets ENGINE=InnoDB ROW_FORMAT=DYNAMIC',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.tables
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_drafts'
     AND engine <> 'InnoDB') > 0,
  'ALTER TABLE rate_card_import_drafts ENGINE=InnoDB ROW_FORMAT=DYNAMIC',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'rate_card_groups' AND column_name = 'is_draft') = 0,
  'ALTER TABLE rate_card_groups ADD COLUMN is_draft tinyint(1) NOT NULL DEFAULT 0 AFTER public',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.statistics
   WHERE table_schema = @schema_name AND table_name = 'rate_card_groups'
     AND index_name = 'rate_card_groups_is_draft_created_index') = 0,
  'ALTER TABLE rate_card_groups ADD KEY rate_card_groups_is_draft_created_index (is_draft, created_at)',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_jobs'
     AND column_name = 'draft_group_id') = 0,
  'ALTER TABLE rate_card_import_jobs ADD COLUMN draft_group_id varchar(255) NULL AFTER group_id',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.statistics
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_jobs'
     AND index_name = 'rate_card_import_jobs_draft_group_index') = 0,
  'ALTER TABLE rate_card_import_jobs ADD KEY rate_card_import_jobs_draft_group_index (draft_group_id(191))',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_drafts'
     AND column_name = 'draft_group_id') = 0,
  'ALTER TABLE rate_card_import_drafts ADD COLUMN draft_group_id varchar(255) NULL AFTER job_id',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_drafts'
     AND column_name = 'collection_id') = 0,
  'ALTER TABLE rate_card_import_drafts ADD COLUMN collection_id varchar(255) NULL AFTER draft_group_id',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

DELETE FROM rate_card_import_drafts
WHERE draft_group_id IS NULL;

DELETE worksheet
FROM rate_card_import_worksheets worksheet
JOIN rate_card_import_jobs job
  ON job.job_id = worksheet.job_id
WHERE job.draft_group_id IS NULL;

DELETE FROM rate_card_import_jobs
WHERE draft_group_id IS NULL
  AND status <> 'completed';

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_drafts'
     AND column_name = 'table_data') > 0,
  'ALTER TABLE rate_card_import_drafts DROP COLUMN table_data',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_drafts'
     AND column_name = 'draft_group_id' AND is_nullable = 'YES') > 0,
  'ALTER TABLE rate_card_import_drafts MODIFY COLUMN draft_group_id varchar(255) NOT NULL',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_drafts'
     AND column_name = 'collection_id' AND is_nullable = 'YES') > 0,
  'ALTER TABLE rate_card_import_drafts MODIFY COLUMN collection_id varchar(255) NOT NULL',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.statistics
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_drafts'
     AND index_name = 'rate_card_import_drafts_collection_id_unique') = 0,
  'ALTER TABLE rate_card_import_drafts ADD UNIQUE KEY rate_card_import_drafts_collection_id_unique (collection_id(191))',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.statistics
   WHERE table_schema = @schema_name AND table_name = 'rate_card_import_drafts'
     AND index_name = 'rate_card_import_drafts_draft_group_index') = 0,
  'ALTER TABLE rate_card_import_drafts ADD KEY rate_card_import_drafts_draft_group_index (draft_group_id(191))',
  'SELECT 1'
);
PREPARE migration_statement FROM @ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;
