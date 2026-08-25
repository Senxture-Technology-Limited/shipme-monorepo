UPDATE rate_card_groups
SET is_draft = 0
WHERE is_draft IS NULL;

ALTER TABLE rate_card_groups
  MODIFY COLUMN is_draft tinyint(1) NOT NULL DEFAULT 0;

INSERT INTO rate_card_groups (
  group_id,
  name,
  public,
  is_draft,
  collection_type,
  created_at,
  updated_at,
  published_at
)
SELECT
  rcc.collection_id,
  rcc.name,
  rcc.public,
  0,
  CASE
    WHEN rcc.collection_type IN ('total', 'freight') THEN rcc.collection_type
    ELSE 'freight'
  END,
  COALESCE(rcc.created_at, NOW(6)),
  NOW(6),
  rcc.published_at
FROM rate_card_collections rcc
WHERE rcc.collection_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM rate_card_group_members rcgm
    WHERE rcgm.collection_id = rcc.collection_id
  )
  AND NOT EXISTS (
    SELECT 1
    FROM rate_card_groups rcg
    WHERE rcg.group_id = rcc.collection_id
  );

INSERT INTO rate_card_group_members (
  group_id,
  collection_id,
  created_at,
  updated_at,
  published_at
)
SELECT
  rcc.collection_id,
  rcc.collection_id,
  COALESCE(rcc.created_at, NOW(6)),
  NOW(6),
  rcc.published_at
FROM rate_card_collections rcc
WHERE rcc.collection_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM rate_card_group_members rcgm
    WHERE rcgm.collection_id = rcc.collection_id
  );

SELECT COUNT(*) AS ungrouped_rate_card_collection_count
FROM rate_card_collections rcc
WHERE rcc.collection_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM rate_card_group_members rcgm
    WHERE rcgm.collection_id = rcc.collection_id
  );

SELECT COUNT(*) AS null_rate_card_group_draft_count
FROM rate_card_groups
WHERE is_draft IS NULL;
