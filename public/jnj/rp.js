// 상대 순위(relative placement) 결과를 댄서 한 명의 말로 풀기 위한 계산. 화면과 테스트가 같이 쓴다.
export const majority = m => Math.floor(m / 2) + 1;
export const sum = a => a.reduce((x, y) => x + y, 0);

// a가 b보다 앞선 이유: 확정 범위(작을수록) → 과반 크기(클수록) → 순위 합(작을수록) → 그 밖(수석 심사·범위 넓히기)
export function why(a, b) {
  if (a.topN !== b.topN) return a.topN < b.topN ? "window" : "other";
  if (a.k !== b.k) return a.k > b.k ? "majority" : "other";
  return sum(a.marks) < sum(b.marks) ? "sum" : "other";
}

export function analyze(round, row) {
  const rows = round.rows, i = rows.indexOf(row), maj = majority(row.m);
  const order = row.marks.map((mark, j) => ({ mark, judge: round.judges[j], coi: row.coi.includes(j) })).sort((x, y) => x.mark - y.mark);
  const bySum = rows.map(r => sum(r.marks)).sort((x, y) => x - y);
  const prev = rows[i - 1], next = rows[i + 1];
  return {
    n: rows.length, maj, order, total: sum(row.marks),
    sumRank: bySum.indexOf(sum(row.marks)) + 1, // 순위 합으로만 줄 세웠다면 몇 등인지
    inCut: round.cut ? row.marks.filter(x => x <= round.cut).length : null,
    firsts: row.marks.filter(x => x === 1).length,
    prev: prev && { row: prev, why: why(prev, row) },
    next: next && { row: next, why: why(row, next) },
  };
}

export const rolesOf = ev => [...new Set(ev.rounds.map(r => r.role))];
export const journey = (ev, role, bib) =>
  ev.rounds.filter(r => r.role === role).map(round => ({ round, row: round.rows.find(x => x.bib === bib) })).filter(x => x.row);

// 최종 순위: 더 늦은 라운드까지 간 사람이 앞, 같은 라운드면 그 라운드 등수
export function standings(ev, role) {
  const rounds = ev.rounds.filter(r => r.role === role), seen = new Set(), out = [];
  for (const round of [...rounds].reverse())
    for (const row of round.rows) if (!seen.has(row.bib)) { seen.add(row.bib); out.push({ row, round, place: out.length + 1 }); }
  return out;
}

// 두 라운드 이상 심사한 사람 가운데, 매번 최종 등수보다 높게(또는 낮게) 본 심사위원
export function leanings(steps) {
  const by = {};
  for (const { round, row } of steps) round.judges.forEach((j, idx) => (by[j] ??= []).push(row.marks[idx] - row.rank));
  const pick = sign => Object.entries(by).filter(([, d]) => d.length > 1 && d.every(x => x * sign > 0))
    .map(([judge, d]) => ({ judge, avg: sum(d) / d.length })).sort((a, b) => sign * (b.avg - a.avg));
  return { higher: pick(-1), lower: pick(1) };
}

// 한글 검색: 한글과 로마자 이름을 같은 열쇠로 바꿔 견준다. 열쇠는 둘이다.
// skeleton = 자음만(슬릭 ↔ Sleek, 권 ↔ Kweon), sound = 모음까지(대우 ↔ Daewoo). 표기가 갈리는 k/g, r/l, t/d는 뭉갠다.
const INI = ["g", "g", "n", "d", "d", "l", "m", "b", "b", "s", "s", "", "j", "j", "j", "g", "d", "b", "h"];
const MID = ["a", "e", "ya", "ye", "o", "e", "yo", "ye", "o", "wa", "we", "we", "yo", "u", "wo", "we", "wi", "yu", "u", "i", "i"];
const FIN = ["", "g", "g", "g", "n", "n", "n", "d", "l", "l", "l", "l", "l", "l", "l", "l", "m", "b", "b", "d", "d", "ng", "d", "d", "g", "d", "b", ""];
const hangul = (s, mid) => s.replace(/[가-힣]/g, c => { const n = c.charCodeAt(0) - 0xac00; return INI[Math.floor(n / 588)] + (mid ? MID[Math.floor(n / 28) % 21] : "") + FIN[n % 28]; });
// 로마자 규칙은 로마자 토막에만 건다. 한글에서 나온 "eu"(대우 → d-e-u)를 ㅡ로 다시 읽으면 안 된다.
const latin = (s, f) => s.toLowerCase().replace(/[^가-힣]+/g, t => f(t.normalize("NFD").replace(/tion/g, "sion").replace(/r(?![aeiouy])/g, "").replace(/c(?=[eiy])/g, "s").replace(/ch/g, "j").replace(/[sptk]h/g, m => m[0])
  .replace(/[kcq]/g, "g").replace(/t/g, "d").replace(/[pfv]/g, "b").replace(/r/g, "l").replace(/z/g, "j").replace(/x/g, "gs")));
export const skeleton = s => hangul(latin(s, t => t), false).replace(/[^bdghjlmns]/g, "").replace(/(.)\1+/g, "$1");
// uo: ㅓ를 u로 적는 이름(Jung, Hyun)을 위해 u를 o로 읽은 열쇠도 만든다.
export const sound = (s, uo) => hangul(latin(s, t => { const k = t.replace(/eo|ou/g, "o").replace(/eu|w?oo|wu/g, "u").replace(/ae/g, "e").replace(/ee/g, "i"); return uo ? k.replace(/u/g, "o") : k; }), true)
  .replace(/[^abdeghijlmnosuwy]/g, "").replace(/(.)\1+/g, "$1");
const subseq = (a, b) => { let i = 0; for (const c of b) if (c === a[i]) i++; return i === a.length; };
export function matches(query, row) {
  const plain = s => s.toLowerCase().replace(/\s+/g, ""), q = plain(query);
  if (!q || plain(`${row.name} ${row.country} #${row.bib}`).includes(q)) return true;
  if (!/[가-힣]/.test(q)) return false;
  if (["한국", "대한민국"].includes(q) && row.country.startsWith("Korea")) return true;
  const words = row.name.split(/\s+/), both = f => [words.map(f).join(""), [...words].reverse().map(f).join("")]; // 이름 성, 성 이름 둘 다
  const v = sound(q);
  if (v.length > 1 && [...both(w => sound(w)), ...both(w => sound(w, true))].some(n => n.includes(v))) return true;
  const k = skeleton(q), parts = words.map(skeleton), joined = both(skeleton);
  const loose = n => k.length > 2 && n[0] === k[0] && n.length - k.length <= 1 && subseq(k, n);
  if (k.length === 2) return parts.includes(k); // 자음 두 개(그레이 → gl)는 이름 한 토막과 통째로 같을 때만
  return k.length > 2 && (joined.some(n => n.includes(k)) || [...parts, ...joined].some(loose));
}
