// The Contact Us page (web/src/app/contact-us).
export default {
  routes: [{ method: 'POST', path: '/contact/submit', handler: 'contact.submit', config: { auth: false } }],
};
