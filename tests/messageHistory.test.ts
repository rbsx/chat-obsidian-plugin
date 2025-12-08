import * as assert from 'node:assert';
import { MessageHistoryService } from '../src/services/messageHistory';
import type { PluginData } from '../src/types';

const originalNow = Date.now;
const fixedNow = 1_700_000_000_000;
Date.now = () => fixedNow;

const saves: number[] = [];
const history = new MessageHistoryService(async () => {
	saves.push(Date.now());
});

const data: PluginData = {
	settings: {} as never,
	conversations: [],
	activeConversationId: null,
};

history.loadFromData(data);

const conversation = history.createConversation();
assert.ok(conversation.id, 'conversation should have id');
assert.strictEqual(history.getActiveConversationId(), conversation.id, 'conversation should be active');

const message = history.addMessage({ role: 'user', content: 'Hello world' });
assert.strictEqual(message.content, 'Hello world', 'message content stored');
assert.strictEqual(history.getMessages().length, 1, 'one message stored');
assert.strictEqual(history.getActiveConversation()?.title, 'Hello world', 'title derived from first user message');

history.updateLastMessage('Updated text');
assert.strictEqual(history.getMessages()[0].content, 'Updated text', 'last message updated');

history.finalizeLastMessage();
assert.ok(saves.length >= 2, 'save callback called on create and finalize');

Date.now = originalNow;

