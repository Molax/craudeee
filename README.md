# CRAUDE

**O primo econômico do Claude.** O famoso fala inglês e gasta sem olhar. Este fala português e confere a conta.

**[Instalar pela loja do VS Code](https://marketplace.visualstudio.com/items?itemName=molax.craude)** · [baixar o pacote (.vsix)](https://github.com/Molax/craudeee/releases/latest/download/craude.vsix)

![O painel com as contas e as conversas, ao lado de uma conversa com os passos e a resposta](https://joaoamorim.dev/craude/loja-1.webp?v=1.47.0)

Uma tela fácil de ler, em português, para o Claude Code dentro do VS Code. Quem trabalha continua sendo o primo famoso; o CRAUDE segura a carteira. É grátis e independente: **não é feito pela Anthropic**. [In English](#in-english)

## Token diet: a conta do primo

![A notinha com 36% e 62% ao lado da conversa, onde você escolhe até onde ela cresce](https://joaoamorim.dev/craude/loja-2.webp?v=1.47.0)

| De onde vem | Quanto | Como medimos |
|---|---|---|
| Uma tarde de trabalho, do começo ao fim | **36% mais barato** | Os mesmos 20 pedidos seguidos, no mesmo projeto, no plano Max com o Opus 5.6: 12 vezes com o CRAUDE, 12 só com o Claude Code. Preço da tabela da API. Certos: 240 de 240 com, 239 de 240 sem. |
| Começa a conversa sem bagagem | **62% menos tokens** na largada | No plano Max, o Claude Code carrega 32 mil tokens antes do seu primeiro oi, e relê tudo a cada passo. O primo deixa na gaveta o que você não pediu e sai com 12 mil. Pediu, ele busca. |
| Resume a conversa antes de virar novela | **14% mais barato** | Quase 300 conversas de verdade, refeitas com resumo aos 250 mil tokens em vez dos 400 mil do Claude Code. Não conta o que ele relê depois. |
| Olhar o painel o dia inteiro | **0 token** | Ele lê o que o Claude Code já gravou no seu computador. |
| O CRAUDE | **R$ 0** | Não achamos jeito de baixar mais. |

**As letras miúdas, em letra normal.** Os 36% são de pedidos simples num projeto pequeno, sem ajudantes (nas 12 vezes de cada lado, a economia real fica entre 34% e 38%). Os 62% são de quem tem pouca coisa configurada: instruções longas e muitos conectores são seus, e o primo não mexe neles. Se o seu dia é cheio de ajudantes, conte com menos. Quanto menos, ainda não medimos.

As porcentagens não se somam: o primo é econômico, não é mágico.

## O limite em cima da mesa

![O painel com o limite da semana e o das 5 horas](https://joaoamorim.dev/craude/loja-3.webp?v=1.47.0)

Quanto você já usou, quando volta a zero e se dá até lá: do Claude e, se você assina, do Codex e do Antigravity. Acabou no meio? A conversa diz a hora e quase sempre continua sozinha; quando não, um botão deixa isso marcado.

## Agilidade: mande e vá passar um café

![Uma permissão que virou botão, uma mensagem na fila e os quatro atalhos](https://joaoamorim.dev/craude/loja-4.webp?v=1.47.0)

- Cada passo em palavras simples, e a resposta já desenhada: tabela, foto, página, o que mudou.
- Permissão e pergunta viram botão. Mensagem nova entra na fila.
- Deu errado? Volte a conversa, os arquivos ou os dois.
- Um aviso chama você quando ele termina ou precisa de resposta.

| Tecla | No Mac | O que faz |
|---|---|---|
| Alt+N | Ctrl+Option+N | Nova conversa |
| Alt+P | Ctrl+Option+P | A conversa que espera você |
| Alt+M | Option+M | Falar em vez de escrever |
| Alt+Shift+M | Option+Shift+M | Conversa por voz |

## Código de sênior

**Feito por João Amorim, engenheiro de software sênior: mais de 14 anos de estrada, doze produtos no ar em seis meses.**

- **Leve.** Menos de 300 KB, nenhuma biblioteca de fora, nenhum rastreador. Quatro conversas trabalhando usam menos de 1% de um núcleo do processador.
- **Testado.** Mais de 30 baterias automáticas e um VS Code de verdade usado do começo ao fim.
- **Medido.** Cada economia tem número, e a página diz como ele saiu. A que não economizou foi embora, mesmo já pronta.
- **À vista.** O código está no [GitHub](https://github.com/Molax/craudeee), para você conferir o que o primo anda fazendo.

Gostou do cuidado? Os outros moram em **[joaoamorim.dev](https://joaoamorim.dev)**, e o próximo pode ser o seu.

## Instalar

1. Em **Extensões** (Ctrl+Shift+X; no Mac, Cmd+Shift+X), procure por **CRAUDE** e clique em **Instalar**.
2. Abra a pasta do seu projeto e confie nela, se o VS Code perguntar.
3. Clique no ícone do CRAUDE, na barra ao lado, e em **Nova conversa**.

Quer sem o VS Code? [Tem um programa só dele](https://joaoamorim.dev/craude/#instalar), para Windows, Linux e Mac.

Precisa do VS Code 1.90 e do [Claude Code](https://code.claude.com/docs/pt/setup) 2.1.284, ou mais novos, e de uma conta do Claude (plano pago ou API). Primeira vez do Claude neste computador? Na conversa, clique em **Ver terminal** e entre na sua conta. Seu Claude fica no WSL? Abra antes uma pasta do WSL.

## Bom saber

- **Onde funciona.** No Windows com WSL ele é usado todo dia. No Linux e no Windows sem WSL, passa nos testes, mas falta uso. No Mac, ainda falta testar em um de verdade. Conte como foi: contato@joaoamorim.dev.
- **O que muda no VS Code.** As abas encolhem e passam para outra linha, e Ctrl+C só copia em um terminal com o Claude, também no que você mesmo abriu. Ao desinstalar, volta ao que era.
- **O que gasta.** Dar um nome curto a cada conversa usa um pouco do Sonnet, só quando você pede algo novo. Para desligar: `craude.liveTitles`.
- **O que fica na gaveta.** Publicar página no claude.ai, `/loop` e vários agentes de uma vez só entram quando você pede: aparece o botão **Pegar e continuar**. Quer tudo sempre ligado? Desligue `craude.saveTokens`.
- **Codex e Antigravity.** Clique em **Adicionar assinatura** e escolha: o primo instala, se faltar, abre o login e põe o limite no painel. Daí em diante eles ajudam o Claude. Nos três pontos da linha de cada um você pausa, escolhe até quanto da cota eles usam ou tira do painel. No Windows sem WSL, isso vale para as conversas novas: feche as que já estavam abertas. Para conversar direto com um deles, use **Nova conversa**.
- **DeepSeek.** No mesmo botão, cole a chave do site deles. Vira mais uma conta, paga por uso. O que você escreve nela vai para o DeepSeek.
- **Conectores.** No botão **Conectores** do painel você liga o Claude ao Notion, ao Sentry, ao HubSpot e a outros serviços, sem digitar comando. O login é no site de cada um, e o que o Claude busca lá passa pela conversa. Para quem trabalha com ServiceNow há um kit que instala as ferramentas oficiais, passo a passo.
- **Memória no WSL.** O Linux do Windows segura memória com arquivos que já leu e só devolve quando o computador descansa. Quando o Windows fica com pouca, o CRAUDE pergunta se pode devolver, e daí em diante cuida disso sozinho. Nada é fechado. Para desligar: `craude.freeMemory`.
- **Privacidade.** Para mostrar o gasto em reais, ele pergunta ao Banco Central só a cotação do dólar. Para nós não vem nada, e ele não usa, não copia nem envia a chave do seu login. [O que vai para quem, e quando](https://joaoamorim.dev/craude/privacidade.html).

## In English

CRAUDE is a free screen, in Brazilian Portuguese, for the Claude Code already on your computer, with your own login. Independent project: not made, endorsed or sponsored by Anthropic, Google, OpenAI or Microsoft.

**What it saves.** On a Max plan, Claude Code sends 32k tokens before your first word and re-reads them at every step; with CRAUDE it is 12k, and the tools left out come back when you ask. The same 20 requests in one conversation came out 36% cheaper (Max plan, Opus 5.6, 12 runs each way, at API prices; 34% to 38%). That was simple requests in a small project, with no subagents and little configured: long instructions, many connectors or many subagents save less, and how much less is not measured yet.

**Your data.** We receive nothing: no telemetry, no account with us. To show what a conversation spent in reais, it asks Brazil's Central Bank for the dollar rate (at most every 6 hours; nothing of yours goes along). What you write and what Claude reads go to Anthropic through your own Claude Code. In the background, at most every 5 minutes, and only after a new request of yours, the conversation's title, a sample of its requests from the first to the last, its last steps and the summary Claude made of it also go there, to give it a name (`craude.liveTitles` turns it off), and your login is checked. With a DeepSeek account, what you write there goes to DeepSeek, CRAUDE asks it for your balance, and asks Brazil's Central Bank for the dollar rate. If Google Antigravity or OpenAI Codex is installed, CRAUDE asks it for your quota, and Claude may send it audio, video, picture requests, questions, or the project's code to search or review (the three dots on its line pause it, cap its share or remove it; on Windows without WSL, only for new conversations). Picking a Git folder runs `git fetch`. The microphone uses Windows' or your Mac's own dictation: on Windows, CRAUDE presses Win+H for you. The pictures on this page come from joaoamorim.dev.

**Your computer.** CRAUDE runs `claude`, `git` and tools of your system (in WSL, only if you say yes, `wsl.exe -u root` to drop the file cache when Windows runs short of memory), gives Claude Code extra instructions only in its own conversations, and keeps usage numbers, names, account e-mails and pasted pictures in `~/.cache/craude`. Messages waiting to be sent, and the permission requests of about the last day, stay in VS Code's own storage. It installs nothing by itself: **Adicionar assinatura** runs OpenAI's or Google's own installer only after you click **Instalar**, and the ServiceNow kit runs npm and Claude Code's own plugin command, one click per step. **Conectores** adds an MCP server through Claude Code itself: what Claude reads or writes there goes between your computer, that service and Anthropic. [Full privacy policy, and everything it runs and changes](https://joaoamorim.dev/craude/privacidade.html#in-english).
