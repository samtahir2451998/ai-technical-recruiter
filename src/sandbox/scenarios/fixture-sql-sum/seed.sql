-- Fixture SQL scenario (sandbox tests only). Throw-away database per run; the candidate's answer runs as the low-privilege
-- role 'candidate' (not a superuser: no COPY ... PROGRAM, no server files).
CREATE ROLE candidate LOGIN PASSWORD 'candidate';
CREATE TABLE public.numbers (n integer NOT NULL);
INSERT INTO public.numbers SELECT generate_series(1, 10);
GRANT SELECT ON public.numbers TO candidate;
GRANT CREATE, USAGE ON SCHEMA public TO candidate;
