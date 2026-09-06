CREATE TABLE IF NOT EXISTS rate_card_group_assignments (
  id int unsigned NOT NULL AUTO_INCREMENT,
  source_type varchar(255) NULL,
  source_id varchar(255) NULL,
  group_id varchar(255) NULL,
  created_at datetime(6) NULL,
  updated_at datetime(6) NULL,
  published_at datetime(6) NULL,
  created_by_id int unsigned NULL,
  updated_by_id int unsigned NULL,
  PRIMARY KEY (id),
  UNIQUE KEY rate_card_group_assignments_source_group_unique (source_type, source_id, group_id)
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO rate_card_group_assignments (
  source_type,
  source_id,
  group_id,
  created_at,
  updated_at,
  published_at
)
SELECT
  sources.source_type,
  sources.source_id,
  groups.group_id,
  NOW(6),
  NOW(6),
  NOW(6)
FROM (
  SELECT DISTINCT source_type, source_id
  FROM rate_card_assignments
  WHERE source_type IS NOT NULL
    AND source_id IS NOT NULL
) sources
CROSS JOIN rate_card_groups groups
WHERE (groups.is_draft IS NULL OR groups.is_draft = 0)
AND EXISTS (
  SELECT 1
  FROM rate_card_group_members members
  WHERE members.group_id = groups.group_id
)
AND NOT EXISTS (
  SELECT 1
  FROM rate_card_group_members members
  WHERE members.group_id = groups.group_id
    AND NOT EXISTS (
      SELECT 1
      FROM rate_card_assignments assignments
      WHERE assignments.source_type = sources.source_type
        AND assignments.source_id = sources.source_id
        AND assignments.rate_card_collection_id = members.collection_id
    )
)
AND NOT EXISTS (
  SELECT 1
  FROM rate_card_group_assignments existing
  WHERE existing.source_type = sources.source_type
    AND existing.source_id = sources.source_id
    AND existing.group_id = groups.group_id
);

DELETE assigned
FROM rate_card_group_assignments assigned
WHERE EXISTS (
  SELECT 1
  FROM rate_card_group_members owned
  WHERE owned.group_id = assigned.group_id
    AND (owned.membership IS NULL OR owned.membership = '' OR owned.membership = 'owned')
)
AND NOT EXISTS (
  SELECT 1
  FROM rate_card_group_members owned
  WHERE owned.group_id = assigned.group_id
    AND (owned.membership IS NULL OR owned.membership = '' OR owned.membership = 'owned')
    AND NOT EXISTS (
      SELECT 1
      FROM rate_card_group_assignments other
      INNER JOIN rate_card_group_members linked
        ON linked.group_id = other.group_id
        AND linked.collection_id = owned.collection_id
        AND linked.membership = 'linked'
      WHERE other.source_type = assigned.source_type
        AND other.source_id = assigned.source_id
        AND other.group_id <> assigned.group_id
    )
);
