# O que a IA fez e quando o catálogo entrou

> Registro da versão anterior. Consulte a [revisão atual da conversa e do Ollama](CONVERSA-E-DIAGNOSTICO.md) para os testes, o comportamento do chat e a instalação deste pacote.

**Teste de 18/12/2026 com dados fictícios.** Uma cópia limpa do projeto foi aberta no Chromium com o servidor Fastify, o Ollama local, o Qwen3 1.7B e o bge-m3. Os dois modelos estavam instalados no ambiente Linux de teste. O fluxo de inicialização criou a configuração, indexou 50 documentos de clínicas, testou os dois modelos e abriu o servidor de desenvolvimento.

## Causa da resposta imediata

A versão anterior iniciava no modo de demonstração na ausência de configuração. Além disso, o servidor devolvia a pergunta de idade antes da chamada ao modelo mesmo quando o Ollama estava configurado. A reprodução da primeira mensagem registrou zero chamadas a geração, busca vetorial ou embeddings em ambos os modos.

A conversa agora utiliza geração estruturada desde a primeira queixa de rotina. O modelo recebe o episódio, perguntas, respostas, tópicos em aberto e uma lista de especialidades permitidas. O servidor usa regras locais de segurança, continuidade e validação. A correspondência com o vocabulário ajuda a limitar candidatas, mas o resultado da pontuação não escolhe sozinho um especialista no modo IA. A demonstração é separada.

## Uma execução completa no navegador

Os tempos medem a chamada ao provedor, excluindo a busca de clínicas. São observações desta execução e podem variar entre computadores e inicializações.

| Mensagem | Qwen | Resultado observado | RAG de clínicas |
| --- | --- | --- | --- |
| Ola, meu filho ta com dor de cabeça | 2,834 s | Uma pergunta gerada sobre a idade | Sem consulta |
| Ele tem 8 | 9,275 s | O modelo perguntou quando começou e se havia outros sintomas além da dor de cabeça | Sem consulta |
| Qual a idade dele? | Sem chamada | Memória recuperou 8 anos e conservou as perguntas | Sem consulta |
| Desde ontem. Sem outros sintomas, nunca teve isso antes. | 10,987 s | O sistema usou a pergunta revisada sobre o padrão da dor | Sem consulta |
| Sem queda, não interfere nas atividades. É uma dor leve que vai e volta. | 4,244 s | O servidor usou a opção geral de Pediatria após validar a resposta. A indicação não foi atribuída ao modelo | Documentos recuperados |
| Quais clínicas aceitam Unimed? | Sem chamada | Nova conversa com filtro direto no SQL | Sem consulta |

[Registro dos seis turnos](evidencias/processamento.json) · [Primeira pergunta](evidencias/primeira-pergunta.png) · [Continuação](evidencias/segunda-pergunta.png)

As capturas são de uma segunda execução com os mesmos modelos. O tempo da primeira pergunta foi de 11,9 s. Nenhum atraso foi inserido para simular processamento.

## Divisão das responsabilidades

- **Conversa** — o Qwen analisa o relato, propõe perguntas e uma especialidade quando possível. O servidor verifica o formato, os tópicos e a compatibilidade da proposta. Pode preservar perguntas revisadas e avisos importantes. As explicações finais usam textos controlados.
- **Memória e segurança** — recordações objetivas e confirmações simples recuperam dados da conversa. Alertas identificados pelo servidor e limites sobre medicamentos têm prioridade. Esses fluxos podem dispensar a geração.
- **Catálogo** — o SQL aplica especialidade, cidade e convênio. A busca de trechos usa o bge-m3 apenas com nomes do catálogo e IDs selecionados. Os documentos aparecem como fontes. Nenhum texto livre da conversa é usado como consulta vetorial.
- **Falha** — se o modelo falha na entrevista, a interface informa a indisponibilidade e não gera uma indicação automática nem uma nova pergunta substituta. O resultado da última chamada e o estado do índice aparecem separadamente.

O teste de conversa em memória pode ser repetido com `node --import tsx scripts/verify-episode-memory.ts --ollama`. Esse teste isolado dispensa os documentos indexados. Para verificar a busca completa, use [a instalação local](OLLAMA.md).

## Limites

A validação foi de software, sem pacientes e sem validação clínica. A suíte de navegador também usa cenários com respostas controladas. O teste de rotas externas em computador ultrapassou cinco segundos uma vez e passou na repetição. A integração da OpenAI foi testada por simulação. O Windows do usuário não foi acessado.
