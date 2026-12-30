import { createHmac, timingSafeEqual } from 'crypto';

const TOLERANCE_SECONDS = 5 * 60;

/** Checks `Shager-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`. */
export function isFromShager(
	secret: string,
	header: string,
	rawBody: string,
	nowSeconds = Date.now() / 1000,
): boolean {
	const parts = new Map(
		header.split(',').map((part) => part.trim().split('=', 2) as [string, string]),
	);
	const time = Number(parts.get('t'));
	const given = parts.get('v1');
	if (!Number.isInteger(time) || !given || Math.abs(nowSeconds - time) > TOLERANCE_SECONDS)
		return false;
	const expected = createHmac('sha256', secret).update(`${time}.${rawBody}`).digest();
	const actual = Buffer.from(given, 'hex');
	return actual.length === expected.length && timingSafeEqual(actual, expected);
}
