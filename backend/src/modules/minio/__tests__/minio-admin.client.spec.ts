import { MinioAdminClient } from '../minio-admin.client';
import type { MinioAdminConfig } from '../minio-admin.types';

describe('MinioAdminClient', () => {
  const config: MinioAdminConfig = {
    endpoint: 'localhost:9000',
    useSSL: false,
    accessKey: 'minioadmin',
    secretKey: 'minioadmin',
  };

  it('should construct with valid config', () => {
    const client = new MinioAdminClient(config);
    expect(client).toBeDefined();
  });

  it('should build correct base URL', () => {
    const client = new MinioAdminClient(config);
    expect(client.getBaseUrl()).toBe('http://localhost:9000');
  });

  it('should build correct base URL with SSL', () => {
    const client = new MinioAdminClient({ ...config, useSSL: true });
    expect(client.getBaseUrl()).toBe('https://localhost:9000');
  });
});
