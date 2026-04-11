from sqlalchemy import inspect, text


def ensure_schema(engine):
    inspector = inspect(engine)

    if "users" not in inspector.get_table_names():
        return

    user_columns = {column["name"] for column in inspector.get_columns("users")}

    with engine.begin() as connection:
        if "is_admin" not in user_columns:
            connection.execute(text(
                "ALTER TABLE users ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT 0"
            ))

        connection.execute(text(
            "UPDATE users SET is_admin = 1 WHERE id = 1 AND (is_admin IS NULL OR is_admin = 0)"
        ))
