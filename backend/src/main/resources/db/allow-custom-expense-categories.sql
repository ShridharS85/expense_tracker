ALTER TABLE IF EXISTS expense
    DROP CONSTRAINT IF EXISTS expense_category_check;

ALTER TABLE IF EXISTS expense
    ADD COLUMN IF NOT EXISTS client_id varchar(36);
ALTER TABLE IF EXISTS expense
    ADD COLUMN IF NOT EXISTS modified_at timestamp with time zone;
ALTER TABLE IF EXISTS expense
    ADD COLUMN IF NOT EXISTS deleted boolean;
UPDATE expense SET client_id = gen_random_uuid()::text WHERE client_id IS NULL;
UPDATE expense SET modified_at = CURRENT_TIMESTAMP WHERE modified_at IS NULL;
UPDATE expense SET deleted = false WHERE deleted IS NULL;
ALTER TABLE expense ALTER COLUMN client_id SET NOT NULL;
ALTER TABLE expense ALTER COLUMN modified_at SET NOT NULL;
ALTER TABLE expense ALTER COLUMN deleted SET DEFAULT false;
ALTER TABLE expense ALTER COLUMN deleted SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_expense_user_client_id ON expense (user_id, client_id);

ALTER TABLE IF EXISTS income
    ADD COLUMN IF NOT EXISTS client_id varchar(36);
ALTER TABLE IF EXISTS income
    ADD COLUMN IF NOT EXISTS modified_at timestamp with time zone;
ALTER TABLE IF EXISTS income
    ADD COLUMN IF NOT EXISTS deleted boolean;
UPDATE income SET client_id = gen_random_uuid()::text WHERE client_id IS NULL;
UPDATE income SET modified_at = CURRENT_TIMESTAMP WHERE modified_at IS NULL;
UPDATE income SET deleted = false WHERE deleted IS NULL;
ALTER TABLE income ALTER COLUMN client_id SET NOT NULL;
ALTER TABLE income ALTER COLUMN modified_at SET NOT NULL;
ALTER TABLE income ALTER COLUMN deleted SET DEFAULT false;
ALTER TABLE income ALTER COLUMN deleted SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_income_user_client_id ON income (user_id, client_id);

ALTER TABLE IF EXISTS custom_categories
    ADD COLUMN IF NOT EXISTS client_id varchar(36);
ALTER TABLE IF EXISTS custom_categories
    ADD COLUMN IF NOT EXISTS modified_at timestamp with time zone;
ALTER TABLE IF EXISTS custom_categories
    ADD COLUMN IF NOT EXISTS deleted boolean;
UPDATE custom_categories SET client_id = gen_random_uuid()::text WHERE client_id IS NULL;
UPDATE custom_categories SET modified_at = CURRENT_TIMESTAMP WHERE modified_at IS NULL;
UPDATE custom_categories SET deleted = false WHERE deleted IS NULL;
ALTER TABLE custom_categories ALTER COLUMN client_id SET NOT NULL;
ALTER TABLE custom_categories ALTER COLUMN modified_at SET NOT NULL;
ALTER TABLE custom_categories ALTER COLUMN deleted SET DEFAULT false;
ALTER TABLE custom_categories ALTER COLUMN deleted SET NOT NULL;
ALTER TABLE custom_categories
    DROP CONSTRAINT IF EXISTS uk_custom_category_user_normalized_name;
CREATE UNIQUE INDEX IF NOT EXISTS uk_custom_category_user_client_id
    ON custom_categories (user_id, client_id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_custom_category_user_normalized_name_active
    ON custom_categories (user_id, normalized_name) WHERE deleted = false;
