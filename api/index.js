import { handleApiRequest } from '../lib/supabase-api.js';

export default async function handler(req, res) {
  const url = new URL(req.url || '/', `https://${req.headers['x-forwarded-host'] || req.headers.host || 'localhost'}`);
  const rewritten = url.searchParams.get('__path');
  const pathname = rewritten != null ? `/api/${rewritten.replace(/^\/+/, '')}` : url.pathname;
  if (rewritten != null) {
    url.searchParams.delete('__path');
    const qs = url.searchParams.toString();
    req.url = `${pathname}${qs ? `?${qs}` : ''}`;
  }
  await handleApiRequest(req, res, pathname);
}
