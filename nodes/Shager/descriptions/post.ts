import type { INodeProperties } from 'n8n-workflow';

const show = (operation: string[]) => ({ show: { resource: ['post'], operation } });

export const postOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['post'] } },
	options: [
		{
			name: 'Cancel',
			value: 'cancel',
			action: 'Cancel post',
			description: 'Unschedule a post that has not started publishing',
		},
		{
			name: 'Create',
			value: 'create',
			action: 'Create post',
			description: 'Save a post as a draft or schedule it to one or more accounts',
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete post',
			description: 'Delete a post that is not scheduled and was never published',
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get post',
			description: 'Get a post with its status, links and results on every account',
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many posts',
			description: 'Get a list of posts',
		},
		{
			name: 'Schedule',
			value: 'schedule',
			action: 'Schedule post',
			description: 'Give an existing draft or approved post a time',
		},
		{
			name: 'Send for Approval',
			value: 'requestApproval',
			action: 'Send post for approval',
			description: 'Create a link where a client approves a post or asks for changes',
		},
		{
			name: 'Validate',
			value: 'validate',
			action: 'Validate post',
			description: 'Check a post against the rules of every network without saving it',
		},
	],
	default: 'create',
};

const timeOptions = [
	{ name: 'At a Set Time', value: 'time' },
	{
		name: 'Best Time',
		value: 'best',
		description: 'Shager picks the next best time for each account',
	},
	{
		name: 'Next Free Slot',
		value: 'next_slot',
		description: 'The next weekly posting time set in the workspace that no other post uses',
	},
];

const whenDescription =
	'When the post goes out. A post that goes out within the hour, to more than 10 accounts or to Pinterest may wait for your approval in Shager.';

const timeDescription =
	'When the first account gets the post. A time without an offset is read in the time zone of the workflow.';

const scheduleTiming: INodeProperties[] = [
	{
		displayName: 'When',
		name: 'scheduleWhen',
		type: 'options',
		displayOptions: show(['schedule']),
		options: timeOptions,
		default: 'time',
		description: whenDescription,
	},
	{
		displayName: 'Time',
		name: 'scheduleTime',
		type: 'dateTime',
		required: true,
		default: '',
		displayOptions: {
			show: { resource: ['post'], operation: ['schedule'], scheduleWhen: ['time'] },
		},
		description: timeDescription,
	},
];

const createTiming: INodeProperties[] = [
	{
		displayName: 'When',
		name: 'when',
		type: 'options',
		displayOptions: show(['create', 'validate']),
		options: [
			...timeOptions,
			{
				name: 'Save as Draft',
				value: 'draft',
				description: 'Nothing is published until the post is scheduled',
			},
		],
		default: 'draft',
		description: whenDescription,
	},
	{
		displayName: 'Time',
		name: 'time',
		type: 'dateTime',
		required: true,
		default: '',
		displayOptions: {
			show: { resource: ['post'], operation: ['create', 'validate'], when: ['time'] },
		},
		description: timeDescription,
	},
];

