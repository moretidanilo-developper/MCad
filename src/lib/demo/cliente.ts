/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Imitação mínima do cliente Supabase, em memória, para o modo demonstração.
 * Implementa só o que as telas usam. Não substitui o banco real (sem RLS).
 */
import "server-only";
import { COOKIE_DEMO } from "./modo";
import { criarBanco, ENTIDADE_ID, USUARIOS_EQUIPE, USUARIO_ASSOCIADO, USUARIO_PLATAFORMA, type Banco } from "./dados";
import { PERFIS_PADRAO } from "@/lib/permissoes";

type Linha = Record<string, any>;
const g = globalThis as unknown as { __bancoDemo?: Banco; __seqDemo?: number };
export const banco = (): Banco => (g.__bancoDemo ??= criarBanco());
const novoId = () => crypto.randomUUID();

export type PerfilDemo = keyof typeof USUARIOS_EQUIPE | "associado" | "plataforma";

// Relações usadas nos selects aninhados: nome da tabela -> coluna de ligação
const FK: Record<string, string> = { empresas: "empresa_id", associados: "associado_id", termos_privacidade: "termo_id", perfis_acesso: "perfil_id", entidades: "entidade_id" };

function dividir(sel: string) {
  const partes: string[] = [];
  let nivel = 0, atual = "";
  for (const c of sel) {
    if (c === "(") nivel++;
    if (c === ")") nivel--;
    if (c === "," && nivel === 0) { partes.push(atual.trim()); atual = ""; } else atual += c;
  }
  if (atual.trim()) partes.push(atual.trim());
  return partes;
}

function projetar(linha: Linha, sel: string): Linha {
  const out: Linha = {};
  for (const p of dividir(sel)) {
    const m = p.match(/^(\w+)(?:!\w+)?\((.*)\)$/);
    if (m) {
      const [, tabela, sub] = m;
      const rel = banco()[tabela]?.find((r) => r.id === linha[FK[tabela]]);
      out[tabela] = rel ? projetar(rel, sub) : null;
    } else if (p === "*") Object.assign(out, linha);
    else out[p] = linha[p];
  }
  return out;
}

function faltandoCarteirinha(a: Linha) {
  const vazio = (v: unknown) => v == null || String(v).trim() === "";
  const campos: [string, string][] = [["nome", "Nome completo"], ["data_nascimento", "Data de nascimento"], ["telefone", "Celular"], ["email", "E-mail"],
    ["cep", "CEP"], ["logradouro", "Endereço"], ["numero_endereco", "Número"], ["bairro", "Bairro"], ["cidade", "Cidade"], ["uf", "UF"], ["empresa_id", "Empresa/Órgão"]];
  return campos.filter(([k]) => vazio(a[k])).map(([, r]) => r);
}

