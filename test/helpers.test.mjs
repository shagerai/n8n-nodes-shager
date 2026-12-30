import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const { idList, filled, simplifyPost, simplifyResults, stableUuid } = require('../dist/nodes/Shager/values.js');
const { shagerError, explain, shagerRequest } = require('../dist/nodes/Shager/transport.js');
const { isFromShager } = require('../dist/nodes/ShagerTrigger/signature.js');

test('IDs come from a list or from text', () => {
	assert.deepEqual(idList('a, b\nc  a'), ['a', 'b', 'c']);
	assert.deepEqual(idList(['a', ' b ']), ['a', 'b']);
	assert.deepEqual(idList(''), []);
	assert.deepEqual(idList(undefined), []);
});

test('empty fields are dropped, false and 0 are kept', () => {
	assert.deepEqual(filled({ a: '', b: null, c: [], d: false, e: 0, f: 'x' }), { d: false, e: 0, f: 'x' });
});

test('a simplified post keeps the link and error of every account', () => {
	const post = simplifyPost({ id: 'p', status: 'FAILED', destinations: [{ channel_id: 'c', url: null, error: 'why', results: {} }] });
	assert.equal(post.accounts[0].error, 'why');
	assert.equal('results' in post.accounts[0], false);
	assert.ok(Object.keys(post).length <= 10);
});

test('a published post carries its numbers; what a network does not count stays null', () => {
	const post = simplifyPost({ id: 'p', destinations: [{ channel_id: 'c', results: { views: 10, clicks: 0 } }] });
	assert.equal(post.accounts[0].views, 10);
	assert.equal(post.accounts[0].clicks, 0);
	assert.equal(post.accounts[0].saves, null);
});

test('results keep totals, the period before and every account', () => {
	const found = {
		from: 'a', to: 'b', totals: { posts: 2, views: 5 }, previous_period: { views: 3 }, followers: { total: 9, change: 1 },
		by_account: [{ channel_id: 'c', account: 'A', network: 'X', publications: 2, views: 5, followers: 9 }],
	};
	const results = simplifyResults(found);
	assert.equal(results.posts, 2);
	assert.equal(results.previous_period.views, 3);
	assert.equal(results.accounts[0].times_published, 2);
});

test('errors: the approval link and the list of issues reach the person', () => {
	const body = { error: { code: 'needs_confirmation', message: 'm', details: { confirm_url: 'https://app.shager.ai/confirm/1' } } };
	for (const error of [{ response: { data: body } }, { response: { body: JSON.stringify(body) } }, { context: { data: body } }]) {
		assert.match(explain(shagerError(error)), /https:\/\/app\.shager\.ai\/confirm\/1/);
	}
	assert.equal(explain({ code: 'rejected', message: 'm', details: { issues: [{ message: 'one' }, { message: 'two' }] } }), 'one\ntwo');
	assert.equal(shagerError(new Error('offline')), undefined);
});

test('only a fresh, correctly signed event is accepted', () => {
	const sign = (secret, t, body) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
	assert.equal(isFromShager('s', sign('s', 1000, '{}'), '{}', 1000), true);
	assert.equal(isFromShager('s', sign('s', 1000, '{}'), '{"a":1}', 1000), false);
	assert.equal(isFromShager('s', sign('other', 1000, '{}'), '{}', 1000), false);
	assert.equal(isFromShager('s', sign('s', 1000, '{}'), '{}', 1301), false);
	assert.equal(isFromShager('s', '', '{}', 1000), false);
	assert.equal(isFromShager('s', 't=1000,v1=zz', '{}', 1000), false);
});

test('the same post always gets the same valid UUID', () => {
	assert.equal(stableUuid('a'), stableUuid('a'));
	assert.notEqual(stableUuid('a'), stableUuid('b'));
	for (const seed of ['a', 'b', 'c', 'd']) {
		assert.match(stableUuid(seed), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
	}
});

test('an error that n8n already wrapped still shows what Shager said', async () => {
	const { NodeApiError } = require('n8n-workflow');
	const node = { id: '1', name: 'Shager', type: 'shager', typeVersion: 1, position: [0, 0], parameters: {} };
	const body = {
		error: {
			code: 'needs_confirmation',
			message: 'Needs a person',
			details: { confirm_url: 'https://app.shager.ai/confirm/x' },
		},
	};
	const wrapped = new NodeApiError(node, { message: '409', response: { status: 409, data: body } });
	wrapped.context.data = body;
	const context = {
		getNode: () => node,
		getNodeParameter: () => 'apiKey',
		helpers: {
			httpRequestWithAuthentication: async () => {
				throw wrapped;
			},
		},
	};
	await assert.rejects(shagerRequest.call(context, 'POST', '/x'), (error) => {
		assert.notEqual(error, wrapped);
		assert.match(error.message, /needs your approval in Shager/);
		assert.match(error.description, /https:\/\/app\.shager\.ai\/confirm\/x/);
		return true;
	});
});
