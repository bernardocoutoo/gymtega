import type { Member } from './types.ts';

export function Avatar({ member }: { member: Member }) {
  return member.avatarUrl ? (
    <img className="avatar" src={member.avatarUrl} alt="" />
  ) : (
    <span className="avatar">{member.name.slice(0, 1).toUpperCase()}</span>
  );
}

export const message = (e: unknown) => (e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.');

export const shortDate = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
