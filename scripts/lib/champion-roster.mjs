// Champions considered for the pool: undisputed world champions and women's world champions.
// A champion enters champions.json only with 100+ standard games in the free sources.
// `names` are exact names after normalising (lowercase, no accents, no dots); `fide` lists the FIDE ids
// that name may carry (a game whose FIDE id is set but not listed is a namesake and is skipped).
export const ROSTER = [
  // Open list (undisputed world champions)
  { id: 'steinitz', name: 'Wilhelm Steinitz', list: 'open', reign: '1886-94', names: ['steinitz, william', 'steinitz, wilhelm', 'steinitz, w'] },
  { id: 'lasker', name: 'Emanuel Lasker', list: 'open', reign: '1894-1921', names: ['lasker, emanuel', 'lasker, em', 'lasker, e'] },
  { id: 'capablanca', name: 'José Raúl Capablanca', list: 'open', reign: '1921-27', names: ['capablanca, jose raul', 'capablanca, j r', 'capablanca, jose r', 'capablanca, j'] },
  { id: 'alekhine', name: 'Alexander Alekhine', list: 'open', reign: '1927-35, 1937-46', names: ['alekhine, alexander', 'alekhine, alexandre', 'alekhine, a'] },
  { id: 'euwe', name: 'Max Euwe', list: 'open', reign: '1935-37', names: ['euwe, max', 'euwe, m', 'euwe, machgielis'] },
  { id: 'kramnik', name: 'Vladimir Kramnik', list: 'open', reign: '2000-07', names: ['kramnik, vladimir'], fide: ['4101588'] },
  { id: 'anand', name: 'Viswanathan Anand', list: 'open', reign: '2007-13', names: ['anand, viswanathan', 'viswanathan anand', 'anand, vishy'], fide: ['5000017'] },
  { id: 'carlsen', name: 'Magnus Carlsen', list: 'open', reign: '2013-23', names: ['carlsen, magnus', 'magnus carlsen', 'gm magnus carlsen'], fide: ['1503014'] },
  { id: 'ding', name: 'Ding Liren', list: 'open', reign: '2023-24', names: ['ding, liren', 'ding liren'], fide: ['8603677'] },
  { id: 'gukesh', name: 'Gukesh Dommaraju', list: 'open', reign: '2024-26', names: ['gukesh d', 'gukesh, d', 'd gukesh', 'gukesh, dommaraju', 'gukesh dommaraju'], fide: ['46616543'] },
  { id: 'sindarov', name: 'Javokhir Sindarov', list: 'open', reign: '2026-', names: ['sindarov, javokhir', 'javokhir sindarov'], fide: ['14205483'] },
  // Women's list
  { id: 'menchik', name: 'Vera Menchik', list: 'women', reign: '1927-44', names: ['menchik, vera frantsevna (stevenson)', 'menchik, vera', 'menchik-stevenson, vera', 'menchik, v', 'menchik'] },
  { id: 'xie-jun', name: 'Xie Jun', list: 'women', reign: '1991-96, 1999-2001', names: ['xie, jun', 'xie jun'] },
  { id: 'polgar-susan', name: 'Susan Polgar', list: 'women', reign: '1996-99', names: ['polgar, susan', 'polgar, zsuzsa', 'susan polgar'] },
  { id: 'zhu-chen', name: 'Zhu Chen', list: 'women', reign: '2001-04', names: ['zhu, chen', 'zhu chen'], fide: ['8600546'] },
  { id: 'stefanova', name: 'Antoaneta Stefanova', list: 'women', reign: '2004-06', names: ['stefanova, antoaneta', 'antoaneta stefanova'], fide: ['2902257'] },
  { id: 'xu-yuhua', name: 'Xu Yuhua', list: 'women', reign: '2006-08', names: ['xu, yuhua', 'xu yuhua'] },
  { id: 'kosteniuk', name: 'Alexandra Kosteniuk', list: 'women', reign: '2008-10', names: ['kosteniuk, alexandra', 'alexandra kosteniuk'], fide: ['4128125'] },
  { id: 'hou-yifan', name: 'Hou Yifan', list: 'women', reign: '2010-12, 2013-15, 2016-17', names: ['hou, yifan', 'hou yifan'], fide: ['8602980'] },
  { id: 'ushenina', name: 'Anna Ushenina', list: 'women', reign: '2012-13', names: ['ushenina, anna', 'anna ushenina'], fide: ['14110911'] },
  { id: 'muzychuk-mariya', name: 'Mariya Muzychuk', list: 'women', reign: '2015-16', names: ['muzychuk, mariya', 'mariya muzychuk'], fide: ['14114550'] },
  { id: 'tan-zhongyi', name: 'Tan Zhongyi', list: 'women', reign: '2017-18', names: ['tan, zhongyi', 'tan zhongyi'], fide: ['8603642'] },
  { id: 'ju-wenjun', name: 'Ju Wenjun', list: 'women', reign: '2018-', names: ['ju, wenjun', 'ju wenjun'], fide: ['8603006'] },
];

export const normName = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();

const index = new Map();
for (const c of ROSTER) for (const n of c.names) index.set(n, c);

/** Champion for a PGN player name and optional FIDE id, or null. */
export function matchChampion(name, fideId) {
  if (!name) return null;
  const c = index.get(normName(name));
  if (!c) return null;
  if (fideId && c.fide && !c.fide.includes(fideId)) return null;
  return c;
}
