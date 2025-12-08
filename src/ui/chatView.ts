import {
	ItemView,
	WorkspaceLeaf,
	MarkdownRenderer,
	Notice,
	setIcon,
	MarkdownView,
} from 'obsidian';
import { VIEW_TYPE_CHAT } from '../utils/constants';
import { ChatMessage, VaultContext } from '../types';
import { formatTimestamp, generateId } from '../utils/helpers';
import type ClaudePlugin from '../main';

export class ChatView extends ItemView {
	private plugin: ClaudePlugin;
	private messagesContainer: HTMLElement;
	private inputEl: HTMLTextAreaElement;
	private sendButton: HTMLButtonElement;
	private contextIndicator: HTMLElement;
	private isLoading = false;
	private currentStreamingMessage: HTMLElement | null = null;

	constructor(leaf: WorkspaceLeaf, plugin: ClaudePlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return VIEW_TYPE_CHAT;
	}

	getDisplayText(): string {
		return 'Claude Chat';
	}

	getIcon(): string {
		return 'message-square';
	}

	async onOpen(): Promise<void> {
		const container = this.containerEl.children[1];
		container.empty();
		container.addClass('claude-chat-container');

		// Header
		const header = container.createDiv({ cls: 'claude-chat-header' });
		this.renderHeader(header);

		// Messages area
		this.messagesContainer = container.createDiv({ cls: 'claude-chat-messages' });
		this.renderMessages();

		// Input area
		const inputArea = container.createDiv({ cls: 'claude-chat-input-area' });
		this.renderInputArea(inputArea);

		// Register for conversation changes
		this.registerEvent(
			this.app.workspace.on('active-leaf-change', () => {
				this.updateContextIndicator();
			})
		);
	}

	async onClose(): Promise<void> {
		// Cleanup
	}

	private renderHeader(container: HTMLElement): void {
		const titleEl = container.createDiv({ cls: 'claude-chat-title' });

		const title = titleEl.createSpan({ text: 'Claude' });

		const modelBadge = titleEl.createSpan({ cls: 'claude-model-badge' });
		modelBadge.textContent = this.plugin.settings.model.split('-').slice(0, 2).join(' ');

		const actionsEl = container.createDiv({ cls: 'claude-chat-actions' });

		// New conversation button
		const newChatBtn = actionsEl.createEl('button', {
			cls: 'claude-action-btn',
			attr: { 'aria-label': 'New conversation' },
		});
		setIcon(newChatBtn, 'plus');
		newChatBtn.addEventListener('click', () => {
			this.plugin.messageHistory.createConversation();
			this.renderMessages();
		});

		// History button
		const historyBtn = actionsEl.createEl('button', {
			cls: 'claude-action-btn',
			attr: { 'aria-label': 'Conversation history' },
		});
		setIcon(historyBtn, 'history');
		historyBtn.addEventListener('click', () => {
			this.showHistoryMenu(historyBtn);
		});

		// Settings button
		const settingsBtn = actionsEl.createEl('button', {
			cls: 'claude-action-btn',
			attr: { 'aria-label': 'Settings' },
		});
		setIcon(settingsBtn, 'settings');
		settingsBtn.addEventListener('click', () => {
			// Open plugin settings
			(this.app as unknown as { setting: { open: () => void; openTabById: (id: string) => void } }).setting.open();
			(this.app as unknown as { setting: { openTabById: (id: string) => void } }).setting.openTabById('obsidian-claude');
		});
	}

	private showHistoryMenu(button: HTMLElement): void {
		const conversations = this.plugin.messageHistory.getConversations();

		if (conversations.length === 0) {
			new Notice('No conversation history');
			return;
		}

		const menu = document.createElement('div');
		menu.addClass('claude-history-menu');

		for (const conv of conversations.slice(0, 10)) {
			const item = menu.createDiv({ cls: 'claude-history-item' });
			item.createSpan({ text: conv.title });
			item.createSpan({
				cls: 'claude-history-date',
				text: formatTimestamp(conv.updatedAt),
			});

			item.addEventListener('click', () => {
				this.plugin.messageHistory.setActiveConversation(conv.id);
				this.renderMessages();
				menu.remove();
			});
		}

		// Clear all option
		const clearItem = menu.createDiv({ cls: 'claude-history-item claude-history-clear' });
		clearItem.createSpan({ text: 'Clear all history' });
		clearItem.addEventListener('click', () => {
			this.plugin.messageHistory.clearAllConversations();
			this.renderMessages();
			menu.remove();
		});

		// Position menu
		const rect = button.getBoundingClientRect();
		menu.style.position = 'absolute';
		menu.style.top = `${rect.bottom + 5}px`;
		menu.style.right = `${window.innerWidth - rect.right}px`;

		document.body.appendChild(menu);

		// Close on click outside
		const closeMenu = (e: MouseEvent) => {
			if (!menu.contains(e.target as Node)) {
				menu.remove();
				document.removeEventListener('click', closeMenu);
			}
		};
		setTimeout(() => document.addEventListener('click', closeMenu), 0);
	}

