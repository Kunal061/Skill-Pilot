import { createHmac, timingSafeEqual } from 'crypto';

export function createHmacSignature(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

export function verifyHmacSignature(secret: string, payload: string, signature: string): boolean {
  const normalizedIncoming = signature.replace(/^sha256=/, '').trim();
  const expected = createHmacSignature(secret, payload);

  const incomingBuffer = Buffer.from(normalizedIncoming, 'utf8');
  const expectedBuffer = Buffer.from(expected, 'utf8');

  if (incomingBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(incomingBuffer, expectedBuffer);
}
