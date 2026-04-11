import os

USE_AI = os.getenv("USE_AI", "false").lower() == "true"

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")