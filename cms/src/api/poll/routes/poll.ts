// Reader polls (the Poll section of a story). Votes are kept in hl_poll_votes,
// counted per story and choice, so editing or republishing the story never
// touches them.
export default {
  routes: [
    { method: 'GET', path: '/polls/:documentId', handler: 'poll.results', config: { auth: false } },
    { method: 'POST', path: '/polls/:documentId/vote', handler: 'poll.vote', config: { auth: false } },
  ],
};
