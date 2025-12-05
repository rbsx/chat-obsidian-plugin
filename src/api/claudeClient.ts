import { requestUrl, RequestUrlParam } from 'obsidian';
import {
	ClaudeAPIRequest,
	ClaudeAPIResponse,
	ClaudeAPIMessage,
	ChatMessage,
	ClaudePluginSettings,
} from '../types';
import { API_VERSION } from '../utils/constants';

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
		const endpoint = `${this.settings.apiEndpoint}/v1/messages`;

		const requestBody: ClaudeAPIRequest = {
			model: this.settings.model,
			max_tokens: this.settings.maxTokens,
			messages,
			stream: true,
		};

		if (systemPrompt) {
			requestBody.system = systemPrompt;
		}

		this.abortController = new AbortController();

		try {
			const response = await fetch(endpoint, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'x-api-key': this.settings.apiKey,
					'anthropic-version': API_VERSION,
				},
				body: JSON.stringify(requestBody),
				signal: this.abortController.signal,
			});

			if (!response.ok) {
				const errorText = await response.text();
				let errorMessage = `API error: ${response.status}`;
				try {
					const errorJson = JSON.parse(errorText);
					errorMessage = errorJson?.error?.message || errorMessage;
				} catch {
					// Ignore JSON parse errors
				}
				throw new Error(errorMessage);
			}

			const reader = response.body?.getReader();
			if (!reader) {
				throw new Error('No response body');
			}

			const decoder = new TextDecoder();
			let buffer = '';

			while (true) {
				const { done, value } = await reader.read();
				if (done) break;

				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split('\n');
				buffer = lines.pop() || '';

				for (const line of lines) {
					if (line.startsWith('data: ')) {
						const data = line.slice(6);
						if (data === '[DONE]') continue;

						try {
							const event = JSON.parse(data);
							if (event.type === 'content_block_delta' && event.delta?.text) {
								onChunk(event.delta.text);
							}
						} catch {
							// Ignore JSON parse errors for individual events
						}
					}
				}
			}

			onComplete();
		} catch (error) {
			if (error instanceof Error && error.name === 'AbortError') {
				onComplete();
				return;
			}
			onError(error instanceof Error ? error : new Error('Unknown error'));
		} finally {
			this.abortController = null;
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
}
