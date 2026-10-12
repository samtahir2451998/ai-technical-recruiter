# SQL weekly report (P05-07). The same image runs the throw-away database (seeded on first start) and the harness container.
# Built by scripts/sandbox/build-images.sh.
FROM postgres:18@sha256:74935e72241653ca55e0414067e6d8763aceb8a810eb51b452253ec3dcfc4336
COPY seed.sql /docker-entrypoint-initdb.d/01-seed.sql
COPY scenario/ /scenario/
RUN chmod -R a+rX /scenario /docker-entrypoint-initdb.d && chmod a+rx /scenario/run-tests.sh
