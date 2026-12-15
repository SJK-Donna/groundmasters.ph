-- Groundmasters.ph: the delivery location on requests (run once in the SQL Editor, after groundmasters.sql)
-- The quote form asks for the region, then the city or municipality, then the barangay, and saves them as one line,
-- e.g. "Alabang, Muntinlupa City, NCR – National Capital Region". Until this runs, the site puts the location
-- at the top of the request's notes instead (assets/js/db.js).
alter table gm_inquiries add column if not exists location text;
notify pgrst, 'reload schema';
