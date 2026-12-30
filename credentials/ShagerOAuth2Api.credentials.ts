import type { Icon, ICredentialType, INodeProperties } from 'n8n-workflow';

/** n8n registers itself with Shager (dynamic client registration), so there is no client ID or secret to copy. */
export class ShagerOAuth2Api implements ICredentialType {
	name = 'shagerOAuth2Api';

	extends = ['oAuth2Api'];

	displayName = 'Shager OAuth2 API';

	icon: Icon = { light: 'file:../icons/shager.svg', dark: 'file:../icons/shager.dark.svg' };

	documentationUrl = 'https://github.com/shagerai/n8n-nodes-shager#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'Use Dynamic Client Registration',
			name: 'useDynamicClientRegistration',
			type: 'hidden',
			default: true,
		},
		{
			displayName: 'Server URL',
			name: 'serverUrl',
			type: 'hidden',
			default: 'https://app.shager.ai/api/v1',
		},
		{
			displayName:
				'To schedule posts or use the Shager Trigger, tick "Also let the agent schedule and publish on its own" when Shager asks you to approve the connection.',
			name: 'publishNotice',
			type: 'notice',
			default: '',
		},
	];
}
