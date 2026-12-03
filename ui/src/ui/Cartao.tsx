// Cartao generico (`fC`): elemento escolhido por `as`, variantes e preenchimento por classe.
import type { ElementType, HTMLAttributes, ReactNode } from "react";

interface Props extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  variant?: "default" | "selectable" | string;
  elevated?: boolean;
  padding?: "sm" | "md" | "lg";
  selected?: boolean;
  children?: ReactNode;
  [extra: string]: unknown;
}

export function Cartao({ as: Tag = "div", variant = "default", elevated = true, padding = "md", selected, className, children, ...resto }: Props) {
  const classe = ["card", elevated ? "card-elevated" : "", `card-${variant}`, `card-pad-${padding}`, selected ? "is-selected" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <Tag className={classe} {...resto}>
      {children}
    </Tag>
  );
}
