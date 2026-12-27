// Socket.IO treats a URL path as a namespace. Keep "/" and route the transport instead.
export function socketEndpoint(serverUrl: string) {
  const url = new URL(serverUrl);
  if (!['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol)) {
    throw new Error('SERVER_URL must use HTTP(S) or WS(S).');
  }

  const prefix = url.pathname.replace(/\/+$/, '');
  return { origin: url.origin, path: `${prefix}/socket.io` };
}
