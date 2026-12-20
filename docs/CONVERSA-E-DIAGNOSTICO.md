# Conversa e diagnóstico da IA local

## Como conferir uma resposta

Abra os detalhes abaixo do balão do MedFinder. O nome do modelo e o tempo indicam que houve uma chamada. A origem do texto principal, a autoria das perguntas e a decisão de encaminhamento aparecem separadamente. A busca de documentos também tem um indicador próprio.

Na versão recebida, o contrato da IA previa a urgência, uma especialidade e perguntas. O servidor escrevia a maior parte das frases. Isso explicava por que relatos diferentes às vezes produziam exatamente o mesmo parágrafo, mesmo quando o Qwen respondia. O reconhecedor de idade perdia algumas ordens das palavras e exigia o plural em “quantos”. A pergunta podia assim voltar à entrevista e repetir as clínicas.

Nesta edição, o Qwen também redige a fala principal. Para isso recebe o relato do atendimento atual, os tópicos pendentes, o que já foi respondido e a última fala clínica. O servidor verifica a sugestão contra as especialidades disponíveis e a evidência do relato. Só aproveita a redação dentro do escopo permitido. Se o modelo acrescentar algo sem apoio no relato ou gerar uma frase inadequada, o sistema pode exibir um texto revisado. O modelo pequeno ainda pode errar e as verificações são limitadas.

| O que você envia | O que conferir na tela |
| --- | --- |
| Minha mãe está com visão turva e fica tonta | O alerta imediato vem antes da geração. O chat não busca clínicas eletivas. |
| Meu filho está com sintomas suspeitos | O chat separa as duas pessoas e pede a idade do filho. |
| 12 anos | A próxima pergunta procura identificar o sintoma. |
| cabeça | O chat pergunta o que ele sente nessa região. A palavra sozinha não confirma dor. |
| sim | A informação ainda é insuficiente. O chat evita uma indicação automática. |
| quanto anos tem o meu filho? | A idade informada aparece sem repetir clínicas. |
| pra que o MedFinder serve? | O assistente descreve sua função e preserva o relato. |
| medfinder | O assistente reconhece o chamado. |
| Ele está com coriza desde ontem, sem outros sintomas. | A entrevista pode prosseguir. No teste com o catálogo original e sem filtros, a indicação foi Pediatria. |
| Por que Pediatria? | A explicação usa a idade e o relato, sem repetir a lista. |

A memória vale para o atendimento ativo. Ao mudar de pessoa, o aplicativo separa os relatos. Comece outra conversa para apagar o contexto da tela. Os dados de localização e de convênio continuam sendo filtros da busca. A consulta ao catálogo e aos documentos não é necessária para responder a uma pergunta sobre a história relatada.

O alerta sobre alteração visual e tontura segue os sinais descritos pelo [Ministério da Saúde](https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/a/avc/avc/). Em caso de sintomas atuais ou de início súbito, ligue para o SAMU 192. Não aguarde a resposta de um chat. O software é acadêmico e não passou por validação clínica.

## Se o Ollama está aberto e a geração falha

No Windows, pare a versão antiga com Ctrl+C e extraia a nova em uma pasta separada. Abra o Ollama e o terminal na pasta que contém `package.json`. Use Node.js 22.16 ou superior.

```powershell
npm.cmd ci
npm.cmd run ia
```

