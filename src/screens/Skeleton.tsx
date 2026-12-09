/** Formato da tabela enquanto os dados chegam. */
export function Skeleton() {
  return (
    <main aria-busy="true" aria-label="Carregando">
      <div className="skeleton line title" />
      <div className="skeleton line" />
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="skeleton block" />
      ))}
    </main>
  );
}
