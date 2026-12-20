# MedFinder | Memória da conversa e entrevista

> Registro da versão anterior. Consulte a [revisão atual da conversa e do Ollama](CONVERSA-E-DIAGNOSTICO.md) para os testes, o comportamento do chat e a instalação deste pacote.

**Revisão de 18/12/2026** · [Versão analisada no GitHub](https://github.com/WilliamSantos1/MedFinder-Front/commit/b1617994a16b2b69134f2d9ea0ccf663e084e1d5)

O ZIP original e a branch `main` consultada tinham o mesmo identificador. A revisão abrange a interface React, o servidor Fastify e os contratos compartilhados. Atualize os três juntos. Os modelos e o banco de dados permanecem fora da distribuição.

## O que mudou na prática

| Situação testada | Comportamento anterior | Comportamento corrigido |
| --- | --- | --- |
| “Meu filho está com dor dor nas costas” | Já havia uma pergunta de idade. | Mantém essa pergunta e aguarda a resposta antes de exibir qualquer especialidade ou clínica. |
| “Ele tem 8” | Repetia a pergunta de idade. | Reconhece 8 anos quando a pergunta pendente é sobre idade. |
| “8 meses” seguido de “ontem” | Podia tratar os 8 meses como duração da queixa e voltar a perguntar a idade. | Preserva a idade em meses e usa “ontem” como informação sobre o início. |
| Dor nas costas em criança, sem causa clara | O local da dor podia levar a Ortopedia, mesmo sem um mecanismo de lesão relatado. | Verifica sinais associados, possíveis desencadeantes e episódios anteriores. Considera Pediatria como avaliação inicial no caso inespecífico testado. |
| “Estou com tosse” ou “estou com coceira” | Na demonstração, podia exibir Pneumologia ou Dermatologia imediatamente. | Pede informações sobre início e outros sintomas ou pergunta o local da coceira. |
| Pergunta sobre convênio durante a entrevista | Uma conversa longa podia tirar o relato inicial do histórico enviado ao modelo. | Mantém a entrevista ao consultar o catálogo e conserva a sugestão clínica separada da especialidade pesquisada. |
| “Qual a idade dele?” ou “O que eu já contei?” | Podia repetir uma especialidade em vez de responder à pergunta. | Recupera os dados da conversa sem avançar a entrevista. |
| “Meu outro filho…” ou “Agora sou eu…” | Interface e servidor podiam divergir ao identificar a troca. | Separa as pessoas e descarta o contexto clínico anterior na troca identificada. |

## Roteiro para os professores

Comece com **Nova conversa**. Envie uma linha de cada vez. A redação e a ordem de algumas perguntas podem variar conforme o provedor. Veja também o [teste de IA e catálogo no navegador](IA-E-CATALOGO.md).

| Fala de teste | O que observar |
| --- | --- |
| Meu filho está com dor nas costas. | O sistema pede a idade do filho. Nenhuma clínica aparece. |
| Ele tem 8. | A resposta reconhece a idade e pede início da dor e sinais associados. |
| Qual a idade dele? | A resposta retoma os 8 anos e preserva as perguntas pendentes. |
| Desde ontem, sem outros sintomas. | O assistente pergunta sobre queda, esforço e histórico de dor ou problema na coluna. |
| Não caiu e nunca teve isso antes. | Neste caso simulado, aparece Pediatria. O texto explica o motivo e as clínicas seguem a área sugerida. |
| O que eu te falei até agora? | O chat recupera trechos do relato e a idade registrada. |
| Agora ele não consegue urinar. | Uma regra de segurança combina o novo sinal com a dor anterior e interrompe a busca eletiva. |

Repita em uma nova conversa com **25 anos** e **“Desde ontem após carregar peso, sem outros sintomas”**. Se houver uma pergunta sobre o impacto, responda **“É a primeira vez. Dor constante que não atrapalha o sono nem as atividades.”** Na demonstração, o sistema sugeriu Ortopedia e Traumatologia. No teste com o Qwen, o modelo escolheu Clínica Médica. O teste exige que o adulto não receba Pediatria e que a sugestão no modo de IA venha do modelo e seja compatível com o caso.

Para conferir o isolamento, clique em **Nova conversa** e pergunte **“O que eu já contei?”**. O relato anterior não deve aparecer. Abrir **Como funciona** e voltar ao assistente mantém a conversa da aba.

## Por que a versão anterior parecia esquecer

O servidor já recebia histórico, tópicos de perguntas e um registro parcial de sintomas. A interface limitava o histórico às 12 falas mais recentes do usuário. O serviço repassava ao gerador apenas as seis últimas do episódio. O início da queixa podia desaparecer e o servidor voltava a inferir a pessoa e a idade a partir de frases soltas. Além disso, uma pergunta já feita podia ser tratada como encerrada mesmo sem resposta.

O roteador atribui pontos a sinais e palavras. Uma associação forte com determinada área podia encerrar rapidamente a busca na demonstração. Nos modos com IA, o gerador também podia propor uma área sem pedir informações. A versão anterior já incluía perguntas para algumas queixas. A revisão amplia a cobertura e aplica a verificação de informações faltantes antes da indicação.

## Como a memória funciona

- A interface mantém o histórico visível na memória da aba e envia o contexto da resposta anterior. O serviço continua sem uma sessão global compartilhada entre usuários.
- O campo `context.episode` conserva até dez falas relevantes. Quando o limite é atingido, mantém as quatro primeiras e as seis mais recentes, além da idade, indicação clínica e informação de idade adulta. A entrevista e os sintomas ativos, negados ou resolvidos têm campos próprios. A janela é limitada e não equivale a uma transcrição integral.
- O modelo recebe um recorte do episódio atual, o perfil informado, os tópicos e respostas da entrevista, os sintomas e a indicação anterior. A nova mensagem pode corrigir a idade ou acrescentar sinais. A pergunta de altura fica restrita a queixas de crescimento. Não há um formulário obrigatório para todos.
- A entrevista pede até dois tópicos por rodada em até três rodadas. Se faltar a faixa etária, o assistente pode suspender a indicação. Se faltarem sinais relevantes, pode orientar uma avaliação inicial ampla. Alertas identificados têm prioridade.
- O chat não grava o relato no banco nem no armazenamento persistente do navegador. O mecanismo de feedback já existente pode guardar comprovantes e nomes de clínicas no navegador. O sistema tenta ocultar alguns identificadores, como e-mail, CPF e telefone. Isso não garante anonimização. Use relatos fictícios nas demonstrações.
- Recarregar a aba ou iniciar **Nova conversa** limpa a memória clínica. A seleção manual de cidade e convênio é uma preferência da interface. No modo OpenAI, o envio de informações ao provedor exige consentimento.

## Como repetir os testes

Na raiz do projeto, com Node.js 22.16 ou superior, execute no PowerShell.

```powershell
npm.cmd ci
node --import tsx scripts/verify-episode-memory.ts
npm.cmd run check
npm.cmd run audit:routing
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

Para testar a geração real, mantenha o Ollama rodando no computador e use os comandos a seguir.

```powershell
ollama pull qwen3:1.7b
node --import tsx scripts/verify-episode-memory.ts --ollama
```

O roteiro cria um banco temporário em memória e carrega o catálogo do projeto. Ele testa a conversa sem alterar o banco local. O teste de geração não exige reindexar documentos das clínicas. Para abrir a aplicação completa com índices locais, siga o [README](../README.md).

## Escopo da validação

| Verificação | Resultado |
| --- | --- |
| Versão original | 868 testes automatizados passaram antes dos ajustes. Os testes adicionais identificaram situações que a suíte anterior não cobria. |
| ESLint, TypeScript e compilação | Concluídos. O Vite manteve o aviso de tamanho do pacote JavaScript acima de 500 kB. |
| Vitest | 901 testes passaram, incluindo 25 casos de memória e entrevista e 8 de processamento e separação do catálogo. |
| Playwright | 78 testes passaram em Chromium, com perfis de computador e celular. A suíte verifica a interface em modo de demonstração e usa respostas controladas nos testes de integração visual com provedores. |
| Auditoria de roteamento | 65 de 65 casos do projeto passaram. |
| Geração real | Roteiro separado com Ollama local e Qwen3 1.7B, com relatos fictícios. Os testes de OpenAI usam transporte simulado. |

Os testes verificam o comportamento técnico. A interpretação de linguagem livre, as regras de alerta e a escolha de especialidade podem falhar. Não foi feita validação clínica com pacientes. O projeto é acadêmico e não substitui avaliação profissional.

## Referências para revisar as perguntas

- [Ministério da Saúde — Avaliação e conduta em dor lombar](https://linhasdecuidado.saude.gov.br/portal/dor-lombar/unidade-de-atencao-primaria/avaliacao-conduta/)
- [American Academy of Pediatrics — Back Pain in Children & Teens](https://www.healthychildren.org/English/health-issues/conditions/orthopedic/Pages/Back-Pain-in-Children-Teens.aspx)
- [NHS — Back pain](https://www.nhs.uk/conditions/back-pain/)

Os limites de rodadas, as regras de interpretação e o encaminhamento de cada exemplo são decisões do projeto. As fontes não certificam o software.
