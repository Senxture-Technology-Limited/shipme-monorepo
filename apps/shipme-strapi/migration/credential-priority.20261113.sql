UPDATE credentials c
JOIN (
  SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn
  FROM credentials
  WHERE priority IS NULL
) r ON r.id = c.id
CROSS JOIN (
  SELECT COALESCE(MAX(priority), 0) AS max_priority
  FROM credentials
) m
SET c.priority = m.max_priority + r.rn;
