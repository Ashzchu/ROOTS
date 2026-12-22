# ROOTS API container (reconstructed — the original backend/Dockerfile was
# not in the uploaded bundle). Demo profile: SQLite database, lexical
# categorisation. Heavy optional ML dependencies from requirements.txt
# (scikit-learn/scipy/pgvector/libsql) are not needed for this profile.
FROM python:3.13-slim

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir \
      "fastapi==0.168.3" \
      "uvicorn[standard]==0.58.0" \
      "SQLAlchemy==2.1.10" \
      "argon2-cffi==25.1.0" \
      "email-validator==2.4.0" \
      "python-dotenv==1.2.4" \
      "pydantic==2.14.4"

COPY . ./backend/
COPY app.js site.js workspace.js sw.js site.css styles.css \
     index.html archive.html explore.html workspace.html programmer.html ./
COPY integration ./integration/
COPY assets ./assets/

EXPOSE 8000
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
