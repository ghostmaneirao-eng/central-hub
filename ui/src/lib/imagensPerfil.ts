// Fotos do perfil fora do localStorage (1.13.16): o localStorage tem teto de ~5 MB e um GIF de 2 MB em base64
// ja come metade. As imagens ficam no IndexedDB (sem teto pratico, gravado em disco pelo WebView2, mesma origem
// para todas as janelas: a barra do topo tambem le). No localStorage fica so a referencia "idb:foto" / "idb:banner".
const BANCO = "central";
const LOJA = "imagens-perfil";
export const REF = "idb:";
export type ChaveImagem = "foto" | "banner";

/** Copia em memoria (o perfil e lido de forma sincrona pelo React). */
export const memoria: Partial<Record<ChaveImagem, string | null>> = {};

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

async function operar<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((ok, erro) => {
      const r = f(db.transaction(LOJA, modo).objectStore(LOJA));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
    });
  } finally {
    db.close();
  }
}

export async function carregarImagens(): Promise<void> {
  for (const k of ["foto", "banner"] as const) {
    try {
      memoria[k] = ((await operar("readonly", (s) => s.get(k))) as string | undefined) ?? null;
    } catch {
      memoria[k] = null;
    }
  }
}

export async function gravarImagem(k: ChaveImagem, dados: string | null): Promise<void> {
  memoria[k] = dados;
  await operar<unknown>("readwrite", (s) => (dados ? s.put(dados, k) : s.delete(k)) as IDBRequest<unknown>);
}

export async function apagarImagens(): Promise<void> {
  memoria.foto = memoria.banner = null;
  await operar("readwrite", (s) => s.clear()).catch(() => {});
}

/** Valor que vai para o localStorage: a imagem vira so a referencia. */
export const paraReferencia = (k: ChaveImagem, v: string | null) => (v ? REF + k : null);

/** Valor para a tela: referencia -> imagem da memoria (null enquanto nao carregou). */
export const daReferencia = (v: string | null) => (v && v.startsWith(REF) ? (memoria[v.slice(REF.length) as ChaveImagem] ?? null) : v);
