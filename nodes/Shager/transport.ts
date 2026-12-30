import { NodeApiError } from 'n8n-workflow';
import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';

export const BASE_URL = 'https://app.shager.ai/api/v1';

type Context = IExecuteFunctions | ILoadOptionsFunctions | IHookFunctions;

interface ShagerError {
	code: string;
	message: string;
	details?: IDataObject;
}

const isObject = (value: unknown): value is IDataObject =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

/** Finds Shager's `{ error: { code, message, details } }` wherever the HTTP client put the response body. */
export function shagerError(error: unknown): ShagerError | undefined {
	if (!isObject(error)) return undefined;
	const response = isObject(error.response) ? error.response : {};
	const context = isObject(error.context) ? error.context : {};
	for (const candidate of [response.data, response.body, context.data, error.error]) {
		let body: unknown = candidate;
		if (typeof body === 'string') {
			try {
				body = JSON.parse(body);
			} catch {
				continue;
			}
		}
		if (isObject(body) && isObject(body.error) && typeof body.error.message === 'string') {
			return body.error as unknown as ShagerError;
		}
	}
	return undefined;
}

/** The part of an error a person can act on: the approval link, or the list of what to fix. */
export function explain(error: ShagerError): string | undefined {
	const details = error.details ?? {};
	if (error.code === 'needs_confirmation' && typeof details.confirm_url === 'string') {
		return `Approve this post at ${details.confirm_url} and run the node again with the same values. To skip this step for posts going out within the hour, use an API key with "No second approval within the hour" turned on in Shager.`;
	}
	if (Array.isArray(details.issues) && details.issues.length > 0) {
		return details.issues
			.map((issue) =>
				isObject(issue) ? String(issue.message ?? JSON.stringify(issue)) : String(issue),
			)
			.join('\n');
	}
	return undefined;
}

export async function shagerRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	options: {
		body?: IDataObject;
		qs?: IDataObject;
		idempotencyKey?: string;
		itemIndex?: number;
	} = {},
): Promise<IDataObject> {
	const authentication = this.getNodeParameter('authentication', 0, 'apiKey') as string;
	const credentialType = authentication === 'oAuth2' ? 'shagerOAuth2Api' : 'shagerApi';
	const request: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${path}`,
		json: true,
		...(options.body ? { body: options.body } : {}),
		...(options.qs ? { qs: options.qs } : {}),
		...(options.idempotencyKey ? { headers: { 'Idempotency-Key': options.idempotencyKey } } : {}),
	};
	try {
		const response = await this.helpers.httpRequestWithAuthentication.call(
			this,
			credentialType,
			request,
		);
		return (response as { data: IDataObject }).data;
	} catch (error) {
		const known = shagerError(error);
		// NodeApiError hands back an error that n8n already wrapped, with n8n's general text. Shager's own words need a new one.
		const httpCode = (error as { httpCode?: string | null }).httpCode;
		const source = known ? { message: known.message } : error;
		throw new NodeApiError(this.getNode(), source as JsonObject, {
			...(known
				? {
						message:
							known.code === 'needs_confirmation'
								? 'Nothing was sent: this post needs your approval in Shager'
								: known.message,
						description: explain(known) ?? `Shager error: ${known.code}`,
						...(httpCode ? { httpCode } : {}),
					}
				: {}),
			itemIndex: options.itemIndex,
		});
	}
}
