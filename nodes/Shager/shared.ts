import type {
	ILoadOptionsFunctions,
	INodeListSearchResult,
	INodeProperties,
	INodePropertyOptions,
} from 'n8n-workflow';
import { shagerRequest } from './transport';

interface Workspace {
	id: string;
	name: string;
}
interface Channel {
	id: string;
	name: string;
	handle: string | null;
	network: string;
	status: string;
}

export const authenticationProperty: INodeProperties = {
	displayName: 'Authentication',
	name: 'authentication',
	type: 'options',
	options: [
		{ name: 'API Key', value: 'apiKey' },
		{ name: 'OAuth2', value: 'oAuth2' },
	],
	default: 'apiKey',
};

export const credentialOptions = [
	{
		name: 'shagerApi',
		required: true,
		displayOptions: { show: { authentication: ['apiKey'] } },
	},
	{
		name: 'shagerOAuth2Api',
		required: true,
		displayOptions: { show: { authentication: ['oAuth2'] } },
	},
];

export const workspaceProperty: INodeProperties = {
	displayName: 'Workspace',
	name: 'workspaceId',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	description: 'The client or brand in Shager whose accounts to use',
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			typeOptions: { searchListMethod: 'searchWorkspaces', searchable: true },
		},
		{ displayName: 'By ID', name: 'id', type: 'string' },
	],
};

export async function searchWorkspaces(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const workspaces = (await shagerRequest.call(
		this,
		'GET',
		'/workspaces',
	)) as unknown as Workspace[];
	const wanted = filter?.toLowerCase() ?? '';
	return {
		results: workspaces
			.filter((workspace) => workspace.name.toLowerCase().includes(wanted))
			.map((workspace) => ({ name: workspace.name, value: workspace.id })),
	};
}

export async function getAccounts(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const workspaceId = this.getCurrentNodeParameter('workspaceId', { extractValue: true }) as string;
	if (!workspaceId) return [];
	const channels = (await shagerRequest.call(
		this,
		'GET',
		`/workspaces/${encodeURIComponent(workspaceId)}/channels`,
	)) as unknown as Channel[];
	return channels.map((channel) => ({
		name: `${channel.name}${channel.handle ? ` (${channel.handle})` : ''} - ${channel.network}`,
		value: channel.id,
		description: channel.status === 'ACTIVE' ? undefined : 'Needs to be connected again in Shager',
	}));
}
