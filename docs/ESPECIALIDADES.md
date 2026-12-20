# Como o MedFinder escolhe uma especialidade

## O que aconteceu na conversa do pescoço

Conseguimos reproduzir o erro com o Qwen3 1.7B. No último turno da versão anterior, a IA devolveu Dermatologia. O servidor ainda considerava a entrevista incompleta e trocou a sugestão pela opção geral. As manchas e bolinhas não tinham sido reconhecidas como uma resposta sobre sinais associados. A duração de duas semanas também ativava uma regra de nódulo persistente, embora a pessoa tivesse descrito inchaço junto com alterações de pele.

O servidor agora reavalia o conjunto dos sinais ativos a cada mensagem. Na conversa reproduzida, a evolução esperada é a seguinte.

| Relato | Comportamento esperado |
| --- | --- |
| Estou com dor no pescoço | Perguntar pelo início e pelos outros sintomas. |
| Apareceram manchas vermelhas, várias bolinhas na pele do pescoço e inchaço | Apontar Dermatologia e verificar se há dificuldade para respirar ou engolir. |
| Faz duas semanas. Além desses desconfortos, não senti nenhum outro sintoma. | Concluir em Dermatologia, sem insistir na causa da dor. Consultar as clínicas compatíveis com os filtros. |
| Não sei explicar | Manter a indicação usando a memória da conversa, sem repetir os cartões. |
| Em outra simulação, a pessoa confirma dificuldade para engolir | Interromper a busca eletiva, exibir o alerta de emergência e orientar a ligação para o SAMU 192. |

## O caminho da mensagem

1. O navegador envia a mensagem para `POST /api/chat`, junto com o histórico recente, o contexto da conversa e os filtros. A interface em `src/features/chat/useChat.ts` envia até 12 falas recentes do usuário, respeitando a troca de paciente.
2. O servidor em `server/services/chat.ts` identifica a pessoa e o episódio atual. A memória em `server/domain/episode-memory.ts` guarda até 10 relatos por episódio. Quando o limite é ultrapassado, ficam os quatro primeiros e os seis mais recentes. O contexto inclui a idade registrada, as perguntas anteriores e a indicação. A memória de conversa depende do contexto enviado pelo navegador. O Qwen não aprende esses dados permanentemente.
3. Os controles de segurança verificam o relato antes de uma busca eletiva. Entre os arquivos responsáveis estão `safety.ts`, `guardrails.ts` e `clinical-casebook.ts` em `server/domain`. Há regras para urgência, medicamentos e substâncias tóxicas. Uma pergunta de segurança também pode ser feita sem esperar pelo modelo. A ausência de um alerta não exclui urgência.
4. Para escolher a especialidade, `symptom-ledger.ts` registra sinais ativos, negados ou resolvidos. `specialty-routing.ts` combina vocabulário, local do corpo e conjuntos de sinais. `skin-presentation.ts` diferencia alterações superficiais de relatos de caroço, trauma ou nódulo. Uma pontuação serve para ordenar as opções e não representa uma probabilidade de doença.
5. `referral-decision.ts` identifica quando há suporte claro para uma área específica. Nesse caso, o servidor exclui a opção geral da lista que acompanha o pedido à IA. Se ainda faltar uma informação importante, o chat pode fazer uma pergunta curta. Uma entrevista encerrada sem o usuário saber o que desencadeou o sintoma preserva os sinais discriminantes que ele já descreveu.
6. No modo local, o Ollama executa os modelos. O **Qwen3** interpreta o relato e pode escrever a resposta e as perguntas. O arquivo `server/ai/prompt.ts` monta as instruções e os dados da entrevista. O servidor valida o JSON recebido, os sinais de urgência, o texto gerado e a especialidade. Se o modelo devolver uma opção genérica ou incompatível enquanto uma área específica tiver suporte claro, o servidor pode selecionar essa área. A interface informa quem selecionou a especialidade e quem escreveu o texto. Falhas de conexão ou geração continuam visíveis.
7. A consulta SQL filtra as unidades por especialidade e pelos filtros escolhidos. A recuperação de documentos, identificada como **RAG** na interface, busca fontes das unidades selecionadas. No modo local, o **BGE-M3** transforma a consulta do catálogo em um vetor para comparar com documentos já indexados. O sistema também compara palavras. Essa busca usa nomes do catálogo, sem enviar o relato clínico ao modelo de vetores. A falta de clínicas compatíveis preserva a área sugerida.

