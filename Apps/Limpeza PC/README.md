# Limpeza PC

Manutenção do **Windows 10/11** em quatro ferramentas, escritas em PowerShell e C# (sem Node, sem Python, sem nenhuma dependência): limpeza profunda, visualizador de armazenamento, um mascote que limpa sozinho e o painel de limpeza da Central.

## Para que serve

O Windows acumula gigabytes de lixo: arquivos temporários, caches de navegadores e de jogos, logs, restos de atualizações. Este app mostra **o que ocupa espaço** e **limpa o que é seguro limpar**, sem apagar nada seu: cookies, senhas, histórico e documentos ficam intactos.

## As quatro formas de usar

| Forma | O que é |
|---|---|
| **Painel da Central** (ação *Abrir*) | Limpador nativo com catálogo de itens, tamanho de cada um e limpeza seletiva |
| **Limpeza profunda** (`Limpar.bat`) | Roda no console, pede administrador, tem perguntas e abre o relatório no fim |

## O que a limpeza profunda faz

1. **Processos em segundo plano**: lista os que não têm janela (com uma lista de proteção para o sistema, antivírus e drivers) e só encerra se você aceitar.
2. **Temporários e caches** do Windows: `%TEMP%`, Prefetch, miniaturas, relatórios de erro, logs do sistema e caches de shaders (D3D, NVIDIA, AMD).
3. **Navegadores (só o cache)**: Chrome, Edge, Firefox, Brave e Opera. **Cookies, senhas e histórico ficam.**
4. **Apps**: caches de Discord, Teams, Spotify e Steam.
5. **Windows Update**: limpa o que já foi baixado e a otimização de entrega; opcionalmente remove o `Windows.old` (depois disso **não dá para voltar** ao Windows anterior; por isso só com a sua confirmação).
6. **Lixeira**, **cache DNS** e **memória (RAM)**.

No fim mostra o total liberado por item e a duração. Arquivos em uso ficam, e atalhos de pasta (*junctions*) nunca são seguidos, para não apagar fora do lugar.

## O visualizador de armazenamento

Varre os discos em paralelo (de 4 a 16 threads), classifica em 8 categorias e lista os 300 maiores arquivos acima de 1 MB, com proteções para o que é do sistema. A interface abre no navegador, num servidor local (`127.0.0.1`, porta 8765 ou a próxima livre).


## Como instalar

- **Pela Central**: botão de instalar. 
- **Pela Central**: arraste o `.mrl` do Limpeza PC para a janela da Central.

Não precisa de nenhum requisito: o instalador só copia os arquivos e cria os atalhos.

## Como usar

1. Abra a **Limpeza PC** pelo atalho ou pela Central.
2. Para a limpeza profunda, abra `Limpar.bat` (ele pede administrador), responda às perguntas e leia o relatório.
3. Para ver o que ocupa espaço, abra a aba **Armazenamento** na Central.

## Segurança

- O app **não altera configurações do Windows**. Só apaga arquivos temporários e caches.
- Nada de cookies, senhas, histórico de navegação ou documentos.

## Como remover

*Configurações → Aplicativos → Limpeza PC → Desinstalar*, ou desinstale pela Central. Apaga a pasta, os atalhos e a inicialização automática do Pet. Nada do Windows foi alterado, então nada precisa ser restaurado.

## Arquivos

| Arquivo | Função |
|---|---|
| `Limpar.bat` | Pede administrador, mostra o menu e chama o motor |
| `Limpeza-PC.ps1` | Motor da limpeza profunda |
