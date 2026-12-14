"""Generate a password hash for manual local administrator setup."""

from getpass import GetPassWarning, getpass
import warnings

from backend.auth.security import hash_password


def main() -> int:
    try:
        with warnings.catch_warnings():
            # Refuse terminals that would fall back to echoing the password.
            warnings.simplefilter("error", GetPassWarning)
            password = getpass("Administrator password: ")
            confirmation = getpass("Confirm password: ")
    except (EOFError, KeyboardInterrupt, GetPassWarning):
        print("Use an interactive terminal that can hide your password.")
        return 1
    if not 15 <= len(password) <= 256 or password.isspace():
        print("Choose a unique password or passphrase with 15 to 256 characters.")
        return 1
    if password != confirmation:
        print("The passwords did not match.")
        return 1
    print(hash_password(password))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
