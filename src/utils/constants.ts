import { ClaudePluginSettings } from '../types';

export const PLUGIN_ID = 'obsidian-claude';
export const PLUGIN_NAME = 'Claude AI';
export const VIEW_TYPE_CHAT = 'claude-chat-view';

export const DEFAULT_API_ENDPOINT = 'https://api.anthropic.com';
export const API_VERSION = '2023-06-01';

export const AVAILABLE_MODELS = [
	{ id: 'claude-sonnet-4-5-20250514', name: 'Claude 4.5 Sonnet' },
	{ id: 'claude-sonnet-4-20250514', name: 'Claude 4 Sonnet' },
	{ id: 'claude-opus-4-20250514', name: 'Claude 4 Opus' },
	{ id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku' },
] as const;

export const DEFAULT_MODEL = 'claude-sonnet-4-5-20250514';

export const DEFAULT_SETTINGS: ClaudePluginSettings = {
	connectionType: 'api',
	apiKey: '',
	apiEndpoint: DEFAULT_API_ENDPOINT,
	mcpEnabled: false,
	model: DEFAULT_MODEL,
	maxTokens: 4096,
	includeActiveNote: true,
	includeLinkedNotes: true,
	maxContextNotes: 5,
	showInRibbon: true,
	chatHistoryEnabled: true,
};

export const MAX_CONTEXT_LENGTH = 100000; // characters
export const TRUNCATION_MESSAGE = '\n\n[Content truncated due to length...]';
