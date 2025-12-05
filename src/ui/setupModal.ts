import { App, Modal, Setting, Notice } from 'obsidian';
import { isValidApiKey } from '../utils/helpers';
import type ClaudePlugin from '../main';

export class SetupModal extends Modal {
	private plugin: ClaudePlugin;
	private step: 'welcome' | 'api' | 'mcp' | 'complete' = 'welcome';
	private apiKeyInput: string = '';

	constructor(app: App, plugin: ClaudePlugin) {
		super(app);
		this.plugin = plugin;
	}

	onOpen(): void {
		this.renderStep();
	}

	onClose(): void {
		const { contentEl } = this;
		contentEl.empty();
	}

	private renderStep(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('claude-setup-modal');

		switch (this.step) {
			case 'welcome':
				this.renderWelcome();
				break;
			case 'api':
				this.renderApiSetup();
				break;
			case 'mcp':
				this.renderMcpSetup();
				break;
			case 'complete':
				this.renderComplete();
				break;
		}
	}

	private renderWelcome(): void {
		const { contentEl } = this;

		contentEl.createEl('h1', { text: 'Welcome to Claude AI' });
		contentEl.createEl('p', {
			text: 'Chat with Claude using your Obsidian vault as context. Ask questions about your notes, get help with writing, and more.',
		});

		contentEl.createEl('h3', { text: 'Choose your connection method:' });

		const optionsEl = contentEl.createDiv({ cls: 'claude-setup-options' });

		// API Key option
		const apiOption = optionsEl.createDiv({ cls: 'claude-setup-option' });
		apiOption.createEl('h4', { text: 'API Key (Recommended)' });
		apiOption.createEl('p', {
			text: 'Use your own Anthropic API key for direct access to Claude. Requires an API key from console.anthropic.com.',
		});
		const apiButton = apiOption.createEl('button', { text: 'Use API Key' });
		apiButton.addEventListener('click', () => {
			this.step = 'api';
			this.renderStep();
		});

		// MCP option
		const mcpOption = optionsEl.createDiv({ cls: 'claude-setup-option' });
		mcpOption.createEl('h4', { text: 'Claude Desktop (MCP)' });
		mcpOption.createEl('p', {
			text: 'Connect to Claude Desktop app via MCP protocol. Requires Claude Desktop to be installed.',
		});
		const mcpButton = mcpOption.createEl('button', { text: 'Use Claude Desktop' });
		mcpButton.addEventListener('click', () => {
			this.step = 'mcp';
			this.renderStep();
		});

		// Skip option
		const skipEl = contentEl.createDiv({ cls: 'claude-setup-skip' });
		const skipLink = skipEl.createEl('a', { text: 'Skip for now' });
		skipLink.addEventListener('click', () => {
			this.close();
		});
	}

	private renderApiSetup(): void {
		const { contentEl } = this;

		contentEl.createEl('h1', { text: 'Enter API Key' });
		contentEl.createEl('p', {
			text: 'Enter your Anthropic API key. You can get one from ',
		});
		contentEl.createEl('a', {
			text: 'console.anthropic.com',
			href: 'https://console.anthropic.com',
		});

		const inputContainer = contentEl.createDiv({ cls: 'claude-api-input' });

		new Setting(inputContainer)
			.setName('API Key')
			.addText((text) => {
				text.inputEl.type = 'password';
				text.inputEl.style.width = '100%';
				text
					.setPlaceholder('sk-ant-...')
					.setValue(this.apiKeyInput)
					.onChange((value) => {
						this.apiKeyInput = value;
					});
			});

		const buttonContainer = contentEl.createDiv({ cls: 'claude-setup-buttons' });

		const backButton = buttonContainer.createEl('button', { text: 'Back' });
		backButton.addEventListener('click', () => {
			this.step = 'welcome';
			this.renderStep();
		});

		const validateButton = buttonContainer.createEl('button', {
			text: 'Validate & Continue',
			cls: 'mod-cta',
		});
		validateButton.addEventListener('click', async () => {
			await this.validateAndSaveApiKey(validateButton);
		});
	}

