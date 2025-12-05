import { App, PluginSettingTab, Setting, Notice, DropdownComponent } from 'obsidian';
import { AVAILABLE_MODELS, DEFAULT_SETTINGS } from '../utils/constants';
import { isValidApiKey } from '../utils/helpers';
import { ClaudeModel } from '../api/claudeClient';
import type ClaudePlugin from '../main';

export class ClaudeSettingTab extends PluginSettingTab {
	plugin: ClaudePlugin;
	private cachedModels: ClaudeModel[] | null = null;

	constructor(app: App, plugin: ClaudePlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl('h1', { text: 'Claude AI Settings' });

		// Connection Section
		containerEl.createEl('h2', { text: 'Connection' });

		new Setting(containerEl)
			.setName('Connection type')
			.setDesc('Choose how to connect to Claude')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('api', 'API Key (Direct)')
					.addOption('mcp', 'MCP (Claude Desktop)')
					.setValue(this.plugin.settings.connectionType)
					.onChange(async (value: 'api' | 'mcp') => {
						this.plugin.settings.connectionType = value;
						await this.plugin.saveSettings();
						this.display(); // Re-render to show/hide relevant settings
					})
			);

		if (this.plugin.settings.connectionType === 'api') {
			this.displayApiSettings(containerEl);
		} else {
			this.displayMcpSettings(containerEl);
		}

		// Model Section
		containerEl.createEl('h2', { text: 'Model' });
		this.displayModelSettings(containerEl);

		// Context Section
		containerEl.createEl('h2', { text: 'Context' });
		this.displayContextSettings(containerEl);

		// UI Section
		containerEl.createEl('h2', { text: 'Interface' });
		this.displayUiSettings(containerEl);

