import { readFile } from 'node:fs/promises';
import type { Core } from '@strapi/strapi';

// "Security" page (src/admin/Security.tsx): what the protection in front of the
// site has seen. The figures come from migration/edge/security-report.py on the
// server, mounted here read-only; the newsroom has no access to the tools
// themselves. Super Admins only: it lists visitors' addresses.
const FILE = process.env.SECURITY_REPORT || '/app/security/report.json';

export function registerSecurityRoutes(strapi: Core.Strapi) {
  strapi.server.routes({
    type: 'admin',
    prefix: '',
    routes: [
      {
        method: 'GET',
        path: '/hl-security',
        config: { policies: ['admin::isAuthenticatedAdmin'] },
        handler: async (ctx: any) => {
          if (!(ctx.state.user?.roles || []).some((r: any) => r.code === 'strapi-super-admin')) return ctx.forbidden();
          ctx.set('Cache-Control', 'no-store');
          try {
            ctx.body = { report: JSON.parse(await readFile(FILE, 'utf8')) };
          } catch (e: any) {
            strapi.log.warn(`[security] ${e.message}`);
            ctx.body = { report: null };
          }
        },
      },
    ],
  } as any);
}
