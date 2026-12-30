// The search add-on runs around every save and publish, and swallows whatever
// went wrong inside: a story we refused to publish ("Post must have an author…")
// came back as "Document not found or already published" (30 Dec 2026). This lets
// the real reason through. A fault in search itself still never stops a save.
type Next = () => Promise<unknown>;
type Middleware = (ctx: unknown, next: Next) => Promise<unknown>;

export const lettingErrorsThrough = (middleware: Middleware): Middleware => async (ctx, next) => {
  let failed: { error: unknown } | null = null;
  const result = await middleware(ctx, async () => {
    try {
      return await next();
    } catch (error) {
      failed = { error };
      throw error;
    }
  });
  if (failed) throw (failed as { error: unknown }).error;
  return result;
};

export default (plugin: any) => {
  const register = plugin.register;
  plugin.register = async (args: any) => {
    const documents = args.strapi.documents;
    const use = documents.use;
    documents.use = (middleware: Middleware) => use(lettingErrorsThrough(middleware));
    try {
      return await register(args);
    } finally {
      documents.use = use;
    }
  };
  return plugin;
};