	private renderMessages(): void {
		this.messagesContainer.empty();

		const messages = this.plugin.messageHistory.getMessages();

		if (messages.length === 0) {
			this.renderEmptyState();
			return;
		}

		for (const message of messages) {
			this.renderMessage(message);
		}

		this.scrollToBottom();
	}

	private renderEmptyState(): void {
		const emptyState = this.messagesContainer.createDiv({ cls: 'claude-empty-state' });

		const icon = emptyState.createDiv({ cls: 'claude-empty-icon' });
		setIcon(icon, 'message-square');

		emptyState.createEl('h3', { text: 'Start a conversation' });
		emptyState.createEl('p', {
			text: 'Ask Claude anything about your notes or get help with writing.',
		});

		const suggestions = emptyState.createDiv({ cls: 'claude-suggestions' });
		const suggestionTexts = [
			'Summarize this note',
			'What are the main topics?',
			'Help me expand on this idea',
			'Find connections to other notes',
		];

		for (const text of suggestionTexts) {
			const chip = suggestions.createEl('button', {
				cls: 'claude-suggestion-chip',
				text,
			});
			chip.addEventListener('click', () => {
				this.inputEl.value = text;
				this.inputEl.focus();
			});
		}
	}

	private renderMessage(message: ChatMessage): void {
		const messageEl = this.messagesContainer.createDiv({
			cls: `claude-message claude-message-${message.role}`,
		});

		const avatarEl = messageEl.createDiv({ cls: 'claude-message-avatar' });
		setIcon(avatarEl, message.role === 'user' ? 'user' : 'bot');

		const bodyEl = messageEl.createDiv({ cls: 'claude-message-body' });
		const contentEl = bodyEl.createDiv({ cls: 'claude-message-content' });

		if (message.error) {
			contentEl.addClass('claude-message-error');
			contentEl.createEl('p', { text: message.content });
		} else {
			// Render markdown
			MarkdownRenderer.render(
				this.app,
				message.content,
				contentEl,
				'',
				this
			);
		}

		if (message.role === 'assistant' && !message.error) {
			this.addAssistantActions(contentEl, message.content);
		}

		const metaEl = bodyEl.createDiv({ cls: 'claude-message-meta' });
		metaEl.createSpan({ text: formatTimestamp(message.timestamp) });

		if (message.contextNotes && message.contextNotes.length > 0) {
			metaEl.createSpan({
				cls: 'claude-context-badge',
				text: `Context: ${message.contextNotes.join(', ')}`,
			});
		}
	}

