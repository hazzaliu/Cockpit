# Portkey → VS Code model installer

A small, self-contained Python installer that writes a **Portkey** provider entry into
VS Code's [`chatLanguageModels.json`](https://code.visualstudio.com/docs) so a whole team
can point VS Code's chat at Portkey-routed models without anyone hand-editing JSON or
pasting their API key onto the screen.

It ships a template with a `<API-KEY-PLACEHOLDER>` token, prompts for the key with a
hidden terminal prompt, substitutes + validates, and writes the file to the right place
for the current OS.

## Files

| File | Purpose |
|------|---------|
| `install_portkey_models.py` | The installer (Python 3.10+, stdlib only). |
| `chatLanguageModels.template.json` | The provider template with the `<API-KEY-PLACEHOLDER>` token. Edit the non-secret fields (model ids, urls, apiType, token limits) to match your Portkey contract. |

## Usage

```bash
python3 install_portkey_models.py                 # auto-detect path, prompt for key, write
python3 install_portkey_models.py --dry-run        # validate + report, write nothing
python3 install_portkey_models.py --merge          # keep other providers, replace only Portkey
python3 install_portkey_models.py --backup         # back up the existing file first
python3 install_portkey_models.py --product insiders   # target VS Code Insiders
python3 install_portkey_models.py --output-path /custom/path/chatLanguageModels.json
```

You'll be prompted for the key (input hidden). Nothing about the key is echoed, logged, or
accepted as an argument.

### Flags

| Flag | Effect |
|------|--------|
| `--template PATH` | Use a different template (default: the bundled one). |
| `--product code\|insiders` | Target stable VS Code (`code`, default) or `insiders`. |
| `--output-path PATH` | Override auto-detection for non-standard installs. |
| `--merge` | Merge into an existing config: providers matching on `(vendor, name)` are replaced, all others are kept, this provider is appended. Without it, the file is overwritten. |
| `--backup` | Copy the existing file to `chatLanguageModels.json.bak` before writing. **Off by default**, because an existing config may already contain a key. |
| `--dry-run` | Validate everything and print what would happen; write nothing. |

## Where it writes

Paths are resolved at runtime from environment variables and the home directory — never
hardcoded for a specific user.

| OS | Default path (stable channel) |
|----|-------------------------------|
| Windows | `%APPDATA%\Code\User\chatLanguageModels.json` |
| macOS | `~/Library/Application Support/Code/User/chatLanguageModels.json` |
| Linux | `$XDG_CONFIG_HOME/Code/User/chatLanguageModels.json` (or `~/.config/...`) |

With `--product insiders`, `Code` becomes `Code - Insiders`.

## Editing the template

The installer only fills the **secret** placeholder `<API-KEY-PLACEHOLDER>` (which appears
in every model's `requestHeaders["x-portkey-api-key"]`). Everything else is plain config you
edit directly in `chatLanguageModels.template.json`:

- `id` / `name` — the Portkey-routed model slug (e.g.
  `@bedrock-usw2-nonprod/global.anthropic.claude-opus-4-8`) and its VS Code display name.
- `url` — the Portkey endpoint for that provider's API surface, e.g.
  `https://api.portkey.ai/v1/responses`, `/v1/messages`, or `/v1/chat/completions`.
- `apiType` — the API contract VS Code speaks: `responses`, `messages`, or `openai`.
- `maxInputTokens` / `maxOutputTokens`, `toolCalling`, `vision` — model capabilities.

Any unfilled `<UPPER-CASE-PLACEHOLDER>` token other than the API key **aborts** the write.

## Validation

Before writing, the installer checks that:

1. The substituted text is valid JSON.
2. No `<…>` placeholder tokens remain.
3. The top level is an array and every provider has `name`, `vendor`, and `models`.

## Security notes

- **Hidden input** via `getpass` — the key is never echoed.
- **No CLI argument** for the key — shell history can't capture it.
- **No logging** of the substituted JSON; errors report position, not content.
- On POSIX the written file is locked to **owner-only** permissions (`0o600`).
- Backups are **opt-in**, so you don't silently copy a previously written key.
- The key **is** stored locally in VS Code's config file — that's how the provider reads
  it. The installer prints a reminder to that effect.

After installing, **restart VS Code** if the models don't appear immediately.
