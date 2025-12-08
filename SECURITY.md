# Security Policy

## Supported versions

- Active development targets the latest released version noted in `manifest.json`.

## Reporting a vulnerability

- Please open a private issue or email the maintainer if sensitive; avoid public disclosure until a fix is available.
- Include reproduction steps, expected vs actual behavior, and environment details (Obsidian version, OS).

## Data handling and privacy

- Vault data stays local; only the content you send in chat is transmitted to the selected provider.
- MCP connections run locally via Claude Desktop; no vault data leaves your machine unless you send it in a message.
- API keys are stored locally in Obsidian plugin data.

## Build and release integrity

- Release artifacts (`manifest.json`, `main.js`, `styles.css`) are built with `npm run build` from tagged commits.
- `versions.json` tracks the minimum supported Obsidian version per release.

