// Folha Perfil: editar nome, @, presenca, foto, banner, cor, moldura, recado e (Avancado) redes sociais.
import { useState } from "react";
import { apagarPerfil, lerPerfil, perfilVazio, PRESENCAS, salvarPerfil, validarUsuario, type Perfil as TPerfil } from "../lib/perfil";
import { EscolherCor, EscolherImagem, EscolherMoldura } from "../perfil/Campos";
import { CartaoPerfil } from "../perfil/CartaoPerfil";
import { Botao } from "../ui/Botao";

type Aba = "basico" | "aparencia" | "avancado";

export function Perfil({ apps, onClose, avisar }: { apps: number; onClose: () => void; avisar: (t: string) => void }) {
  const [p, setP] = useState<TPerfil>(() => lerPerfil() ?? perfilVazio());
  const [aba, setAba] = useState<Aba>("basico");
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const muda = (parte: Partial<TPerfil>) => setP((a) => ({ ...a, ...parte }));
  const erroUsuario = validarUsuario(p.usuario);
  const podeSalvar = p.nome.trim().length >= 2 && !erroUsuario;

  const salvar = () => {
    if (!podeSalvar) return;
    if (!salvarPerfil({ ...p, nome: p.nome.trim(), recado: p.recado.trim() })) return avisar("As imagens não couberam. Use arquivos menores.");
    avisar("Perfil salvo");
    onClose();
  };

  return (
    <div className="pf-folha">
      <div className="pf-folha-previa">
        <CartaoPerfil perfil={p} apps={apps} compacto />
      </div>
      <div className="pf-folha-form">
        <div className="pf-abas" role="tablist">
          {(
            [
              ["basico", "Básico"],
              ["aparencia", "Aparência"],
              ["avancado", "Avançado"],
            ] as const
          ).map(([id, r]) => (
            <button key={id} role="tab" aria-selected={aba === id} className={aba === id ? "on" : ""} onClick={() => setAba(id)}>
              {r}
            </button>
          ))}
        </div>

        {aba === "basico" && (
          <div className="pf-campos">
            <label className="pf-rot">
              Nome
              <input className="pf-input" value={p.nome} maxLength={32} onChange={(e) => muda({ nome: e.target.value })} />
            </label>
            <label className="pf-rot">
              Nome de usuário
              <span className="pf-arroba">
                <span>@</span>
                <input className="pf-input" value={p.usuario} maxLength={20} onChange={(e) => muda({ usuario: e.target.value.toLowerCase().replace(/\s/g, "") })} />
              </span>
              {erroUsuario && <span className="pf-erro small">{erroUsuario}</span>}
            </label>
            <label className="pf-rot">
              Recado
              <input className="pf-input" value={p.recado} maxLength={80} placeholder="ex.: jogando à noite" onChange={(e) => muda({ recado: e.target.value })} />
            </label>
            <div className="pf-rot">
              Status
              <div className="pf-pilulas">
                {PRESENCAS.map((s) => (
                  <button key={s.id} type="button" className={p.presenca === s.id ? "on" : ""} onClick={() => muda({ presenca: s.id })}>
                    <i className={`pf-pres-dot pf-pres-${s.id}`} />
                    {s.rotulo}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {aba === "aparencia" && (
          <div className="pf-campos">
            <div className="pf-rot">
              Foto
              <EscolherImagem valor={p.foto} onChange={(foto) => muda({ foto })} largura={256} altura={256} formato="redondo" />
            </div>
            <div className="pf-rot">
              Banner
              <EscolherImagem valor={p.banner} onChange={(banner) => muda({ banner })} largura={960} altura={320} formato="banner" />
            </div>
            <div className="pf-rot">
              Cor de destaque
              <EscolherCor valor={p.cor} onChange={(cor) => muda({ cor })} />
            </div>
            <div className="pf-rot">
              Moldura
              <EscolherMoldura perfil={p} onChange={(moldura) => muda({ moldura })} />
            </div>
          </div>
        )}

        {aba === "avancado" && (
          <div className="pf-campos">
            <p className="muted small">Opcional. Os links aparecem no seu cartão; nada é conectado ou enviado às redes.</p>
            {(["instagram", "facebook", "tiktok"] as const).map((r) => (
              <label key={r} className="pf-rot">
                {{ instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" }[r]}
                <input className="pf-input" value={p.redes[r]} placeholder="@usuario ou link" onChange={(e) => muda({ redes: { ...p.redes, [r]: e.target.value } })} />
              </label>
            ))}
            <div className="pf-perigo">
              {confirmarApagar ? (
                <>
                  <span className="small">Apagar o perfil deste PC? Na próxima abertura a Central pede um novo.</span>
                  <Botao
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      apagarPerfil();
                      onClose();
                    }}
                  >
                    Sim, apagar
                  </Botao>
                  <Botao variant="ghost" size="sm" onClick={() => setConfirmarApagar(false)}>
                    Cancelar
                  </Botao>
                </>
              ) : (
                <Botao variant="ghost" size="sm" className="pf-link-perigo" onClick={() => setConfirmarApagar(true)}>
                  Apagar perfil
                </Botao>
              )}
            </div>
          </div>
        )}

        <div className="pf-acoes">
          <Botao variant="ghost" onClick={onClose}>
            Cancelar
          </Botao>
          <Botao variant="primary" disabled={!podeSalvar} onClick={salvar}>
            Salvar
          </Botao>
        </div>
      </div>
    </div>
  );
}
