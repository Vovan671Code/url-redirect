import secrets
import string

ALPHABET = string.ascii_letters + string.digits  # a-zA-Z0-9


def generate_code(length: int = 7) -> str:
    return ''.join(secrets.choice(ALPHABET) for _ in range(length))
