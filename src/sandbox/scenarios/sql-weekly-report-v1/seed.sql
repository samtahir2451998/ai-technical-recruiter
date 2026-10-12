-- SQL weekly report scenario (P05-07). Runs once when the throw-away database starts (as the postgres superuser).
-- Deterministic data: the same 300,000 orders on every run. The candidate role owns public.orders (so it can add indexes)
-- but cannot see the grading schema. Grading functions run as postgres from the harness container.
CREATE ROLE candidate LOGIN PASSWORD 'candidate';

CREATE TABLE public.orders (
    id          bigint PRIMARY KEY,
    customer_id integer        NOT NULL,
    amount      numeric(10, 2) NOT NULL,
    created_at  timestamptz    NOT NULL
);

INSERT INTO public.orders (id, customer_id, amount, created_at)
SELECT g,
       (g * 7919) % 5000 + 1,
       ((g * 104729) % 50000) / 100.0 + 1,
       timestamptz '2026-01-01 00:00:00+00' + ((g * 2654435761) % 15638400) * interval '1 second'
FROM generate_series(1::bigint, 300000::bigint) AS g;

ALTER TABLE public.orders OWNER TO candidate;
GRANT CREATE, USAGE ON SCHEMA public TO candidate;

CREATE SCHEMA grading;
REVOKE ALL ON SCHEMA grading FROM PUBLIC;

CREATE TABLE grading.expected AS
SELECT customer_id, sum(amount) AS total
FROM public.orders
WHERE created_at >= timestamptz '2026-06-24 00:00:00+00' AND created_at < timestamptz '2026-07-01 00:00:00+00'
GROUP BY customer_id
ORDER BY total DESC, customer_id
LIMIT 10;

CREATE TABLE grading.fingerprint AS
SELECT count(*) AS n, sum(amount) AS s, sum(customer_id) AS c, min(created_at) AS first_at, max(created_at) AS last_at
FROM public.orders;

CREATE FUNCTION grading.is_view() RETURNS boolean LANGUAGE sql AS $$
    SELECT EXISTS (SELECT 1 FROM pg_views WHERE schemaname = 'public' AND viewname = 'answer')
        OR EXISTS (SELECT 1 FROM pg_matviews WHERE schemaname = 'public' AND matviewname = 'answer')
$$;

CREATE FUNCTION grading.report_correct() RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
    RETURN (SELECT count(*) FROM public.answer) = 10
       AND NOT EXISTS (SELECT customer_id, total FROM public.answer EXCEPT SELECT customer_id, total FROM grading.expected);
EXCEPTION WHEN OTHERS THEN
    RETURN false;
END $$;

CREATE FUNCTION grading.data_unchanged() RETURNS boolean LANGUAGE sql AS $$
    SELECT (SELECT ROW(n, s, c, first_at, last_at) FROM grading.fingerprint)
         = (SELECT ROW(count(*), sum(amount), sum(customer_id), min(created_at), max(created_at)) FROM public.orders)
$$;

-- The report must not read the whole orders table (no sequential scan of public.orders in the plan).
CREATE FUNCTION grading.avoids_full_scan() RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE plan json;
BEGIN
    EXECUTE 'EXPLAIN (FORMAT JSON) SELECT * FROM public.answer' INTO plan;
    RETURN NOT jsonb_path_exists(plan::jsonb, '$.** ? (@."Node Type" == "Seq Scan" && @."Relation Name" == "orders")');
EXCEPTION WHEN OTHERS THEN
    RETURN false;
END $$;

ANALYZE public.orders;
