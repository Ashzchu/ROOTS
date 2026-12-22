@echo off
rem ROOTS backend - demo launcher (reconstructed; original not in bundle)
cd /d %~dp0
if not exist .runtime mkdir .runtime
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
pause
