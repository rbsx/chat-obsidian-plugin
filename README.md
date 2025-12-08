# Claude AI for Obsidian

Chat with Claude AI using your Obsidian vault as context. Ask questions about your notes, get help with writing, research, and knowledge management.

## Features

- **Chat Interface**: Dedicated sidebar chat view for conversing with Claude
- **Vault Context**: Automatically includes your current note and linked notes as context
- **Two Connection Methods**:
  - **API Key**: Direct connection using your Anthropic API key
  - **MCP**: Connect through Claude Desktop app (Model Context Protocol)
- **Commands**: Quick actions like summarize, explain selection, expand ideas
- **Conversation History**: Save and revisit past conversations
- **Streaming Responses**: See Claude's responses as they're generated

## Installation

### From Community Plugins
1. Open Obsidian Settings
2. Go to **Community plugins** → **Browse**
3. Search for "Claude AI"
4. Click **Install**, then **Enable**

### Manual Installation
1. Download `main.js`, `manifest.json`, and `styles.css` from the latest release
2. Create a folder `<YourVault>/.obsidian/plugins/obsidian-claude/`
3. Copy the downloaded files into that folder
4. Restart Obsidian and enable the plugin

## Setup

### Option 1: API Key (Recommended)

1. Get an API key from [console.anthropic.com](https://console.anthropic.com)
2. When you first enable the plugin, a setup wizard will appear
3. Choose "Use API Key" and enter your key
4. Click "Validate & Continue" to verify it works

Alternatively, go to **Settings → Claude AI** and enter your API key there.

### Option 2: Claude Desktop (MCP)

1. Install [Claude Desktop](https://claude.ai/download)
2. In Obsidian, go to **Settings → Claude AI**
3. Select "MCP (Claude Desktop)" as connection type
4. Copy the configuration snippet shown
5. Add it to your Claude Desktop MCP servers configuration
6. Restart Claude Desktop
7. Enable MCP in the plugin settings

### Provider support

- **Anthropic API**: Direct API key connection (default). Models are pulled dynamically when possible.
- **Claude Desktop (MCP)**: Local connection through Claude Desktop using the MCP server snippet provided in Settings. No vault data leaves your device beyond what you send in chat.
- Other providers: Not yet supported; planned under the roadmap’s multi-provider work.

### MCP configuration snippet (example)

Add this to your Claude Desktop MCP `servers` config (adjust the path to your vault and plugin):

```json
{
  "servers": [
    {
      "name": "obsidian-claude",
      "command": "node",
      "args": [
        "/path/to/your/vault/.obsidian/plugins/obsidian-claude/main.js"
      ]
    }
  ]
}
```

## Usage

### Opening the Chat

- Click the Claude icon in the left ribbon
- Or use the command palette: `Claude: Open chat`

### Commands

| Command | Description |
|---------|-------------|
| `Claude: Open chat` | Open the chat sidebar |
| `Claude: New conversation` | Start a fresh conversation |
| `Claude: Summarize current note` | Get a summary of the active note |
| `Claude: Explain selected text` | Explain highlighted text |
| `Claude: Expand on selected text` | Elaborate on highlighted text |

### Context Settings

By default, Claude receives:
- The content of your currently active note
- Content from notes linked in the current note

You can adjust this in **Settings → Claude AI → Context**.

## Settings

| Setting | Description |
|---------|-------------|
| **Connection type** | Choose between API Key or MCP |
| **API key** | Your Anthropic API key |
| **Model** | Select Claude model (Sonnet 4, Opus 4, Haiku 3.5) |
| **Max tokens** | Maximum length of Claude's responses |
| **Include active note** | Send current note as context |
| **Include linked notes** | Also include outgoing linked notes |
| **Max context notes** | Limit how many linked notes to include |
| **Save chat history** | Persist conversations between sessions |

## Privacy & Security

- Your API key is stored locally in your vault's plugin data
- Note content is only sent to Claude when you send a message
- No data is collected or transmitted except to the Claude API
- MCP connection is local between Obsidian and Claude Desktop

## Development

```bash
# Install dependencies
npm install

# Build for production
npm run build

# Watch mode for development
npm run dev

# Lint
npm run lint

# Unit tests + build smoke
npm run test:unit
npm test
```

## Release checklist

1) `npm version patch|minor|major` (bumps `package.json` and syncs `manifest.json`/`versions.json` via `npm run version`).
2) `npm install` (if needed) then `npm run build` to generate `main.js`.
3) Verify release artifacts at repo root: `manifest.json`, `main.js`, `styles.css` (if present).
4) Update `CHANGELOG.md` with notable changes.
5) Push the tag (`git push && git push --tags`); the release workflow will build and attach `manifest.json`, `main.js`, `styles.css` to the GitHub release (tag must match `x.y.z`, no leading `v`).
6) Review `SECURITY.md` and ensure privacy notes are current.

## Automation

- CI (`.github/workflows/ci.yml`): runs `npm test` (lint + unit + build) on pushes to `main` and all pull requests.
- Release (`.github/workflows/release.yml`): triggers on version tags like `1.2.3`, builds, and uploads `manifest.json`, `main.js`, and `styles.css` to the GitHub release.

## Troubleshooting

- **Missing API key**: Set a valid Anthropic key in **Settings → Claude AI** or switch to MCP.
- **No active editor**: Insert/replace/append actions need an open note; open a markdown file first.
- **MCP connection fails**: Restart Claude Desktop after updating the MCP config; ensure the server block matches the settings snippet.
- **Build errors**: Run `npm install` to refresh dependencies, then `npm run build` for a clean bundle.

## Security

See `SECURITY.md` for how we handle vault data and how to report vulnerabilities.

## License

MIT
