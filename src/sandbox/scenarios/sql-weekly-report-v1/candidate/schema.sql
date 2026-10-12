-- The table you can query and index: about 300,000 orders from January to June 2026.
-- You own this table, so you may add indexes. Do not change or delete its data.
CREATE TABLE public.orders (
    id          bigint PRIMARY KEY,
    customer_id integer        NOT NULL,
    amount      numeric(10, 2) NOT NULL,
    created_at  timestamptz    NOT NULL  -- stored in UTC
);
