import type { IncomingMessage, ServerResponse } from 'http';
import { createApiApp } from '../server';

let cachedAppPromise: ReturnType<typeof createApiApp> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!cachedAppPromise) {
    cachedAppPromise = createApiApp();
  }
  const app = await cachedAppPromise;
  app(req, res);
}
