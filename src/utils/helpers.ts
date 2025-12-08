import { MAX_CONTEXT_LENGTH, TRUNCATION_MESSAGE } from './constants';

export function generateId(): string {
	return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

export function truncateContent(content: string, maxLength: number = MAX_CONTEXT_LENGTH): string {
	if (content.length <= maxLength) {
		return content;
	}
	return content.substring(0, maxLength - TRUNCATION_MESSAGE.length) + TRUNCATION_MESSAGE;
}

export function formatTimestamp(timestamp: number): string {
	const date = new Date(timestamp);
	const now = new Date();
	const isToday = date.toDateString() === now.toDateString();

	if (isToday) {
		return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}
	return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function extractTitle(content: string): string {
	// Try to get first heading
	const headingMatch = content.match(/^#\s+(.+)$/m);
	if (headingMatch) {
		return headingMatch[1].trim();
	}

	// Fall back to first line
	const firstLine = content.split('\n')[0].trim();
	if (firstLine.length > 50) {
		return firstLine.substring(0, 47) + '...';
	}
	return firstLine || 'Untitled';
}

export function debounce<T extends (...args: unknown[]) => unknown>(
	func: T,
	wait: number
): (...args: Parameters<T>) => void {
	let timeout: ReturnType<typeof setTimeout> | null = null;

	return function (this: unknown, ...args: Parameters<T>) {
		if (timeout) {
			clearTimeout(timeout);
		}
		timeout = setTimeout(() => func.apply(this, args), wait);
	};
}

export function escapeHtml(text: string): string {
	const div = document.createElement('div');
	div.textContent = text;
	return div.innerHTML;
}

export function isValidApiKey(apiKey: string): boolean {
	// Claude API keys start with 'sk-ant-'
	return apiKey.startsWith('sk-ant-') && apiKey.length > 20;
}

export function getConversationTitle(firstMessage: string): string {
	const maxLength = 46;

	// Prefer first markdown heading if present
	const headingMatch = firstMessage.match(/^#\s+(.+)$/m);
	if (headingMatch) {
		return headingMatch[1].trim();
	}

	// Fall back to first line
	const firstLine = firstMessage.split('\n')[0].trim();
	if (!firstLine) {
		return 'New Conversation';
	}

	if (firstLine.length > maxLength) {
		return firstLine.substring(0, maxLength - 3) + '...';
	}

	return firstLine;
}
