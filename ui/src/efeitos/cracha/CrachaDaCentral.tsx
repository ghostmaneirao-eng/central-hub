// Cracha da Central ao lado do Sobre (`eee` + `ZQ`/`JQ`/`QQ`): frente com o logo e "Central", verso com
// a imagem do Instagram, fita com "CENTRAL" repetido. Imagens montadas num canvas na primeira vez.
import { useEffect, useState } from "react";
import logo from "../../assets/central.png";
import instagram from "../../assets/instagram.webp";
import { Cracha } from "./Cracha";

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

function frente(img: HTMLImageElement) {
  const { c, x } = tela(640, 900, "#0b0b0d");
  x.drawImage(img, 170, 270, 300, 300);
  x.fillStyle = "#f4f4f6";
  x.font = "600 44px system-ui, sans-serif";
  x.textAlign = "center";
  x.fillText("Central", 320, 650);
  return c.toDataURL("image/png");
}

function verso(img: HTMLImageElement) {
  const { c, x } = tela(640, 900, "#ffffff");
  x.drawImage(img, 120, 140, 1501, 1500, 20, (900 - 600) / 2, 600, 600);
  return c.toDataURL("image/png");
}

function fita(img: HTMLImageElement) {
  const { c, x } = tela(640, 96, "#111114");
  x.fillStyle = "#f4f4f6";
  x.font = "700 30px system-ui, sans-serif";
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
    Promise.all([carregar(logo), carregar(instagram)])
      .then(([l, ig]) => {
        if (vivo) setImgs({ frente: frente(l), verso: verso(ig), faixa: fita(l) });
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
