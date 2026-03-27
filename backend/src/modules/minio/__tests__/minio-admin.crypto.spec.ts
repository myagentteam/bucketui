import { encryptData, decryptData } from '../minio-admin.crypto';

describe('MinioAdminCrypto', () => {
  const password = 'minio-secret-key-test';

  it('should round-trip encrypt and decrypt a payload', async () => {
    const plaintext = Buffer.from(
      JSON.stringify({ secretKey: 'test123', status: 'enabled' }),
    );

    const encrypted = await encryptData(password, plaintext);

    // Encrypted should be different from plaintext
    expect(encrypted.equals(plaintext)).toBe(false);
    // Must be longer (salt + AEAD ID + nonce + ciphertext + tag)
    expect(encrypted.length).toBeGreaterThan(plaintext.length + 32 + 1 + 8);

    const decrypted = await decryptData(password, encrypted);
    expect(decrypted.toString()).toBe(plaintext.toString());
  });

  it('should produce different ciphertext for same plaintext (random salt)', async () => {
    const plaintext = Buffer.from('hello');
    const enc1 = await encryptData(password, plaintext);
    const enc2 = await encryptData(password, plaintext);
    expect(enc1.equals(enc2)).toBe(false);
  });

  it('should fail decryption with wrong password', async () => {
    const plaintext = Buffer.from('sensitive data');
    const encrypted = await encryptData(password, plaintext);
    await expect(decryptData('wrong-password', encrypted)).rejects.toThrow();
  });

  it('should handle empty payload', async () => {
    const plaintext = Buffer.from('');
    const encrypted = await encryptData(password, plaintext);
    const decrypted = await decryptData(password, encrypted);
    expect(decrypted.toString()).toBe('');
  });
});
