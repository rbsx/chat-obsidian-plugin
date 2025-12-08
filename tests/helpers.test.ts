import * as assert from 'node:assert';
import { TRUNCATION_MESSAGE } from '../src/utils/constants';
import {
	truncateContent,
	getConversationTitle,
	isValidApiKey,
} from '../src/utils/helpers';

(() => {
	const long = 'a'.repeat(120);
	const max = 60;
	const truncated = truncateContent(long, max);
	assert.ok(truncated.endsWith(TRUNCATION_MESSAGE), 'should append truncation message');
	assert.strictEqual(truncated.length, max, 'should match max length');
})();

(() => {
	assert.strictEqual(getConversationTitle('Hello'), 'Hello', 'single line title');
	assert.strictEqual(
		getConversationTitle('# Heading line\nRest'),
		'Heading line',
		'uses first heading'
	);
	assert.strictEqual(
		getConversationTitle('This is a very long line that should be trimmed to avoid overflows in UI display'),
		'This is a very long line that should be tri...',
		'trims overly long titles'
	);
})();

(() => {
	assert.ok(isValidApiKey('sk-ant-123456789012345678'), 'valid key passes');
	assert.ok(!isValidApiKey('sk-an-123'), 'invalid prefix fails');
})();

