import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class ShagerApi implements ICredentialType {
	name = 'shagerApi';

	displayName = 'Shager API';

	icon: Icon = { light: 'file:../icons/shager.svg', dark: 'file:../icons/shager.dark.svg' };

	documentationUrl = 'https://github.com/shagerai/n8n-nodes-shager#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			placeholder: 'shgr_live_...',
			description:
				'Create a key in Shager under <a href="https://app.shager.ai/dashboard/agents" target="_blank">Agents</a>. Scheduling posts and the Shager Trigger need a key that may publish.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: { headers: { Authorization: '=Bearer {{$credentials.apiKey}}' } },
	};

	test: ICredentialTestRequest = {
		request: { baseURL: 'https://app.shager.ai/api/v1', url: '/me' },
	};
}
