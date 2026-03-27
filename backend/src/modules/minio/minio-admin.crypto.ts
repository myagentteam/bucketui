/**
 * Encrypt / Decrypt payloads compatible with madmin-go's EncryptData / DecryptData.
 *
 * madmin-go uses github.com/secure-io/sio-go (NOT github.com/minio/sio DARE format).
 *
 * Wire format produced by EncryptData:
 *   salt(32) || AEAD_ID(1) || nonce(8) || sio-go encrypted chunks
 *
 * sio-go stream encryption (for AES-256-GCM):
 *   - BufSize = 16384 (1 << 14)
 *   - NonceSize = cipher.NonceSize() - 4 = 12 - 4 = 8
 *   - Nonce construction: base_nonce(12) = streamNonce(8) + seqNum(4, LE)
 *   - seqNum 0 is used to compute the associated data tag:
 *       ad = [0x00] + AEAD.Seal(nonce_0, empty, userAssociatedData)
 *       (userAssociatedData = nil for madmin-go)
 *   - seqNum 1+ are used for data chunks
 *   - Non-final chunks use ad[0] = 0x00
 *   - Final chunk (via Close()) uses ad[0] = 0x80
 *   - Each chunk output: ciphertext(bufSize) + tag(16)
 *   - Final chunk output: ciphertext(remaining) + tag(16)
 */
import * as crypto from 'crypto';
import * as argon2 from 'argon2';
import { AeadId } from './minio-admin.types';

const SALT_LENGTH = 32;
const KEY_LENGTH = 32; // 256 bits
const NONCE_SIZE = 12; // AES-256-GCM nonce
const STREAM_NONCE_SIZE = 8; // sio-go NonceSize = NONCE_SIZE - 4
const TAG_SIZE = 16; // AES-256-GCM auth tag
const BUF_SIZE = 1 << 14; // 16384, sio-go default BufSize

// Argon2id params matching madmin-go defaults
const ARGON2_TIME = 1;
const ARGON2_MEMORY = 65536; // 64 KiB
const ARGON2_PARALLELISM = 4;

/**
 * Derive a 256-bit encryption key from password + salt using Argon2id.
 */
async function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  const key = await argon2.hash(password, {
    type: argon2.argon2id,
    salt,
    timeCost: ARGON2_TIME,
    memoryCost: ARGON2_MEMORY,
    parallelism: ARGON2_PARALLELISM,
    hashLength: KEY_LENGTH,
    raw: true,
  });
  return Buffer.from(key);
}

/**
 * Build a 12-byte GCM nonce from the 8-byte stream nonce + 4-byte LE sequence number.
 */
function buildNonce(streamNonce: Buffer, seqNum: number): Buffer {
  const nonce = Buffer.alloc(NONCE_SIZE);
  streamNonce.copy(nonce, 0, 0, STREAM_NONCE_SIZE);
  nonce.writeUInt32LE(seqNum, 8);
  return nonce;
}

/**
 * Compute the sio-go associated data used for all data chunks.
 *
 * sio-go EncryptWriter constructor:
 *   nextNonce (seqNum=0) → seal empty plaintext with userAD=nil
 *   ad = [0x00] + tag(16)
 */
function computeAssociatedData(
  key: Buffer,
  streamNonce: Buffer,
): { nonFinalAD: Buffer; finalAD: Buffer } {
  const nonce0 = buildNonce(streamNonce, 0);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce0);
  cipher.setAAD(Buffer.alloc(0)); // userAssociatedData = nil
  cipher.update(Buffer.alloc(0)); // encrypt empty
  cipher.final();
  const adTag = cipher.getAuthTag();

  const nonFinalAD = Buffer.concat([Buffer.from([0x00]), adTag]);
  const finalAD = Buffer.concat([Buffer.from([0x80]), adTag]);
  return { nonFinalAD, finalAD };
}

