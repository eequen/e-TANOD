"""Generate SQL to set a local admin ID, display name, and password hash.

The password is read without echo and is never written to a file by this script.
"""
import base64
import getpass
import hashlib
import os

ITERATIONS = 100_000


def sql(value: str) -> str:
    return "'" + value.replace("\\", "\\\\").replace("'", "''") + "'"


def main() -> None:
    official_id = input("Official ID [BRGY-2026-014]: ").strip() or "BRGY-2026-014"
    display_name = input("Display name [Barangay Administrator]: ").strip() or "Barangay Administrator"
    position = input("Position [Barangay Official]: ").strip() or "Barangay Official"
    password = getpass.getpass("New password (min 8 characters): ")
    if len(password) < 8:
        raise SystemExit("Password must be at least 8 characters.")
    if password != getpass.getpass("Repeat password: "):
        raise SystemExit("Passwords do not match.")

    salt = os.urandom(16)
    derived_key = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS, dklen=32)
    password_hash = f"PBKDF2${ITERATIONS}${base64.b64encode(salt).decode()}${base64.b64encode(derived_key).decode()}"

    print("\n-- Run this against the barangay_reporting database:")
    print(
        "UPDATE accounts SET "
        f"username = {sql(official_id)}, display_name = {sql(display_name)}, "
        f"position_title = {sql(position)}, password_hash = {sql(password_hash)}, is_verified = true "
        "WHERE role = 'admin' AND account_id = 1;"
    )


if __name__ == "__main__":
    main()
