# Obsidian Claude Plugin - Feature Roadmap

## Completed Features (v1.0)

- [x] Project structure with TypeScript
- [x] API key authentication with validation
- [x] MCP connection support for Claude Desktop
- [x] Chat sidebar view with markdown rendering
- [x] Vault context (active note + linked notes)
- [x] Conversation history persistence
- [x] Commands: summarize, explain, expand selection
- [x] Dynamic model fetching from API
- [x] Settings UI with all configuration options

---

# Upcoming Features: Chat ↔ Vault Write Capabilities

## Overview

Add the ability for Claude chat to write back to the Obsidian vault, enabling a two-way conversation flow where responses can be directly applied to notes.

---

## Phase 1: Message Action Buttons (MVP)

Add action buttons to each assistant message in the chat view.

### 1.1 Copy to Clipboard
- [ ] Add copy button to each assistant message
- [ ] Copy full markdown content
- [ ] Show "Copied!" feedback

### 1.2 Insert at Cursor
- [ ] Add "Insert" button to assistant messages
- [ ] Insert response content at current cursor position in active editor
- [ ] Handle case when no editor is active (show notice)
- [ ] Preserve markdown formatting

### 1.3 Replace Selection
- [ ] Add "Replace selection" option (only show when text is selected)
- [ ] Replace currently selected text with response
- [ ] Useful for "rewrite this" type prompts

### 1.4 Append to Note
- [ ] Add "Append to note" button
- [ ] Append response to end of active note
- [ ] Add separator (e.g., `---`) before appended content

---

## Phase 2: Create Note from Response

### 2.1 Save as New Note
- [ ] Add "Save as note" button to messages
- [ ] Prompt for note title (suggest based on first line)
- [ ] Create new note in vault root or configurable folder
- [ ] Open the new note after creation

### 2.2 Settings
- [ ] Add setting: "New notes folder" (default: vault root)
- [ ] Add setting: "Include conversation context in new notes" (toggle)

---

## Phase 3: Smart Edit Suggestions

### 3.1 Diff View for Edits
- [ ] When Claude suggests edits, detect code blocks with changes
- [ ] Show side-by-side or inline diff view
- [ ] "Apply" button to apply the suggested changes

### 3.2 Edit Commands
- [ ] Add command: "Edit selection with Claude"
- [ ] User describes desired change
- [ ] Claude returns edited version
- [ ] Show diff and allow apply/reject

---

## Phase 4: Vault Search from Chat

### 4.1 Search Command
- [ ] Add `/search <query>` command in chat input
- [ ] Search vault and show results inline
- [ ] Allow clicking results to open notes

### 4.2 Reference Notes
- [ ] Add `@note` syntax to reference specific notes
- [ ] Autocomplete note names
- [ ] Include referenced notes in context

---

## Phase 5: Quick Actions Menu

### 5.1 Context Menu Integration
- [ ] Add "Ask Claude" to editor context menu
- [ ] Sub-options: Explain, Summarize, Expand, Rewrite
- [ ] Result goes to chat or replaces selection (configurable)

### 5.2 Slash Commands in Chat
- [ ] `/summarize` - Summarize active note
- [ ] `/explain` - Explain selected text
- [ ] `/rewrite` - Rewrite selected text
- [ ] `/search <query>` - Search vault
- [ ] `/insert` - Insert last response at cursor

---

## Implementation Priority

### MVP (v1.1)
1. Copy to clipboard
2. Insert at cursor
3. Append to note

### Version 1.2
4. Save as new note
5. Replace selection

### Version 1.3
6. Vault search from chat
7. Note references with @syntax
8. Slash commands

### Version 2.0
9. Diff view for edits
10. Context menu integration

---

## Technical Implementation Notes

### Editor Access
```typescript
// Get active editor
const view = this.app.workspace.getActiveViewOfType(MarkdownView);
const editor = view?.editor;

// Insert at cursor
editor.replaceSelection(content);

// Get/replace selection
const selection = editor.getSelection();
editor.replaceSelection(newContent);

// Append to note
const file = this.app.workspace.getActiveFile();
await this.app.vault.append(file, '\n\n---\n\n' + content);
```

