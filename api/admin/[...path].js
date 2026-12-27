/**
 * Single admin API entry point.
 *
 * Vercel's Hobby plan limits deployments to 12 serverless functions, and every
 * file directly under api/ counts as one. All admin routes are therefore
 * dispatched from this catch-all function to handlers under api/_lib/.
 */
import { HttpError, wrap } from '../_lib/http.js';
import eventsHandler from '../_lib/handlers/admin/events.js';
import lookupOwnerHandler from '../_lib/handlers/admin/lookup-owner.js';
import verifyRepoHandler from '../_lib/handlers/admin/verify-repo.js';
import serversIndexHandler from '../_lib/handlers/admin/servers-index.js';
import serverIdHandler from '../_lib/handlers/admin/server-id.js';
import serverVerifyHandler from '../_lib/handlers/admin/server-verify.js';
import serverCheckHandler from '../_lib/handlers/admin/server-check.js';
import serverChecksHandler from '../_lib/handlers/admin/server-checks.js';

const COLLECTION_ROUTES = new Map([
  ['verify-repo', verifyRepoHandler],
  ['lookup-owner', lookupOwnerHandler],
  ['events', eventsHandler],
  ['servers', serversIndexHandler],
]);

const SERVER_ACTIONS = new Map([
  ['verify', serverVerifyHandler],
  ['check', serverCheckHandler],
  ['checks', serverChecksHandler],
]);

function decodeSegment(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export default wrap(async (req, res) => {
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  const marker = '/api/admin';
  const markerIndex = pathname.indexOf(marker);
  const subPath = markerIndex >= 0 ? pathname.slice(markerIndex + marker.length) : pathname;
  const segments = subPath.split('/').filter(Boolean).map(decodeSegment);

  let handler = null;

  if (segments.length === 1) {
    handler = COLLECTION_ROUTES.get(segments[0]) || null;
  } else if (segments[0] === 'servers' && segments.length === 2) {
    req.query = { ...(req.query || {}), id: segments[1] };
    handler = serverIdHandler;
  } else if (segments[0] === 'servers' && segments.length === 3) {
    const action = SERVER_ACTIONS.get(segments[2]);
    if (action) {
      req.query = { ...(req.query || {}), id: segments[1] };
      handler = action;
    }
  }

  if (!handler) throw new HttpError(404, 'مسار الإدارة غير موجود');
  await handler(req, res);
});

export const config = { maxDuration: 30 };