	private renderInputArea(container: HTMLElement): void {
		// Context indicator
		this.contextIndicator = container.createDiv({ cls: 'claude-context-indicator' });
		this.updateContextIndicator();

		// Input wrapper
		const inputWrapper = container.createDiv({ cls: 'claude-input-wrapper' });

		// Textarea
		this.inputEl = inputWrapper.createEl('textarea', {
			cls: 'claude-input',
			attr: {
				placeholder: 'Ask Claude anything...',
				rows: '1',
			},
		});

		// Auto-resize textarea
		this.inputEl.addEventListener('input', () => {
			this.inputEl.style.height = 'auto';
			this.inputEl.style.height = Math.min(this.inputEl.scrollHeight, 200) + 'px';
		});

		// Send on Cmd/Ctrl+Enter
		this.inputEl.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				this.sendMessage();
			}
		});

		// Send button
		this.sendButton = inputWrapper.createEl('button', {
			cls: 'claude-send-btn',
			attr: { 'aria-label': 'Send message' },
		});
		setIcon(this.sendButton, 'send');
		this.sendButton.addEventListener('click', () => this.sendMessage());

		// Hint
		const hint = container.createDiv({ cls: 'claude-input-hint' });
		hint.textContent = 'Press Cmd+Enter to send';
	}

	private async updateContextIndicator(): Promise<void> {
		const context = await this.plugin.vaultContext.buildContext();
		const summary = this.plugin.vaultContext.getContextSummary(context);

		this.contextIndicator.empty();

		if (this.plugin.settings.includeActiveNote && context.activeNote) {
			const iconEl = this.contextIndicator.createSpan({ cls: 'claude-context-icon' });
			setIcon(iconEl, 'file-text');
			this.contextIndicator.createSpan({ text: summary });
		} else {
			this.contextIndicator.createSpan({
				text: 'No note context',
				cls: 'claude-context-none',
			});
		}
	}

	private async sendMessage(): Promise<void> {
		const content = this.inputEl.value.trim();
		if (!content || this.isLoading) {
			return;
		}

		// Check connection
		if (this.plugin.settings.connectionType === 'api' && !this.plugin.settings.apiKey) {
			new Notice('Please configure your API key in settings');
			return;
		}

		this.isLoading = true;
		this.sendButton.disabled = true;
		this.inputEl.value = '';
		this.inputEl.style.height = 'auto';

		// Build context
		const context = await this.plugin.vaultContext.buildContext();
		const contextNotes = context.activeNote ? [context.activeNote.title] : [];

		// Add user message
		const userMessage = this.plugin.messageHistory.addMessage({
			role: 'user',
			content,
			contextNotes,
		});
		this.renderMessage(userMessage);
		this.scrollToBottom();

		// Create placeholder for assistant message
		const assistantMessage = this.plugin.messageHistory.addMessage({
			role: 'assistant',
			content: '',
		});
		this.currentStreamingMessage = this.createStreamingMessage();
		this.scrollToBottom();

		try {
			const systemPrompt = this.plugin.vaultContext.buildSystemPrompt(context);
			const messages = this.plugin.claudeClient.convertChatHistory(
				this.plugin.messageHistory.getMessages().slice(0, -1) // Exclude empty assistant message
			);
			messages.push({ role: 'user', content });

			let fullResponse = '';

			await this.plugin.claudeClient.sendMessageStreaming(
				messages,
				systemPrompt,
				(chunk) => {
					fullResponse += chunk;
					this.updateStreamingMessage(fullResponse);
					this.plugin.messageHistory.updateLastMessage(fullResponse);
				},
				() => {
					this.finalizeStreamingMessage(fullResponse);
					this.plugin.messageHistory.finalizeLastMessage();
				},
				(error) => {
					this.handleError(error);
				}
			);
		} catch (error) {
			this.handleError(error instanceof Error ? error : new Error('Unknown error'));
		} finally {
			this.isLoading = false;
			this.sendButton.disabled = false;
			this.currentStreamingMessage = null;
		}
	}

	private createStreamingMessage(): HTMLElement {
		const messageEl = this.messagesContainer.createDiv({
			cls: 'claude-message claude-message-assistant claude-message-streaming',
		});

		const avatarEl = messageEl.createDiv({ cls: 'claude-message-avatar' });
		setIcon(avatarEl, 'bot');

		const bodyEl = messageEl.createDiv({ cls: 'claude-message-body' });
		const contentEl = bodyEl.createDiv({ cls: 'claude-message-content' });
		contentEl.createDiv({ cls: 'claude-typing-indicator' });

		return messageEl;
	}

	private updateStreamingMessage(content: string): void {
		if (!this.currentStreamingMessage) return;

		const contentEl = this.currentStreamingMessage.querySelector('.claude-message-content');
		if (contentEl) {
			contentEl.empty();
			MarkdownRenderer.render(this.app, content, contentEl as HTMLElement, '', this);
		}

		this.scrollToBottom();
	}

	private finalizeStreamingMessage(content: string): void {
		if (!this.currentStreamingMessage) return;

		this.currentStreamingMessage.removeClass('claude-message-streaming');

		const contentEl = this.currentStreamingMessage.querySelector(
			'.claude-message-content'
		) as HTMLElement | null;
		if (contentEl) {
			contentEl.empty();
			MarkdownRenderer.render(this.app, content, contentEl, '', this);
			this.addAssistantActions(contentEl, content);
		}

		// Add timestamp
		const bodyEl = this.currentStreamingMessage.querySelector(
			'.claude-message-body'
		) as HTMLElement | null;

		const metaEl =
			(bodyEl?.querySelector('.claude-message-meta') as HTMLElement | null) ||
			bodyEl?.createDiv({ cls: 'claude-message-meta' }) ||
			this.currentStreamingMessage.createDiv({ cls: 'claude-message-meta' });
		metaEl.empty();
		metaEl.createSpan({ text: formatTimestamp(Date.now()) });

		this.scrollToBottom();
	}

	private addAssistantActions(contentEl: HTMLElement, messageContent: string): void {
		contentEl.addClass('claude-message-content-with-actions');

		// Avoid duplicating action groups on streamed messages
		if (contentEl.querySelector('.claude-message-actions')) {
			return;
		}

		const actionsEl = contentEl.createDiv({ cls: 'claude-message-actions' });

		const addActionButton = (
			icon: string,
			label: string,
			onClick: () => void | Promise<void>
		): HTMLButtonElement => {
			const btn = actionsEl.createEl('button', {
				cls: 'claude-message-action-btn',
				attr: { 'aria-label': label, title: label },
			});
			setIcon(btn, icon);
			btn.addEventListener('click', () => {
				void onClick();
			});
			return btn;
		};

		addActionButton('copy', 'Copy message', () => {
			navigator.clipboard.writeText(messageContent).then(() => {
				new Notice('Copied to clipboard!');
			});
		});

		addActionButton('corner-down-left', 'Insert at cursor', () =>
			this.insertAtCursor(messageContent)
		);

		const hasSelection = !!this.getActiveEditor()?.getSelection();
		if (hasSelection) {
			addActionButton('arrow-left-right', 'Replace selection', () =>
				this.replaceSelection(messageContent)
			);
		}

		const appendBtn = addActionButton('file-plus', 'Append to note', () =>
			this.appendToNote(this.getSelectedMessageText(contentEl, messageContent))
		);
		appendBtn.addEventListener('mousedown', (event) => {
			// Preserve selection inside the message content when clicking the button
			event.preventDefault();
		});
	}

	private getSelectedMessageText(contentEl: HTMLElement, fallback: string): string {
		const selection = window.getSelection();
		if (!selection || selection.isCollapsed) {
			return fallback;
		}

		const anchorNode = selection.anchorNode;
		const focusNode = selection.focusNode;
		if (!anchorNode || !focusNode) {
			return fallback;
		}

		const selectionWithinContent =
			contentEl.contains(anchorNode) && contentEl.contains(focusNode);
		if (!selectionWithinContent) {
			return fallback;
		}

		const selectedText = selection.toString().trim();
		return selectedText || fallback;
	}

	private handleError(error: Error): void {
		if (this.currentStreamingMessage) {
			this.currentStreamingMessage.remove();
		}

		// Update the last message to show error
		const messages = this.plugin.messageHistory.getMessages();
		if (messages.length > 0) {
			const lastMessage = messages[messages.length - 1];
			if (lastMessage.role === 'assistant' && lastMessage.content === '') {
				// Remove empty assistant message and show error
				this.plugin.messageHistory.updateLastMessage(error.message);
			}
		}

		// Show error message
		const errorMessage: ChatMessage = {
			id: generateId(),
			role: 'assistant',
			content: `Error: ${error.message}`,
			timestamp: Date.now(),
			error: true,
		};
		this.renderMessage(errorMessage);
		this.scrollToBottom();

		new Notice(`Claude error: ${error.message}`);
	}

	private getActiveEditor() {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		return view?.editor ?? null;
	}

	private insertAtCursor(content: string): void {
		const editor = this.getActiveEditor();
		if (!editor) {
			new Notice('Open a note to insert text.');
			return;
		}

		const cursor = editor.getCursor();
		editor.replaceRange(content, cursor);
		new Notice('Inserted response at cursor.');
	}

	private replaceSelection(content: string): void {
		const editor = this.getActiveEditor();
		if (!editor) {
			new Notice('Open a note to replace text.');
			return;
		}

		const selection = editor.getSelection();
		if (!selection) {
			new Notice('Select text to replace first.');
			return;
		}

		editor.replaceSelection(content);
		new Notice('Replaced selection with response.');
	}

	private async appendToNote(content: string): Promise<void> {
		const file = this.app.workspace.getActiveFile();
		if (!file) {
			new Notice('Open a note to append the response.');
			return;
		}

		await this.app.vault.append(file, `\n\n---\n\n${content}`);
		new Notice('Appended response to note.');
	}

	private scrollToBottom(): void {
		this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
	}

	refresh(): void {
		this.renderMessages();
		this.updateContextIndicator();
	}
}
