ALTER TABLE rate_card_groups
  ADD COLUMN collection_type varchar(255) NULL AFTER public;

UPDATE rate_card_groups rcg
JOIN (
  SELECT
    rcgm.group_id,
    MIN(rcc.collection_type) AS collection_type
  FROM rate_card_group_members rcgm
  LEFT JOIN rate_card_collections rcc
    ON rcc.collection_id = rcgm.collection_id
  GROUP BY rcgm.group_id
  HAVING
    COUNT(*) > 0
    AND COUNT(*) = COUNT(rcc.id)
    AND COUNT(DISTINCT COALESCE(rcc.collection_type, '__NULL__')) = 1
    AND MIN(rcc.collection_type) IN ('total', 'freight')
) agreed
  ON agreed.group_id = rcg.group_id
SET
  rcg.collection_type = agreed.collection_type,
  rcg.updated_at = NOW(6);

UPDATE rate_card_groups
SET collection_type = 'freight', updated_at = NOW(6)
WHERE collection_type IS NULL
   OR collection_type NOT IN ('total', 'freight');

UPDATE rate_card_collections rcc
JOIN rate_card_group_members rcgm
  ON rcgm.collection_id = rcc.collection_id
JOIN rate_card_groups rcg
  ON rcg.group_id = rcgm.group_id
SET
  rcc.collection_type = rcg.collection_type,
  rcc.updated_at = NOW(6)
WHERE rcc.collection_type IS NULL
   OR rcc.collection_type <> rcg.collection_type;
