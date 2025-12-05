import { App, TFile } from 'obsidian';
import { ConnectionStatus, ClaudePluginSettings, MCPToolResult } from '../types';
import { PLUGIN_NAME } from '../utils/constants';

interface MCPServer {
	command: string;
	args: string[];
}

interface MCPConfig {
	mcpServers: Record<string, MCPServer>;
}

export class MCPClient {
	private app: App;
	private settings: ClaudePluginSettings;
	private status: ConnectionStatus = 'disconnected';
	private statusCallbacks: Array<(status: ConnectionStatus) => void> = [];

	constructor(app: App, settings: ClaudePluginSettings) {
		this.app = app;
		this.settings = settings;
	}

	updateSettings(settings: ClaudePluginSettings): void {
		this.settings = settings;
	}

	getStatus(): ConnectionStatus {
		return this.status;
	}

	onStatusChange(callback: (status: ConnectionStatus) => void): () => void {
		this.statusCallbacks.push(callback);
		return () => {
			this.statusCallbacks = this.statusCallbacks.filter((cb) => cb !== callback);
		};
	}

	private setStatus(status: ConnectionStatus): void {
		this.status = status;
		this.statusCallbacks.forEach((cb) => cb(status));
	}

	async connect(): Promise<void> {
		if (!this.settings.mcpEnabled) {
			return;
		}

		this.setStatus('connecting');

		try {
			// MCP connection is established by Claude Desktop calling our tools
			// We just mark ourselves as ready to receive connections
			this.setStatus('connected');
		} catch (error) {
			console.error('MCP connection error:', error);
			this.setStatus('error');
		}
	}

	async disconnect(): Promise<void> {
		this.setStatus('disconnected');
	}

	getConfigSnippet(): string {
		// Get the vault path for the config
		const vaultPath = (this.app.vault.adapter as { basePath?: string }).basePath || '/path/to/vault';

		const config: MCPConfig = {
			mcpServers: {
				'obsidian-vault': {
					command: 'node',
					args: [
						`${vaultPath}/.obsidian/plugins/obsidian-claude/mcp-server.js`,
					],
				},
			},
		};

		return JSON.stringify(config, null, 2);
	}

	// MCP Tool Handlers - These are called by Claude Desktop

	async handleReadNote(path: string): Promise<MCPToolResult> {
		try {
			const file = this.app.vault.getAbstractFileByPath(path);
			if (!file || !(file instanceof TFile)) {
				return {
					content: [{ type: 'text', text: `Note not found: ${path}` }],
					isError: true,
				};
			}

			const content = await this.app.vault.read(file);
			return {
				content: [{ type: 'text', text: content }],
			};
		} catch (error) {
			return {
				content: [
					{
						type: 'text',
						text: `Error reading note: ${error instanceof Error ? error.message : 'Unknown error'}`,
					},
				],
				isError: true,
			};
		}
	}

	async handleSearchVault(query: string, limit: number = 10): Promise<MCPToolResult> {
		try {
			const files = this.app.vault.getMarkdownFiles();
			const results: Array<{ path: string; excerpt: string }> = [];

			for (const file of files) {
				if (results.length >= limit) break;

				const content = await this.app.vault.cachedRead(file);
				const lowerContent = content.toLowerCase();
				const lowerQuery = query.toLowerCase();

				if (lowerContent.includes(lowerQuery)) {
					// Find excerpt around match
					const index = lowerContent.indexOf(lowerQuery);
					const start = Math.max(0, index - 50);
					const end = Math.min(content.length, index + query.length + 50);
					const excerpt = content.substring(start, end);

					results.push({
						path: file.path,
						excerpt: `...${excerpt}...`,
					});
				}
			}

			if (results.length === 0) {
				return {
					content: [{ type: 'text', text: 'No matching notes found.' }],
				};
			}

			const resultText = results
				.map((r) => `**${r.path}**\n${r.excerpt}`)
				.join('\n\n---\n\n');

			return {
				content: [{ type: 'text', text: resultText }],
			};
		} catch (error) {
			return {
				content: [
					{
						type: 'text',
						text: `Error searching vault: ${error instanceof Error ? error.message : 'Unknown error'}`,
					},
				],
				isError: true,
			};
		}
	}

	async handleListNotes(folder?: string): Promise<MCPToolResult> {
		try {
			let files = this.app.vault.getMarkdownFiles();

			if (folder) {
				files = files.filter((f) => f.path.startsWith(folder));
			}

			const noteList = files
				.slice(0, 100) // Limit to 100 notes
				.map((f) => `- ${f.path}`)
				.join('\n');

			return {
				content: [
					{
						type: 'text',
						text: `Notes in vault${folder ? ` (${folder})` : ''}:\n\n${noteList}`,
					},
				],
			};
		} catch (error) {
			return {
				content: [
					{
						type: 'text',
						text: `Error listing notes: ${error instanceof Error ? error.message : 'Unknown error'}`,
					},
				],
				isError: true,
			};
		}
	}

	async handleGetCurrentNote(): Promise<MCPToolResult> {
		try {
			const activeFile = this.app.workspace.getActiveFile();

			if (!activeFile) {
				return {
					content: [{ type: 'text', text: 'No note is currently open.' }],
				};
			}

			const content = await this.app.vault.read(activeFile);

			return {
				content: [
					{
						type: 'text',
						text: `**Current note: ${activeFile.path}**\n\n${content}`,
					},
				],
			};
		} catch (error) {
			return {
				content: [
					{
						type: 'text',
						text: `Error getting current note: ${error instanceof Error ? error.message : 'Unknown error'}`,
					},
				],
				isError: true,
			};
		}
	}

	getToolDefinitions(): Array<{
		name: string;
		description: string;
		inputSchema: Record<string, unknown>;
	}> {
		return [
			{
				name: 'read_note',
				description: `Read the contents of a note in the ${PLUGIN_NAME} Obsidian vault`,
				inputSchema: {
					type: 'object',
					properties: {
						path: {
							type: 'string',
							description: 'The path to the note (e.g., "folder/note.md")',
						},
					},
					required: ['path'],
				},
			},
			{
				name: 'search_vault',
				description: `Search for notes containing specific text in the ${PLUGIN_NAME} Obsidian vault`,
				inputSchema: {
					type: 'object',
					properties: {
						query: {
							type: 'string',
							description: 'The text to search for',
						},
						limit: {
							type: 'number',
							description: 'Maximum number of results (default: 10)',
						},
					},
					required: ['query'],
				},
			},
			{
				name: 'list_notes',
				description: `List all notes in the ${PLUGIN_NAME} Obsidian vault`,
				inputSchema: {
					type: 'object',
					properties: {
						folder: {
							type: 'string',
							description: 'Optional folder path to filter notes',
						},
					},
				},
			},
			{
				name: 'get_current_note',
				description: `Get the currently open note in ${PLUGIN_NAME} Obsidian`,
				inputSchema: {
					type: 'object',
					properties: {},
				},
			},
		];
	}
}
