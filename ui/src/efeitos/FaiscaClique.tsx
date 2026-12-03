// Faiscas no clique (inspirado no "Click Spark" da React Bits). O motor fica em miraMotor.ts.
import { useEffect } from "react";
import { montarFaisca, type OpcoesFaisca } from "./miraMotor";

export function FaiscaClique(props: OpcoesFaisca) {
  const chave = JSON.stringify(props);
  useEffect(() => montarFaisca(JSON.parse(chave) as OpcoesFaisca), [chave]);
  return null;
}
