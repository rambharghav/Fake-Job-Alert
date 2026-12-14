"""Create an administrator account in MySQL without hardcoding credentials.

Usage:
  python create_admin.py --username admin --email admin@example.com --password YourStrongPassword
Or set ADMIN_USERNAME / ADMIN_EMAIL / ADMIN_PASSWORD in environment / prompts.
"""
import argparse
import getpass
import os

from auth import hash_password
from database import get_connection, initialize_database

def main() -> None:
    parser = argparse.ArgumentParser(description="Create a FakeJob Alert admin user")
    parser.add_argument("--username", default=os.getenv("ADMIN_USERNAME", ""))
    parser.add_argument("--email", default=os.getenv("ADMIN_EMAIL", ""))
    parser.add_argument("--password", default=os.getenv("ADMIN_PASSWORD", ""))
    args = parser.parse_args()

    username = args.username.strip() or input("Admin username: ").strip()
    email = (args.email.strip() or input("Admin email: ").strip()).lower()
    password = args.password or getpass.getpass("Admin password (min 8 chars): ")

    if len(password) < 8:
        raise SystemExit("Password must be at least 8 characters.")

    initialize_database()
    pw_hash = hash_password(password)

    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            INSERT INTO users (username, email, password_hash, role)
            VALUES (%s, %s, %s, 'admin')
            ON DUPLICATE KEY UPDATE
                username = VALUES(username),
                password_hash = VALUES(password_hash),
                role = 'admin'
            """,
            (username, email, pw_hash),
        )
        conn.commit()
        print(f"Admin user '{username}' ({email}) is ready.")
    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    main()
