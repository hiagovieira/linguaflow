from sqlalchemy import inspect, text


def ensure_schema(engine):
    inspector = inspect(engine)

    if "users" not in inspector.get_table_names():
        return

    user_columns = {column["name"] for column in inspector.get_columns("users")}
    table_names = set(inspector.get_table_names())

    with engine.begin() as connection:
        if "is_admin" not in user_columns:
            connection.execute(text(
                "ALTER TABLE users ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT 0"
            ))

        if "xp" not in user_columns:
            connection.execute(text(
                "ALTER TABLE users ADD COLUMN xp INTEGER NOT NULL DEFAULT 0"
            ))

        if "streak" not in user_columns:
            connection.execute(text(
                "ALTER TABLE users ADD COLUMN streak INTEGER NOT NULL DEFAULT 0"
            ))

        if "last_study_date" not in user_columns:
            connection.execute(text(
                "ALTER TABLE users ADD COLUMN last_study_date DATETIME"
            ))

        connection.execute(text(
            "UPDATE users SET is_admin = 1 WHERE id = 1 AND (is_admin IS NULL OR is_admin = 0)"
        ))

        if "progress" in table_names:
            progress_columns = {column["name"] for column in inspector.get_columns("progress")}

            if "data" not in progress_columns:
                connection.execute(text(
                    "ALTER TABLE progress ADD COLUMN data TEXT"
                ))

        if "videos" in table_names:
            video_columns = {column["name"] for column in inspector.get_columns("videos")}

            if "user_id" not in video_columns:
                connection.execute(text(
                    "ALTER TABLE videos ADD COLUMN user_id INTEGER"
                ))
                connection.execute(text(
                    "UPDATE videos SET user_id = 1 WHERE user_id IS NULL"
                ))

        if "reviews" in table_names:
            review_columns = {column["name"] for column in inspector.get_columns("reviews")}

            if "created_at" not in review_columns:
                connection.execute(text(
                    "ALTER TABLE reviews ADD COLUMN created_at DATETIME"
                ))
                connection.execute(text(
                    "UPDATE reviews SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL"
                ))

        if "messages" in table_names:
            message_columns = {column["name"] for column in inspector.get_columns("messages")}

            if "seen" not in message_columns:
                connection.execute(text(
                    "ALTER TABLE messages ADD COLUMN seen BOOLEAN NOT NULL DEFAULT 0"
                ))
