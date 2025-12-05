import { Plugin, WorkspaceLeaf, Notice } from 'obsidian';
import { ClaudePluginSettings, PluginData } from './types';
import { DEFAULT_SETTINGS, VIEW_TYPE_CHAT } from './utils/constants';
import { migratePluginData } from './settings/settings';
import { ClaudeSettingTab } from './settings/settingsTab';
import { ClaudeClient } from './api/claudeClient';
import { MCPClient } from './api/mcpClient';
import { VaultContextService } from './services/vaultContext';
import { MessageHistoryService } from './services/messageHistory';
import { ChatView } from './ui/chatView';
import { SetupModal } from './ui/setupModal';

export default class ClaudePlugin extends Plugin {
	settings: ClaudePluginSettings;
	claudeClient: ClaudeClient;
	mcpClient: MCPClient;
	vaultContext: VaultContextService;
	messageHistory: MessageHistoryService;
	private ribbonIconEl: HTMLElement | null = null;
	private data: PluginData;

	async onload(): Promise<void> {
		await this.loadPluginData();

		// Initialize services
		this.claudeClient = new ClaudeClient(this.settings);
		this.mcpClient = new MCPClient(this.app, this.settings);
		this.vaultContext = new VaultContextService(this.app, this.settings);
		this.messageHistory = new MessageHistoryService(() => this.savePluginData());
		this.messageHistory.loadFromData(this.data);

		// Register view
		this.registerView(VIEW_TYPE_CHAT, (leaf) => new ChatView(leaf, this));

		// Register ribbon icon
		this.updateRibbonIcon();

		// Register commands
		this.registerCommands();

		// Register settings tab
		this.addSettingTab(new ClaudeSettingTab(this.app, this));

		// Connect MCP if enabled
		if (this.settings.connectionType === 'mcp' && this.settings.mcpEnabled) {
			this.mcpClient.connect();
		}

		// Show setup modal on first run
		if (!this.settings.apiKey && !this.settings.mcpEnabled) {
			// Delay to let Obsidian fully load
			setTimeout(() => {
				new SetupModal(this.app, this).open();
			}, 1000);
		}
	}

	onunload(): void {
		// Cleanup
		this.mcpClient.disconnect();
	}

	private async loadPluginData(): Promise<void> {
		const rawData = await this.loadData();
		this.data = migratePluginData(rawData);
		this.settings = this.data.settings;
	}

	async saveSettings(): Promise<void> {
		this.data.settings = this.settings;
		await this.savePluginData();

		// Update services with new settings
		this.claudeClient.updateSettings(this.settings);
		this.mcpClient.updateSettings(this.settings);
		this.vaultContext.updateSettings(this.settings);
	}

	private async savePluginData(): Promise<void> {
		const historyData = this.messageHistory.getDataForSave();
		this.data.conversations = historyData.conversations;
		this.data.activeConversationId = historyData.activeConversationId;
		await this.saveData(this.data);
	}

	updateRibbonIcon(): void {
		// Remove existing icon
		if (this.ribbonIconEl) {
			this.ribbonIconEl.remove();
			this.ribbonIconEl = null;
		}

		// Add new icon if enabled
		if (this.settings.showInRibbon) {
			this.ribbonIconEl = this.addRibbonIcon(
				'message-square',
				'Claude Chat',
				() => {
					this.activateChatView();
				}
			);
		}
	}

	async activateChatView(): Promise<void> {
		const { workspace } = this.app;

		let leaf: WorkspaceLeaf | null = null;
		const leaves = workspace.getLeavesOfType(VIEW_TYPE_CHAT);

		if (leaves.length > 0) {
			// View already exists, reveal it
			leaf = leaves[0];
		} else {
			// Create new view in right sidebar
			leaf = workspace.getRightLeaf(false);
			if (leaf) {
				await leaf.setViewState({
					type: VIEW_TYPE_CHAT,
					active: true,
				});
			}
		}

		if (leaf) {
			workspace.revealLeaf(leaf);
		}
	}

	private registerCommands(): void {
		// Open chat
		this.addCommand({
			id: 'open-chat',
			name: 'Open chat',
			callback: () => {
				this.activateChatView();
			},
		});

		// New conversation
		this.addCommand({
			id: 'new-conversation',
			name: 'New conversation',
			callback: () => {
				this.messageHistory.createConversation();
				this.activateChatView();
				this.refreshChatView();
			},
		});

		// Ask about current note
		this.addCommand({
			id: 'ask-about-note',
			name: 'Ask about current note',
			editorCallback: async (editor) => {
				const selection = editor.getSelection();
				const content = selection || 'this note';

				await this.activateChatView();

				// Get the chat view and trigger a message
				const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_CHAT);
				if (leaves.length > 0) {
					const view = leaves[0].view as ChatView;
					// Set prompt in view
					new Notice('Opened chat - type your question about the note');
				}
			},
		});

		// Summarize current note
		this.addCommand({
			id: 'summarize-note',
			name: 'Summarize current note',
			editorCallback: async () => {
				await this.quickAction('Please summarize this note in a few key points.');
			},
		});

		// Explain selection
		this.addCommand({
			id: 'explain-selection',
			name: 'Explain selected text',
			editorCallback: async (editor) => {
				const selection = editor.getSelection();
				if (!selection) {
					new Notice('Please select some text first');
					return;
				}
				await this.quickAction(`Please explain the following text:\n\n"${selection}"`);
			},
		});

		// Expand selection
		this.addCommand({
			id: 'expand-selection',
			name: 'Expand on selected text',
			editorCallback: async (editor) => {
				const selection = editor.getSelection();
				if (!selection) {
					new Notice('Please select some text first');
					return;
				}
				await this.quickAction(`Please expand on and elaborate the following idea:\n\n"${selection}"`);
			},
		});
	}

	private async quickAction(prompt: string): Promise<void> {
		// Create a new conversation with the prompt
		this.messageHistory.createConversation();
		await this.activateChatView();

		// Get the chat view
		const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_CHAT);
		if (leaves.length === 0) return;

		const view = leaves[0].view as ChatView;

		// Build context
		const context = await this.vaultContext.buildContext();
		const contextNotes = context.activeNote ? [context.activeNote.title] : [];

		// Add user message
		this.messageHistory.addMessage({
			role: 'user',
			content: prompt,
			contextNotes,
		});

		// Add placeholder for response
		this.messageHistory.addMessage({
			role: 'assistant',
			content: '',
		});

		// Refresh view to show messages
		view.refresh();

		// Send to Claude
		try {
			const systemPrompt = this.vaultContext.buildSystemPrompt(context);
			const messages = this.claudeClient.convertChatHistory(
				this.messageHistory.getMessages().slice(0, -1)
			);
			messages.push({ role: 'user', content: prompt });

			let fullResponse = '';

			await this.claudeClient.sendMessageStreaming(
				messages,
				systemPrompt,
				(chunk) => {
					fullResponse += chunk;
					this.messageHistory.updateLastMessage(fullResponse);
					view.refresh();
				},
				() => {
					this.messageHistory.finalizeLastMessage();
					view.refresh();
				},
				(error) => {
					this.messageHistory.updateLastMessage(`Error: ${error.message}`);
					view.refresh();
					new Notice(`Error: ${error.message}`);
				}
			);
		} catch (error) {
			new Notice(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
		}
	}

	private refreshChatView(): void {
		const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_CHAT);
		if (leaves.length > 0) {
			const view = leaves[0].view as ChatView;
			view.refresh();
		}
	}
}
