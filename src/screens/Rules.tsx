const rules = [
  ['Pontos', 'Cada dia treinado vale 1 ponto. No máximo 1 por dia e 5 por semana, de segunda a domingo.'],
  ['Treino', 'Qualquer atividade, sem duração mínima.'],
  ['Check-in', 'Foto obrigatória, tirada na hora ou escolhida da galeria. Só vale para o próprio dia, no horário de Brasília.'],
  ['Contestação', 'O check-in cai se mais da metade dos outros participantes chamar o VAR 📺 em até 48 horas. PAGO 💪🏽 confirma o treino. Quem não vota não conta. Os nomes de quem votou aparecem.'],
  ['Refazer', 'Check-in anulado pode ser refeito no mesmo dia.'],
  ['6º e 7º dia', 'Não somam ponto, mas contam na sequência e substituem um dia anulado na mesma semana.'],
  ['Temporada', 'Fica aberta até a admin encerrar. As votações em andamento ainda têm 48 horas.'],
  ['Prêmio', 'O último colocado paga a parte do primeiro no churrasco.'],
];

export function Rules() {
  return (
    <>
      <h1>Regras</h1>
      {rules.map(([title, text]) => (
        <section key={title}>
          <h2>{title}</h2>
          <p>{text}</p>
        </section>
      ))}
      <section>
        <h2>Desempate, nesta ordem</h2>
        <ol>
          <li>Menos check-ins anulados</li>
          <li>Maior sequência de dias seguidos</li>
          <li>Quem chegou primeiro àquela pontuação</li>
        </ol>
      </section>
    </>
  );
}
