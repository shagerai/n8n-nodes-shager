import { createHash } from 'crypto';
import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	sleep,
	tryToParseDateTime,
} from 'n8n-workflow';
import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { mediaFields, otherProperties, resultsFields } from './descriptions/other';
import { postFields, postOperations } from './descriptions/post';
import {
	authenticationProperty,
	credentialOptions,
	getAccounts,
	searchWorkspaces,
	workspaceProperty,
} from './shared';
import { shagerRequest } from './transport';
import { filled, idList, simplifyPost, simplifyResults, stableUuid } from './values';

const PAGE_SIZE = 100;

/** Shager needs an offset; n8n's date picker gives none, so the workflow's time zone is used. */
function isoTime(this: IExecuteFunctions, value: unknown, itemIndex: number): string {
	try {
		return tryToParseDateTime(value, this.getTimezone()).toISO() as string;
	} catch {
		throw new NodeOperationError(
			this.getNode(),
			`"${String(value)}" is not a valid date and time`,
			{ itemIndex },
		);
	}
}

function scheduleAt(
	this: IExecuteFunctions,
	whenName: string,
	timeName: string,
	i: number,
): string | undefined {
	const when = this.getNodeParameter(whenName, i) as string;
	if (when === 'draft') return undefined;
	return when === 'time' ? isoTime.call(this, this.getNodeParameter(timeName, i), i) : when;
}

/** The same item in the same run always gets the same key, so "Retry On Fail" never makes a second post. */
function idempotencyKey(this: IExecuteFunctions, i: number, body: IDataObject): string {
	const run = this.getWorkflowDataProxy(i).$runIndex as number;
	const seed = [this.getExecutionId(), this.getNode().id, run, i, JSON.stringify(body)].join('|');
	return `n8n-${createHash('sha256').update(seed).digest('hex').slice(0, 40)}`;
}

/**
 * A person's approval in Shager covers one exact post, so running the node again with the same values must name the
 * same post. A chosen slot has no time of its own, so there the day is part of what makes the post the same.
 */
function draftId(this: IExecuteFunctions, body: IDataObject): string {
	const day = ['best', 'next_slot'].includes(body.schedule_at as string)
		? new Date().toLocaleDateString('en-CA', { timeZone: this.getTimezone() })
		: '';
	return stableUuid(
		[this.getWorkflow().id, this.getNode().id, day, JSON.stringify(body)].join('|'),
	);
}

function postBody(this: IExecuteFunctions, i: number): IDataObject {
	const { other, ...fields } = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
	let extra: IDataObject = {};
	if (other) {
		try {
			extra = (typeof other === 'string' ? JSON.parse(other) : other) as IDataObject;
		} catch {
			throw new NodeOperationError(this.getNode(), 'Other Fields (JSON) is not valid JSON', {
				itemIndex: i,
			});
		}
	}
	const perAccount = this.getNodeParameter('perAccount.accounts', i, []) as IDataObject[];
	return filled({
		...extra,
		...filled(fields),
		caption: this.getNodeParameter('caption', i),
		channel_ids: idList(this.getNodeParameter('channelIds', i)),
		media_ids: idList(this.getNodeParameter('mediaIds', i)),
		per_channel: [
			...((extra.per_channel as IDataObject[] | undefined) ?? []),
			...perAccount.map(({ delay_minutes, ...account }) =>
				filled({ ...account, ...(delay_minutes ? { delay_minutes } : {}) }),
			),
		],
		schedule_at: scheduleAt.call(this, 'when', 'time', i),
	});
}

async function createPost(
	this: IExecuteFunctions,
	workspace: string,
	i: number,
): Promise<IDataObject> {
	const body = postBody.call(this, i);
	const send = async (values: IDataObject) =>
		await shagerRequest.call(this, 'POST', `${workspace}/posts`, {
			body: values,
			itemIndex: i,
			idempotencyKey: idempotencyKey.call(this, i, values),
		});
	if (!body.schedule_at || body.draft_id) return await send(body);
	try {
		return await send({ ...body, draft_id: draftId.call(this, body) });
	} catch (error) {
		if (!(error as Error).message.includes('draft ID is already in use')) {
			throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
		}
		// The same text in another free slot on the same day is a new post.
		if (['best', 'next_slot'].includes(body.schedule_at as string)) return await send(body);
		throw new NodeOperationError(this.getNode(), 'This post was already scheduled for this time', {
			itemIndex: i,
			description:
				'The same text, accounts and time were sent before. Change one of them to schedule another post.',
		});
	}
}

async function getPosts(
	this: IExecuteFunctions,
	workspace: string,
	i: number,
): Promise<IDataObject[]> {
	const limit = (this.getNodeParameter('returnAll', i) as boolean)
		? Infinity
		: (this.getNodeParameter('limit', i) as number);
	const { from, to, ...filters } = filled(this.getNodeParameter('filters', i, {}) as IDataObject);
	const posts: IDataObject[] = [];
	let cursor: string | null = null;
	do {
		const page = (await shagerRequest.call(this, 'GET', `${workspace}/posts`, {
			itemIndex: i,
			qs: {
				...filters,
				...(from ? { from: isoTime.call(this, from, i) } : {}),
				...(to ? { to: isoTime.call(this, to, i) } : {}),
				...(cursor ? { cursor } : {}),
				limit: Math.min(PAGE_SIZE, limit - posts.length),
			},
		})) as unknown as { posts: IDataObject[]; next_cursor: string | null };
		posts.push(...page.posts);
		cursor = page.next_cursor;
	} while (cursor && posts.length < limit);
	return posts;
}

