// Connection and authentication types
export type ConnectionType = 'api' | 'mcp';
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

// Plugin settings
export interface ClaudePluginSettings {
	// Connection method
	connectionType: ConnectionType;

	// API Key method
	apiKey: string;
	apiEndpoint: string;

	// MCP method
	mcpEnabled: boolean;

	// Model settings
	model: string;
	maxTokens: number;

	// Context settings
	includeActiveNote: boolean;
	includeLinkedNotes: boolean;
	maxContextNotes: number;

	// UI settings
	showInRibbon: boolean;
	chatHistoryEnabled: boolean;
}

// Chat types
export interface ChatMessage {
	id: string;
	role: 'user' | 'assistant';
	content: string;
	timestamp: number;
	contextNotes?: string[];
	error?: boolean;
}

export interface Conversation {
	id: string;
	title: string;
	messages: ChatMessage[];
	createdAt: number;
	updatedAt: number;
}

// API types
export interface ClaudeAPIMessage {
	role: 'user' | 'assistant';
	content: string;
}

export interface ClaudeAPIRequest {
	model: string;
	max_tokens: number;
	system?: string;
	messages: ClaudeAPIMessage[];
	stream?: boolean;
}

export interface ClaudeAPIResponse {
	id: string;
	type: string;
	role: string;
	content: Array<{
		type: string;
		text: string;
	}>;
	model: string;
	stop_reason: string;
	usage: {
		input_tokens: number;
		output_tokens: number;
	};
}

export interface ClaudeAPIError {
	type: string;
	error: {
		type: string;
		message: string;
	};
}

// Streaming types
export interface StreamDelta {
	type: 'content_block_delta';
	delta: {
		type: 'text_delta';
		text: string;
	};
}

export interface StreamMessageStart {
	type: 'message_start';
	message: ClaudeAPIResponse;
}

export interface StreamMessageStop {
	type: 'message_stop';
}

// Vault context types
export interface NoteContext {
	path: string;
	title: string;
	content: string;
}

export interface VaultContext {
	activeNote: NoteContext | null;
	linkedNotes: NoteContext[];
	backlinks: NoteContext[];
}

// MCP types
export interface MCPTool {
	name: string;
	description: string;
	inputSchema: {
		type: string;
		properties: Record<string, unknown>;
		required?: string[];
	};
}

export interface MCPToolCall {
	name: string;
	arguments: Record<string, unknown>;
}

export interface MCPToolResult {
	content: Array<{
		type: string;
		text: string;
	}>;
	isError?: boolean;
}

// Plugin data stored in data.json
export interface PluginData {
	settings: ClaudePluginSettings;
	conversations: Conversation[];
	activeConversationId: string | null;
}
