import { UPCOMING_MATCHES } from '../data/stadiumData';

const CSS_TEAM_ID = '139866';
const BASE_URL = 'https://www.thesportsdb.com/api/v1/json/123';

function normalizeEvent(ev) {
  const isHome = (ev.strHomeTeam || '').toLowerCase().includes('sfaxien');
  const timeShort = ev.strTime ? ev.strTime.slice(0, 5) : 'TBD';
  return {
    id: ev.idEvent || `${ev.strEvent}-${ev.dateEvent}`,
    competition: ev.strLeague || 'Tunisian Ligue 1',
    home: ev.strHomeTeam || 'CS Sfaxien',
    away: ev.strAwayTeam || 'Opponent',
    date: ev.dateEvent || 'TBD',
    time: timeShort !== 'TBD' ? `${timeShort} UTC` : 'TBD',
    venue: ev.strVenue || 'Stade Taïeb Mhiri',
    homeBadge: ev.strHomeTeamBadge || null,
    awayBadge: ev.strAwayTeamBadge || null,
    isHome,
    tag: isHome ? 'Home • Stade Taïeb Mhiri' : 'Away Match',
    availability: isHome ? 'Live Booking Open' : 'Away Fixture',
    isLiveApi: true,
  };
}

export async function fetchCssMatches() {
  const [nextRes, lastRes] = await Promise.all([
    fetch(`${BASE_URL}/eventsnext.php?id=${CSS_TEAM_ID}`),
    fetch(`${BASE_URL}/eventslast.php?id=${CSS_TEAM_ID}`),
  ]);

  if (!nextRes.ok) {
    throw new Error(`TheSportsDB HTTP ${nextRes.status}`);
  }

  const nextJson = await nextRes.json();
  const lastJson = lastRes.ok ? await lastRes.json() : { results: [] };

  const liveNext = Array.isArray(nextJson?.events)
    ? nextJson.events.map(normalizeEvent)
    : [];

  const lastResults = Array.isArray(lastJson?.results)
    ? lastJson.results.map((r) => ({
        id: r.idEvent,
        event: r.strEvent,
        date: r.dateEvent,
        league: r.strLeague,
        home: r.strHomeTeam,
        away: r.strAwayTeam,
        homeScore: r.intHomeScore,
        awayScore: r.intAwayScore,
      }))
    : [];

  return {
    nextMatches: liveNext.length > 0 ? liveNext : UPCOMING_MATCHES,
    usingFallback: liveNext.length === 0,
    lastResults,
  };
}
