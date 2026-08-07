/**
 * Linx Microvix methods exposed by the Saida Lite API.
 */

export interface LinxMethod {
  name: string;
  windowed: boolean;
  optional?: boolean;
}

export const SAIDA_METHODS: LinxMethod[] = [
  { name: "LinxProdutos", windowed: true },
  { name: "LinxProdutosTabelas", windowed: false },
  { name: "LinxProdutosDepositos", windowed: false },
  { name: "LinxProdutosDetalhes", windowed: true, optional: true },
  { name: "LinxProdutosCodebar", windowed: true, optional: true },
  { name: "LinxProdutosOpcionais", windowed: true, optional: true },
];
