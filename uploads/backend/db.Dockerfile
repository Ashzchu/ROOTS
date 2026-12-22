# ROOTS database container for the compose stack (reconstructed — the
# original backend/db.Dockerfile was not in the uploaded bundle).
# PostgreSQL for production-style deployments (set DATABASE_URL in the api
# service); the demo profile runs on built-in SQLite and does not need this
# service. Schema is created by the API on startup (SQLAlchemy create_all).
FROM postgres:16-alpine
