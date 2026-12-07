// Golden Hour Cup — the two teams: rosters, formations, kickoff spots and the
// player objects the match steps. Every player has a name and a shirt number,
// so the HUD, the tactics board and the full-time sheet can name them.

import { AWAY, AWAY_ROSTER, HOME, HOME_ROSTER, PITCH } from './config.js';

export function makePlayer(team, spec, index) {
  return {
    id: `${team.key}-${index}`,
    team: team.key,
    name: spec.name,
    number: spec.number,
    role: spec.role,
    skin: spec.skin,
    captain: !!spec.captain,
    speed: spec.speed,
    anchor: spec.anchor,
    x: 0, y: 0, vx: 0, vy: 0,
    face: team.key === 'home' ? 0 : Math.PI, // home faces right, away faces left
    hasBall: false,
    stamina: 100,
    sprinting: false,
    tackleClock: 0, // how long a defender has stayed on the carrier's heels
    dive: 0, // goalkeeper dive: -1 left, +1 right, 0 standing
    diveT: 0,
    home: team.key === 'home',
  };
}

export function makeTeams() {
  const home = HOME_ROSTER.map((spec, i) => makePlayer(HOME, spec, i));
  const away = AWAY_ROSTER.map((spec, i) => makePlayer(AWAY, spec, i));
  return { home, away, all: [...home, ...away] };
}

/** A formation anchor in pitch coordinates, flipped for the away side. */
export function anchorPoint(player) {
  const [fx, fy] = player.anchor;
  const x = player.home ? fx * PITCH.w : (1 - fx) * PITCH.w;
  return { x, y: fy * PITCH.h };
}

/** Line everyone up for a kickoff: `kicking` is 'home' or 'away'. */
export function lineUpKickoff(teams, kicking) {
  for (const p of teams.all) {
    const a = anchorPoint(p);
    // The kicking team's centre-forward starts on the ball; everyone else
    // takes their anchor, a touch behind their own half's line.
    if (p.role === 'FW' && p.team === kicking && p.number === 11) {
      p.x = PITCH.w / 2 + (kicking === 'home' ? -14 : 14);
      p.y = PITCH.h / 2;
    } else if (p.role === 'FW' && p.team === kicking && p.number === 10) {
      p.x = PITCH.w / 2 + (kicking === 'home' ? -14 : 14);
      p.y = PITCH.h / 2 + 26;
    } else {
      p.x = a.x;
      p.y = a.y;
    }
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.dive = 0;
    p.diveT = 0;
    p.face = p.home ? 0 : Math.PI;
  }
  const kicker = teams.all.find((p) => p.team === kicking && (p.number === 11 || p.number === 10));
  return kicker;
}

export function keeperOf(teams, teamKey) {
  return teams.all.find((p) => p.team === teamKey && p.role === 'GK');
}

export function outfielders(teams, teamKey) {
  return teams.all.filter((p) => p.team === teamKey && p.role !== 'GK');
}

/** The outfield player of `teamKey` nearest the ball — the one the human drives. */
export function nearestOutfielder(teams, teamKey, bx, by) {
  let best = null;
  let bestD = Infinity;
  for (const p of outfielders(teams, teamKey)) {
    const dx = p.x - bx;
    const dy = p.y - by;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
