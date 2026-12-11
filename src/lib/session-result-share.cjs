'use strict';
const {tr}=require('./i18n-core.cjs');

/**
 * Explicit, public-only score card text. Never includes individual player
 * names, scorers, meeting points, GPS, access tokens or private team details.
 * A missing/partial official score is not equivalent to a 0-0 result.
 */
function publicSessionResultMessage(game, result, sessionId) {
  if (!game || game.canSharePublicly !== true || game.status !== 'COMPLETED'
      || !result || !Number.isSafeInteger(sessionId) || sessionId <= 0
      || result.sessionId !== sessionId
      || !Number.isSafeInteger(result.roundId) || result.roundId <= 0
      || !Number.isSafeInteger(result.scoreA) || result.scoreA < 0
      || !Number.isSafeInteger(result.scoreB) || result.scoreB < 0) return null;
  const sport = typeof game.sport === 'string' ? game.sport.trim().slice(0, 60) : '';
  const title = sport ? sport + ' · ' : '';
  return tr('Resultado oficial Jynlo\n') + title +
    tr('Equipa A {a} — {b} Equipa B',{a:result.scoreA,b:result.scoreB}) + '\n' +
    'https://jynlosports.com/sessions/' + sessionId;
}

/**
 * Short recap a player sends to the group after the game. Never names players:
 * the link opens the full game for whoever can see it. Plain text (no emoji).
 * Games are not moved to COMPLETED by the server: «over» = start passed, not cancelled, result recorded.
 */
function gameRecapMessage(g, locale, now) {
  if (!g || g.status === 'CANCELLED' || !Number.isSafeInteger(g.id) || g.id <= 0) return null;
  const start = g.gameDate ? Date.parse(g.gameDate) : NaN;
  if (!Number.isFinite(start) || start > (now ?? Date.now())) return null;
  const sc = g.score;
  const okScore = !!sc && Number.isSafeInteger(sc.a) && Number.isSafeInteger(sc.b) && sc.a >= 0 && sc.b >= 0;
  if (!okScore && !g.outcome) return null;
  const clean = v => (typeof v === 'string' ? v : '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80);
  const lines = [];
  const sport = clean(g.sport);
  lines.push(tr('Jogo terminado') + (sport ? ' · ' + sport : ''));
  const place = clean(g.place);
  let when = '';
  try { when = new Intl.DateTimeFormat(locale || 'pt-PT', {weekday:'short', day:'numeric', month:'short'}).format(new Date(start)); } catch { when = ''; }
  if (when || place) lines.push([when, place].filter(Boolean).join(' · '));
  if (okScore) lines.push(tr('Equipa A {a} — {b} Equipa B', {a: sc.a, b: sc.b}));
  else lines.push(tr(g.outcome === 'A' ? 'Ganhou a Equipa A' : g.outcome === 'B' ? 'Ganhou a Equipa B' : 'Empate'));
  const extra = [];
  if (Number.isSafeInteger(g.goals) && g.goals > 0) extra.push(tr('{n} golos', {n: g.goals}));
  if (Number.isSafeInteger(g.participantCount) && g.participantCount > 0) extra.push(tr('{n} jogadores', {n: g.participantCount}));
  if (extra.length) lines.push(extra.join(' · '));
  lines.push(tr('Vê o jogo na Jynlo:') + ' https://jynlosports.com/sessions/' + g.id);
  return lines.join('\n');
}

module.exports = { publicSessionResultMessage, gameRecapMessage };
