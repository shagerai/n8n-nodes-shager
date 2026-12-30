import { createHash } from 'crypto';
import type { IDataObject } from 'n8n-workflow';

/** Accepts a list from an expression, or IDs typed with commas or new lines between them. */
export function idList(value: unknown): string[] {
	const parts = Array.isArray(value) ? value : String(value ?? '').split(/[\s,]+/);
	return [...new Set(parts.map((part) => String(part).trim()).filter(Boolean))];
}

/** Drops what the user left empty, so Shager's own defaults apply. `false` and `0` are kept. */
export function filled(values: IDataObject): IDataObject {
	return Object.fromEntries(
		Object.entries(values).filter(
			([, value]) =>
				value !== undefined &&
				value !== null &&
				value !== '' &&
				!(Array.isArray(value) && value.length === 0),
		),
	);
}

/** Get Many and Get return more than ten fields per post; these are the ones a workflow usually needs. */
export function simplifyPost(post: IDataObject): IDataObject {
	const destinations = (post.destinations as IDataObject[] | undefined) ?? [];
	return {
		id: post.id,
		status: post.status,
		label: post.label,
		caption: post.caption,
		scheduled_at: post.scheduled_at,
		issues: post.issues ?? [],
		accounts: destinations.map((d) => ({
			channel_id: d.channel_id,
			network: d.network,
			account: d.account,
			state: d.state,
			url: d.url,
			error: d.error,
		})),
	};
}

/** The same text always gives the same UUID. */
export function stableUuid(seed: string): string {
	const hex = createHash('sha256').update(seed).digest('hex');
	const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
	return [
		hex.slice(0, 8),
		hex.slice(8, 12),
		`4${hex.slice(13, 16)}`,
		`${variant}${hex.slice(17, 20)}`,
		hex.slice(20, 32),
	].join('-');
}
