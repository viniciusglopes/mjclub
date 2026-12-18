/**
 * Planos do app para o CLIENTE FINAL.
 *
 * Ainda não há decisão sobre cobrar do cliente. Enquanto a lista estiver vazia,
 * nada aparece no site. Para ligar, basta preencher, por exemplo:
 *
 *   { nome: "Individual", precoCents: 990, periodo: "mês", itens: ["…"], destaque: true }
 *
 * e a seção "Planos para usar o app" entra sozinha em `/#planos`.
 */
export type PlanoApp = {
  nome: string;
  precoCents: number;
  periodo: "mês" | "ano";
  itens: string[];
  destaque?: boolean;
};

export const PLANOS_APP: PlanoApp[] = [];

/** MJClub para a barbearia: por pessoa da equipe com login. */
export const PRECO_POR_USUARIO = 29.9;

/**
 * O painel da equipe (vendas, clientes, produtos) é a fase 2. Se o site for
 * publicado sem ela, troque para `false`: a página deixa de prometer essas
 * funções e de mostrar a tela do painel.
 */
export const PAINEL_NO_AR: boolean = false;