export const postFields: INodeProperties[] = [
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show(['cancel', 'delete', 'get', 'requestApproval', 'schedule']),
	},
	...scheduleTiming,
	{
		displayName: 'Text',
		name: 'caption',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		displayOptions: show(['create', 'validate']),
		description:
			'The text of the post. It goes to every account unless you set a different text for an account below.',
	},
	{
		displayName: 'Account Names or IDs',
		name: 'channelIds',
		type: 'multiOptions',
		typeOptions: { loadOptionsMethod: 'getAccounts', loadOptionsDependsOn: ['workspaceId.value'] },
		required: true,
		default: [],
		displayOptions: show(['create', 'validate']),
		description:
			'The social accounts that get the post. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'Media IDs',
		name: 'mediaIds',
		type: 'string',
		default: '',
		placeholder: 'e.g. cmf2x8k1p0001, cmf2x8k1p0002',
		displayOptions: show(['create', 'validate']),
		description:
			'Photos or videos from the Media: Upload From URL operation, in order. Separate IDs with commas.',
	},
	...createTiming,
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(['create', 'validate']),
		options: [
			{
				displayName: 'Cover Image ID',
				name: 'cover_media_id',
				type: 'string',
				default: '',
				description: 'The media ID of an image to use as the cover of the video',
			},
			{
				displayName: 'First Comment',
				name: 'first_comment',
				type: 'string',
				typeOptions: { rows: 2 },
				default: '',
				description: 'Posted right after the post, on networks that support it',
			},
			{
				displayName: 'Fit Shape',
				name: 'fit_shape',
				type: 'options',
				options: [
					{ name: 'Add Bars', value: 'pad' },
					{ name: 'Crop', value: 'crop' },
				],
				default: 'pad',
				description: 'Make a copy of the photo or video in the shape each network needs',
			},
			{
				displayName: 'Label',
				name: 'label',
				type: 'string',
				default: '',
				description: 'A name for the post inside Shager. It is never published.',
			},
			{
				displayName: 'Made or Altered with AI',
				name: 'ai_generated',
				type: 'boolean',
				default: false,
				description: 'Whether to add the AI label on the networks that have one',
			},
			{
				displayName: 'Other Fields (JSON)',
				name: 'other',
				type: 'json',
				default: '{}',
				description:
					'Any other field of a Shager post, such as {"threads_topic": "Recipes"}. See the <a href="https://shager.ai/agents/quickstart.md">API reference</a>.',
			},
			{
				displayName: 'Tracked Link',
				name: 'cta_url',
				type: 'string',
				default: '',
				placeholder: 'e.g. https://example.com/offer',
				description:
					'A link to add to the post. Each account gets its own short link, so clicks are counted per account.',
			},
			{
				displayName: 'YouTube: Made for Kids',
				name: 'youtube_made_for_kids',
				type: 'boolean',
				default: false,
				description:
					'Whether the video is made for children. YouTube requires an answer for every video.',
			},
			{
				displayName: 'YouTube: Title',
				name: 'youtube_title',
				type: 'string',
				default: '',
				description: 'Without a title, the first line of the text is used',
			},
			{
				displayName: 'YouTube: Visibility',
				name: 'youtube_privacy',
				type: 'options',
				options: [
					{ name: 'Private', value: 'private' },
					{ name: 'Public', value: 'public' },
					{ name: 'Unlisted', value: 'unlisted' },
				],
				default: 'public',
			},
		],
	},
	{
		displayName: 'Settings per Account',
		name: 'perAccount',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add Account Settings',
		default: {},
		displayOptions: show(['create', 'validate']),
		description:
			'A different text or time for one account, and the choices TikTok and Pinterest require',
		options: [
			{
				displayName: 'Account',
				name: 'accounts',
				values: [
					{
						displayName: 'Account Name or ID',
						name: 'channel_id',
						type: 'options',
						typeOptions: {
							loadOptionsMethod: 'getAccounts',
							loadOptionsDependsOn: ['workspaceId.value'],
						},
						default: '',
						description:
							'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
					},
					{
						displayName: 'Delay in Minutes',
						name: 'delay_minutes',
						type: 'number',
						typeOptions: { minValue: 0 },
						default: 0,
						description: 'How long after the time of the post this account gets it',
					},
					{ displayName: 'First Comment', name: 'first_comment', type: 'string', default: '' },
					{
						displayName: 'Pinterest Board ID',
						name: 'pinterest_board_id',
						type: 'string',
						default: '',
						description: 'Required for a Pinterest account. Account: Get Many returns the boards.',
					},
					{
						displayName: 'Text',
						name: 'caption',
						type: 'string',
						typeOptions: { rows: 3 },
						default: '',
						description: 'Leave empty to use the text of the post',
					},
					{
						displayName: 'TikTok: Who Can See It',
						name: 'tiktok_privacy',
						type: 'options',
						options: [
							{ name: 'Everyone', value: 'PUBLIC_TO_EVERYONE' },
							{ name: 'Followers', value: 'FOLLOWER_OF_CREATOR' },
							{ name: 'Friends', value: 'MUTUAL_FOLLOW_FRIENDS' },
							{ name: 'Not a TikTok Account', value: '' },
							{ name: 'Only Me', value: 'SELF_ONLY' },
						],
						default: '',
						description: 'Required for a TikTok account. TikTok does not allow a default.',
					},
				],
			},
		],
	},
	{
		displayName: 'Reviewer Name',
		name: 'reviewerName',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show(['requestApproval']),
		description: 'The person who approves the post. They need no Shager account.',
	},
	{
		displayName: 'Reviewer Email',
		name: 'reviewerEmail',
		type: 'string',
		placeholder: 'e.g. name@example.com',
		default: '',
		displayOptions: show(['requestApproval']),
	},
	{
		displayName: 'Email the Link',
		name: 'sendEmail',
		type: 'boolean',
		default: false,
		displayOptions: show(['requestApproval']),
		description:
			'Whether Shager emails the link to the reviewer. If off, the link is only returned, to send in a later step.',
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: show(['getAll']),
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		displayOptions: { show: { resource: ['post'], operation: ['getAll'], returnAll: [false] } },
		description: 'Max number of results to return',
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(['getAll']),
		options: [
			{ displayName: 'Scheduled After', name: 'from', type: 'dateTime', default: '' },
			{ displayName: 'Scheduled Before', name: 'to', type: 'dateTime', default: '' },
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{ name: 'Approved', value: 'APPROVED' },
					{ name: 'Canceled', value: 'CANCELED' },
					{ name: 'Changes Requested', value: 'CHANGES_REQUESTED' },
					{ name: 'Draft', value: 'DRAFT' },
					{ name: 'Failed', value: 'FAILED' },
					{ name: 'In Review', value: 'IN_REVIEW' },
					{ name: 'Partially Published', value: 'PARTIALLY_PUBLISHED' },
					{ name: 'Published', value: 'PUBLISHED' },
					{ name: 'Publishing', value: 'PUBLISHING' },
					{ name: 'Scheduled', value: 'SCHEDULED' },
				],
				default: 'SCHEDULED',
			},
			{
				displayName: 'Text Contains',
				name: 'query',
				type: 'string',
				default: '',
				description: 'Words to find in the text or the label of the post',
			},
		],
	},
	{
		displayName: 'Simplify',
		name: 'simple',
		type: 'boolean',
		default: true,
		displayOptions: show(['cancel', 'create', 'get', 'schedule']),
		description: 'Whether to return a simplified version of the response instead of the raw data',
	},
];
