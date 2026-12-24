ALTER TABLE restaurants
  ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT 'Hyderabad';

UPDATE restaurants
SET city = CASE
  WHEN address ILIKE '%Bengaluru%' OR address ILIKE '%Bangalore%' THEN 'Bengaluru'
  WHEN address ILIKE '%Chennai%' THEN 'Chennai'
  WHEN address ILIKE '%Mumbai%' THEN 'Mumbai'
  WHEN address ILIKE '%Pune%' THEN 'Pune'
  WHEN address ILIKE '%Delhi%' OR address ILIKE '%Gurugram%' OR address ILIKE '%Noida%' THEN 'Delhi NCR'
  WHEN address ILIKE '%Kolkata%' THEN 'Kolkata'
  WHEN address ILIKE '%Ahmedabad%' THEN 'Ahmedabad'
  ELSE 'Hyderabad'
END;

UPDATE restaurants
SET is_public_catalog = FALSE
WHERE name LIKE 'Eval Kitchen%' OR name LIKE 'Sim Kitchen%' OR name LIKE 'Integration Kitchen%';

CREATE INDEX IF NOT EXISTS idx_restaurants_public_city_rating
  ON restaurants(is_public_catalog, city, rating DESC);

DELETE FROM menu_items a
USING menu_items b
WHERE a.restaurant_id = b.restaurant_id
  AND LOWER(a.name) = LOWER(b.name)
  AND a.ctid > b.ctid;

CREATE UNIQUE INDEX IF NOT EXISTS idx_menu_items_unique_per_restaurant
  ON menu_items(restaurant_id, LOWER(name));
