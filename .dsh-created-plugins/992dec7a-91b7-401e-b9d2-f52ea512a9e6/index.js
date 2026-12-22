/** Host half: expose only the fixed read-only catalog and indexed images. */
import { ENDPOINT, createResource } from './catalog.js'

export const inject = ['webServer']

export function apply(ctx) {
  const resource = createResource()
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix', path: ENDPOINT, resource, auth: 'required',
  }))
}
