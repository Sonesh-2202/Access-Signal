---
inclusion: fileMatch
fileMatchPattern: "backend/**/*.py"
---

# Backend conventions

- Routes live in `backend/app/api/routes/`. Schemas are Pydantic models in `app/schemas.py`. Keep business logic in `app/services/`, not in route handlers.
- Protect every route that calls a model with a rate limit dependency from `app/api/dependencies.py` (`classify_limit` or `text_ai_limit`). Keep request bodies capped.
- Model output is untrusted. Validate it against a schema or a taxonomy before use, and label the source and model in the response.
- Text features (route description, translation) are read-only. They must not write to the database.
- Tests use `tests/fake_openai.py` for model calls. Tests must never reach a real provider.
- Migrations go through Alembic. Do not change the schema with `create_all` in production paths.
- Run `backend\.venv\Scripts\python.exe -m pytest -p no:cacheprovider` before finishing a change.