### Create New Note
```typescript
// Create note
const file = await this.app.vault.create(path, content);

// Open note
await this.app.workspace.getLeaf().openFile(file);
```

### UI Components
- Add action buttons to `renderMessage()` in `chatView.ts`
- Use Obsidian's `Menu` component for action dropdown
- Use `setIcon()` for button icons

---

## Files to Modify

| File | Changes |
|------|---------|
| `src/ui/chatView.ts` | Add message action buttons, handlers |
| `src/main.ts` | Add new commands |
| `src/types.ts` | Add new settings types if needed |
| `src/utils/constants.ts` | Add new settings defaults |
| `src/settings/settingsTab.ts` | Add new settings UI |
| `styles.css` | Style action buttons |

---

# Original Implementation Plan (Completed)

## Phase 1: Project Setup & Architecture

### 1.1 Restructure Project Files
- [ ] Create `src/` directory structure:
  ```
  src/
    main.ts              # Plugin lifecycle (minimal)
    types.ts             # TypeScript interfaces
    settings/
      settings.ts        # Settings interface & defaults
      settingsTab.ts     # Settings UI
    api/
      claudeClient.ts    # Direct Claude API client
      mcpClient.ts       # MCP connection manager
    ui/
      chatView.ts        # Main chat sidebar view
      setupModal.ts      # First-run setup wizard
      chatInput.ts       # Chat input component
    services/
      vaultContext.ts    # Vault content extraction
      messageHistory.ts  # Conversation persistence
    utils/
      constants.ts       # Constants and config
      helpers.ts         # Utility functions
  ```
- [ ] Update `manifest.json` with new plugin ID and metadata
- [ ] Update `esbuild.config.mjs` to use `src/main.ts` as entry

### 1.2 Define Core Types (`src/types.ts`)
```typescript
interface ClaudePluginSettings {
  // Connection method
  connectionType: 'api' | 'mcp';

  // API Key method
  apiKey: string;
  apiEndpoint: string;  // Default: https://api.anthropic.com

  // MCP method
  mcpEnabled: boolean;

  // Model settings
  model: string;  // claude-sonnet-4-20250514, etc.
  maxTokens: number;

  // Context settings
  includeActiveNote: boolean;
  includeLinkedNotes: boolean;
  maxContextNotes: number;

  // UI settings
  showInRibbon: boolean;
  chatHistoryEnabled: boolean;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  contextNotes?: string[];  // Which notes were included
}

interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';
```

---

## Phase 2: Settings & Configuration

### 2.1 Settings Interface (`src/settings/settings.ts`)
- [ ] Define `ClaudePluginSettings` interface
- [ ] Define `DEFAULT_SETTINGS` with sensible defaults
- [ ] Create validation functions for API key format

### 2.2 Settings Tab (`src/settings/settingsTab.ts`)
- [ ] Connection type selector (API Key vs MCP)
- [ ] API Key input field (with visibility toggle)
- [ ] API key validation/test button
- [ ] Model selector dropdown
- [ ] Max tokens slider
- [ ] Context settings:
  - Toggle: Include active note in context
  - Toggle: Include linked notes
  - Number: Max context notes
- [ ] MCP configuration section (when MCP selected):
  - Status indicator
  - Instructions for Claude Desktop setup
  - Test connection button
- [ ] Chat history toggle
- [ ] Reset to defaults button

---

## Phase 3: API Key Authentication Flow

### 3.1 First-Run Setup Modal (`src/ui/setupModal.ts`)
- [ ] Welcome screen with plugin description
- [ ] Two-path choice:
  1. **API Key path**: Input field, validate, save
  2. **MCP path**: Show Claude Desktop setup instructions
- [ ] Validation feedback (success/error states)
- [ ] Skip option (can configure later in settings)
- [ ] Trigger on first load when no API key/MCP configured

