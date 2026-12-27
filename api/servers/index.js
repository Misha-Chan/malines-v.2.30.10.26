import { methodNotAllowed, sendJson, wrap } from '../_lib/http.js';
import { listPublicServers, runStaleChecks } from '../_lib/servers.js';

export default wrap(async (req, res) => {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  await runStaleChecks();
  const servers = await listPublicServers();
  const stats = {
    published: servers.length,
    online: servers.filter((server) => server.status === 'online').length,
    maintenance: servers.filter((server) => server.status === 'maintenance').length,
    offline: servers.filter((server) => server.status === 'offline').length,
    playersOnline: servers.reduce((sum, server) => sum + (server.health?.playersOnline || 0), 0),
  };
  sendJson(res, 200, {
    ok: true,
    generatedAt: new Date().toISOString(),
    stats,
    servers,
  });
});

export const config = { maxDuration: 15 };
