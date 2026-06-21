#!/usr/bin/env python3
"""Install a Portkey provider entry into VS Code's chatLanguageModels.json.

This script ships a template (chatLanguageModels.template.json) that contains the
``__PORTKEY_API_KEY__`` placeholder. At install time it prompts for the Portkey API
key with a hidden terminal prompt, substitutes the placeholder, validates the result,
and writes it to the VS Code user-profile config — auto-detecting the path per OS.

Security posture:
  * The key is read with getpass (no terminal echo).
  * The key is NEVER accepted as a command-line argument (shell history leaks).
  * The substituted JSON is never printed or logged.
  * The written file is locked down to owner-only permissions on POSIX (0o600).
  * Backups are opt-in (--backup), because an existing file may already hold a key.

Designed for group rollouts: --dry-run, --backup, --merge, --product, --output-path.

Python 3.10+.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from getpass import getpass
from pathlib import Path

# The only secret placeholder the script is allowed to fill in.
API_KEY_PLACEHOLDER = "__PORTKEY_API_KEY__"

# Any leftover __UPPER_SNAKE__ token after substitution is treated as an
# unfilled placeholder and aborts the write — we never ship a half-templated file.
PLACEHOLDER_PATTERN = re.compile(r"__[A-Z0-9_]+__")

# Default template lives next to this script.
DEFAULT_TEMPLATE = Path(__file__).resolve().parent / "chatLanguageModels.template.json"

# Provider-level fields VS Code expects on each entry of the array.
REQUIRED_PROVIDER_FIELDS = ("name", "vendor", "models")

CONFIG_FILENAME = "chatLanguageModels.json"

# VS Code user-profile folder name per release channel.
PRODUCT_DIRS = {
    "code": "Code",
    "insiders": "Code - Insiders",
}


class InstallerError(Exception):
    """A user-facing error that should print a clean message and exit non-zero."""


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Install a Portkey provider into VS Code's chatLanguageModels.json. "
            "The API key is prompted for securely; it is never taken as an argument."
        )
    )
    parser.add_argument(
        "--template",
        type=Path,
        default=DEFAULT_TEMPLATE,
        help=f"Template JSON to read (default: {DEFAULT_TEMPLATE.name} next to this script).",
    )
    parser.add_argument(
        "--product",
        choices=sorted(PRODUCT_DIRS),
        default="code",
        help="VS Code channel to target: 'code' (stable) or 'insiders' (default: code).",
    )
    parser.add_argument(
        "--output-path",
        type=Path,
        default=None,
        help="Override the auto-detected destination path (for non-standard setups).",
    )
    parser.add_argument(
        "--merge",
        action="store_true",
        help="Merge into an existing config (replace matching providers, keep the rest) "
        "instead of overwriting the whole file.",
    )
    parser.add_argument(
        "--backup",
        action="store_true",
        help=f"Back up an existing config to {CONFIG_FILENAME}.bak before writing. "
        "Off by default because the existing file may contain a key.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate and report what would happen, but write nothing.",
    )
    return parser.parse_args(argv)


def resolve_target_path(product: str, output_path: Path | None) -> Path:
    """Resolve the chatLanguageModels.json path from the OS and release channel.

    Paths are derived at runtime from environment variables and the user's home
    directory — never hardcoded for a specific user.
    """
    if output_path is not None:
        return output_path.expanduser()

    product_dir = PRODUCT_DIRS[product]

    if sys.platform.startswith("win"):
        appdata = os.environ.get("APPDATA")
        if not appdata:
            raise InstallerError(
                "APPDATA is not set; cannot locate the VS Code user folder on Windows. "
                "Pass --output-path explicitly."
            )
        return Path(appdata) / product_dir / "User" / CONFIG_FILENAME

    if sys.platform == "darwin":
        return (
            Path.home()
            / "Library"
            / "Application Support"
            / product_dir
            / "User"
            / CONFIG_FILENAME
        )

    # Linux / other POSIX: honour XDG_CONFIG_HOME, else ~/.config.
    xdg = os.environ.get("XDG_CONFIG_HOME")
    base = Path(xdg) if xdg else Path.home() / ".config"
    return base / product_dir / "User" / CONFIG_FILENAME


def load_template(template_path: Path) -> str:
    if not template_path.is_file():
        raise InstallerError(f"Template not found: {template_path}")
    text = template_path.read_text(encoding="utf-8")
    if API_KEY_PLACEHOLDER not in text:
        raise InstallerError(
            f"Template {template_path} does not contain {API_KEY_PLACEHOLDER}; "
            "refusing to proceed (nothing to substitute)."
        )
    # The template itself must be valid JSON before substitution.
    try:
        json.loads(text)
    except json.JSONDecodeError as exc:
        raise InstallerError(f"Template is not valid JSON: {exc}") from exc
    return text


def prompt_api_key() -> str:
    """Read the Portkey API key without echoing it to the terminal."""
    try:
        key = getpass("Portkey API key (input hidden): ")
    except (EOFError, KeyboardInterrupt):
        raise InstallerError("Aborted: no API key entered.")
    key = key.strip()
    if not key:
        raise InstallerError("Aborted: empty API key.")
    return key


def substitute_and_validate(template_text: str, api_key: str) -> list:
    """Substitute the key, then validate JSON, leftover placeholders, and shape.

    Returns the parsed providers list. The substituted text is never logged.
    """
    substituted = template_text.replace(API_KEY_PLACEHOLDER, api_key)

    leftovers = {m for m in PLACEHOLDER_PATTERN.findall(substituted)}
    if leftovers:
        raise InstallerError(
            "Unfilled placeholder(s) remain after substitution: "
            + ", ".join(sorted(leftovers))
            + ". This installer only fills "
            + API_KEY_PLACEHOLDER
            + "; edit the template to set the rest."
        )

    try:
        parsed = json.loads(substituted)
    except json.JSONDecodeError as exc:
        # Note: we report the error position, never the content (it holds the key).
        raise InstallerError(f"Result is not valid JSON: {exc}") from exc

    if not isinstance(parsed, list):
        raise InstallerError(
            "Expected the top-level config to be a JSON array of provider objects."
        )
    for i, provider in enumerate(parsed):
        if not isinstance(provider, dict):
            raise InstallerError(f"Provider #{i} is not a JSON object.")
        missing = [f for f in REQUIRED_PROVIDER_FIELDS if f not in provider]
        if missing:
            raise InstallerError(
                f"Provider #{i} is missing required field(s): {', '.join(missing)}."
            )
    return parsed


def _provider_key(provider: dict) -> tuple:
    """Identity used to match providers when merging."""
    return (provider.get("vendor"), provider.get("name"))


def merge_providers(existing_text: str, new_providers: list) -> list:
    """Merge new providers into an existing config array.

    Providers matching on (vendor, name) are replaced; others are preserved;
    new ones are appended in template order.
    """
    try:
        existing = json.loads(existing_text)
    except json.JSONDecodeError as exc:
        raise InstallerError(
            f"Existing config is not valid JSON, cannot --merge: {exc}"
        ) from exc
    if not isinstance(existing, list):
        raise InstallerError("Existing config is not a JSON array, cannot --merge.")

    new_keys = {_provider_key(p) for p in new_providers}
    merged = [p for p in existing if _provider_key(p) not in new_keys]
    merged.extend(new_providers)
    return merged


def write_config(
    providers: list,
    target: Path,
    *,
    backup: bool,
) -> dict:
    """Write providers to target. Returns a status dict for reporting."""
    target.parent.mkdir(parents=True, exist_ok=True)

    existed = target.exists()
    backed_up_to: Path | None = None
    if existed and backup:
        backed_up_to = target.with_name(target.name + ".bak")
        backed_up_to.write_bytes(target.read_bytes())

    payload = json.dumps(providers, indent=2, ensure_ascii=False) + "\n"

    # Write with owner-only permissions where the OS supports it.
    if os.name == "posix":
        fd = os.open(str(target), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(payload)
        finally:
            try:
                os.chmod(target, 0o600)
            except OSError:
                pass
    else:
        target.write_text(payload, encoding="utf-8")

    return {
        "action": "replaced" if existed else "created",
        "backed_up_to": backed_up_to,
    }


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)

    try:
        target = resolve_target_path(args.product, args.output_path)
        template_text = load_template(args.template)
        api_key = prompt_api_key()
        providers = substitute_and_validate(template_text, api_key)

        if args.merge and target.exists():
            providers = merge_providers(target.read_text(encoding="utf-8"), providers)

        # Non-secret editable fields use REPLACE_WITH_* markers (e.g. the Portkey
        # virtual key). They don't block the write, but warn so a rollout doesn't
        # ship a literal placeholder.
        rendered = json.dumps(providers)
        unset = sorted(set(re.findall(r"REPLACE_WITH_[A-Z0-9_]+", rendered)))
        if unset:
            print(
                "warning: unset template field(s): "
                + ", ".join(unset)
                + " — edit the template before rollout.",
                file=sys.stderr,
            )

        print(f"Target: {target}")

        if args.dry_run:
            verb = "merge into" if (args.merge and target.exists()) else (
                "replace" if target.exists() else "create"
            )
            print(
                f"[dry-run] Would {verb} the config with "
                f"{len(providers)} provider(s). Nothing written."
            )
            if target.exists() and args.backup:
                print(f"[dry-run] Would back up existing file to {target.name}.bak")
            return 0

        status = write_config(providers, target, backup=args.backup)
        print(f"Status: {status['action']} ({len(providers)} provider(s))")
        if status["backed_up_to"]:
            print(f"Backup: {status['backed_up_to']}")
        print(
            "Note: your Portkey API key is now stored locally in this file. "
            "Restart VS Code if the models do not appear immediately."
        )
        return 0

    except InstallerError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