A primeira inicialização pode baixar os modelos que faltam, preparar o banco local, indexar os documentos e testar a geração. Abra [o MedFinder](http://localhost:5173) quando o servidor iniciar. Para iniciar novamente, use `npm.cmd run dev` com o Ollama aberto. Para testar o provedor, use outra janela na mesma pasta ou rode o comando com o MedFinder parado.

```powershell
npm.cmd run diagnostico
```

Esse comando verifica a configuração efetiva, a API, a presença do modelo de conversa, uma geração em JSON com uma frase fictícia e o modelo de documentos. Não baixa modelos, não acessa o banco e não usa conversas reais. O número de memória livre é uma leitura do momento. A janela do Ollama aberta ou a saída de `ollama list` sozinhas não demonstram que uma geração no modelo configurado terminou.

| Código ou aviso | Como investigar |
| --- | --- |
| `offline` | Confira a porta e o endereço de `OLLAMA_BASE_URL`. Por padrão, [a API de versão](http://127.0.0.1:11434/api/version) deve responder na mesma máquina do servidor. |
| `missing_model` | Compare o nome completo em `ollama list` com `OLLAMA_MODEL`. Para o padrão, use `ollama pull qwen3:1.7b` ou repita `npm.cmd run ia`. |
| `memory` | Feche programas pesados e consulte `ollama ps`. Aguarde a liberação de modelos sem uso antes de tentar novamente. |
| `busy` | Aguarde a consulta anterior terminar e reenvie a mensagem. |
| `timeout` | Teste novamente após o carregamento inicial. O limite padrão por geração é 180000 ms. Confira `OLLAMA_TIMEOUT_MS` se personalizou o arquivo local. |
| `truncated` ou `invalid_output` | O modelo respondeu parcialmente ou fora do formato. A aplicação já pode fazer uma segunda tentativa dentro do mesmo prazo. Confira o teste de geração e a versão instalada. |
| `incompatible` ou `remote_model` | Use um modelo GGUF local com a capacidade esperada. Confira a versão do Ollama e as configurações do projeto. O modo local rejeita modelos remotos. |
| `http` ou `provider` | Confira o serviço e o log local no horário da falha. O diagnóstico ajuda a separar a API da validação do conteúdo. |
| Aviso em `bge-m3` | O índice de documentos é opcional. A conversa e os filtros do catálogo podem funcionar sem ele. Para refazer o índice, use `npm.cmd run ia`. |

Se todos os testes passarem e a página continuar com erro, confirme a pasta do servidor, pare processos antigos e reinicie. Compare o horário do erro com a saída do servidor e o código sob a resposta. Para pedir suporte, compartilhe somente o código e as linhas técnicas do diagnóstico. Mantenha o arquivo `.env`, chaves, dados pessoais e relatos de saúde privados.

## O que foi verificado nesta edição

Em 18/12/2026, o teste local usou Node.js 24.24.0, Linux x64, Fastify, Chromium e Ollama 0.40.24. O aplicativo foi instalado em uma pasta nova a partir do ZIP. O comando de inicialização reconheceu o Qwen3 1.7B e o bge-m3 instalados. Houve geração real e consulta ao índice de 50 documentos. As 50 unidades vieram do catálogo do próprio projeto. A disponibilidade de consultas e os convênios não foram conferidos com as clínicas.

| Etapa observada no navegador | Resultado desta execução |
| --- | --- |
| Visão turva e tontura | Alerta de segurança, sem consulta à IA. |
| Relato genérico sobre o filho | O Qwen formulou a pergunta de idade. |
| Idade de 12 anos | O sistema reconheceu a idade e o Qwen perguntou o que ele sentia. |
| Resposta “cabeça” | O sistema aproveitou uma pergunta revisada sobre a região. |
| Pergunta de idade, inclusive depois da busca de clínicas | A memória recuperou os 12 anos sem chamar o modelo nem consultar o catálogo. |
| Função do aplicativo e chamado “medfinder” | O Qwen redigiu as duas respostas, sem mudar de paciente. |
| Relato de coriza adicionado ao teste | O servidor completou a frase da IA com a especialidade validada. O catálogo retornou três unidades e o índice retornou documentos. |

Na execução acima, as chamadas ao modelo demoraram de 1,30 a 3,04 segundos. A medição é da geração neste ambiente, sem o tempo de abrir o aplicativo, preparar o índice ou renderizar os resultados. Em outra rodada, com duas instâncias do Ollama e várias suítes simultâneas, ocorreu um erro HTTP 500 durante a geração e o navegador encerrou uma aba. O teste repetido com uma instância passou. Esse achado não determina a causa de um erro em outro computador.

O comando de verificação de código passou com 948 testes. A auditoria de encaminhamento passou nos 65 cenários. A integração paga com a OpenAI foi coberta por testes simulados. O teste pelo navegador com Ollama foi separado da suíte automatizada de interface.

- [Perguntas após a idade e a indicação da região](evidencias/conversa-local.png)
- [Recuperação da idade depois da indicação de clínicas](evidencias/memoria-local.png)

## Como repetir a validação

| Comando | Cobertura |
| --- | --- |
| `npm.cmd run check` | Análise estática, compilação e testes do código. |
| `npm.cmd run audit:routing` | Casos fixos de encaminhamento. |
| `npm.cmd run audit:catalog` | Consistência interna dos dados do catálogo. |
| `npm.cmd run test:conversa` | Faz chamadas ao Ollama local com dados fictícios e banco em memória, sem acessar o banco pessoal. Inclui a sequência da tabela e casos de troca de paciente. É esperado que o índice esteja vazio nessa execução. |
| `npm.cmd run integrations:check` | Verifica o provedor configurado e o banco já preparado. Use com o servidor parado para liberar o banco local. Em modo OpenAI esse comando pode fazer chamadas pagas. |
| `npm.cmd run test:e2e` | Navegador em computador e celular simulado. Execute com os servidores de desenvolvimento parados e o Chromium do Playwright instalado com `npx.cmd playwright install chromium`. A suíte usa dados controlados e simula o serviço externo de rotas. |

Os textos podem variar entre execuções. O teste deve conferir se a pergunta faz sentido, se a resposta usa apenas o que foi informado, se o paciente correto foi mantido e se há indicação de clínica somente quando cabível. As fontes técnicas incluem a [API de conversa](https://docs.ollama.com/api/chat), [saídas estruturadas](https://docs.ollama.com/capabilities/structured-outputs) e [erros do Ollama](https://docs.ollama.com/api/errors).
