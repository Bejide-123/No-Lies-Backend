import { randomInt } from 'crypto';

// No 0/O/1/I so codes are easy to read out loud and type on a phone.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateCode(exists: (code: string) => boolean, length = 4): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < length; i++) code += ALPHABET[randomInt(ALPHABET.length)];
    if (!exists(code)) return code;
  }
  // Extremely unlikely: too many collisions, so lengthen the code.
  return generateCode(exists, length + 1);
}