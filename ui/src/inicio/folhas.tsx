// Conteudo de cada folha (painel) da janela principal, saido do App.tsx.
import { Desinstalar } from "../folhas/Desinstalar";
import { Editar } from "../folhas/Editar";
import { Exportar } from "../folhas/Exportar";
import { Instalar } from "../folhas/Instalar";
import { InstalarPacotes } from "../folhas/InstalarPacotes";
import { Limpar } from "../folhas/Limpar";
import { Perfil } from "../folhas/Perfil";
import { Sobre } from "../folhas/Sobre";
import { formatarBytes, type Projeto } from "../lib/projetos";

export type FolhaAberta =
  | { kind: "sobre" }
  | { kind: "perfil" }
  | { kind: "adicionar" }
  | { kind: "instalar" }
  | { kind: "export" }
  | { kind: "install"; files: string[]; fromInbox?: boolean }
  | { kind: "clean"; ids: string[] }
  | { kind: "edit"; id: string }
  | { kind: "uninstall"; id: string };

export const TITULO_FOLHA: Record<FolhaAberta["kind"], string> = {
  sobre: "Sobre a Central",
  perfil: "Seu perfil",
  adicionar: "Adicionar",
  instalar: "Instalar",
  export: "Exportar para compartilhar",
  install: "Instalar ou atualizar pacote",
  clean: "Limpar",
  edit: "Editar app",
  uninstall: "Desinstalar app",
};

type Contexto = {
  projetos: Projeto[] | null | undefined;
  fecharFolha: () => void;
  avisar: (t: string) => void;
  medir: (p: Projeto) => void;
  salvar: (lista: Projeto[]) => void;
  setFolha: (f: FolhaAberta | null) => void;
  setAberto: (id: string | null) => void;
};

/** O conteudo de cada folha (bloco `ii` de folhas do `Yne`). */
export function conteudoDaFolha(f: FolhaAberta, c: Contexto) {
  const { fecharFolha, avisar, medir, salvar, setFolha, setAberto } = c;
  const lista = c.projetos ?? [];
  const doId = "id" in f ? lista.find((p) => p.id === f.id) : undefined;
  switch (f.kind) {
    case "clean":
      return (
        <Limpar
          projects={lista.filter((p) => f.ids.includes(p.id))}
          onClose={fecharFolha}
          onDone={(liberado, apps) => {
            apps.forEach(medir);
            avisar(`${formatarBytes(liberado)} liberados`);
            fecharFolha();
          }}
        />
      );
    case "edit":
      return (
        doId && (
          <Editar
            project={doId}
            onClose={fecharFolha}
            onSave={(novo) => {
              salvar(lista.map((p) => (p.id === novo.id ? novo : p)));
              medir(novo);
              fecharFolha();
            }}
          />
        )
      );
    case "instalar":
    case "adicionar":
      return <Instalar onClose={fecharFolha} onPick={(files) => setFolha({ kind: "install", files })} />;
    case "export":
      return <Exportar projects={lista} onClose={fecharFolha} />;
    case "install":
      return <InstalarPacotes files={f.files} fromInbox={f.fromInbox} onDone={() => avisar("Instalação concluída")} onClose={fecharFolha} />;
    case "uninstall":
      return (
        doId && (
          <Desinstalar
            project={doId}
            others={lista.filter((p) => p.id !== doId.id).map((p) => p.path)}
            onClose={fecharFolha}
            onRemoved={() => {
              salvar(lista.filter((p) => p.id !== doId.id));
              setAberto(null);
            }}
          />
        )
      );
    case "sobre":
      return <Sobre projects={lista} onClose={fecharFolha} />;
    case "perfil":
      return <Perfil apps={lista.length} onClose={fecharFolha} avisar={avisar} />;
  }
}
