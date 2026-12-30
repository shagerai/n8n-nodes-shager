import type { INodeProperties } from 'n8n-workflow';

export const otherProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['account'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many accounts',
				description: 'Get the social accounts connected to a workspace',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['media'] } },
		options: [
			{
				name: 'Upload From URL',
				value: 'upload',
				action: 'Upload media from URL',
				description: 'Copy a photo, video or PDF from a public link into Shager',
			},
		],
		default: 'upload',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['workspace'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many workspaces',
				description: 'Get the clients or brands in your Shager organization',
			},
			{
				name: 'Get Results',
				value: 'getResults',
				action: 'Get workspace results',
				description: 'Get how the posts of a workspace did in recent days, in total and per account',
			},
		],
		default: 'getAll',
	},
];

export const mediaFields: INodeProperties[] = [
	{
		displayName: 'File URL',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. https://example.com/video.mp4',
		displayOptions: { show: { resource: ['media'], operation: ['upload'] } },
		description:
			'A public link to a JPEG, PNG, WebP, GIF, MP4, MOV, WebM or PDF file. Use the returned ID in a post.',
	},
];

export const resultsFields: INodeProperties[] = [
	{
		displayName: 'Days Back',
		name: 'days',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 400 },
		default: 7,
		displayOptions: { show: { resource: ['workspace'], operation: ['getResults'] } },
		description: 'Counts posts published in these days, with their latest numbers',
	},
];
