# Obsidian Claude Plugin - Roadmap (cleaned)

## Completed
- [x] v1.0 foundation: TS structure, API key auth + validation, MCP support, chat sidebar with markdown, vault context (active + linked), conversation history, commands (summarize/explain/expand), dynamic model fetch, full settings UI.
- [x] v1.1 action: Copy assistant message to clipboard (with feedback).

## Roadmap (single list, by release)
> Branch naming: when working on an item below, create a branch from `master` named `plan-<version>-<slug>` (e.g., `plan-v1-2-save-note`, `plan-v1-3-vault-search`). For ops/docs tasks use `ops-<slug>` (e.g., `ops-release-checklist`). Use numeric suffixes only if you need multiple iterations (e.g., `plan-v1-2-save-note-2`).
### v1.1 Message actions (remaining)
- [x] Insert response at cursor; notice when no active editor; preserve markdown.
- [x] Replace selection when text is highlighted; hide option otherwise.
- [x] Append response to end of active note with `---` separator.
- [x] Action feedback (toasts/notices) for insert/replace/append.
- [ ] Append to note uses only the selected portion of a message when text is highlighted in the chat bubble.

### v1.2 Save as new note
- [ ] "Save as note" button; prompt suggested title from first line.
- [ ] Create in vault root or configured folder; open after creation.
- [ ] Settings: new-notes folder; toggle to include conversation context.

### v1.3 Vault search & references
- [ ] `/search <query>` in chat; inline results; open note on click.
- [ ] `@note` references with autocomplete; include referenced notes in context.
- [ ] Slash commands in chat: `/summarize`, `/explain`, `/rewrite`, `/search`, `/insert` last response.

### v2.0 Smart edits & context menu
- [ ] Diff view for suggested edits with apply/reject.
- [ ] "Edit selection with Claude" command returning edited text + diff.
- [ ] Editor context menu: Ask Claude -> Explain/Summarize/Expand/Rewrite; route to chat or replace selection (configurable).

### v2.1 Multi-provider support
- [ ] Provider abstraction in `src/api/providers/`; clients for Claude/OpenAI/Grok.
- [ ] Provider-specific model lists + selection; status/test per provider.
- [ ] Unified send/stream/error handling; per-provider token counting and rate limits.

### Quality, release, and ops (ongoing)
- [x] Manifest/version bump + `versions.json` for releases; bundle `main.js` + `manifest.json` (+ `styles.css` if present).
- [x] Docs: README (setup/API/MCP/providers), CHANGELOG, TROUBLESHOOTING, SECURITY.
- [x] Testing/linting: add eslint task + build smoke test; TODO deeper Jest/integration coverage.
- [ ] Performance: lazy-load provider modules, efficient message rendering/pagination, context-build optimizations.

## Key technical notes (keep handy)
- Editor access:
  ```typescript
  const view = this.app.workspace.getActiveViewOfType(MarkdownView);
  const editor = view?.editor;
  // Insert/replace
  editor?.replaceSelection(content);
  const selection = editor?.getSelection();
  // Append
  const file = this.app.workspace.getActiveFile();
  await this.app.vault.append(file, "\n\n---\n\n" + content);
  ```
- Create/open note:
  ```typescript
  const file = await this.app.vault.create(path, content);
  await this.app.workspace.getLeaf().openFile(file);
  ```
- UI hooks: add action buttons in `src/ui/chatView.ts` (e.g., `renderMessage`), use `Menu` for dropdowns, `setIcon` for buttons, and `register*` helpers for cleanup.
- Likely touchpoints: `src/ui/chatView.ts`, `src/main.ts` (commands), `src/settings/settingsTab.ts` + `src/utils/constants.ts` (new settings/defaults), `src/types.ts` (settings types), `styles.css` (action buttons), `src/api/providers/` (multi-provider).
