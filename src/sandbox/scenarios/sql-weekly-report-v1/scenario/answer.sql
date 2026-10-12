-- Weekly report: the 10 customers who spent the most from 24 June 2026 up to (not including) 1 July 2026 (UTC).
-- This version gives the right answer but reads the whole orders table every time. Make it fast.
-- Keep a view (or materialized view) named public.answer with the columns customer_id and total.
CREATE VIEW public.answer AS
SELECT customer_id, sum(amount) AS total
FROM public.orders
WHERE created_at::date >= DATE '2026-06-24' AND created_at::date < DATE '2026-07-01'
GROUP BY customer_id
ORDER BY total DESC, customer_id
LIMIT 10;