const sem = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const comoRegex = (padrao: string) => new RegExp("^" + sem(padrao).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$");

class Consulta implements PromiseLike<any> {
  private filtros: ((l: Linha) => boolean)[] = [];
  private ordem: [string, boolean][] = [];
  private faixa?: [number, number];
  private modo: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private dadosEscrita?: Linha | Linha[];
  private sel = "*";
  private retornar = false;
  private contar = false;
  private soCabecalho = false;
  private unico?: "single" | "maybe";
  private conflito?: string;

  constructor(private tabela: string, private ctx: Contexto) {}

  select(sel = "*", opts?: { count?: string; head?: boolean }) {
    if (this.modo !== "select") this.retornar = true;
    this.sel = sel;
    this.contar = !!opts?.count;
    this.soCabecalho = !!opts?.head;
    return this;
  }
  insert(d: Linha | Linha[]) { this.modo = "insert"; this.dadosEscrita = d; return this; }
  update(d: Linha) { this.modo = "update"; this.dadosEscrita = d; return this; }
  delete() { this.modo = "delete"; return this; }
  upsert(d: Linha, o?: { onConflict?: string }) { this.modo = "upsert"; this.dadosEscrita = d; this.conflito = o?.onConflict; return this; }
  eq(c: string, v: any) { this.filtros.push((l) => String(l[c]) === String(v)); return this; }
  neq(c: string, v: any) { this.filtros.push((l) => String(l[c]) !== String(v)); return this; }
  in(c: string, v: any[]) { const s = new Set(v.map(String)); this.filtros.push((l) => s.has(String(l[c]))); return this; }
  lt(c: string, v: any) { this.filtros.push((l) => l[c] != null && l[c] < v); return this; }
  ilike(c: string, v: string) { const r = comoRegex(v); this.filtros.push((l) => r.test(sem(String(l[c] ?? "")))); return this; }
  is(c: string, v: null) { this.filtros.push((l) => l[c] == v); return this; }
  not(c: string, _op: string, v: null) { this.filtros.push((l) => l[c] != v); return this; }
  order(c: string, o?: { ascending?: boolean }) { this.ordem.push([c, o?.ascending !== false]); return this; }
  range(a: number, b: number) { this.faixa = [a, b]; return this; }
  limit(n: number) { this.faixa = [0, n - 1]; return this; }
  single() { this.unico = "single"; return this; }
  maybeSingle() { this.unico = "maybe"; return this; }

  private executar(): { data: any; error: any; count?: number | null } {
    const tab = (banco()[this.tabela] ??= []);
    const casa = (l: Linha) => this.filtros.every((f) => f(l));

    if (this.modo === "insert" || this.modo === "upsert") {
      const itens = Array.isArray(this.dadosEscrita) ? this.dadosEscrita : [this.dadosEscrita!];
      const gravados: Linha[] = [];
      for (const item of itens) {
        if (this.modo === "upsert" && this.conflito) {
          const cols = this.conflito.split(",");
          const existente = tab.find((l) => cols.every((c) => l[c] === item[c]));
          if (existente) { Object.assign(existente, item); gravados.push(existente); continue; }
        }
        if (this.tabela === "associados") {
          if (tab.some((l) => l.entidade_id === item.entidade_id && l.cpf === item.cpf))
            return { data: null, error: { code: "23505", message: "CPF duplicado" } };
        }
        let nova: Linha;
        try { nova = this.padroes(item); } catch (e) { return { data: null, error: { code: "23505", message: (e as Error).message } }; }
        tab.push(nova);
        gravados.push(nova);
        this.aposEscrever("insert", nova, null);
      }
      return this.resultado(gravados);
    }

    if (this.modo === "delete") {
      const alvo = tab.filter(casa);
      banco()[this.tabela] = tab.filter((l) => !alvo.includes(l));
      return this.resultado(alvo);
    }

    if (this.modo === "update") {
      const alvo = tab.filter(casa);
      if (this.tabela === "membros_equipe" || this.tabela === "perfis_acesso") {
        // Imita a regra do banco: o sindicato não pode ficar sem administrador ativo
        const b = banco();
        const simulado = b.membros_equipe.map((m) => (alvo.includes(m) ? { ...m, ...this.dadosEscrita } : m));
        const perfis = b.perfis_acesso.map((p) => (alvo.includes(p) ? { ...p, ...this.dadosEscrita } : p));
        const temAdmin = simulado.some((m) => m.ativo && perfis.find((p) => p.id === m.perfil_id)?.administrador);
        if (!temAdmin) return { data: null, error: { message: "O sindicato precisa ter pelo menos um administrador ativo" } };
      }
      for (const l of alvo) {
        const antes = { ...l };
        Object.assign(l, this.dadosEscrita, this.tabela === "associados" ? { atualizado_em: new Date().toISOString() } : {});
        this.aposEscrever("update", l, antes);
      }
      return this.resultado(alvo);
    }

    let linhas = tab.filter(casa);
    for (const [c, asc] of [...this.ordem].reverse())
      linhas = [...linhas].sort((a, b) => String(a[c] ?? "").localeCompare(String(b[c] ?? ""), "pt-BR") * (asc ? 1 : -1));
    // !inner: descarta quem não tem a relação
    for (const m of this.sel.matchAll(/(\w+)!inner/g)) linhas = linhas.filter((l) => banco()[m[1]]?.some((r) => r.id === l[FK[m[1]]]));
    const total = linhas.length;
    if (this.faixa) linhas = linhas.slice(this.faixa[0], this.faixa[1] + 1);
    if (this.soCabecalho) return { data: null, error: null, count: total };
    return this.resultado(linhas, this.contar ? total : null);
  }

  private resultado(linhas: Linha[], count: number | null = null) {
    const dados = linhas.map((l) => projetar(l, this.sel));
    if (this.modo !== "select" && !this.retornar) return { data: null, error: null };
    if (this.unico) {
      if (dados.length === 0) return { data: null, error: this.unico === "single" ? { message: "não encontrado" } : null };
      return { data: dados[0], error: null };
    }
    return { data: dados, error: null, count };
  }

  private padroes(item: Linha): Linha {
    const agora = new Date().toISOString();
    const base: Linha = { id: novoId(), criado_em: agora, ...item };
    if (this.tabela === "associados") {
      const tab = banco().associados;
      Object.assign(base, {
        numero: Math.max(0, ...tab.map((a) => a.numero)) + 1, status: item.status ?? "ativo",
        data_filiacao: item.data_filiacao ?? agora.slice(0, 10), carteirinha_token: novoId(), user_id: null,
        foto_path: null, anonimizado_em: null, atualizado_em: agora, isento: item.isento ?? false,
      });
    }
    if (this.tabela === "solicitacoes_titular" || this.tabela === "solicitacoes_alteracao") base.status ??= "pendente";
    if (this.tabela === "mensalidades") base.status ??= "aberta";
    if (this.tabela === "entidades") {
      Object.assign(base, { ativo: true, dia_vencimento: 10, meses_para_inadimplencia: 2, validade_carteirinha_meses: 12, valor_mensalidade_padrao: 0, ...item });
      if (banco().entidades.some((e) => e.cnpj && e.cnpj === item.cnpj)) throw Object.assign(new Error("duplicate key"), { code: "23505" });
      for (const p of PERFIS_PADRAO)
        banco().perfis_acesso.push({ id: novoId(), entidade_id: base.id, nome: p.nome, descricao: p.descricao, administrador: !!p.administrador, permissoes: [...p.permissoes], criado_em: agora });
    }
    if (this.tabela === "termos_privacidade") base.publicado_em = agora;
    return base;
  }

  /** Imita os triggers do banco: histórico de status e auditoria. */
  private aposEscrever(op: "insert" | "update", nova: Linha, antes: Linha | null) {
    const b = banco();
    if (this.tabela === "associados" && (op === "insert" || antes?.status !== nova.status)) {
      b.historico_status.push({
        id: novoId(), associado_id: nova.id, status_anterior: antes?.status ?? null, status_novo: nova.status,
        motivo: this.ctx.motivo ?? (op === "insert" ? "Cadastro inicial" : null), alterado_por: this.ctx.userId(), alterado_em: new Date().toISOString(),
      });
    }
    if (["associados", "mensalidades", "membros_equipe"].includes(this.tabela)) {
      let detalhes: Linha | null = null;
      if (antes) {
        detalhes = {};
        for (const k of Object.keys(nova)) if (k !== "atualizado_em" && JSON.stringify(nova[k]) !== JSON.stringify(antes[k])) detalhes[k] = { de: antes[k], para: nova[k] };
        if (!Object.keys(detalhes).length) return;
      }
      b.auditoria.push({ id: b.auditoria.length + 1, entidade_id: nova.entidade_id, user_id: this.ctx.userId(), acao: op, tabela: this.tabela, registro_id: nova.id, detalhes, ip: null, criado_em: new Date().toISOString() });
    }
  }

  then<A, B>(ok?: ((v: any) => A | PromiseLike<A>) | null, erro?: ((e: any) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.executar()).then(ok, erro);
  }
}

interface Contexto { perfil: () => PerfilDemo | null; userId: () => string | null; motivo?: string; definirPerfil: (p: PerfilDemo | null) => void }

const AVATAR_CORES = ["#1d4ed8", "#047857", "#b45309", "#7c3aed", "#be123c"];
function avatar(nome: string) {
  const ini = nome.split(" ").filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const cor = AVATAR_CORES[nome.length % AVATAR_CORES.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="100%" height="100%" fill="${cor}"/><circle cx="120" cy="125" r="62" fill="#ffffff33"/><rect x="40" y="200" width="160" height="140" rx="70" fill="#ffffff33"/><text x="120" y="142" font-family="Arial" font-size="52" fill="#fff" text-anchor="middle">${ini}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
const fotosEnviadas = new Map<string, string>();

export function criarClienteDemo(cookies: { get: (n: string) => string | undefined; set: (n: string, v: string | null) => void }) {
  const ctx: Contexto = {
    perfil: () => (cookies.get(COOKIE_DEMO) as PerfilDemo) ?? null,
    userId: () => {
      const p = ctx.perfil();
      if (!p) return null;
      return p === "associado" ? USUARIO_ASSOCIADO : p === "plataforma" ? USUARIO_PLATAFORMA : USUARIOS_EQUIPE[p].id;
    },
    definirPerfil: (p) => cookies.set(COOKIE_DEMO, p),
  };
  const b = banco();
  const meuAssociado = () => b.associados.find((a) => a.user_id === ctx.userId());
  const pode = (perm: string) => {
    if (b.superadmins.some((x) => x.user_id === ctx.userId() && x.ativo)) return true;
    const m = b.membros_equipe.find((x) => x.user_id === ctx.userId() && x.ativo);
    const p = m && b.perfis_acesso.find((x) => x.id === m.perfil_id);
    return !!p && (p.administrador || p.permissoes.includes(perm));
  };
  const exigir = (perm: string, msg = "Sem permissão") => { if (!pode(perm)) throw new Error(msg); };

  const rpcs: Record<string, (a: any) => any> = {
    // Demonstração: só o associado de exemplo (João) tem sessão de portal
    entrar_por_nascimento: (a) => {
      const cpf = String(a.p_cpf ?? "").replace(/\D/g, "");
      const x = b.associados.find((y) => y.cpf === cpf && y.data_nascimento === a.p_nascimento && (!a.p_entidade || y.entidade_id === a.p_entidade));
      const ent = x && b.entidades.find((e) => e.id === x.entidade_id);
      if (!x || ent?.portal_acesso !== "nascimento" || x.user_id !== USUARIO_ASSOCIADO) return [{ resultado: "invalido" }];
      return [{ resultado: "ok", associado_id: x.id, user_id: x.user_id, email: x.email, entidade_id: x.entidade_id }];
    },
    portal_acesso_da_entidade: (a) => b.entidades.filter((e) => e.id === a.p_entidade).map((e) => ({ nome: e.nome, sigla: e.sigla, portal_acesso: e.portal_acesso ?? "codigo", logo: e.logo ?? null, cor_primaria: e.cor_primaria })),
    vincular_associado_usuario: () => null,
    registrar_acesso: (a) => { b.auditoria.push({ id: b.auditoria.length + 1, entidade_id: a.p_entidade, user_id: ctx.userId(), acao: a.p_acao, tabela: a.p_tabela, registro_id: a.p_registro, detalhes: a.p_detalhes ?? null, ip: null, criado_em: new Date().toISOString() }); return null; },
    alterar_status: async (a) => {
      exigir("situacao.alterar", "Sem permissão para alterar a situação");
      if (a.p_status === "desfiliado") exigir("situacao.desfiliar", "Seu perfil não tem permissão para desfiliar");
      if (!a.p_motivo?.trim()) throw new Error("Informe o motivo");
      ctx.motivo = a.p_motivo;
      await new Consulta("associados", ctx).update({ status: a.p_status }).eq("id", a.p_associado);
      ctx.motivo = undefined;
      return null;
    },
    atualizar_carteirinha: async (a) => {
      exigir("carteirinha.gerir");
      const as = b.associados.find((x) => x.id === a.p_associado);
      const v = new Date();
      v.setMonth(v.getMonth() + b.entidades[0].validade_carteirinha_meses);
      const patch: Record<string, unknown> = {};
      if (a.p_foto_path) Object.assign(patch, { foto_path: a.p_foto_path, foto_atualizada_em: new Date().toISOString() });
      if (a.p_renovar) Object.assign(patch, { carteirinha_validade: v.toISOString().slice(0, 10), carteirinha_token: novoId() });
      if (as) await new Consulta("associados", ctx).update(patch).eq("id", as.id);
      return null;
    },
    gerar_mensalidades: (a) => {
      exigir("mensalidades.gerar");
      const ent = b.entidades[0];
      const comp = a.p_competencia.slice(0, 8) + "01";
      let n = 0;
      for (const as of b.associados) {
        if (!["ativo", "inadimplente"].includes(as.status) || as.isento) continue;
        if (b.mensalidades.some((m) => m.associado_id === as.id && m.competencia === comp)) continue;
        b.mensalidades.push({ id: novoId(), entidade_id: ENTIDADE_ID, associado_id: as.id, competencia: comp, valor: as.valor_mensalidade ?? ent.valor_mensalidade_padrao, vencimento: comp.slice(0, 8) + String(ent.dia_vencimento).padStart(2, "0"), status: "aberta", pago_em: null, valor_pago: null, forma_pagamento: null, criado_em: new Date().toISOString() });
        n++;
      }
      return n;
    },
    atualizar_inadimplencia: async () => {
      exigir("situacao.alterar");
      const n = b.entidades[0].meses_para_inadimplencia;
      const hoje = new Date().toISOString().slice(0, 10);
      const vencidas = (id: string) => b.mensalidades.filter((m) => m.associado_id === id && m.status === "aberta" && m.vencimento < hoje).length;
      let ina = 0, reg = 0;
      for (const a of b.associados) {
        if (a.status === "ativo" && vencidas(a.id) >= n) { ctx.motivo = `Automático: ${n} ou mais mensalidades vencidas`; await new Consulta("associados", ctx).update({ status: "inadimplente" }).eq("id", a.id); ina++; }
        else if (a.status === "inadimplente" && vencidas(a.id) < n) { ctx.motivo = "Automático: mensalidades regularizadas"; await new Consulta("associados", ctx).update({ status: "ativo" }).eq("id", a.id); reg++; }
      }
      ctx.motivo = undefined;
      return [{ novos_inadimplentes: ina, regularizados: reg }];
    },
    validar_carteirinha: (a) => {
      const as = b.associados.find((x) => x.carteirinha_token === a.p_token);
      if (!as) return [];
      const valida = as.status === "ativo" && (!as.carteirinha_validade || as.carteirinha_validade >= new Date().toISOString().slice(0, 10));
      return [{ nome: as.nome, foto_path: as.foto_path, situacao: valida ? "ATIVO" : "INATIVO", valida_ate: as.carteirinha_validade, entidade: b.entidades[0].sigla, numero: as.numero }];
    },
    vincular_meu_cadastro: () => meuAssociado()?.id ?? null,
    aniversariantes_do_mes: (a) => {
      const ano = new Date().getFullYear();
      return b.associados.filter((x) => x.entidade_id === a.p_entidade && x.data_nascimento && Number(String(x.data_nascimento).slice(5, 7)) === Number(a.p_mes))
        .map((x) => { const e = b.envios_aniversario.find((y) => y.associado_id === x.id && y.ano === ano);
          return { associado_id: x.id, nome: x.nome, dia: Number(String(x.data_nascimento).slice(8, 10)), telefone: x.telefone, status: x.status, envio_status: e?.status ?? null, envio_erro: e?.erro ?? null, envio_em: e?.criado_em ?? null }; })
        .sort((p, q) => p.dia - q.dia || String(p.nome).localeCompare(String(q.nome)));
    },
    salvar_token_aniversario: (a) => { const c = b.config_aniversario.find((x) => x.entidade_id === a.p_entidade); if (c) c.token_secret_id = "demo"; return null; },
    definir_modelo_aniversario: (a) => {
      const c = b.config_aniversario.find((x) => x.entidade_id === a.p_entidade);
      if (c) Object.assign(c, { modelo_nome: a.p_nome ?? c.modelo_nome, modelo_status: a.p_status, modelo_motivo: a.p_motivo, ativo: a.p_status === "aprovado" ? c.ativo : false });
      return null;
    },
    credenciais_aniversario: (a) => b.config_aniversario.filter((x) => x.entidade_id === a.p_entidade).map((c) => ({ ...c, idioma: "pt_BR", token: "demo" })),
    entidades_aniversario_ativo: () => b.config_aniversario.filter((c) => c.ativo && c.modelo_status === "aprovado").map((c) => c.entidade_id),
    aniversariantes_para_enviar: (a) => {
      const h = new Date(); const md = `${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}`;
      return b.associados.filter((x) => x.entidade_id === a.p_entidade && ["ativo", "aposentado"].includes(String(x.status)) && x.telefone
        && String(x.data_nascimento ?? "").slice(5) === md && !b.envios_aniversario.some((e) => e.associado_id === x.id && e.ano === h.getFullYear() && e.status === "enviado"))
        .map((x) => ({ associado_id: x.id, nome: x.nome, telefone: x.telefone }));
    },
    registrar_envio_aniversario: (a) => {
      const ano = new Date().getFullYear();
      b.envios_aniversario = b.envios_aniversario.filter((e) => !(e.associado_id === a.p_associado && e.ano === ano));
      b.envios_aniversario.push({ id: b.envios_aniversario.length + 1, entidade_id: a.p_entidade, associado_id: a.p_associado, ano, status: a.p_status, erro: a.p_erro, criado_em: new Date().toISOString() });
      return null;
    },
    confirmar_meus_dados: async () => { const eu = meuAssociado(); if (eu) eu.dados_confirmados_em = new Date().toISOString(); return null; },
    definir_minha_foto: (a) => { const x = b.associados.find((y) => y.id === a.p_associado); if (x) { x.foto_path = a.p_foto_path; x.foto_atualizada_em = new Date().toISOString(); } return null; },
    requisitos_minha_carteirinha: () => {
      const eu = meuAssociado();
      if (!eu) return [];
      return [{ situacao_ok: ["ativo", "aposentado"].includes(eu.status), faltando: faltandoCarteirinha(eu),
        dados_ok: !!eu.dados_confirmados_em && Date.now() - Date.parse(eu.dados_confirmados_em) < 30 * 864e5,
        foto_ok: !!eu.foto_path && !!eu.foto_atualizada_em && Date.now() - Date.parse(eu.foto_atualizada_em) < 365 * 864e5 }];
    },
    emitir_minha_carteirinha: () => {
      const eu = meuAssociado();
      if (!eu) throw new Error("Cadastro não encontrado");
      const r = rpcs.requisitos_minha_carteirinha({})[0];
      if (!r.situacao_ok || r.faltando.length || !r.dados_ok || !r.foto_ok) throw new Error("Requisitos não atendidos");
      const v = new Date(); v.setMonth(v.getMonth() + Number(b.entidades[0].validade_carteirinha_meses));
      Object.assign(eu, { carteirinha_validade: v.toISOString().slice(0, 10), carteirinha_token: novoId(), carteirinha_emitida_em: new Date().toISOString() });
      return eu.carteirinha_validade;
    },
    requisitos_credencial: (a) => {
      const x = b.associados.find((y) => y.id === a.p_associado);
      if (!x) return [];
      return [{ situacao_ok: ["ativo", "aposentado"].includes(x.status), faltando: faltandoCarteirinha(x),
        foto_ok: !!x.foto_path && !!x.foto_atualizada_em && Date.now() - Date.parse(x.foto_atualizada_em) < 365 * 864e5 }];
    },
    emitir_credencial: (a) => {
      const x = b.associados.find((y) => y.id === a.p_associado);
      if (!x) throw new Error("Associado não encontrado.");
      const r = rpcs.requisitos_credencial(a)[0];
      if (!r.situacao_ok) throw new Error("A situação do associado não permite emitir a credencial.");
      if (r.faltando.length) throw new Error(`Complete o cadastro antes de emitir: ${r.faltando.join(", ")}.`);
      if (!r.foto_ok) throw new Error("Envie uma foto atual do associado antes de emitir.");
      const v = new Date(); v.setMonth(v.getMonth() + Number(b.entidades[0].validade_carteirinha_meses));
      Object.assign(x, { carteirinha_validade: v.toISOString().slice(0, 10), carteirinha_token: novoId(), carteirinha_emitida_em: new Date().toISOString() });
      return x.carteirinha_validade;
    },
    atualizar_meus_dados: async (a) => {
      const eu = meuAssociado();
      if (!eu) throw new Error("Cadastro não encontrado");
      const d = a.p_dados;
      const diretos = ["email", "telefone", "cep", "logradouro", "numero_endereco", "complemento", "bairro", "cidade", "uf"];
      const patch: Linha = Object.fromEntries(diretos.filter((k) => d[k] != null).map((k) => [k, k === "uf" ? String(d[k]).toUpperCase() : d[k]]));
      // Campo vazio pode ser preenchido direto; mudar valor existente vai para a secretaria
      const vazios = ["data_nascimento", "cargo", "data_admissao", "base_territorial"].filter((k) => !eu[k] && d[k]);
      for (const k of vazios) patch[k] = d[k];
      if (!eu.empresa_id && d.empresa_nome) {
        let emp = b.empresas.find((e) => e.entidade_id === eu.entidade_id && String(e.nome).toLowerCase() === String(d.empresa_nome).toLowerCase());
        if (!emp) { emp = { id: novoId(), entidade_id: eu.entidade_id, nome: d.empresa_nome, criado_em: new Date().toISOString() }; b.empresas.push(emp); }
        patch.empresa_id = emp.id;
      }
      const empresaAtual = b.empresas.find((e) => e.id === eu.empresa_id)?.nome;
      patch.dados_confirmados_em = new Date().toISOString();
      await new Consulta("associados", ctx).update(patch).eq("id", eu.id);
      const sens = ["nome", "data_nascimento", "rg", "empresa_nome", "cargo", "matricula", "data_admissao", "base_territorial"]
        .filter((k) => !vazios.includes(k) && !(k === "empresa_nome" && !eu.empresa_id));
      const mud = Object.fromEntries(sens.filter((k) => d[k] && d[k] !== (k === "empresa_nome" ? empresaAtual : eu[k])).map((k) => [k, d[k]]));
      if (Object.keys(mud).length) {
        b.solicitacoes_alteracao.push({ id: novoId(), entidade_id: eu.entidade_id, associado_id: eu.id, campos: mud, status: "pendente", observacao: null, criado_em: new Date().toISOString(), revisado_por: null, revisado_em: null });
        return "pendente";
      }
      return "ok";
    },
    revisar_solicitacao: async (a) => {
      exigir("solicitacoes.aprovar");
      const s = b.solicitacoes_alteracao.find((x) => x.id === a.p_id);
      if (!s) throw new Error("Solicitação não encontrada");
      if (a.p_aprovar) {
        const { empresa_nome, ...resto } = s.campos;
        if (empresa_nome) {
          let emp = b.empresas.find((e) => sem(e.nome) === sem(empresa_nome));
          if (!emp) { emp = { id: novoId(), entidade_id: ENTIDADE_ID, nome: empresa_nome, cnpj: null }; b.empresas.push(emp); }
          resto.empresa_id = emp.id;
        }
        await new Consulta("associados", ctx).update(resto).eq("id", s.associado_id);
      }
      Object.assign(s, { status: a.p_aprovar ? "aprovada" : "rejeitada", observacao: a.p_obs, revisado_por: ctx.userId(), revisado_em: new Date().toISOString() });
      return null;
    },
    atualizar_associados_em_massa: async (a) => {
      exigir("associados.editar");
      let n = 0;
      for (const r of a.p_linhas as Linha[]) {
        const alvo = b.associados.find((x) => x.entidade_id === a.p_entidade && x.cpf === r.cpf && !x.anonimizado_em);
        if (!alvo) continue;
        const patch = Object.fromEntries(Object.entries(r).filter(([k, v]) => k !== "cpf" && k !== "status" && v !== null && v !== ""));
        if (r.status && pode("situacao.alterar") && (r.status !== "desfiliado" || pode("situacao.desfiliar"))) patch.status = r.status;
        ctx.motivo = "Atualização por planilha";
        await new Consulta("associados", ctx).update(patch).eq("id", alvo.id);
        ctx.motivo = undefined;
        n++;
      }
      return n;
    },
    criar_campanha_recadastramento: (a) => {
      exigir("associados.editar");
      const id = novoId();
      const publico: string[] = a.p_publico?.length ? a.p_publico : ["ativo", "inadimplente"];
      b.campanhas_recadastramento.push({ id, entidade_id: a.p_entidade, titulo: a.p_titulo, mensagem: a.p_mensagem || null, prazo: a.p_prazo, publico, criado_por: ctx.userId(), criado_em: new Date().toISOString(), encerrada_em: null });
      for (const as of b.associados.filter((x) => x.entidade_id === a.p_entidade && publico.includes(x.status) && !x.anonimizado_em))
        b.campanha_envios.push({ id: b.campanha_envios.length + 1, campanha_id: id, associado_id: as.id, email: as.email, enviado_em: null, erro: as.email ? null : "Sem e-mail cadastrado", confirmado_em: null });
      return id;
    },
    proximo_lote_campanha: (a) => {
      exigir("associados.editar");
      return b.campanha_envios.filter((e) => e.campanha_id === a.p_campanha && !e.enviado_em && !e.erro && !e.confirmado_em).slice(0, a.p_qtd ?? 50)
        .map((e) => ({ envio_id: e.id, email: e.email, nome: b.associados.find((x) => x.id === e.associado_id)?.nome }));
    },
    registrar_envios_campanha: (a) => {
      exigir("associados.editar");
      for (const r of a.p_resultados as Linha[]) {
        const e = b.campanha_envios.find((x) => x.id === r.id);
        if (e) Object.assign(e, r.ok ? { enviado_em: new Date().toISOString(), erro: null } : { erro: r.erro });
      }
      return null;
    },
    reenviar_erros_campanha: (a) => {
      exigir("associados.editar");
      let n = 0;
      for (const e of b.campanha_envios.filter((x) => x.campanha_id === a.p_campanha && x.erro && !x.confirmado_em)) {
        const as = b.associados.find((x) => x.id === e.associado_id);
        if (as?.email) { Object.assign(e, { erro: null, email: as.email }); n++; }
      }
      return n;
    },
    confirmar_recadastramento: () => {
      const eu = meuAssociado();
      if (!eu) throw new Error("Cadastro não encontrado");
      let n = 0;
      for (const e of b.campanha_envios.filter((x) => x.associado_id === eu.id && !x.confirmado_em))
        if (b.campanhas_recadastramento.find((c) => c.id === e.campanha_id && !c.encerrada_em)) { e.confirmado_em = new Date().toISOString(); n++; }
      return n;
    },
    resumo_campanhas: (a) => b.campanhas_recadastramento.filter((c) => c.entidade_id === a.p_entidade)
      .sort((x, y) => String(y.criado_em).localeCompare(String(x.criado_em)))
      .map((c) => {
        const es = b.campanha_envios.filter((e) => e.campanha_id === c.id);
        return { ...c, total: es.length, enviados: es.filter((e) => e.enviado_em).length, com_erro: es.filter((e) => e.erro).length,
          pendentes_envio: es.filter((e) => !e.enviado_em && !e.erro && !e.confirmado_em).length, confirmados: es.filter((e) => e.confirmado_em).length };
      }),
    plataforma_clientes: () => {
      if (!b.superadmins.some((x) => x.user_id === ctx.userId() && x.ativo)) throw new Error("Sem permissão");
      return b.entidades.map((e) => {
        const as = b.associados.filter((a) => a.entidade_id === e.id);
        const eq = b.membros_equipe.filter((m) => m.entidade_id === e.id && m.ativo);
        const adm = eq.filter((m) => b.perfis_acesso.find((p) => p.id === m.perfil_id)?.administrador).map((m) => `${m.nome} <${m.email}>`);
        return { ...(e as Linha), associados: as.length, associados_ativos: as.filter((a) => a.status === "ativo").length, usuarios: eq.length, administradores: adm.join(", ") || null };
      }).sort((x: Linha, y: Linha) => String(x.nome).localeCompare(String(y.nome), "pt-BR"));
    },
    salvar_senha_email: (a) => {
      exigir("configuracoes.editar");
      const c = b.config_email.find((x) => x.entidade_id === a.p_entidade);
      if (!c) throw new Error("Salve primeiro o servidor de e-mail");
      c.senha_secret_id = novoId();
      return null;
    },
    remover_config_email: (a) => {
      exigir("configuracoes.editar");
      b.config_email = b.config_email.filter((x) => x.entidade_id !== a.p_entidade);
      return null;
    },
    salvar_token_mensageria: (a) => {
      exigir("configuracoes.editar");
      const c = b.config_mensageria.find((x) => x.entidade_id === a.p_entidade);
      if (!c) throw new Error("Salve primeiro o canal e o provedor");
      c.token_secret_id = novoId();
      return null;
    },
    remover_config_mensageria: (a) => {
      exigir("configuracoes.editar");
      b.config_mensageria = b.config_mensageria.filter((x) => x.entidade_id !== a.p_entidade);
      return null;
    },
    credenciais_mensageria: (a) => b.config_mensageria.filter((x) => x.entidade_id === a.p_entidade)
      .map((c) => ({ canal: c.canal, provedor: c.provedor, parametros: c.parametros, token: c.token_secret_id ? "demo" : null })),
    gerar_codigo_telefone: (a) => {
      const as = b.associados.find((x) => x.id === a.p_associado);
      if (!as?.telefone) throw new Error("Cadastre um celular válido antes de confirmar");
      const meus = b.codigos_telefone.filter((c) => c.associado_id === as.id);
      if (meus.some((c) => Date.now() - Date.parse(String(c.criado_em)) < 60_000)) throw new Error("Aguarde um minuto para pedir outro código");
      meus.forEach((c) => { c.usado_em ??= new Date().toISOString(); });
      const codigo = String(Math.floor(Math.random() * 1e6)).padStart(6, "0");
      b.codigos_telefone.push({ associado_id: as.id, telefone: as.telefone, codigo, criado_em: new Date().toISOString(), tentativas: 0, usado_em: null });
      return [{ codigo, telefone: as.telefone }];
    },
    verificar_codigo_telefone: (a) => {
      const eu = meuAssociado();
      if (!eu) throw new Error("Cadastro não encontrado");
      const c = b.codigos_telefone.filter((x) => x.associado_id === eu.id && !x.usado_em && Date.now() - Date.parse(String(x.criado_em)) < 600_000).at(-1);
      if (!c) throw new Error("Código expirado. Peça um novo código");
      if (Number(c.tentativas) >= 5) { c.usado_em = new Date().toISOString(); throw new Error("Muitas tentativas. Peça um novo código"); }
      if (c.codigo !== String(a.p_codigo).trim()) { c.tentativas = Number(c.tentativas) + 1; return false; }
      c.usado_em = new Date().toISOString();
      if (eu.telefone === c.telefone) Object.assign(eu, { telefone_confirmado: c.telefone, telefone_confirmado_em: new Date().toISOString() });
      return true;
    },
    aceitar_termo: (a) => {
      const eu = meuAssociado();
      if (eu && !b.consentimentos.some((c) => c.associado_id === eu.id && c.termo_id === a.p_termo))
        b.consentimentos.push({ id: b.consentimentos.length + 1, associado_id: eu.id, termo_id: a.p_termo, aceito_em: new Date().toISOString(), canal: "portal", ip: null });
      return null;
    },
  };

  return {
    from: (t: string) => new Consulta(t, ctx),
    rpc: async (nome: string, args: any = {}) => {
      try { return { data: await rpcs[nome](args), error: null }; }
      catch (e) { return { data: null, error: { message: (e as Error).message } }; }
    },
    storage: {
      from: () => ({
        createSignedUrl: async (caminho: string) => {
          if (fotosEnviadas.has(caminho)) return { data: { signedUrl: fotosEnviadas.get(caminho) }, error: null };
          if (caminho.startsWith("demo:")) return { data: { signedUrl: avatar(caminho.slice(5)) }, error: null };
          return { data: null, error: { message: "sem foto" } };
        },
        upload: async (caminho: string, arquivo: File) => {
          const b64 = Buffer.from(await arquivo.arrayBuffer()).toString("base64");
          fotosEnviadas.set(caminho, `data:${arquivo.type};base64,${b64}`);
          return { data: { path: caminho }, error: null };
        },
      }),
    },
    auth: {
      getClaims: async () => {
        const sub = ctx.userId();
        if (!sub) return { data: null, error: null };
        const email = ctx.perfil() === "associado" ? meuAssociado()?.email : `${ctx.perfil()}@demo.mcad`;
        return { data: { claims: { sub, aal: "aal2", email } }, error: null };
      },
      signOut: async () => { ctx.definirPerfil(null); return { error: null }; },
      updateUser: async () => ({ data: {}, error: null }),
      verifyOtp: async () => ({ data: {}, error: null }),
      admin: {
        inviteUserByEmail: async (email: string) => ({ data: { user: { id: novoId(), email } }, error: null }),
        listUsers: async () => ({ data: { users: [] }, error: null }),
        createUser: async (o: { email: string }) => ({ data: { user: { id: novoId(), email: o.email } }, error: null }),
        generateLink: async (o: { email: string }) => ({ data: { user: { id: novoId(), email: o.email }, properties: { email_otp: "123456", hashed_token: "demo" } }, error: null }),
      },
    },
  };
}