/**
 * Encrypt data compatible with madmin-go EncryptData.
 *
 * Wire format: salt(32) || aeadId(1) || streamNonce(8) || encrypted_chunks
 */
export async function encryptData(
  password: string,
  plaintext: Buffer,
): Promise<Buffer> {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = await deriveKey(password, salt);
  const streamNonce = crypto.randomBytes(STREAM_NONCE_SIZE);
  const aeadId = AeadId.AES_256_GCM;

  const { nonFinalAD, finalAD } = computeAssociatedData(key, streamNonce);

  const chunks: Buffer[] = [];
  let offset = 0;
  // seqNum starts at 1 (seqNum 0 was used for AD computation in constructor)
  let seqNum = 1;

  while (offset < plaintext.length) {
    const remaining = plaintext.length - offset;
    const chunkSize = Math.min(remaining, BUF_SIZE);
    const isFinal = offset + chunkSize >= plaintext.length;
    const chunk = plaintext.subarray(offset, offset + chunkSize);

    const nonce = buildNonce(streamNonce, seqNum);
    const ad = isFinal ? finalAD : nonFinalAD;

    const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(ad);
    const encrypted = Buffer.concat([cipher.update(chunk), cipher.final()]);
    const tag = cipher.getAuthTag();

    chunks.push(encrypted, tag);
    offset += chunkSize;
    seqNum++;
  }

  // Handle empty plaintext — still need a final empty chunk
  if (plaintext.length === 0) {
    const nonce = buildNonce(streamNonce, seqNum);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(finalAD);
    cipher.update(Buffer.alloc(0));
    cipher.final();
    const tag = cipher.getAuthTag();
    chunks.push(tag);
  }

  return Buffer.concat([
    salt,
    Buffer.from([aeadId]),
    streamNonce,
    ...chunks,
  ]);
}

/**
 * Decrypt data compatible with madmin-go DecryptData.
 *
 * Wire format: salt(32) || aeadId(1) || streamNonce(8) || encrypted_chunks
 */
export async function decryptData(
  password: string,
  ciphertext: Buffer,
): Promise<Buffer> {
  if (ciphertext.length < SALT_LENGTH + 1 + STREAM_NONCE_SIZE + TAG_SIZE) {
    throw new Error('Ciphertext too short');
  }

  let offset = 0;
  const salt = ciphertext.subarray(offset, offset + SALT_LENGTH);
  offset += SALT_LENGTH;

  const aeadId = ciphertext[offset];
  offset += 1;

  if (aeadId !== AeadId.AES_256_GCM) {
    throw new Error(
      `Unsupported AEAD ID: ${aeadId}. Only AES-256-GCM (0x00) is implemented.`,
    );
  }

  const streamNonce = ciphertext.subarray(offset, offset + STREAM_NONCE_SIZE);
  offset += STREAM_NONCE_SIZE;

  const key = await deriveKey(password, salt);
  const { nonFinalAD, finalAD } = computeAssociatedData(key, streamNonce);

  const encryptedData = ciphertext.subarray(offset);
  const chunkCiphertextSize = BUF_SIZE + TAG_SIZE;

  const plaintextChunks: Buffer[] = [];
  let seqNum = 1;
  let pos = 0;

  while (pos < encryptedData.length) {
    const remaining = encryptedData.length - pos;
    const isFinal = remaining <= chunkCiphertextSize;
    const chunkLen = isFinal ? remaining : chunkCiphertextSize;
    const chunk = encryptedData.subarray(pos, pos + chunkLen);

    const ct = chunk.subarray(0, chunk.length - TAG_SIZE);
    const tag = chunk.subarray(chunk.length - TAG_SIZE);

    const nonce = buildNonce(streamNonce, seqNum);
    const ad = isFinal ? finalAD : nonFinalAD;

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce);
    decipher.setAAD(ad);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ct), decipher.final()]);
    plaintextChunks.push(decrypted);

    pos += chunkLen;
    seqNum++;
  }

  return Buffer.concat(plaintextChunks);
}
