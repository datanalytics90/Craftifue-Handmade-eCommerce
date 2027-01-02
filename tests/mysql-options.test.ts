import { describe, expect, it } from 'vitest';
import { connectionOptions } from '../lib/mysql-options.mjs';

describe('MySQL connection settings', () => {
  const digitalOcean = 'mysql://user:p%40ss@db.example.com:25060/shop?ssl-mode=REQUIRED';

  it('encrypts and checks a remote server, and drops the setting the driver ignores', () => {
    const o = connectionOptions(digitalOcean, '');
    expect(o.uri).toBe('mysql://user:p%40ss@db.example.com:25060/shop');
    expect(o.ssl).toEqual({ rejectUnauthorized: true });
    expect(o.allowPublicKeyRetrieval).toBe(false);
  });

  it('uses the provider certificate when given', () => {
    expect(connectionOptions(digitalOcean, 'PEM').ssl).toEqual({ ca: 'PEM', rejectUnauthorized: true });
  });

  it('leaves a server on this machine as it is', () => {
    const o = connectionOptions('mysql://u:p@127.0.0.1:3306/shop', '');
    expect(o.ssl).toBeUndefined();
    expect(o.allowPublicKeyRetrieval).toBe(true);
  });
});
