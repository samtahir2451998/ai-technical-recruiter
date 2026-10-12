-- Reference solution: used only by sandbox tests and the scenario benchmark. Never copied into the image or shown to candidates.
-- A range on the raw column can use an index (a cast like created_at::date cannot); the index covers the columns the report needs.
CREATE INDEX orders_created_at_idx ON public.orders (created_at) INCLUDE (customer_id, amount);

CREATE VIEW public.answer AS
SELECT customer_id, sum(amount) AS total
FROM public.orders
WHERE created_at >= timestamptz '2026-06-24 00:00:00+00' AND created_at < timestamptz '2026-07-01 00:00:00+00'
GROUP BY customer_id
ORDER BY total DESC, customer_id
LIMIT 10;
