import type { Core } from '@strapi/strapi';

const allowedMediaTypes = [
  'image/*',
  'video/*',
  'audio/*',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.*',
  'text/plain',
  'text/csv',
];

const deniedTypes = [
  'image/svg+xml',
  'application/vnd.microsoft.portable-executable',
  'application/x-msdownload',
  'application/x-msdos-program',
  'application/x-executable',
  'application/x-dosexec',
  'application/x-sh',
  'text/x-shellscript',
  'application/x-mach-binary',
];

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Plugin => ({
  // Reader accounts. One-year tokens: the website keeps one in a secure
  // cookie and swaps it for a fresh one each day the reader visits, so
  // regular readers are never asked to sign in again.
  'users-permissions': {
    config: {
      jwtManagement: 'legacy-support',
      jwt: { expiresIn: '365d' },
    },
  },
  // Sign-in emails (password reset) through Brevo's SMTP relay. Without
  // SMTP_HOST, emails are only logged — nothing is sent.
  email: {
    config: {
      provider: 'nodemailer',
      providerOptions: env('SMTP_HOST', '')
        ? {
            host: env('SMTP_HOST'),
            port: env.int('SMTP_PORT', 587),
            auth: { user: env('SMTP_USERNAME'), pass: env('SMTP_PASSWORD') },
          }
        : { jsonTransport: true },
      settings: {
        defaultFrom: env('EMAIL_FROM', 'Harnesslink <no-reply@harnesslink.com>'),
        defaultReplyTo: env('EMAIL_REPLY_TO', 'office@harnesslink.com'),
      },
    },
  },
  // Header/footer menus, edited under Navigation. Items can point at a
  // section, page, writer or story, or at any URL.
  navigation: {
    enabled: true,
    config: {
      contentTypes: ['api::category.category', 'api::page.page', 'api::author.author', 'api::article.article'],
      defaultContentTypes: 'api::category.category',
      contentTypesNameFields: {
        'api::category.category': ['name'],
        'api::page.page': ['title'],
        'api::author.author': ['name'],
        'api::article.article': ['title'],
      },
      pathDefaultFields: {
        'api::category.category': ['slug'],
        'api::page.page': ['path'],
        'api::author.author': ['slug'],
        'api::article.article': ['slug'],
      },
      allowedLevels: 3,
      additionalFields: [
        {
          name: 'flag',
          label: 'Flag',
          description: 'Shows a country flag beside the item (au, nz, us, ca, eu, gb, se, fr).',
          type: 'select',
          multi: false,
          enabled: true,
          options: ['au', 'nz', 'us', 'ca', 'eu', 'gb', 'se', 'fr'],
        },
        {
          name: 'feature',
          label: 'Feature race',
          description: 'Lists this race page under Racing → Feature Races in the site menu.',
          type: 'boolean',
          enabled: true,
        },
      ],
    },
  },
  // Embeds (YouTube, Vimeo, X, Instagram, Facebook …) pasted as a link.
  oembed: { enabled: true },
  // Reader comments on stories. New comments wait for an editor's approval.
  comments: {
    enabled: true,
    config: {
      enabledCollections: ['api::article.article'],
      approvalFlow: ['api::article.article'],
      entryLabel: { '*': ['title', 'name'] },
      blockedAuthorProps: ['email'],
      badWords: true,
    },
  },
  // Scheduled publish and unpublish dates on stories and pages.
  publisher: { enabled: true },
  // Site search. Headline, standfirst, byline, section and date only — the
  // story text stays out of the index to keep it small.
  meilisearch: {
    enabled: env('MEILI_HOST', '') !== '',
    config: {
      host: env('MEILI_HOST', ''),
      apiKey: env('MEILI_MASTER_KEY', ''),
      article: {
        indexName: 'articles',
        entriesQuery: {
          limit: 1000,
          status: 'published',
          fields: ['title', 'slug', 'subtitle', 'excerpt', 'publishDate', 'publishedAt', 'insiderOnly'],
          populate: {
            authors: { fields: ['name', 'slug'] },
            primaryCategory: { fields: ['name', 'slug'] },
            featuredImage: { fields: ['url', 'formats'] },
            legacyImage: true,
          },
        },
        // "Insider only" stories stay out of search (switching it on removes them).
        filterEntry({ entry }: { entry: Record<string, any> }) {
          return entry.insiderOnly !== true;
        },
        transformEntry({ entry }: { entry: Record<string, any> }) {
          const img = entry.featuredImage;
          // id, documentId and publishedAt are what the plugin keys and syncs on.
          return {
            id: entry.id,
            documentId: entry.documentId,
            publishedAt: entry.publishedAt,
            title: entry.title,
            slug: entry.slug,
            subtitle: entry.subtitle || '',
            excerpt: entry.excerpt || '',
            authors: (entry.authors || []).map((a: { name: string }) => a.name),
            authorSlugs: (entry.authors || []).map((a: { slug: string }) => a.slug),
            category: entry.primaryCategory?.name || '',
            categorySlug: entry.primaryCategory?.slug || '',
            image: img?.formats?.small?.url || img?.url || entry.legacyImage?.url || '',
            publishDate: entry.publishDate,
            publishTs: entry.publishDate ? Math.floor(new Date(entry.publishDate).getTime() / 1000) : 0,
          };
        },
        settings: {
          searchableAttributes: ['title', 'subtitle', 'authors', 'excerpt', 'category'],
          filterableAttributes: ['categorySlug', 'authors', 'publishTs'],
          sortableAttributes: ['publishTs'],
          rankingRules: ['words', 'typo', 'proximity', 'attribute', 'sort', 'exactness', 'publishTs:desc'],
        },
      },
    },
  },
  // Strapi Cloud's "Deploy now" panel — we host our own.
  'strapi-cloud': { enabled: false },
  // Media: Cloudflare R2 (S3-compatible, free downloads) once R2_BUCKET is
  // set; until then uploads stay on the server's disk (public/uploads).
  upload: {
    config: {
      ...(env('R2_BUCKET', '')
        ? {
            provider: 'aws-s3',
            providerOptions: {
              baseUrl: env('R2_PUBLIC_URL'), // e.g. https://media.harnesslink.com
              rootPath: 'strapi',
              s3Options: {
                region: 'auto',
                endpoint: `https://${env('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
                credentials: {
                  accessKeyId: env('R2_ACCESS_KEY_ID'),
                  secretAccessKey: env('R2_SECRET_ACCESS_KEY'),
                },
                params: { Bucket: env('R2_BUCKET') },
              },
            },
            actionOptions: { upload: {}, uploadStream: {}, delete: {} },
          }
        : {}),
      security: {
        allowedTypes: allowedMediaTypes,
        deniedTypes,
      },
    },
  },
});

export default config;
