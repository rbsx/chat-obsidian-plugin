import { App, TFile } from 'obsidian';
import { NoteContext, VaultContext, ClaudePluginSettings } from '../types';
import { MAX_CONTEXT_LENGTH } from '../utils/constants';
import { truncateContent } from '../utils/helpers';

export class VaultContextService {
	private app: App;
	private settings: ClaudePluginSettings;

	constructor(app: App, settings: ClaudePluginSettings) {
		this.app = app;
		this.settings = settings;
	}

	updateSettings(settings: ClaudePluginSettings): void {
		this.settings = settings;
	}

	async getActiveNote(): Promise<NoteContext | null> {
		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile || activeFile.extension !== 'md') {
			return null;
		}

		const content = await this.app.vault.read(activeFile);
		return {
			path: activeFile.path,
			title: activeFile.basename,
			content,
		};
	}

	async getLinkedNotes(file: TFile): Promise<NoteContext[]> {
		const linkedNotes: NoteContext[] = [];
		const cache = this.app.metadataCache.getFileCache(file);

		if (!cache?.links) {
			return linkedNotes;
		}

		const seenPaths = new Set<string>();

		for (const link of cache.links) {
			if (linkedNotes.length >= this.settings.maxContextNotes) {
				break;
			}

			const linkedFile = this.app.metadataCache.getFirstLinkpathDest(
				link.link,
				file.path
			);

			if (
				linkedFile instanceof TFile &&
				linkedFile.extension === 'md' &&
				!seenPaths.has(linkedFile.path)
			) {
				seenPaths.add(linkedFile.path);
				const content = await this.app.vault.read(linkedFile);
				linkedNotes.push({
					path: linkedFile.path,
					title: linkedFile.basename,
					content,
				});
			}
		}

		return linkedNotes;
	}

	async getBacklinks(file: TFile): Promise<NoteContext[]> {
		const backlinks: NoteContext[] = [];
		const resolvedLinks = this.app.metadataCache.resolvedLinks;

		for (const [sourcePath, links] of Object.entries(resolvedLinks)) {
			if (backlinks.length >= this.settings.maxContextNotes) {
				break;
			}

			if (links[file.path]) {
				const sourceFile = this.app.vault.getAbstractFileByPath(sourcePath);
				if (sourceFile instanceof TFile && sourceFile.extension === 'md') {
					const content = await this.app.vault.read(sourceFile);
					backlinks.push({
						path: sourceFile.path,
						title: sourceFile.basename,
						content,
					});
				}
			}
		}

		return backlinks;
	}

	async buildContext(): Promise<VaultContext> {
		const context: VaultContext = {
			activeNote: null,
			linkedNotes: [],
			backlinks: [],
		};

		if (!this.settings.includeActiveNote) {
			return context;
		}

		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile || activeFile.extension !== 'md') {
			return context;
		}

		// Get active note
		context.activeNote = await this.getActiveNote();

		// Get linked notes if enabled
		if (this.settings.includeLinkedNotes) {
			context.linkedNotes = await this.getLinkedNotes(activeFile);
		}

		return context;
	}

	buildSystemPrompt(context: VaultContext): string {
		const parts: string[] = [];

		parts.push(
			'You are a helpful AI assistant integrated with the user\'s Obsidian vault. ' +
				'You can help with questions about their notes, writing, research, and knowledge management.'
		);

		if (context.activeNote) {
			parts.push('\n\n## Current Note');
			parts.push(`**Title:** ${context.activeNote.title}`);
			parts.push(`**Path:** ${context.activeNote.path}`);
			parts.push('\n**Content:**');
			parts.push('```markdown');
			parts.push(truncateContent(context.activeNote.content, 50000));
			parts.push('```');
		}

		if (context.linkedNotes.length > 0) {
			parts.push('\n\n## Linked Notes');
			parts.push(
				'The following notes are linked from the current note and may provide relevant context:'
			);

			for (const note of context.linkedNotes) {
				parts.push(`\n### ${note.title}`);
				parts.push(`**Path:** ${note.path}`);
				parts.push('```markdown');
				parts.push(truncateContent(note.content, 10000));
				parts.push('```');
			}
		}

		if (context.backlinks.length > 0) {
			parts.push('\n\n## Notes Linking Here');
			parts.push(
				'The following notes link to the current note:'
			);

			for (const note of context.backlinks) {
				parts.push(`\n### ${note.title}`);
				parts.push(`**Path:** ${note.path}`);
				parts.push('```markdown');
				parts.push(truncateContent(note.content, 5000));
				parts.push('```');
			}
		}

		const fullPrompt = parts.join('\n');
		return truncateContent(fullPrompt, MAX_CONTEXT_LENGTH);
	}

	getContextSummary(context: VaultContext): string {
		const parts: string[] = [];

		if (context.activeNote) {
			parts.push(context.activeNote.title);
		}

		if (context.linkedNotes.length > 0) {
			parts.push(`+${context.linkedNotes.length} linked`);
		}

		if (context.backlinks.length > 0) {
			parts.push(`+${context.backlinks.length} backlinks`);
		}

		return parts.length > 0 ? parts.join(', ') : 'No context';
	}
}
