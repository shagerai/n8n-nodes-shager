import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
	JsonObject,
} from 'n8n-workflow';
import {
	authenticationProperty,
	credentialOptions,
	searchWorkspaces,
	workspaceProperty,
} from '../Shager/shared';
import { shagerRequest } from '../Shager/transport';
import { isFromShager } from './signature';

const webhooksPath = function (this: IHookFunctions): string {
	const workspaceId = this.getNodeParameter('workspaceId', '', { extractValue: true }) as string;
	return `/workspaces/${encodeURIComponent(workspaceId)}/webhooks`;
};

export class ShagerTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Shager Trigger',
		name: 'shagerTrigger',
		icon: { light: 'file:../../icons/shager.svg', dark: 'file:../../icons/shager.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description:
			'Starts the workflow when a social media post is published, fails or is approved in Shager',
		defaults: { name: 'Shager Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: credentialOptions,
		webhooks: [
			{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' },
		],
		properties: [
			authenticationProperty,
			workspaceProperty,
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: [
					{
						name: 'Approval Decided',
						value: 'approval.decided',
						description: 'A client or teammate approved a post or asked for changes',
					},
					{
						name: 'Post Failed on an Account',
						value: 'post.destination.failed',
						description: 'A post did not go out to one account, with the reason',
					},
					{
						name: 'Post Finished on All Accounts',
						value: 'post.completed',
						description: 'Every account of a post is done, with the result for each one',
					},
					{
						name: 'Post Published on an Account',
						value: 'post.destination.published',
						description: 'A post went live on one account, with its link',
					},
				],
				default: ['post.completed'],
			},
		],
	};

	methods = { listSearch: { searchWorkspaces } };

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const saved = this.getWorkflowStaticData('node');
				if (!saved.webhookId || !saved.secret) return false;
				const url = this.getNodeWebhookUrl('default');
				const events = [...(this.getNodeParameter('events') as string[])].sort().join();
				const hooks = (await shagerRequest.call(
					this,
					'GET',
					webhooksPath.call(this),
				)) as unknown as IDataObject[];
				return hooks.some(
					(hook) =>
						hook.id === saved.webhookId &&
						hook.url === url &&
						hook.enabled === true &&
						[...(hook.events as string[])].sort().join() === events,
				);
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const url = this.getNodeWebhookUrl('default');
				if (!url?.startsWith('https://')) {
					throw new NodeOperationError(
						this.getNode(),
						'Shager only sends events to a public https address',
						{
							description: `This n8n gave the address ${url}. Set WEBHOOK_URL to the public https address of your n8n and try again.`,
						},
					);
				}
				const hook = await shagerRequest.call(this, 'POST', webhooksPath.call(this), {
					body: {
						url,
						events: this.getNodeParameter('events') as string[],
						description: `n8n: ${this.getWorkflow().name ?? 'workflow'}`.slice(0, 200),
					},
				});
				const saved = this.getWorkflowStaticData('node');
				saved.webhookId = hook.id;
				saved.secret = hook.secret;
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const saved = this.getWorkflowStaticData('node');
				if (!saved.webhookId) return true;
				try {
					await shagerRequest.call(
						this,
						'DELETE',
						`${webhooksPath.call(this)}/${encodeURIComponent(saved.webhookId as string)}`,
					);
				} catch (error) {
					// Already removed in Shager: there is nothing left to stop.
					if ((error as { httpCode?: string }).httpCode !== '404')
						throw new NodeApiError(this.getNode(), error as JsonObject);
				}
				delete saved.webhookId;
				delete saved.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const request = this.getRequestObject() as unknown as {
			rawBody?: Buffer;
			headers: Record<string, string | undefined>;
		};
		const secret = this.getWorkflowStaticData('node').secret as string | undefined;
		const raw = request.rawBody?.toString('utf8') ?? '';
		if (!secret || !isFromShager(secret, request.headers['shager-signature'] ?? '', raw)) {
			this.getResponseObject().status(401).send('Invalid signature').end();
			return { noWebhookResponse: true };
		}
		return { workflowData: [this.helpers.returnJsonArray(this.getBodyData())] };
	}
}
