# Novidades

## 1.48.1 · 28 de dezembro de 2026

- **O nome da conversa não insiste mais.** Quando a conta não consegue responder, o CRAUDE espera cada vez mais antes de pedir de novo, em vez de repetir o dia todo.

## 1.47.0 · 27 de dezembro de 2026

- **Quanto a conversa gastou, em reais.** Ao lado do tamanho aparece o gasto até aqui, e no clique ele se divide entre a conversa e os ajudantes. É preço de tabela: no plano mensal você não paga isso.
- **O que pesa desde o começo.** No mesmo lugar, quanto a conversa já trazia antes do seu primeiro pedido: suas instruções, conectores, habilidades. Se os conectores pesam muito, há um botão para desligar os que você não usa.
- **O resumo automático espera os ajudantes.** Antes ele podia cair no meio do trabalho deles. Agora espera, até 100 mil tokens a mais. No Windows ainda não. Vale para conversas abertas a partir desta versão.
- **Claude Code antigo não perde mais a economia.** Ela agora funciona a partir da versão 2.1.284. E quem ainda não tem o Opus 5.6 recebe um aviso com o botão **Atualizar**.
- **O `/resume` acha pelos dois nomes:** o que o CRAUDE deu e o que o Claude Code mostra.

## 1.46.1 · 26 de dezembro de 2026

- **O nome da conversa fala dela inteira.** Ele ainda pendia para os últimos pedidos, como "Farol com cores de alerta". Agora os pedidos antigos contam tanto quanto os novos, e o nome diz para que a conversa serve. Ele é conferido a cada 25 minutos.

## 1.46.0 · 25 de dezembro de 2026

- **Saldo do DeepSeek em reais.** A linha dele no painel mostra quanto ainda resta e quanto foi gasto hoje, com o dólar do dia do Banco Central. O saldo também aparece no topo da conversa, e avisa quando está acabando.
- **Colocar crédito** nos três pontos da conta abre a página certa do site deles.

## 1.45.1 · 25 de dezembro de 2026

- **A chave do DeepSeek agora tem resposta.** Se ela estiver errada, a própria caixa diz e continua aberta. Se estiver certa, aparece uma janela dizendo que funcionou, com o botão **Começar uma conversa**. Antes o aviso saía só no canto da tela e passava despercebido.
- **A conta nova aparece no painel na mesma hora.**

## 1.45.0 · 25 de dezembro de 2026

- **O nome da aba diz o assunto da conversa inteira.** Antes ele mudava a cada detalhe, como "Pergunta sobre o cabo". Agora vem primeiro o assunto e depois a parte em que ela está, como "Loja: cardápio e fotos". Só muda quando o trabalho muda de verdade.

## 1.44.0 · 25 de dezembro de 2026

- **Aviso nas conversas com o DeepSeek.** A caixa de escrever fica com a cor dele, e uma linha lembra que é uma IA chinesa e que tudo o que ele lê vai para a China. Dá para fechar a linha em cada conversa. A cor fica.

## 1.43.0 · 25 de dezembro de 2026

- **DeepSeek como mais uma conta.** Em **Adicionar assinatura**, escolha DeepSeek e cole a chave do site deles. Ele abre conversas como as do Claude, com dois modelos: Flash, rápido e barato, e Pro, mais forte. É pago por uso, e o CRAUDE nunca manda uma conversa para lá sozinho.
- **Conversa direto no Codex e no Gemini.** Em **Nova conversa**, ou nos três pontos da linha deles. Abre em uma aba, na tela do próprio programa.
- **Você escolhe o que entra no total.** No lápis do painel, ligue só as cotas que contam para você. As outras continuam na lista.

## 1.42.0 · 25 de dezembro de 2026

- **O tamanho da conversa muda na hora.** Você escolhe até onde ela cresce e vale já, mesmo com o Claude trabalhando ou com ajudantes ao fundo. Antes a troca esperava tudo terminar, e em tarefa longa isso nunca chegava. Nada para, e as outras conversas da conta ficam como estavam.
- **A barra só mostra o que está valendo.** Ela podia dizer 450k com a conversa ainda se resumindo em 367k.
- **O tamanho econômico chegou a mais gente.** Conversa nova se resume em 250k se você não escolheu outro número. Quem tinha um ajuste antigo do Claude escrito como "0" ficava de fora sem saber.
- **Devolve mais memória ao Windows.** No WSL, volta também a memória picada em pedaços pequenos, que o Linux soltava e o Windows nunca recebia. E um aviso sem resposta não faz mais o CRAUDE parar de olhar.

