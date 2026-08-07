import { z } from "zod";

/**
 * Schema of the `LinxProdutos` row (54 columns of the Linx Microvix B2C WebService).
 *
 * Linx returns EVERYTHING as strings in JSON. Numerics arrive as strings
 * with a decimal comma in some fields. We keep `string` in the base schema;
 * conversions happen in the product mappers (Phase 2).
 */
export const linxProdutoSchema = z
  .object({
    portal: z.string(),
    cod_produto: z.string(),
    cod_barra: z.string().optional().default(""),
    nome: z.string(),
    ncm: z.string().optional().default(""),
    cest: z.string().optional().default(""),
    referencia: z.string().optional().default(""),
    cod_auxiliar: z.string().optional().default(""),
    unidade: z.string().optional().default(""),
    desc_cor: z.string().optional().default(""),
    desc_tamanho: z.string().optional().default(""),
    desc_setor: z.string().optional().default(""),
    desc_linha: z.string().optional().default(""),
    desc_marca: z.string().optional().default(""),
    desc_colecao: z.string().optional().default(""),
    dt_update: z.string().optional().default(""),
    cod_fornecedor: z.string().optional().default(""),
    desativado: z.string().optional().default("N"),
    desc_espessura: z.string().optional().default(""),
    id_espessura: z.string().optional().default(""),
    desc_classificacao: z.string().optional().default(""),
    id_classificacao: z.string().optional().default(""),
    origem_mercadoria: z.string().optional().default(""),
    peso_liquido: z.string().optional().default(""),
    peso_bruto: z.string().optional().default(""),
    id_cor: z.string().optional().default(""),
    id_tamanho: z.string().optional().default(""),
    id_setor: z.string().optional().default(""),
    id_linha: z.string().optional().default(""),
    id_marca: z.string().optional().default(""),
    id_colecao: z.string().optional().default(""),
    dt_inclusao: z.string().optional().default(""),
    timestamp: z.string().optional().default("0"),
    fator_conversao: z.string().optional().default(""),
    codigo_integracao_ws: z.string().optional().default(""),
    codigo_integracao_reshop: z.string().optional().default(""),
    id_produtos_opticos_tipo: z.string().optional().default(""),
    id_sped_tipo_item: z.string().optional().default(""),
    componente: z.string().optional().default(""),
    altura_para_frete: z.string().optional().default(""),
    largura_para_frete: z.string().optional().default(""),
    comprimento_para_frete: z.string().optional().default(""),
    loja_virtual: z.string().optional().default(""),
    codigoproduto_io: z.string().optional().default(""),
    cod_comprador: z.string().optional().default(""),
    codigo_integracao_oms: z.string().optional().default(""),
    obrigatorio_identificacao_cliente: z.string().optional().default(""),
    descricao_basica: z.string().optional().default(""),
    curva: z.string().optional().default(""),
    tributa_fcp: z.string().optional().default(""),
    observacao: z.string().optional().default(""),
    codigo_adicional_reshop: z.string().optional().default(""),
    brinde: z.string().optional().default(""),
    exige_controle: z.string().optional().default(""),
  })
  .passthrough();

export type LinxProduto = z.infer<typeof linxProdutoSchema>;

// `LinxProdutosTabelas`: known shape (8 fields). Extras via passthrough.
export const linxProdutoTabelaSchema = z
  .object({
    portal: z.string().optional(),
    cnpj_emp: z.string().optional(),
    id_tabela: z.string(),
    nome_tabela: z.string().optional().default(""),
    ativa: z.string().optional().default("S"),
    timestamp: z.string().optional(),
    tipo_tabela: z.string().optional().default(""),
    codigo_integracao_ws: z.string().optional().default(""),
  })
  .passthrough();
export type LinxProdutoTabela = z.infer<typeof linxProdutoTabelaSchema>;

// `LinxProdutosDepositos`: 7 fields of the Lite key.
export const linxProdutoDepositoSchema = z
  .object({
    portal: z.string().optional(),
    cod_deposito: z.string(),
    nome_deposito: z.string().optional().default(""),
    disponivel: z.string().optional().default("True"),
    disponivel_transferencia: z.string().optional().default("True"),
    timestamp: z.string().optional(),
    outlet: z.string().optional().default("False"),
  })
  .passthrough();
export type LinxProdutoDeposito = z.infer<typeof linxProdutoDepositoSchema>;
