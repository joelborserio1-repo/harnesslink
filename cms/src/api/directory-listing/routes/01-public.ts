// Public directory API (same shapes the site used from Rails). Listings are
// never exposed through the generic REST API, because contact details must be
// withheld on free listings.
export default {
  routes: [
    { method: 'GET', path: '/directory', handler: 'public.hub', config: { auth: false } },
    { method: 'GET', path: '/directory/:type', handler: 'public.type', config: { auth: false } },
    { method: 'GET', path: '/directory/:type/:id', handler: 'public.show', config: { auth: false } },
    { method: 'POST', path: '/directory-enquiries/submit', handler: 'public.enquire', config: { auth: false } },
    { method: 'POST', path: '/directory-leads/submit', handler: 'public.lead', config: { auth: false } },
    { method: 'POST', path: '/directory-events/:id/:kind', handler: 'public.event', config: { auth: false } },
    { method: 'GET', path: '/directory-search', handler: 'public.search', config: { auth: false } },
    // A lister's own listings (controllers/owner.ts); each handler checks the reader's token.
    { method: 'GET', path: '/readers/listings', handler: 'owner.mine', config: { auth: false } },
    { method: 'POST', path: '/readers/listings', handler: 'owner.create', config: { auth: false } },
    { method: 'PUT', path: '/readers/listings/:id', handler: 'owner.update', config: { auth: false } },
    { method: 'POST', path: '/readers/listings/:id/photo', handler: 'owner.addPhoto', config: { auth: false } },
    { method: 'DELETE', path: '/readers/listings/:id/photo/:photo', handler: 'owner.removePhoto', config: { auth: false } },
    { method: 'PUT', path: '/readers/listings/:id/leads/:lead', handler: 'owner.markLead', config: { auth: false } },
  ],
};
