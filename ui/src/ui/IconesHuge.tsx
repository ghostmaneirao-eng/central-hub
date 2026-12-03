// Icones no formato do Hugeicons (`ya` + arrays como `Pee`, `Qf`, `Iee`), copiados do bundle. So os
// que a interface usa; o instalador (E3C) acrescenta os dele aqui.
import type { SVGProps } from "react";

type Forma = [tag: "path" | "circle", attrs: Record<string, string>][];

const traco = (d: string): [tag: "path", attrs: Record<string, string>] => ["path", { d }];

export const HUGE = {
  /** Seta para a direita (`Pee`). */
  seta: [traco("M18.5 12L4.99997 12"), traco("M13 18C13 18 19 13.5811 19 12C19 10.4188 13 6 13 6")],
  /** Check (`Qf`). */
  check: [traco("M5 14L8.5 17.5L19 6.5")],
  /** Brilhinho (`Vee`). */
  brilho: [
    traco("M15 2L15.5387 4.39157C15.9957 6.42015 17.5798 8.00431 19.6084 8.46127L22 9L19.6084 9.53873C17.5798 9.99569 15.9957 11.5798 15.5387 13.6084L15 16L14.4613 13.6084C14.0043 11.5798 12.4202 9.99569 10.3916 9.53873L8 9L10.3916 8.46127C12.4201 8.00431 14.0043 6.42015 14.4613 4.39158L15 2Z"),
    traco("M7 12L7.38481 13.7083C7.71121 15.1572 8.84275 16.2888 10.2917 16.6152L12 17L10.2917 17.3848C8.84275 17.7112 7.71121 18.8427 7.38481 20.2917L7 22L6.61519 20.2917C6.28879 18.8427 5.15725 17.7112 3.70827 17.3848L2 17L3.70827 16.6152C5.15725 16.2888 6.28879 15.1573 6.61519 13.7083L7 12Z"),
  ],
  /** Lixeira (`Iee`). */
  lixo: [
    traco("M18.8516 16.3743L19.5 6H4.5L5.14839 16.3743C5.315 19.0401 5.39831 20.373 6.26426 21.1865C7.13021 22 8.46571 22 11.1367 22H12.8633C15.5343 22 16.8698 22 17.7357 21.1865C18.6017 20.373 18.685 19.0401 18.8516 16.3743Z"),
    traco("M16 6H21M16 6L15.3778 4.34082C15.0007 3.33524 14.8122 2.83245 14.4402 2.50292C14.3213 2.39765 14.1904 2.3069 14.0501 2.2326C13.6109 2 13.074 2 12 2C10.926 2 10.3891 2 9.9499 2.2326C9.8096 2.3069 9.67865 2.39765 9.55982 2.50292C9.18783 2.83245 8.99928 3.33524 8.62219 4.34082L8 6M16 6H8M3 6H8"),
    traco("M9.5 11V17M14.5 11V17"),
  ],
} satisfies Record<string, Forma>;

export function IconeHuge({ icon, size = 24, strokeWidth = 1.5, ...p }: { icon: Forma; size?: number | string; strokeWidth?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...p}>
      {icon.map(([Tag, a], i) => (
        <Tag key={i} {...a} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}
