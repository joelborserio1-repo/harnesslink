export default {
  routes: [
    {
      method: 'GET',
      path: '/feature-races/calendar',
      handler: 'feature-race.calendar',
      config: { auth: false },
    },
  ],
};