/** Shager takes in one file per organization at a time, so a second workflow waits for its turn. */
async function uploadMedia(
	this: IExecuteFunctions,
	workspace: string,
	i: number,
): Promise<IDataObject> {
	const body = { url: this.getNodeParameter('url', i) as string };
	for (let attempt = 1; ; attempt++) {
		try {
			return await shagerRequest.call(this, 'POST', `${workspace}/media`, {
				body,
				itemIndex: i,
				idempotencyKey: idempotencyKey.call(this, i, body),
			});
		} catch (error) {
			if (attempt === 4 || !(error as Error).message.includes('Another media import is running'))
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			await sleep(15_000);
		}
	}
}

async function requestApproval(
	this: IExecuteFunctions,
	path: string,
	i: number,
): Promise<IDataObject> {
	const sendEmail = this.getNodeParameter('sendEmail', i) as boolean;
	const email = this.getNodeParameter('reviewerEmail', i) as string;
	if (sendEmail && !email) {
		throw new NodeOperationError(this.getNode(), 'Add the email of the reviewer', {
			itemIndex: i,
			description: 'Or turn off "Email the Link" and send the returned link yourself.',
		});
	}
	const { approval_url, whatsapp_url, emailed } = await shagerRequest.call(
		this,
		'POST',
		`${path}/approval`,
		{
			body: filled({
				reviewer_name: this.getNodeParameter('reviewerName', i),
				reviewer_email: email,
				send_email: sendEmail,
			}),
			itemIndex: i,
		},
	);
	return { approval_url, whatsapp_url, emailed };
}

async function runItem(this: IExecuteFunctions, i: number): Promise<IDataObject | IDataObject[]> {
	const resource = this.getNodeParameter('resource', i) as string;
	const operation = this.getNodeParameter('operation', i) as string;
	if (resource === 'workspace' && operation === 'getAll')
		return await shagerRequest.call(this, 'GET', '/workspaces', { itemIndex: i });

	const workspaceId = this.getNodeParameter('workspaceId', i, '', { extractValue: true }) as string;
	const workspace = `/workspaces/${encodeURIComponent(workspaceId)}`;
	if (resource === 'account')
		return await shagerRequest.call(this, 'GET', `${workspace}/channels`, { itemIndex: i });
	if (resource === 'workspace') {
		const to = new Date();
		const from = new Date(to.getTime() - (this.getNodeParameter('days', i) as number) * 86_400_000);
		const found = await shagerRequest.call(this, 'GET', `${workspace}/analytics`, {
			qs: { from: from.toISOString(), to: to.toISOString(), top: 0 },
			itemIndex: i,
		});
		return simplifyResults(found);
	}
	if (resource === 'media') return await uploadMedia.call(this, workspace, i);

	if (operation === 'getAll') return await getPosts.call(this, workspace, i);
	if (operation === 'validate') {
		return await shagerRequest.call(this, 'POST', `${workspace}/posts/validate`, {
			body: postBody.call(this, i),
			itemIndex: i,
		});
	}

	let post: IDataObject;
	if (operation === 'create') {
		post = await createPost.call(this, workspace, i);
	} else {
		const path = `${workspace}/posts/${encodeURIComponent(this.getNodeParameter('postId', i) as string)}`;
		if (operation === 'delete') {
			await shagerRequest.call(this, 'DELETE', path, { itemIndex: i });
			return { deleted: true };
		}
		if (operation === 'requestApproval') return await requestApproval.call(this, path, i);
		if (operation === 'schedule') {
			const body = { schedule_at: scheduleAt.call(this, 'scheduleWhen', 'scheduleTime', i) };
			post = await shagerRequest.call(this, 'POST', `${path}/schedule`, {
				body,
				itemIndex: i,
				idempotencyKey: idempotencyKey.call(this, i, body),
			});
		} else if (operation === 'cancel') {
			post = await shagerRequest.call(this, 'POST', `${path}/cancel`, { itemIndex: i });
		} else {
			post = await shagerRequest.call(this, 'GET', path, { itemIndex: i });
		}
	}
	return (this.getNodeParameter('simple', i, true) as boolean) ? simplifyPost(post) : post;
}

export class Shager implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Shager',
		name: 'shager',
		icon: { light: 'file:../../icons/shager.svg', dark: 'file:../../icons/shager.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Schedule social media posts to many accounts and networks at once',
		defaults: { name: 'Shager' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: credentialOptions,
		properties: [
			authenticationProperty,
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Account', value: 'account' },
					{ name: 'Media', value: 'media' },
					{ name: 'Post', value: 'post' },
					{ name: 'Workspace', value: 'workspace' },
				],
				default: 'post',
			},
			postOperations,
			...otherProperties,
			{
				...workspaceProperty,
				displayOptions: { show: { resource: ['account', 'media', 'post'] } },
			},
			{
				...workspaceProperty,
				displayOptions: { show: { resource: ['workspace'], operation: ['getResults'] } },
			},
			...resultsFields,
			...mediaFields,
			...postFields,
		],
	};

	methods = { listSearch: { searchWorkspaces }, loadOptions: { getAccounts } };

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const returnData: INodeExecutionData[] = [];
		for (let i = 0; i < this.getInputData().length; i++) {
			try {
				const result = await runItem.call(this, i);
				for (const json of Array.isArray(result) ? result : [result]) {
					returnData.push({ json, pairedItem: { item: i } });
				}
			} catch (error) {
				if (!this.continueOnFail())
					throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
				returnData.push({
					json: {
						error: (error as Error).message,
						description: (error as { description?: string }).description ?? null,
					},
					pairedItem: { item: i },
				});
			}
		}
		return [returnData];
	}
}
