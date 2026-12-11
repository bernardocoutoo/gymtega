import type { CheckinSummary, Member, Season } from './types.ts';

export const WEEKLY_CAP = 5;
export const VOTING_MS = 48 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Data de hoje (AAAA-MM-DD) no horário de Brasília. */
export function today(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now);
}

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY_MS;

/** Número da semana, de segunda a domingo (01/01/1970 foi quinta). */
export const weekOf = (day: string) => Math.floor((dayNumber(day) + 3) / 7);

export const votingOpen = (c: Pick<CheckinSummary, 'createdAt'>, now = Date.now()) => now < Date.parse(c.createdAt) + VOTING_MS;

/** Anula quando mais da metade dos outros participantes deu dislike. */
export function annulment(createdAt: string, dislikes: number, members: Member[]) {
  const limit = Date.parse(createdAt) + VOTING_MS;
  const others = members.filter((m) => Date.parse(m.createdAt) <= limit).length - 1;
  const needed = Math.floor(others / 2) + 1;
  return { needed, annulled: others > 0 && dislikes >= needed };
}

/** Um check-in neste dia ainda soma ponto, ou os 5 da semana já foram? */
export function earnsPoint(checkins: CheckinSummary[], userId: string, seasonId: number, day: string): boolean {
  const others = checkins.filter(
    (c) => c.userId === userId && c.seasonId === seasonId && !c.annulled && c.day !== day && weekOf(c.day) === weekOf(day),
  );
  return new Set(others.map((c) => c.day)).size < WEEKLY_CAP;
}

export type Row = {
  member: Member;
  points: number;
  annulled: number;
  streak: number;
  reachedAt: number;
};

function score(member: Member, checkins: CheckinSummary[]): Row {
  const mine = checkins.filter((c) => c.userId === member.id);
  const valid = mine.filter((c) => !c.annulled).sort((a, b) => a.day.localeCompare(b.day));

  const perWeek = new Map<number, number>();
  let points = 0;
  let reachedAt = 0;
  let streak = 0;
  let run = 0;
  let previous = NaN;

  for (const c of valid) {
    const day = dayNumber(c.day);
    if (day === previous) continue;
    run = day === previous + 1 ? run + 1 : 1;
    streak = Math.max(streak, run);
    previous = day;

    const week = weekOf(c.day);
    const counted = perWeek.get(week) ?? 0;
    if (counted < WEEKLY_CAP) {
      perWeek.set(week, counted + 1);
      points += 1;
      reachedAt = Math.max(reachedAt, Date.parse(c.createdAt));
    }
  }

  return { member, points, annulled: mine.length - mine.filter((c) => !c.annulled).length, streak, reachedAt };
}

/** Pontos, depois: menos anulados, maior sequência, quem chegou primeiro. */
export function ranking(members: Member[], checkins: CheckinSummary[], season: Season): Row[] {
  const inSeason = checkins.filter((c) => c.seasonId === season.id);
  return members
    .filter((m) => !season.closedAt || Date.parse(m.createdAt) <= Date.parse(season.closedAt))
    .map((m) => score(m, inSeason))
    .sort(
      (a, b) =>
        b.points - a.points ||
        a.annulled - b.annulled ||
        b.streak - a.streak ||
        a.reachedAt - b.reachedAt ||
        a.member.name.localeCompare(b.member.name, 'pt-BR'),
    );
}

/** O resultado só é definitivo 48 h depois do encerramento. */
export const isFinal = (season: Season, now = Date.now()) =>
  season.closedAt !== null && now >= Date.parse(season.closedAt) + VOTING_MS;