### 3.2 Claude API Client (`src/api/claudeClient.ts`)
- [ ] Initialize with API key from settings
- [ ] `validateApiKey()` - Test API key validity
- [ ] `sendMessage(messages, systemPrompt)` - Send chat completion
- [ ] Handle rate limits and errors gracefully
- [ ] Support streaming responses
- [ ] Implement retry logic with exponential backoff

### 3.3 API Key Validation
```typescript
async function validateApiKey(apiKey: string): Promise<{valid: boolean; error?: string}> {
  // Make minimal API call to verify key works
  // Return detailed error messages for common issues
}
```

---

## Phase 4: MCP Connection to Claude Desktop

### 4.1 MCP Client (`src/api/mcpClient.ts`)
- [ ] Implement MCP protocol connection
- [ ] Register vault tools with Claude Desktop:
  - `read_note` - Read a note by path
  - `search_vault` - Search vault contents
  - `list_notes` - List notes in vault
  - `get_current_note` - Get active note
- [ ] Handle connection lifecycle (connect, disconnect, reconnect)
- [ ] Connection status events

### 4.2 MCP Server Registration
- [ ] Generate `claude_desktop_config.json` snippet for user
- [ ] Provide copy-to-clipboard functionality
- [ ] Instructions modal for Claude Desktop setup:
  1. Open Claude Desktop settings
  2. Navigate to MCP servers
  3. Add the configuration
  4. Restart Claude Desktop

### 4.3 MCP Tools Implementation
```typescript
// Tools to expose to Claude Desktop
const vaultTools = {
  read_note: {
    description: "Read the contents of a note in the Obsidian vault",
    parameters: { path: "string" },
    handler: async (path: string) => { /* ... */ }
  },
  search_vault: {
    description: "Search for notes containing specific text",
    parameters: { query: "string", limit: "number" },
    handler: async (query: string, limit: number) => { /* ... */ }
  },
  // ... more tools
};
```

---

## Phase 5: Chat Interface

### 5.1 Chat Sidebar View (`src/ui/chatView.ts`)
- [ ] Register as Obsidian view type
- [ ] Components:
  - Header with model indicator and status
  - Message list (scrollable)
  - User message bubbles (right-aligned)
  - Assistant message bubbles (left-aligned)
  - Markdown rendering for responses
  - Code block syntax highlighting
  - Loading indicator during responses
- [ ] Input area:
  - Multi-line text input
  - Send button
  - Context indicator (which notes included)
  - Keyboard shortcut (Cmd/Ctrl+Enter to send)
- [ ] Actions:
  - New conversation
  - Clear conversation
  - Copy message
  - Insert response into active note

### 5.2 Chat Input Component (`src/ui/chatInput.ts`)
- [ ] Auto-resize textarea
- [ ] Send on Cmd/Ctrl+Enter
- [ ] Show context preview (which notes will be included)
- [ ] Disable during API call

### 5.3 Message Rendering
- [ ] Support full Markdown rendering
- [ ] Code blocks with copy button
- [ ] Handle streaming responses (typewriter effect)
- [ ] Error message display

---

## Phase 6: Vault Context Integration

### 6.1 Vault Context Service (`src/services/vaultContext.ts`)
- [ ] `getActiveNoteContent()` - Get current note
- [ ] `getLinkedNotes(note)` - Get outgoing links
- [ ] `getBacklinks(note)` - Get incoming links
- [ ] `searchVault(query)` - Full-text search
- [ ] `buildContextPrompt(settings)` - Assemble system prompt with context
- [ ] Context truncation to fit token limits

### 6.2 System Prompt Builder
```typescript
function buildSystemPrompt(context: VaultContext): string {
  return `You are a helpful AI assistant integrated with the user's Obsidian vault.

Current note: ${context.activeNote?.title || 'None'}

${context.activeNote ? `Content of current note:
---
${context.activeNote.content}
---` : ''}

