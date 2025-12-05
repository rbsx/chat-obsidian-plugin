import { requestUrl, RequestUrlParam } from 'obsidian';
import {
	ClaudeAPIRequest,
	ClaudeAPIResponse,
	ClaudeAPIMessage,
	ChatMessage,
	ClaudePluginSettings,
} from '../types';
import { API_VERSION } from '../utils/constants';

export interface ClaudeModel {
	id: string;
	name: string;
	created_at?: string;
}

export class ClaudeClient {
	private settings: ClaudePluginSettings;
	private abortController: AbortController | null = null;

	constructor(settings: ClaudePluginSettings) {
		this.settings = settings;
	}

	updateSettings(settings: ClaudePluginSettings): void {
		this.settings = settings;
	}

	async validateApiKey(): Promise<boolean> {
		if (!this.settings.apiKey) {
			return false;
		}

		try {
			// Make a minimal API call to verify the key
			const response = await this.sendMessage(
				[{ role: 'user', content: 'Hi' }],
				undefined,
				10 // minimal tokens
			);
			return !!response;
		} catch (error) {
			console.error('API key validation failed:', error);
			return false;
		}
	}

	async sendMessage(
		messages: ClaudeAPIMessage[],
		systemPrompt?: string,
		maxTokens?: number
	): Promise<string> {
		const endpoint = `${this.settings.apiEndpoint}/v1/messages`;

		const requestBody: ClaudeAPIRequest = {
			model: this.settings.model,
			max_tokens: maxTokens ?? this.settings.maxTokens,
			messages,
		};

		if (systemPrompt) {
			requestBody.system = systemPrompt;
		}

		const requestParams: RequestUrlParam = {
			url: endpoint,
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'x-api-key': this.settings.apiKey,
				'anthropic-version': API_VERSION,
			},
			body: JSON.stringify(requestBody),
		};

		try {
			const response = await requestUrl(requestParams);

			if (response.status !== 200) {
				const errorData = response.json;
				throw new Error(
					errorData?.error?.message || `API error: ${response.status}`
				);
			}

			const data: ClaudeAPIResponse = response.json;
			return data.content[0]?.text || '';
		} catch (error) {
			if (error instanceof Error) {
				// Handle specific error types
				if (error.message.includes('401')) {
					throw new Error('Invalid API key. Please check your API key in settings.');
				}
				if (error.message.includes('429')) {
					throw new Error('Rate limit exceeded. Please wait a moment and try again.');
				}
				if (error.message.includes('500') || error.message.includes('502') || error.message.includes('503')) {
					throw new Error('Claude API is temporarily unavailable. Please try again later.');
				}
				throw error;
			}
			throw new Error('An unexpected error occurred');
		}
	}

	async sendMessageStreaming(
		messages: ClaudeAPIMessage[],
		systemPrompt: string | undefined,
		onChunk: (text: string) => void,
		onComplete: () => void,
		onError: (error: Error) => void
	): Promise<void> {
		// Use non-streaming requestUrl to avoid CORS/fetch issues in Obsidian
		// Then simulate streaming by sending the full response
		try {
			const response = await this.sendMessage(messages, systemPrompt);

			// Simulate streaming by sending chunks
			const chunkSize = 20;
			for (let i = 0; i < response.length; i += chunkSize) {
				const chunk = response.slice(i, i + chunkSize);
				onChunk(chunk);
				// Small delay to simulate streaming effect
				await new Promise(resolve => setTimeout(resolve, 10));
			}

			onComplete();
		} catch (error) {
			onError(error instanceof Error ? error : new Error('Unknown error'));
		}
	}

	cancelRequest(): void {
		if (this.abortController) {
			this.abortController.abort();
			this.abortController = null;
		}
	}

	convertChatHistory(messages: ChatMessage[]): ClaudeAPIMessage[] {
		return messages
			.filter((m) => !m.error)
			.map((m) => ({
				role: m.role,
				content: m.content,
			}));
	}

	async fetchAvailableModels(): Promise<ClaudeModel[]> {
		if (!this.settings.apiKey) {
			return [];
		}

		const endpoint = `${this.settings.apiEndpoint}/v1/models`;

		const requestParams: RequestUrlParam = {
			url: endpoint,
			method: 'GET',
			headers: {
				'x-api-key': this.settings.apiKey,
				'anthropic-version': API_VERSION,
			},
		};

		try {
			const response = await requestUrl(requestParams);

			if (response.status !== 200) {
				console.error('Failed to fetch models:', response.status);
				return [];
			}

			const data = response.json;
			const models: ClaudeModel[] = (data.data || [])
				.filter((m: { id: string }) => m.id.startsWith('claude'))
				.map((m: { id: string; display_name?: string; created_at?: string }) => ({
					id: m.id,
					name: m.display_name || this.formatModelName(m.id),
					created_at: m.created_at,
				}))
				.sort((a: ClaudeModel, b: ClaudeModel) => {
					// Sort by created_at descending (newest first)
					if (a.created_at && b.created_at) {
						return b.created_at.localeCompare(a.created_at);
					}
					return a.id.localeCompare(b.id);
				});

			return models;
		} catch (error) {
			console.error('Error fetching models:', error);
			return [];
		}
	}

	private formatModelName(modelId: string): string {
		// Convert model ID to readable name
		// e.g., "claude-sonnet-4-5-20250514" -> "Claude Sonnet 4.5"
		return modelId
			.replace('claude-', 'Claude ')
			.replace(/-(\d+)-(\d+)-(\d{8})$/, ' $1.$2') // version with date
			.replace(/-(\d+)-(\d{8})$/, ' $1') // version with date
			.replace(/-(\d{8})$/, '') // just date
			.replace(/-/g, ' ')
			.replace(/\b\w/g, c => c.toUpperCase());
	}
}
