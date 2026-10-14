"""Generate SQL to set a local admin ID, display name, and password hash.

The password is read without echo and is never written to a file by this script.

Batch mode (used by dev-local.ps1 so mates never touch SQL themselves):
    ETANOD_ADMIN_PASSWORD=... python make_admin_update.py --batch
        [--official-id ID] [--display-name NAME] [--position TITLE]
Prints only the UPDATE statement to stdout.
"""
import argparse
import base64
import getpass
import hashlib
import os

ITERATIONS = 100_000


def sql(value: str) -> str:
    return "'" + value.replace("\\", "\\\\").replace("'", "''") + "'"


def build_update(official_id: str, display_name: str, position: str, password: str) -> str:
    salt = os.urandom(16)
    derived_key = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS, dklen=32)
    password_hash = f"PBKDF2${ITERATIONS}${base64.b64encode(salt).decode()}${base64.b64encode(derived_key).decode()}"
    return (
        "UPDATE accounts SET "
        f"username = {sql(official_id)}, display_name = {sql(display_name)}, "
        f"position_title = {sql(position)}, password_hash = {sql(password_hash)}, is_verified = true "
        "WHERE role = 'admin' AND account_id = 1;"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate admin password UPDATE SQL.")
    parser.add_argument("--batch", action="store_true", help="Non-interactive: read password from ETANOD_ADMIN_PASSWORD.")
    parser.add_argument("--official-id", default="BRGY-2026-014")
    parser.add_argument("--display-name", default="Barangay Administrator")
    parser.add_argument("--position", default="Barangay Official")
    args = parser.parse_args()

    if args.batch:
        password = os.environ.get("ETANOD_ADMIN_PASSWORD", "")
        if len(password) < 8:
            raise SystemExit("ETANOD_ADMIN_PASSWORD must be at least 8 characters.")
        print(build_update(args.official_id, args.display_name, args.position, password))
        return

    official_id = input("Official ID [BRGY-2026-014]: ").strip() or "BRGY-2026-014"
    display_name = input("Display name [Barangay Administrator]: ").strip() or "Barangay Administrator"
    position = input("Position [Barangay Official]: ").strip() or "Barangay Official"
    password = getpass.getpass("New password (min 8 characters): ")
    if len(password) < 8:
        raise SystemExit("Password must be at least 8 characters.")
    if password != getpass.getpass("Repeat password: "):
        raise SystemExit("Passwords do not match.")

    print("\n-- Run this against the barangay_reporting database:")
    print(build_update(official_id, display_name, position, password))


if __name__ == "__main__":
    main()