${context.linkedNotes.length > 0 ? `Related notes:
${context.linkedNotes.map(n => `- ${n.title}`).join('\n')}` : ''}

Help the user with questions about their notes, writing, and knowledge management.`;
}
```

---

## Phase 7: Commands & Ribbon Integration

### 7.1 Commands (`src/main.ts`)
- [ ] `claude-open-chat` - Open/focus chat sidebar
- [ ] `claude-new-conversation` - Start new conversation
- [ ] `claude-ask-about-note` - Quick ask about current note
- [ ] `claude-summarize-note` - Summarize current note
- [ ] `claude-settings` - Open plugin settings

### 7.2 Ribbon Icon
- [ ] Add Claude icon to ribbon
- [ ] Click to toggle chat sidebar
- [ ] Status indicator (connected/disconnected)

### 7.3 Editor Commands
- [ ] `claude-explain-selection` - Explain selected text
- [ ] `claude-expand-selection` - Expand/elaborate on selection
- [ ] `claude-insert-response` - Insert last response at cursor

---

## Phase 8: Conversation Persistence

### 8.1 Message History Service (`src/services/messageHistory.ts`)
- [ ] Save conversations to plugin data
- [ ] Load conversation history
- [ ] List recent conversations
- [ ] Delete conversation
- [ ] Export conversation to note

### 8.2 Data Structure
```typescript
// Stored in plugin data.json
interface PluginData {
  settings: ClaudePluginSettings;
  conversations: Conversation[];
  activeConversationId: string | null;
}
```

---

## Phase 9: Error Handling & Edge Cases

### 9.1 Error Handling
- [ ] API key invalid/expired
- [ ] Rate limit exceeded
- [ ] Network errors
- [ ] MCP connection lost
- [ ] Claude Desktop not running
- [ ] Empty vault context
- [ ] Token limit exceeded

### 9.2 User Feedback
- [ ] Toast notifications for errors
- [ ] Inline error messages in chat
- [ ] Connection status indicator
- [ ] Retry prompts where appropriate

---

## Phase 10: Polish & Documentation

### 10.1 Styling (`styles.css`)
- [ ] Chat message bubbles
- [ ] Input area styling
- [ ] Status indicators
- [ ] Loading animations
- [ ] Dark/light theme support
- [ ] Mobile-responsive layout

### 10.2 Documentation
- [ ] Update README.md with:
  - Installation instructions
  - API key setup guide
  - MCP setup guide
  - Feature overview
  - Screenshots
- [ ] Add inline help in settings

### 10.3 Final Cleanup
- [ ] Remove sample code
- [ ] Update manifest.json
- [ ] Test on desktop and mobile
- [ ] Performance optimization

---

## Implementation Order (Recommended)

1. **Phase 1**: Project restructure (foundation)
2. **Phase 2**: Settings system (configuration first)
3. **Phase 3**: API client + validation (core connectivity)
4. **Phase 5**: Basic chat UI (visible progress)
5. **Phase 6**: Vault context (core feature)
6. **Phase 7**: Commands (user convenience)
7. **Phase 4**: MCP integration (advanced feature)
8. **Phase 8**: Persistence (quality of life)
9. **Phase 9**: Error handling (robustness)
10. **Phase 10**: Polish (release-ready)

---

## Success Criteria

A user should be able to:
1. ✅ Install the plugin from community plugins
2. ✅ Enter their Claude API key on first run
3. ✅ See validation that the key works
4. ✅ Open a chat sidebar
5. ✅ Ask questions about their current note
6. ✅ Receive responses with vault context
7. ✅ Use commands to interact with Claude
8. ✅ (Optional) Connect via MCP to Claude Desktop

---

## Technical Notes

- **Desktop-only**: MCP requires desktop; mark `isDesktopOnly: true`
- **API Key security**: Store via Obsidian's loadData/saveData (encrypted at rest)
- **Token limits**: Track context size, warn when approaching limits
- **Streaming**: Use streaming API for better UX on long responses
- **Rate limits**: Implement backoff, show user-friendly messages