	private async validateAndSaveApiKey(button: HTMLButtonElement): Promise<void> {
		if (!this.apiKeyInput) {
			new Notice('Please enter an API key');
			return;
		}

		if (!isValidApiKey(this.apiKeyInput)) {
			new Notice('Invalid API key format. Keys should start with sk-ant-');
			return;
		}

		button.textContent = 'Validating...';
		button.disabled = true;

		// Save the key first so the client can use it
		this.plugin.settings.apiKey = this.apiKeyInput;
		this.plugin.settings.connectionType = 'api';
		await this.plugin.saveSettings();

		try {
			const isValid = await this.plugin.claudeClient.validateApiKey();
			if (isValid) {
				this.step = 'complete';
				this.renderStep();
			} else {
				new Notice('API key validation failed. Please check your key.');
				button.textContent = 'Validate & Continue';
				button.disabled = false;
			}
		} catch (error) {
			new Notice(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
			button.textContent = 'Validate & Continue';
			button.disabled = false;
		}
	}

	private renderMcpSetup(): void {
		const { contentEl } = this;

		contentEl.createEl('h1', { text: 'Claude Desktop Setup' });
		contentEl.createEl('p', {
			text: 'To connect via MCP, you need to add this plugin to your Claude Desktop configuration.',
		});

		contentEl.createEl('h3', { text: 'Instructions:' });
		const steps = contentEl.createEl('ol');
		steps.createEl('li', { text: 'Open Claude Desktop' });
		steps.createEl('li', { text: 'Go to Settings → Developer → MCP Servers' });
		steps.createEl('li', { text: 'Add the following configuration:' });

		const configJson = this.plugin.mcpClient.getConfigSnippet();
		const codeEl = contentEl.createEl('pre');
		codeEl.createEl('code', { text: configJson });

		new Setting(contentEl).addButton((button) =>
			button.setButtonText('Copy Configuration').onClick(() => {
				navigator.clipboard.writeText(configJson);
				new Notice('Configuration copied to clipboard');
			})
		);

		steps.createEl('li', { text: 'Save and restart Claude Desktop' });
		steps.createEl('li', { text: 'Come back here and click "Enable MCP"' });

		const buttonContainer = contentEl.createDiv({ cls: 'claude-setup-buttons' });

		const backButton = buttonContainer.createEl('button', { text: 'Back' });
		backButton.addEventListener('click', () => {
			this.step = 'welcome';
			this.renderStep();
		});

		const enableButton = buttonContainer.createEl('button', {
			text: 'Enable MCP',
			cls: 'mod-cta',
		});
		enableButton.addEventListener('click', async () => {
			this.plugin.settings.connectionType = 'mcp';
			this.plugin.settings.mcpEnabled = true;
			await this.plugin.saveSettings();
			await this.plugin.mcpClient.connect();
			this.step = 'complete';
			this.renderStep();
		});
	}

	private renderComplete(): void {
		const { contentEl } = this;

		contentEl.createEl('h1', { text: 'Setup Complete!' });

		const method =
			this.plugin.settings.connectionType === 'api' ? 'API Key' : 'Claude Desktop';
		contentEl.createEl('p', {
			text: `You're all set! Claude is now connected via ${method}.`,
		});

		contentEl.createEl('h3', { text: 'Getting Started:' });
		const tips = contentEl.createEl('ul');
		tips.createEl('li', {
			text: 'Click the Claude icon in the left ribbon to open the chat',
		});
		tips.createEl('li', {
			text: 'Use Cmd/Ctrl+P and search for "Claude" to see available commands',
		});
		tips.createEl('li', {
			text: 'Your current note content will be sent as context automatically',
		});

		const buttonContainer = contentEl.createDiv({ cls: 'claude-setup-buttons' });

		const closeButton = buttonContainer.createEl('button', {
			text: 'Start Chatting',
			cls: 'mod-cta',
		});
		closeButton.addEventListener('click', () => {
			this.close();
			this.plugin.activateChatView();
		});
	}
}
