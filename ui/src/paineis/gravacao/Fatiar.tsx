// "Fatiar a gravacao" (`lne`): o OBS corta o arquivo em partes sem parar de gravar (por tempo, por
// marca do relogio ou por tamanho), esperando uma pausa na fala.
import { useEffect, useState, type KeyboardEvent } from "react";
import { Botao } from "../../ui/Botao";
import { relogio } from "./bot";

export interface EstadoFatiar {
  ativo: boolean;
  rodando?: boolean;
  partes?: number;
  proximoEmMs: number | null;
  aguardandoSilencio?: boolean;
  cadaMinutos: number;
  esperarSilencioSeg: number;
  porTamanhoGB: number;
  modo: "gravacao" | "relogio";
  cortarExtras: boolean;
  gravando?: boolean;
  pausada?: boolean;
}

const INTERVALOS = [10, 15, 30, 60];
const sairNoEnter = (e: KeyboardEvent<HTMLInputElement>) => e.key === "Enter" && e.currentTarget.blur();

export function Fatiar({ f, post, agir }: { f: EstadoFatiar; post: (c: string, b: unknown) => Promise<unknown>; agir: (fn: () => Promise<unknown>) => Promise<void> }) {
  // Os campos numericos so salvam ao sair do campo; acompanham o bot quando ele muda.
  const [minutos, setMinutos] = useState(String(f.cadaMinutos));
  const [silencio, setSilencio] = useState(String(f.esperarSilencioSeg));
  const [gb, setGb] = useState(String(f.porTamanhoGB));
  useEffect(() => setMinutos(String(f.cadaMinutos)), [f.cadaMinutos]);
  useEffect(() => setSilencio(String(f.esperarSilencioSeg)), [f.esperarSilencioSeg]);
  useEffect(() => setGb(String(f.porTamanhoGB)), [f.porTamanhoGB]);

  const salvar = (b: Partial<EstadoFatiar>) => agir(() => post("/api/fatiar", b));
  const m = Number(minutos);
  const videosPorHora = m >= 1 ? Math.ceil(60 / m) : 0;
  const situacao = f.ativo
    ? f.rodando
      ? `parte ${f.partes}${f.proximoEmMs !== null ? ` · próximo corte em ${relogio(f.proximoEmMs)}${f.aguardandoSilencio ? " (esperando uma pausa)" : ""}` : ""}`
      : "ligado"
    : "desligado";

  return (
    <div className="box fat">
      <div className="box-head">
        <h3>
          Fatiar a gravação <span className={`chip${f.ativo ? " ok" : ""}`}>{situacao}</span>
        </h3>
      </div>
      <label className={`grav-opt${f.ativo ? " on" : ""}`}>
        <input type="checkbox" checked={f.ativo} onChange={(e) => void salvar({ ativo: e.target.checked })} />
        <span>Cortar a gravação em partes, sem parar de gravar</span>
      </label>
      <div className="row" style={{ marginTop: 12, flexWrap: "wrap" }} role="group" aria-label="Intervalo dos cortes">
        {INTERVALOS.map((n) => (
          <Botao key={n} size="sm" variant={f.cadaMinutos === n ? "primary" : "secondary"} onClick={() => void salvar({ cadaMinutos: n })}>
            {n === 60 ? "1 hora" : `${n} min`}
          </Botao>
        ))}
        <label className="grav-lim">
          A cada
          <input
            type="number"
            min={1}
            max={1440}
            step={1}
            inputMode="numeric"
            value={minutos}
            aria-label="Minutos entre os cortes"
            onChange={(e) => setMinutos(e.target.value)}
            onBlur={() => Number(minutos) !== f.cadaMinutos && salvar({ cadaMinutos: Number(minutos) })}
            onKeyDown={sairNoEnter}
          />{" "}
          minutos
        </label>
      </div>
      {videosPorHora > 0 && (
        <p className="grav-hint">
          Uma gravação de 1 hora vira <b>{videosPorHora} vídeo(s)</b> de {m} min{60 % m ? " (o último pode ser menor)" : ""}.
        </p>
      )}
      <div className="grav-choices" role="radiogroup" aria-label="Como contar o tempo">
        <label className={`grav-opt${f.modo === "gravacao" ? " on" : ""}`}>
          <input type="radio" name="fat-modo" checked={f.modo === "gravacao"} onChange={() => void salvar({ modo: "gravacao" })} />
          <span>Contando a gravação (pausa não conta)</span>
        </label>
        <label className={`grav-opt${f.modo === "relogio" ? " on" : ""}`}>
          <input type="radio" name="fat-modo" checked={f.modo === "relogio"} onChange={() => void salvar({ modo: "relogio" })} />
          <span>Nas marcas do relógio (:00, :15, :30…)</span>
        </label>
      </div>
      <div className="row" style={{ flexWrap: "wrap" }}>
        <label className="grav-lim">
          Esperar uma pausa na fala por até
          <input
            type="number"
            min={0}
            max={300}
            step={1}
            inputMode="numeric"
            value={silencio}
            aria-label="Segundos esperando uma pausa na fala"
            onChange={(e) => setSilencio(e.target.value)}
            onBlur={() => Number(silencio) !== f.esperarSilencioSeg && salvar({ esperarSilencioSeg: Number(silencio) })}
            onKeyDown={sairNoEnter}
          />{" "}
          s <small className="muted">(0 = corta na hora)</small>
        </label>
        <label className="grav-lim">
          Também cortar a cada
          <input
            type="number"
            min={0}
            max={500}
            step={0.5}
            inputMode="decimal"
            value={gb}
            aria-label="Tamanho em GB para cortar"
            onChange={(e) => setGb(e.target.value)}
            onBlur={() => Number(gb) !== f.porTamanhoGB && salvar({ porTamanhoGB: Number(gb) })}
            onKeyDown={sairNoEnter}
          />{" "}
          GB <small className="muted">(0 = não)</small>
        </label>
      </div>
      <label className={`grav-opt${f.cortarExtras ? " on" : ""}`} style={{ marginTop: 8 }}>
        <input type="checkbox" checked={f.cortarExtras} onChange={(e) => void salvar({ cortarExtras: e.target.checked })} />
        <span>Dividir também o áudio das vozes extras por parte</span>
      </label>
      <div className="row" style={{ marginTop: 12 }}>
        <Botao variant="secondary" disabled={!f.gravando || !!f.pausada} onClick={() => void agir(() => post("/api/fatiar/agora", {}))} title="Corta agora e começa a próxima parte">
          Cortar agora
        </Botao>
        {!f.gravando && <small className="muted">Só durante uma gravação.</small>}
      </div>
      <p className="muted grav-hint">
        O OBS fecha o arquivo e abre outro no mesmo instante, sem perder nenhum quadro. Precisa do OBS 30.2 ou mais novo e do formato de gravação MKV ou MP4 híbrido. Ao terminar, o app confere cada parte e
        entrega os áudios das vozes extras numa pasta “Parte N” para cada vídeo.
      </p>
    </div>
  );
}
