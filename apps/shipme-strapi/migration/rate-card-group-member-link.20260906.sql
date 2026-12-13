ALTER TABLE rate_card_group_members
  ADD COLUMN membership varchar(255) NULL AFTER collection_id;

UPDATE rate_card_group_members
SET membership = 'owned'
WHERE membership IS NULL
  OR membership = '';

ALTER TABLE rate_card_group_members
  DROP INDEX rate_card_group_members_collection_id_unique;
