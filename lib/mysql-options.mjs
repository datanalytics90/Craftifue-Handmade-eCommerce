// Connection settings shared by the app and the scripts.

/** @param {string} url */
export const onThisMachine = (url) => /^(127\.0\.0\.1|localhost|\[::1\])$/.test(new URL(url).hostname);

/**
 * A server on another machine is always reached over TLS with its certificate checked.
 * MYSQL_CA holds the provider's own certificate (PEM text), if it uses one.
 * "ssl-mode", which providers put in their addresses, is removed: the driver would ignore it and connect unencrypted.
 *
 * @param {string} url
 * @param {string | undefined} [ca]
 */
export function connectionOptions(url, ca = process.env.MYSQL_CA) {
  const address = new URL(url);
  address.searchParams.delete('ssl-mode');
  const local = onThisMachine(url);
  const ssl = ca ? { ca, rejectUnauthorized: true } : !local && !address.searchParams.has('ssl') ? { rejectUnauthorized: true } : undefined;
  return {
    uri: address.toString(),
    charset: 'utf8mb4',
    // MySQL 8 may send its password key unencrypted. Accept that only when the server is this machine.
    allowPublicKeyRetrieval: local,
    ...(ssl && { ssl }),
  };
}
