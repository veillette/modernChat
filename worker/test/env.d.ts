// The test env (`import { env } from 'cloudflare:workers'`) has the Worker's bindings.
import type { Env as WorkerEnv } from '../src/index';

declare global {
  namespace Cloudflare {
    interface Env extends WorkerEnv {}
  }
}
