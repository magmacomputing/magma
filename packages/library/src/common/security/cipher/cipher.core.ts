/**
 * Low-level synchronous SHA-256 and HMAC-SHA256 primitives.
 *
 * Extracted from `cipher.library.ts` so both `cipher` (which imports `serialize.library.ts`)
 * and `serialize` can share synchronous cryptographic MACs without creating a circular dependency.
 */
const SHA256_K = new Uint32Array([
	0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
	0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
	0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
	0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
	0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
	0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
	0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
	0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
let _utf8Encoder: TextEncoder | undefined;
let _defaultSecret: string | undefined;

function encodeUtf8(str: string): Uint8Array {
	if (typeof TextEncoder !== 'undefined')
		return (_utf8Encoder ??= new TextEncoder()).encode(str);

	const bytes: number[] = [];
	for (let i = 0; i < str.length; i++) {
		let code = str.charCodeAt(i);
		if (code < 0x80) {
			bytes.push(code);
		} else if (code < 0x800) {
			bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
		} else if (code >= 0xd800 && code <= 0xdbff) {
			const next = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
			if (next >= 0xdc00 && next <= 0xdfff) {
				i++;
				code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
				bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
			} else {
				bytes.push(0xef, 0xbf, 0xbd);
			}
		} else if (code >= 0xdc00 && code <= 0xdfff) {
			bytes.push(0xef, 0xbf, 0xbd);
		} else {
			bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
		}
	}
	return new Uint8Array(bytes);
}

function getDefaultSecret(): string {
	if (_defaultSecret !== undefined)
		return _defaultSecret;
	if (!globalThis.crypto?.getRandomValues)
		throw new TypeError('hmacSha256Hex: an explicit secret is required when crypto.getRandomValues is unavailable');
	const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
	let hex = '';
	for (let i = 0; i < bytes.length; i++)
		hex += bytes[i].toString(16).padStart(2, '0');
	return (_defaultSecret = hex);
}

/**
 * Computes a synchronous SHA-256 digest of raw bytes (FIPS 180-4).
 *
 * @param data - Input byte buffer
 * @returns 32-byte SHA-256 digest
 */
export function sha256Bytes(data: Uint8Array): Uint8Array {
	const bitLen = data.length * 8;
	const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
	const padded = new Uint8Array(paddedLen);
	padded.set(data);
	padded[data.length] = 0x80;
	const view = new DataView(padded.buffer);
	view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
	view.setUint32(paddedLen - 4, bitLen >>> 0, false);

	let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
	let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
	const w = new Uint32Array(64);

	for (let offset = 0; offset < paddedLen; offset += 64) {
		for (let i = 0; i < 16; i++)
			w[i] = view.getUint32(offset + i * 4, false);
		for (let i = 16; i < 64; i++) {
			const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
			const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
			w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
		}
		let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
		for (let i = 0; i < 64; i++) {
			const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
			const ch = (e & f) ^ (~e & g);
			const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
			const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
			const maj = (a & b) ^ (a & c) ^ (b & c);
			const temp2 = (S0 + maj) >>> 0;
			h = g; g = f; f = e; e = (d + temp1) >>> 0;
			d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
		}
		h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
		h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
	}

	const out = new Uint8Array(32);
	const outView = new DataView(out.buffer);
	outView.setUint32(0, h0, false); outView.setUint32(4, h1, false);
	outView.setUint32(8, h2, false); outView.setUint32(12, h3, false);
	outView.setUint32(16, h4, false); outView.setUint32(20, h5, false);
	outView.setUint32(24, h6, false); outView.setUint32(28, h7, false);
	return out;
}

/**
 * Computes a synchronous cryptographic HMAC-SHA256 hex digest of a string payload.
 *
 * @param str - The string to authenticate
 * @param secret - Secret key (defaults to an ephemeral runtime salt, deterministic only within the current process lifetime)
 * @returns A 64-character lowercase hex string MAC
 */
export function hmacSha256Hex(str: string, secret?: string): string {
	let key: Uint8Array = encodeUtf8(secret ?? getDefaultSecret());
	if (key.length > 64)
		key = sha256Bytes(key);

	const ipad = new Uint8Array(64);
	const opad = new Uint8Array(64);
	for (let i = 0; i < 64; i++) {
		const k = i < key.length ? key[i] : 0;
		ipad[i] = k ^ 0x36;
		opad[i] = k ^ 0x5c;
	}

	const msg = encodeUtf8(str);
	const inner = new Uint8Array(64 + msg.length);
	inner.set(ipad);
	inner.set(msg, 64);
	const innerHash = sha256Bytes(inner);

	const outer = new Uint8Array(64 + 32);
	outer.set(opad);
	outer.set(innerHash, 64);
	const mac = sha256Bytes(outer);

	let hex = '';
	for (let i = 0; i < mac.length; i++)
		hex += mac[i].toString(16).padStart(2, '0');
	return hex;
}

/**
 * Computes a synchronous cryptographic HMAC-SHA256 digest of a string payload.
 *
 * @param str - The string to authenticate
 * @param secret - Optional secret key (defaults to an ephemeral runtime salt, deterministic only within the current process lifetime)
 * @returns A 64-character hex string MAC
 */
export const fastDigest = hmacSha256Hex;
