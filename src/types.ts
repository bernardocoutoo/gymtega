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
export type Data = { meId: string; members: Member[]; seasons: Season[]; checkins: Checkin[] };
