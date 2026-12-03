# Limpeza PC

Manutenção do **Windows 10/11** dentro da Central: mostra **o que ocupa espaço** e **limpa o que é seguro limpar**, sem apagar nada seu (cookies, senhas, histórico e documentos ficam). É um painel nativo: não precisa de Node, Python nem de outra dependência.

## O que tem

| Aba | O que é |
|---|---|
| **Limpeza** | Catálogo de itens, tamanho de cada um e limpeza seletiva |
| **Análise do disco** | Pastas e programas que mais ocupam espaço |

## O que dá para limpar

- **Windows**: temporários, miniaturas, relatórios de erro, despejos de memória, logs, cache do Office e da internet, Prefetch e cache de shaders.
- **Navegadores (só o cache)**: Chrome, Edge, Firefox, Brave e Opera.
- **Apps**: caches de Discord, Teams, Spotify e Steam (os jogos ficam).
- **Atualizações**: downloads já instalados do Windows Update e otimização de entrega.
- **Lixeira** (só se você marcar; não dá para recuperar depois).

Arquivos em uso ficam, e atalhos de pasta (*junctions*) nunca são seguidos, para não apagar fora do lugar. Alguns itens precisam de permissão de administrador.

## Como usar

Instale pela Central e abra o **Limpeza PC**. Marque os itens e limpe.

## Como remover

Desinstale pela Central. Nada do Windows foi alterado, então nada precisa ser restaurado.

## 1.7.0

A limpeza profunda por console (`Limpar.bat` e `Limpeza-PC.ps1`) foi aposentada. O painel não faz o que só ela fazia: encerrar processos em segundo plano, remover o `Windows.old`, limpar o cache DNS e esvaziar a memória RAM.