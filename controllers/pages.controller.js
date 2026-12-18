const eventsService = require('../services/events.service');

async function showHome(req, res) {
  const { items: upcomingEvents, total } = await eventsService.listEvents(
    { sort: 'startsAt', order: 'asc', limit: 3 },
    { defaultLimit: 3 }
  );

  res.render('home', {
    title: 'Home',
    activeNav: 'home',
    totalEvents: total,
    upcomingEvents,
  });
}

function showAbout(req, res) {
  res.render('about', {
    title: 'About',
    activeNav: 'about',
  });
}

module.exports = {
  showHome,
  showAbout,
};
