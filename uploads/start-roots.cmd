@echo off
rem ROOTS backend - launcher (reconstructed; original not in bundle)
rem Uses DATABASE_URL from the environment when set, otherwise the local
rem demo SQLite database under .runtime\ (see .env.example).
cd /d %~dp0
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
pause
