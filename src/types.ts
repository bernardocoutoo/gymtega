export type Member = { id: string; name: string; avatarUrl: string | null; isAdmin: boolean; createdAt: string };
export type Season = { id: number; number: number; startsOn: string; closedAt: string | null };
export type Checkin = {
  id: number;
  seasonId: number;
  userId: string;
  day: string;
  createdAt: string;
  activity: string;
  caption: string;
  photoPath: string;
  annulled: boolean;
  needed: number;
  likes: string[];
  dislikes: string[];
};
/**
 * members: só quem já foi aprovado (createdAt = quando entrou no grupo).
 * pending: quem pediu para entrar; só a admin recebe essa lista.
 * waiting: eu mesmo ainda estou esperando aprovação.
 */
export type Data = {
  meId: string;
  waiting: boolean;
  members: Member[];
  pending: Member[];
  seasons: Season[];
  checkins: Checkin[];
};
