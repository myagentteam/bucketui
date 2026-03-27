import * as crypto from 'crypto';
import * as argon2 from 'argon2';
import { AeadId } from './minio-admin.types';

const SALT_LENGTH = 32;
const KEY_LENGTH = 32; // 256 bits

// Argon2id params matching madmin-go defaults
const ARGON2_TIME = 1;
const ARGON2_MEMORY = 65536; // 64 KB
const ARGON2_PARALLELISM = 4;

// sio-go v2 constants
const SIO_MAX_PAYLOAD_PER_PACKAGE = 65536;
const SIO_NONCE_SIZE = 8;
const AES_GCM_NONCE_SIZE = 12;
const AES_GCM_TAG_SIZE = 16;

/**
 * Derive a 256-bit encryption key from password + salt using Argon2id.
 * Matches madmin-go EncryptData behavior.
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
 * Build the 12-byte GCM nonce from a sio-go style 8-byte sequence nonce.
 * sio-go v2: the AEAD nonce is constructed by placing the 8-byte
 * sequence nonce in the first 8 bytes of a 12-byte buffer, leaving
 * the last 4 bytes as zero.
 */
function buildGcmNonce(sequenceNonce: Buffer): Buffer {
  const nonce = Buffer.alloc(AES_GCM_NONCE_SIZE, 0);
  sequenceNonce.copy(nonce, 0, 0, SIO_NONCE_SIZE);
  return nonce;
}

/**
 * Build associated data for sio-go package authentication.
 * Format: 1 byte (0x80 for final package, 0x00 for non-final)
 */
function buildAad(isFinal: boolean): Buffer {
  return Buffer.from([isFinal ? 0x80 : 0x00]);
}

/**
 * Encrypt data matching madmin-go EncryptData wire format.
 *
 * Wire format: salt(32) || AEAD_ID(1) || sio_packages
 * Each sio package: sequence_nonce(8) || ciphertext || tag(16)
 *
 * For payloads under 64KB (our use case), there is exactly one package.
 */
export async function encryptData(
  password: string,
  plaintext: Buffer,
): Promise<Buffer> {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = await deriveKey(password, salt);
  const aeadId = AeadId.AES_256_GCM;

  if (plaintext.length > SIO_MAX_PAYLOAD_PER_PACKAGE) {
    throw new Error(
      `Payload too large for single-package encryption: ${plaintext.length} bytes`,
    );
  }

  // sio-go v2 sequence nonce starts at 0 for first (and only) package
  const sequenceNonce = Buffer.alloc(SIO_NONCE_SIZE, 0);
  const gcmNonce = buildGcmNonce(sequenceNonce);
  const aad = buildAad(true); // single package = final

  const cipher = crypto.createCipheriv('aes-256-gcm', key, gcmNonce);
  cipher.setAAD(aad);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  // Wire format: salt || aeadId || sequenceNonce || encrypted || tag
  return Buffer.concat([
    salt,
    Buffer.from([aeadId]),
    sequenceNonce,
    encrypted,
    tag,
  ]);
}

/**
 * Decrypt data matching madmin-go DecryptData wire format.
 */
export async function decryptData(
  password: string,
  ciphertext: Buffer,
): Promise<Buffer> {
  if (
    ciphertext.length <
    SALT_LENGTH + 1 + SIO_NONCE_SIZE + AES_GCM_TAG_SIZE
  ) {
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

  const key = await deriveKey(password, salt);

  const sequenceNonce = ciphertext.subarray(offset, offset + SIO_NONCE_SIZE);
  offset += SIO_NONCE_SIZE;

  const encryptedWithTag = ciphertext.subarray(offset);
  const encryptedData = encryptedWithTag.subarray(
    0,
    encryptedWithTag.length - AES_GCM_TAG_SIZE,
  );
  const tag = encryptedWithTag.subarray(
    encryptedWithTag.length - AES_GCM_TAG_SIZE,
  );

  const gcmNonce = buildGcmNonce(sequenceNonce);
  const aad = buildAad(true);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, gcmNonce);
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([
    decipher.update(encryptedData),
    decipher.final(),
  ]);
  return decrypted;
}
