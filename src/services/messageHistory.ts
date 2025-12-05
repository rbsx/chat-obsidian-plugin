import { Conversation, ChatMessage, PluginData } from '../types';
import { generateId, getConversationTitle } from '../utils/helpers';

export class MessageHistoryService {
	private conversations: Conversation[] = [];
	private activeConversationId: string | null = null;
	private saveCallback: () => Promise<void>;

	constructor(saveCallback: () => Promise<void>) {
		this.saveCallback = saveCallback;
	}

	loadFromData(data: PluginData): void {
		this.conversations = data.conversations || [];
		this.activeConversationId = data.activeConversationId;
	}

	getDataForSave(): Pick<PluginData, 'conversations' | 'activeConversationId'> {
		return {
			conversations: this.conversations,
			activeConversationId: this.activeConversationId,
		};
	}

	getConversations(): Conversation[] {
		return [...this.conversations].sort((a, b) => b.updatedAt - a.updatedAt);
	}

	getActiveConversation(): Conversation | null {
		if (!this.activeConversationId) {
			return null;
		}
		return this.conversations.find((c) => c.id === this.activeConversationId) || null;
	}

	getActiveConversationId(): string | null {
		return this.activeConversationId;
	}

	createConversation(): Conversation {
		const conversation: Conversation = {
			id: generateId(),
			title: 'New Conversation',
			messages: [],
			createdAt: Date.now(),
			updatedAt: Date.now(),
		};

		this.conversations.unshift(conversation);
		this.activeConversationId = conversation.id;
		this.saveCallback();

		return conversation;
	}

	setActiveConversation(id: string | null): void {
		this.activeConversationId = id;
		this.saveCallback();
	}

	addMessage(message: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage {
		let conversation = this.getActiveConversation();

		if (!conversation) {
			conversation = this.createConversation();
		}

		const fullMessage: ChatMessage = {
			...message,
			id: generateId(),
			timestamp: Date.now(),
		};

		conversation.messages.push(fullMessage);
		conversation.updatedAt = Date.now();

		// Update title based on first user message
		if (
			conversation.title === 'New Conversation' &&
			message.role === 'user'
		) {
			conversation.title = getConversationTitle(message.content);
		}

		this.saveCallback();

		return fullMessage;
	}

	updateLastMessage(content: string): void {
		const conversation = this.getActiveConversation();
		if (!conversation || conversation.messages.length === 0) {
			return;
		}

		const lastMessage = conversation.messages[conversation.messages.length - 1];
		lastMessage.content = content;
		conversation.updatedAt = Date.now();

		// Debounced save - don't save on every streaming update
	}

	finalizeLastMessage(): void {
		this.saveCallback();
	}

	deleteConversation(id: string): void {
		this.conversations = this.conversations.filter((c) => c.id !== id);

		if (this.activeConversationId === id) {
			this.activeConversationId =
				this.conversations.length > 0 ? this.conversations[0].id : null;
		}

		this.saveCallback();
	}

	clearAllConversations(): void {
		this.conversations = [];
		this.activeConversationId = null;
		this.saveCallback();
	}

	getMessages(): ChatMessage[] {
		const conversation = this.getActiveConversation();
		return conversation?.messages || [];
	}

	exportConversation(id: string): string | null {
		const conversation = this.conversations.find((c) => c.id === id);
		if (!conversation) {
			return null;
		}

		const lines: string[] = [];
		lines.push(`# ${conversation.title}`);
		lines.push('');
		lines.push(`*Exported on ${new Date().toLocaleDateString()}*`);
		lines.push('');

		for (const message of conversation.messages) {
			const role = message.role === 'user' ? '**You**' : '**Claude**';
			const time = new Date(message.timestamp).toLocaleTimeString();
			lines.push(`### ${role} (${time})`);
			lines.push('');
			lines.push(message.content);
			lines.push('');
		}

		return lines.join('\n');
	}
}
