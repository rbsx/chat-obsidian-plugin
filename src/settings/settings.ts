import { ClaudePluginSettings, PluginData, Conversation } from '../types';
import { DEFAULT_SETTINGS } from '../utils/constants';

export { DEFAULT_SETTINGS };

export function validateSettings(settings: Partial<ClaudePluginSettings>): ClaudePluginSettings {
	return {
		...DEFAULT_SETTINGS,
		...settings,
	};
}

export function createDefaultPluginData(): PluginData {
	return {
		settings: { ...DEFAULT_SETTINGS },
		conversations: [],
		activeConversationId: null,
	};
}

export function migratePluginData(data: unknown): PluginData {
	const defaultData = createDefaultPluginData();

	if (!data || typeof data !== 'object') {
		return defaultData;
	}

	const rawData = data as Record<string, unknown>;

	// Handle old format where settings were stored directly
	if ('apiKey' in rawData && !('settings' in rawData)) {
		return {
			settings: validateSettings(rawData as Partial<ClaudePluginSettings>),
			conversations: [],
			activeConversationId: null,
		};
	}

	// Handle new format
	return {
		settings: validateSettings(
			(rawData.settings as Partial<ClaudePluginSettings>) || {}
		),
		conversations: Array.isArray(rawData.conversations)
			? (rawData.conversations as Conversation[])
			: [],
		activeConversationId:
			typeof rawData.activeConversationId === 'string'
				? rawData.activeConversationId
				: null,
	};
}
