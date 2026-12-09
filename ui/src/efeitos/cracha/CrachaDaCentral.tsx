// Cracha da Central ao lado do Sobre (`eee` + `ZQ`/`JQ`/`QQ`). 2026-12-08, pedido do usuario: frente como um
// cracha de verdade (foto, nome e profissao, logo da Central no pe); verso com o QR do Instagram inteiro
// (com o @). Fita com "CENTRAL" repetido. Imagens montadas num canvas na primeira vez.
// Ao publicar no GitHub, ferramentas/publicar.py troca a foto pelo logo e o nome pelo @ (nada pessoal no repo).
import { useEffect, useState } from "react";
import logo from "../../assets/central.png";
import foto from "../../assets/central.png";
import instagram from "../../assets/instagram.webp";
import { Cracha } from "./Cracha";

const NOME = "@mais_um_murilo";
const PROFISSAO = "Criador da Central";
const FONTE = '"Roboto Flex Variable", system-ui, sans-serif';

const carregar = (src: string) =>
  new Promise<HTMLImageElement>((ok, erro) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = erro;
    i.src = src;
  });

const tela = (w: number, h: number, fundo: string) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  x.fillStyle = fundo;
  x.fillRect(0, 0, w, h);
  return { c, x };
};

/** Desenha a imagem cobrindo o retangulo (como object-fit: cover), puxando o recorte para cima (rosto). */
function cobrir(x: CanvasRenderingContext2D, img: HTMLImageElement, dx: number, dy: number, dw: number, dh: number, alturaFoco = 0.18) {
  const escala = Math.max(dw / img.width, dh / img.height);
  const sw = dw / escala;
  const sh = dh / escala;
  const sx = (img.width - sw) / 2;
  const sy = Math.min(img.height - sh, Math.max(0, (img.height - sh) * alturaFoco));
  x.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

/** Texto que encolhe ate caber na largura. */
function textoQueCabe(x: CanvasRenderingContext2D, texto: string, cx: number, y: number, peso: number, tamanho: number, max: number) {
  let t = tamanho;
  do {
    x.font = `${peso} ${t}px ${FONTE}`;
    t -= 2;
  } while (x.measureText(texto).width > max && t > 14);
  x.fillText(texto, cx, y);
}

function frente(fotoImg: HTMLImageElement, logoImg: HTMLImageElement) {
  const { c, x } = tela(640, 900, "#0b0b0d");
  // foto com cantos arredondados (o topo fica livre para o furo do clipe)
  x.save();
  x.beginPath();
  x.roundRect(48, 120, 544, 500, 32);
  x.clip();
  cobrir(x, fotoImg, 48, 120, 544, 500);
  x.restore();
  x.strokeStyle = "rgba(255,255,255,0.08)";
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(48, 120, 544, 500, 32);
  x.stroke();

  x.textAlign = "center";
  x.fillStyle = "#f4f4f6";
  textoQueCabe(x, NOME, 320, 700, 700, 54, 560);
  x.fillStyle = "#a1a1aa";
  textoQueCabe(x, PROFISSAO, 320, 752, 500, 28, 560);

  // pe do cracha: logo + CENTRAL
  x.fillStyle = "rgba(255,255,255,0.08)";
  x.fillRect(48, 800, 544, 2);
  x.drawImage(logoImg, 232, 826, 40, 40);
  x.fillStyle = "#f4f4f6";
  x.textAlign = "left";
  x.font = `700 26px ${FONTE}`;
  x.fillText("CENTRAL", 284, 856);
  return c.toDataURL("image/png");
}

function verso(qr: HTMLImageElement) {
  const { c, x } = tela(640, 900, "#ffffff");
  // QR inteiro (com o @ embaixo), centralizado
  const largura = 500;
  const altura = (qr.height / qr.width) * largura;
  const topo = 70;
  x.drawImage(qr, (640 - largura) / 2, topo, largura, altura);
  x.fillStyle = "#18181b";
  x.textAlign = "center";
  x.font = `600 28px ${FONTE}`;
  x.fillText("Me siga no Instagram", 320, Math.min(860, topo + altura + 60));
  return c.toDataURL("image/png");
}

function fita(img: HTMLImageElement) {
  const { c, x } = tela(640, 96, "#111114");
  x.fillStyle = "#f4f4f6";
  x.font = `700 30px ${FONTE}`;
  x.textBaseline = "middle";
  for (let i = 0; i < 2; i++) {
    const dx = i * 320;
    x.drawImage(img, dx + 28, 24, 48, 48);
    x.fillText("CENTRAL", dx + 90, 50);
  }
  return c.toDataURL("image/png");
}

export function CrachaDaCentral() {
  const [imgs, setImgs] = useState<{ frente: string; verso: string; faixa: string } | null>(null);
  useEffect(() => {
    let vivo = true;
    // a fonte precisa estar carregada antes de desenhar no canvas
    const fonte = document.fonts?.load(`700 54px ${FONTE}`).catch(() => undefined) ?? Promise.resolve();
    Promise.all([carregar(logo), carregar(instagram), carregar(foto), fonte])
      .then(([l, ig, f]) => {
        if (vivo) setImgs({ frente: frente(f, l), verso: verso(ig), faixa: fita(l) });
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);
  if (!imgs) return null;
  return (
    <Cracha
      frontImage={imgs.frente}
      backImage={imgs.verso}
      strapImage={imgs.faixa}
      imageFit="cover"
      global
      anchor="right"
      cardColor="#ffffff"
      finish="glossy"
      metal="silver"
      size={0.6}
      strapLength={0.5}
    />
  );
}
