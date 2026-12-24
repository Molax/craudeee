# Novidades

## 1.38.1 · 24 de dezembro de 2026

- **Conectores por botão.** Ligue o Claude ao Notion, ao Sentry, ao HubSpot e a outros serviços sem digitar comando: adicionar, entrar pelo navegador e desligar, no botão **Conectores** do painel.
- **Kit ServiceNow.** Instala o plugin oficial e a ferramenta da ServiceNow e abre o login da sua instância, passo a passo.
- **Divida o painel do seu jeito.** Arraste a alça entre as contas e as conversas: cada parte rola sozinha. Dois cliques voltam ao automático.
- **Contas em uma linha cada.** O painel ocupa bem menos altura. O e-mail e os botões Trocar e Tirar ficam no lápis.

## 1.37.1 · 24 de dezembro de 2026

- **As abas não têm mais emojis.** O ícone da aba mostra o que a conversa está fazendo: um anel gira enquanto o Claude trabalha, um triângulo amarelo diz que ele espera você, uma bolinha verde diz que terminou.
- O ícone da aba não some mais no tema escuro depois de uma atualização.

## 1.37.0 · 24 de dezembro de 2026

- **As conversas agora ficam juntas por projeto.** Cada pasta tem o seu título, com a quantidade de conversas, uma seta para recolher e um **+** que abre outra conversa ali mesmo.
- **Cada conversa mostra de qual conta é**, sempre, em uma etiqueta colorida ao lado da barra.

## 1.36.1 · 24 de dezembro de 2026

- **O limite do Codex no painel ficou certo.** Ele podia ficar horas parado, porque o CRAUDE não percebia as chamadas do próprio Claude ao Codex. Agora atualiza uns 2 minutos depois de cada uso.
- Conversas que já estavam abertas também passam a usar o Codex para procurar no código.

## 1.36.0 · 24 de dezembro de 2026

- **O Codex agora também procura no código.** Quem assina o ChatGPT quase nunca gasta o limite do Codex, e ele se perde toda semana. Agora, quando o Claude precisa procurar em muitos arquivos, passa a busca para o Codex: mesma qualidade e mesmo tempo nos nossos testes, sem gastar o limite do Claude. Um aviso conta isso antes, e o botão **Tirar** desliga.
- A linha do Codex no painel diz para que ele serve: código e imagem.

## 1.35.4 · 24 de dezembro de 2026

- **Bem mais leve na memória.** O CRAUDE guardava sem precisar o texto inteiro de cada conversa aberta. Uma conversa longa que ocupava 120 MB agora ocupa 6, e abre mais rápido.

## 1.35.3 · 23 de dezembro de 2026

- **Token diet de verdade.** No plano Max, o Claude Code carrega 32 mil tokens antes do seu primeiro oi e relê tudo a cada passo. Com o CRAUDE, a conversa começa com 12 mil: o que você não pediu fica na gaveta. Em uma tarde de trabalho medida, saiu 36% mais barato.
- Precisa do que está na gaveta (publicar página no claude.ai, `/loop`, vários agentes)? É só pedir. Aparece o botão **Pegar e continuar**, e a conversa segue de onde estava, com tudo.
- O Claude Code não gasta mais com sugestões e resumos que só apareciam no terminal escondido, nem com os dos ajudantes.
- **`/code-review`:** o que a revisão achou aparece na conversa como uma lista fácil de ler, com o arquivo, a linha e quando o problema acontece.
- **Adicionar assinatura:** fechar o VS Code no meio da instalação não faz o instalador rodar de novo sozinho.
- Feito para o VS Code, agora provado também no Windsurf, no VSCodium e no Antigravity: acha o Codex instalado por eles, e as mensagens dizem o nome do programa em que você está.
- No Cursor, procurar um arquivo na conversa ficou rápido.

## 1.35.2 · 23 de dezembro de 2026

- **Adicionar assinatura** agora aceita também o Codex e o Antigravity. Se faltar instalar, o CRAUDE roda o instalador oficial, depois que você confirma, e abre o login.
- No Mac, a conversa abre logo depois de instalar o Claude, os avisos aparecem também dentro do VS Code, e as imagens de mais lugares abrem.
- No Mac e no Linux, Ctrl+C com texto selecionado no terminal do Claude copia, em vez de parar o trabalho.
- Procurar um arquivo com acento no nome agora acha.
- Em modo restrito, a pasta aberta não escolhe mais a conta que o CRAUDE usa.
- As mensagens antigas que você busca na caixa são só as da conta daquela conversa.

## 1.35.1 · 23 de dezembro de 2026

- Atalhos novos: Alt+N abre uma conversa, Alt+P vai para a que espera você e Alt+Shift+M começa uma conversa por voz. Alt+M continua sendo o microfone. Eles aparecem na tela de conversa nova.
- No Mac, os atalhos são outros (Ctrl+Option+N e Ctrl+Option+P), e o microfone mostra como usar o ditado do sistema.

## 1.35.0, a primeira versão aberta para todos · 23 de dezembro de 2026

O primo econômico do Claude saiu de casa e agora mora na loja do VS Code. Continua grátis.

- Converse com o Claude Code em uma tela fácil de ler, em português.
- Veja no painel o que cada conversa está fazendo e quanto do limite você já usou.
- Responda às permissões e perguntas do Claude com botões.
- Fale em vez de escrever (no Windows) e ouça as respostas.
- Ainda não foi testado no Mac. Achou um problema? Escreva para contato@joaoamorim.dev.