## Quando cabe a avaliação geral

Diante de sintomas inespecíficos ou conflitantes, um clínico geral pode fazer a avaliação inicial. Para uma criança, a idade e o conjunto dos sinais podem justificar Pediatria. Queixas com uma área claramente sustentada seguem o encaminhamento específico.

O catálogo mantém a especialidade Clínica Médica, conforme a [lista de especialidades reconhecidas pelo CFM](https://sistemas.cfm.org.br/normas/arquivos/resolucoes/BR/2024/2380_2024.pdf). Uma unidade cadastrada nessa área precisa confirmar se oferece consulta com clínico geral. O cadastro não comprova a agenda nem a formação de cada profissional.

## Como conferir no Windows

Extraia a pasta em outro diretório, abra o Ollama e use o PowerShell na pasta que contém `package.json`. Pare a versão anterior antes de iniciar a nova.

```powershell
npm.cmd ci
npm.cmd run ia
```

Depois de preparar os modelos, abra outro terminal nessa mesma pasta. O comando abaixo usa mensagens de teste e um banco isolado em memória.

```powershell
npm.cmd run test:especialidades
```

Esse teste chama o Ollama e verifica as especialidades, o alerta de urgência, o uso da memória e a compatibilidade dos cartões. O banco isolado não exige indexação de vetores. Para conferir a recuperação com índice, repita a conversa na aplicação preparada por `npm.cmd run ia` e abra os detalhes da resposta. A indicação deve continuar igual mesmo sem correspondência nos filtros.

Para investigar uma falha do Ollama, execute `npm.cmd run diagnostico`. Consulte também [Conversa e diagnóstico](CONVERSA-E-DIAGNOSTICO.md). Os resultados e tempos descritos nesse documento se referem à revisão anterior.

## Alcance da validação

Os testes verificam o comportamento do software em exemplos controlados. As regras de encaminhamento são escolhas do projeto e precisam de revisão clínica antes de uso assistencial. A [American Academy of Dermatology](https://www.aad.org/public/everyday-care/itchy-skin/rash/rash-101) descreve sinais de alerta relacionados a erupções na pele. O [SAMU do Ceará](https://www.samu.ce.gov.br/quando-chamar-o-samu-192/) explica quando acionar o atendimento de urgência.

## Resultados desta revisão

Em 18/12/2026, o teste técnico usou Linux, Node.js 24.24.0, Ollama 0.40.24, Qwen3 1.7B e BGE-M3. A execução em tela pequena simulou um dispositivo móvel no Chromium.

| Verificação | Resultado observado |
| --- | --- |
| Instalação a partir do arquivo de dependências | Instalação limpa com npm ci. |
| Análise estática, compilação e testes | 985 testes passaram. Depois do ajuste de redação, a análise, a compilação e os 122 testes das cinco suítes diretamente relacionadas foram repetidos com sucesso. |
| Auditoria de encaminhamentos | 65 de 65 cenários passaram. |
| Catálogo | 50 unidades, 34 especialidades com unidades e 50 documentos de clínicas. |
| Navegador | 84 testes passaram nas versões de computador e celular, com dados e provedores controlados. |
| Chamadas reais ao Ollama | A conversa do pescoço terminou em Dermatologia. Os exemplos de joelho, olho, ardência ao urinar e refluxo levaram às respectivas áreas. O exemplo de mal-estar e cansaço inespecíficos terminou em clínico geral. |
| Teste separado com o índice vetorial disponível | Nos exemplos de pele e joelho, cada busca trouxe três unidades da especialidade correta. A resposta posterior de memória dispensou nova consulta ao índice. |

O tempo das chamadas varia conforme o hardware, os modelos já carregados e a execução de outros programas. A instalação e a latência no notebook do usuário não foram verificadas diretamente.