## 1.41.0 · 24 de dezembro de 2026

- **Devolve memória ao Windows.** No WSL, o Linux segura memória com arquivos que já leu. Quando o Windows fica com pouca, o CRAUDE pergunta e devolve. No nosso computador, de 0,7 a 2,2 GB em menos de um minuto, sem fechar nada.
- **Não pesa mais com o tempo.** Cada **Atualizar agora** deixava a versão antiga na memória da janela. Daqui em diante, ela sai.
- **Sem pausas.** A procura pelo Codex e pelo Gemini parava o VS Code por até 0,4 segundo, a cada 5 minutos, no Windows com WSL. Não para mais.
- **Fechou, encerrou.** O X vale também para a conversa que está com o terminal escondido. Se ela continuar, um aviso diz onde, com o botão **Encerrar**.
- **A lista não troca de lugar embaixo do mouse.** Cada conversa fica onde estava, e dois cliques no X fecham uma só.
- **Mensagem na fila não some calada.** Depois de recarregar a janela, o aviso do que ficou sem enviar aparece sempre.
- **`/resume` melhor de usar.** A lista diz que ainda está procurando, não pula enquanto você lê e abre a conversa na conta e na pasta certas. Em **Mais opções**: esconder as que não abrem mais, mais antigas primeiro, só de uma conta e repetir a última busca.
- **Pasta deixada de fora fica de fora.** No Windows, a pasta escolhida em `craude.liveTitlesExclude` só valia se escrita com a mesma letra maiúscula ou minúscula do editor. Agora vale sempre.
- **Conectores mais cuidadosos.** Chave escrita no endereço é recusada, e o CRAUDE pergunta antes de desligar o que ele não saberia ligar de volta igual.
- **O programa sem VS Code.** Uma instalação interrompida não trava mais as próximas. No Windows, o do WSL ganhou ícone próprio, "CRAUDE (WSL)", e os dois podem conviver.
- **A janela do programa baixa 85 MB a menos.** O navegador que a desenha trazia da internet listas e modelos de IA que ela nunca usa. Não traz mais.

## 1.40.0 · 24 de dezembro de 2026

- **Fechou, sumiu.** Conversa fechada sai da lista na hora, também depois de recarregar a janela.
- **Feche pela lista.** Clique no X ao lado de cada conversa.
- **"Responda" e "terminou" na lista.** Você vê quem espera por você e quem acabou. O aviso some quando você abre a conversa.
- **O CRAUDE sem o VS Code.** Um programa só dele, com instalador e atualização própria, para Windows, Linux e Mac. No Mac, ainda falta testar em um de verdade.
- **Ultracode mostra a verdade.** Em conversa longa, depois de recarregar a janela, o botão podia aparecer ligado com ele desligado, e a conversa voltava ligada. Corrigido.

## 1.39.0 · 24 de dezembro de 2026

- **Opções em cada conta.** O botão de três pontos abre tudo de uma conta: nova conversa nela, conectores, trocar o e-mail e tirar do painel.
- **Você manda na cota do Codex e do Gemini.** Pause a ajuda com um clique, ou escolha até quanto o Claude pode usar: 25, 50, 75 ou 90%.
- **Nova conversa sempre no topo.**
- **Responda com as suas palavras.** Pergunta com opções agora tem um campo próprio para escrever.
- **`/resume` mostra a lista.** Suas conversas de antes, de todas as pastas e contas, com busca.

## 1.38.2 · 24 de dezembro de 2026

- **Conectores por botão.** Ligue o Claude ao Notion, ao Sentry, ao HubSpot e a outros serviços sem digitar comando: adicionar, entrar pelo navegador e desligar, no botão **Conectores** do painel.
- **Kit ServiceNow.** Instala o plugin oficial e a ferramenta da ServiceNow e abre o login da sua instância, passo a passo.
- **Divida o painel do seu jeito.** Arraste a alça entre as contas e as conversas: cada parte rola sozinha. Dois cliques voltam ao automático.
- **Contas mais enxutas.** O painel ocupa bem menos altura, com o e-mail de cada conta sempre à vista. Os botões Trocar e Tirar ficam no lápis.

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
