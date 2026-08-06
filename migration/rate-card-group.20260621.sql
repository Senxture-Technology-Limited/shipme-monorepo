CREATE TABLE IF NOT EXISTS rate_card_groups (
  id int unsigned NOT NULL AUTO_INCREMENT,
  group_id varchar(255) NULL,
  name varchar(255) NULL,
  public tinyint(1) NULL,
  created_at datetime(6) NULL,
  updated_at datetime(6) NULL,
  published_at datetime(6) NULL,
  created_by_id int unsigned NULL,
  updated_by_id int unsigned NULL,
  PRIMARY KEY (id),
  UNIQUE KEY rate_card_groups_group_id_unique (group_id)
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_card_group_members (
  id int unsigned NOT NULL AUTO_INCREMENT,
  group_id varchar(255) NULL,
  collection_id varchar(255) NULL,
  created_at datetime(6) NULL,
  updated_at datetime(6) NULL,
  published_at datetime(6) NULL,
  created_by_id int unsigned NULL,
  updated_by_id int unsigned NULL,
  PRIMARY KEY (id),
  UNIQUE KEY rate_card_group_members_collection_id_unique (collection_id),
  UNIQUE KEY rate_card_group_members_group_collection_unique (group_id, collection_id)
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO rate_card_groups (
  group_id,
  name,
  public,
  created_at,
  updated_at,
  published_at
)
SELECT
  rcc.collection_id,
  rcc.name,
  rcc.public,
  COALESCE(rcc.created_at, NOW(6)),
  NOW(6),
  NOW(6)
FROM rate_card_collections rcc
WHERE NOT EXISTS (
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
  NOW(6)
FROM rate_card_collections rcc
WHERE NOT EXISTS (
  SELECT 1
  FROM rate_card_group_members rcgm
  WHERE rcgm.collection_id = rcc.collection_id
);