		// Reset Section
		containerEl.createEl('h2', { text: 'Reset' });
		new Setting(containerEl)
			.setName('Reset to defaults')
			.setDesc('Reset all settings to their default values (keeps API key)')
			.addButton((button) =>
				button
					.setButtonText('Reset')
					.setWarning()
					.onClick(async () => {
						const apiKey = this.plugin.settings.apiKey;
						this.plugin.settings = { ...DEFAULT_SETTINGS, apiKey };
						await this.plugin.saveSettings();
						this.display();
						new Notice('Settings reset to defaults');
					})
			);
	}

	private displayApiSettings(containerEl: HTMLElement): void {
		const apiKeyContainer = new Setting(containerEl)
			.setName('API key')
			.setDesc('Your Claude API key from Anthropic');

		let apiKeyInput: HTMLInputElement;
		let isVisible = false;

		apiKeyContainer.addText((text) => {
			apiKeyInput = text.inputEl;
			text.inputEl.type = 'password';
			text.inputEl.style.width = '300px';
			text
				.setPlaceholder('sk-ant-...')
				.setValue(this.plugin.settings.apiKey)
				.onChange(async (value) => {
					this.plugin.settings.apiKey = value;
					await this.plugin.saveSettings();
				});
		});

		apiKeyContainer.addExtraButton((button) =>
			button
				.setIcon('eye')
				.setTooltip('Toggle visibility')
				.onClick(() => {
					isVisible = !isVisible;
					apiKeyInput.type = isVisible ? 'text' : 'password';
					button.setIcon(isVisible ? 'eye-off' : 'eye');
				})
		);

		apiKeyContainer.addButton((button) =>
			button.setButtonText('Test').onClick(async () => {
				if (!this.plugin.settings.apiKey) {
					new Notice('Please enter an API key first');
					return;
				}

				if (!isValidApiKey(this.plugin.settings.apiKey)) {
					new Notice('Invalid API key format. Keys should start with sk-ant-');
					return;
				}

				button.setButtonText('Testing...');
				button.setDisabled(true);

				try {
					const isValid = await this.plugin.claudeClient.validateApiKey();
					if (isValid) {
						new Notice('API key is valid!');
					} else {
						new Notice('API key validation failed');
					}
				} catch (error) {
					new Notice(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
				} finally {
					button.setButtonText('Test');
					button.setDisabled(false);
				}
			})
		);

		new Setting(containerEl)
			.setName('API endpoint')
			.setDesc('Claude API endpoint (change only if using a proxy)')
			.addText((text) =>
				text
					.setPlaceholder('https://api.anthropic.com')
					.setValue(this.plugin.settings.apiEndpoint)
					.onChange(async (value) => {
						this.plugin.settings.apiEndpoint = value || DEFAULT_SETTINGS.apiEndpoint;
						await this.plugin.saveSettings();
					})
			);
	}

	private displayMcpSettings(containerEl: HTMLElement): void {
		const statusEl = containerEl.createDiv({ cls: 'claude-mcp-status' });

		const status = this.plugin.mcpClient.getStatus();
		const statusText = {
			disconnected: 'Not connected',
			connecting: 'Connecting...',
			connected: 'Connected',
			error: 'Connection error',
		}[status];

		const statusColor = {
			disconnected: 'var(--text-muted)',
			connecting: 'var(--text-warning)',
			connected: 'var(--text-success)',
			error: 'var(--text-error)',
		}[status];

		new Setting(statusEl)
			.setName('MCP Status')
			.setDesc(statusText)
			.descEl.style.color = statusColor;

		new Setting(containerEl)
			.setName('Enable MCP')
			.setDesc('Connect to Claude Desktop via MCP protocol')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.mcpEnabled)
					.onChange(async (value) => {
						this.plugin.settings.mcpEnabled = value;
						await this.plugin.saveSettings();

						if (value) {
							await this.plugin.mcpClient.connect();
						} else {
							await this.plugin.mcpClient.disconnect();
						}
						this.display();
					})
			);

		// Setup instructions
		const instructionsEl = containerEl.createDiv({ cls: 'claude-mcp-instructions' });
		instructionsEl.createEl('h3', { text: 'Setup Instructions' });
		instructionsEl.createEl('p', {
			text: 'To use MCP, add the following to your Claude Desktop configuration:',
		});

		const configJson = this.plugin.mcpClient.getConfigSnippet();
		const codeEl = instructionsEl.createEl('pre');
		codeEl.createEl('code', { text: configJson });

		new Setting(instructionsEl).addButton((button) =>
			button.setButtonText('Copy Configuration').onClick(() => {
				navigator.clipboard.writeText(configJson);
				new Notice('Configuration copied to clipboard');
			})
		);

		instructionsEl.createEl('p', {
			text: 'After updating the configuration, restart Claude Desktop.',
		});
	}

	private displayModelSettings(containerEl: HTMLElement): void {
		const modelSetting = new Setting(containerEl)
			.setName('Model')
			.setDesc('Select which Claude model to use');

		let modelDropdown: DropdownComponent;

		modelSetting.addDropdown((dropdown) => {
			modelDropdown = dropdown;
			// Add fallback models initially
			AVAILABLE_MODELS.forEach((model) => {
				dropdown.addOption(model.id, model.name);
			});
			dropdown.setValue(this.plugin.settings.model);
			dropdown.onChange(async (value) => {
				this.plugin.settings.model = value;
				await this.plugin.saveSettings();
			});
		});

		modelSetting.addExtraButton((button) =>
			button
				.setIcon('refresh-cw')
				.setTooltip('Refresh models from API')
				.onClick(async () => {
					if (!this.plugin.settings.apiKey) {
						new Notice('Please enter an API key first');
						return;
					}

					new Notice('Fetching available models...');
					const models = await this.plugin.claudeClient.fetchAvailableModels();

					if (models.length === 0) {
						new Notice('Could not fetch models. Using defaults.');
						return;
					}

					this.cachedModels = models;

					// Clear and repopulate dropdown
					const selectEl = modelDropdown.selectEl;
					selectEl.empty();

					models.forEach((model) => {
						const option = selectEl.createEl('option', {
							value: model.id,
							text: model.name,
						});
						if (model.id === this.plugin.settings.model) {
							option.selected = true;
						}
					});

					// If current model not in list, select first one
					if (!models.find(m => m.id === this.plugin.settings.model) && models.length > 0) {
						this.plugin.settings.model = models[0].id;
						modelDropdown.setValue(models[0].id);
						await this.plugin.saveSettings();
					}

					new Notice(`Loaded ${models.length} models`);
				})
		);

		new Setting(containerEl)
			.setName('Max tokens')
			.setDesc('Maximum tokens in Claude\'s response (higher = longer responses)')
			.addSlider((slider) =>
				slider
					.setLimits(256, 8192, 256)
					.setValue(this.plugin.settings.maxTokens)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.maxTokens = value;
						await this.plugin.saveSettings();
					})
			);
	}

	private displayContextSettings(containerEl: HTMLElement): void {
		new Setting(containerEl)
			.setName('Include active note')
			.setDesc('Send the current note content as context to Claude')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.includeActiveNote)
					.onChange(async (value) => {
						this.plugin.settings.includeActiveNote = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Include linked notes')
			.setDesc('Also include notes that are linked from the current note')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.includeLinkedNotes)
					.onChange(async (value) => {
						this.plugin.settings.includeLinkedNotes = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Maximum context notes')
			.setDesc('Limit how many linked notes to include')
			.addSlider((slider) =>
				slider
					.setLimits(1, 20, 1)
					.setValue(this.plugin.settings.maxContextNotes)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.maxContextNotes = value;
						await this.plugin.saveSettings();
					})
			);
	}

	private displayUiSettings(containerEl: HTMLElement): void {
		new Setting(containerEl)
			.setName('Show ribbon icon')
			.setDesc('Show Claude icon in the left ribbon')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.showInRibbon)
					.onChange(async (value) => {
						this.plugin.settings.showInRibbon = value;
						await this.plugin.saveSettings();
						this.plugin.updateRibbonIcon();
					})
			);

		new Setting(containerEl)
			.setName('Save chat history')
			.setDesc('Save conversations for later access')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.chatHistoryEnabled)
					.onChange(async (value) => {
						this.plugin.settings.chatHistoryEnabled = value;
						await this.plugin.saveSettings();
					})
			);
	}
}
