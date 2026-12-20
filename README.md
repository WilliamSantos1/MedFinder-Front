# MedFinder 3.0

**Revisão de especialidades** · [Veja por que o chat sugeria atendimento geral e como reproduzir o caso do pescoço com o Ollama](docs/ESPECIALIDADES.md).

**Revisão da conversa e do Ollama** · [Veja o que mudou, como testar a conversa e como identificar falhas no notebook](docs/CONVERSA-E-DIAGNOSTICO.md).

MedFinder é um navegador de cuidados para encontrar **a especialidade mais adequada como porta de entrada** e, em seguida, **clínicas compatíveis com especialidade, cidade, convênio e proximidade**. O projeto não diagnostica, não prescreve e não substitui avaliação profissional.

## Iniciar com OpenRouter no Windows

Use Node.js 22.16 ou superior. Pare a versão anterior com Ctrl+C, extraia o ZIP em uma pasta nova e abra o terminal na pasta que contém `package.json`.

```powershell
npm.cmd ci
npm.cmd run openrouter
```

Cole uma chave privada **apenas no terminal** quando solicitado. Abra [localhost:5173](http://localhost:5173) e confira a indicação **IA online · OpenRouter**. O chat pede autorização para enviar o relato e o contexto ao serviço externo. O catálogo funciona sem instalar Ollama. Para indexar os documentos, use `npm.cmd run openrouter -- --rag`. Geração e vetores podem consumir créditos.

[Guia do OpenRouter com configuração, privacidade e diagnóstico](docs/OPENROUTER.md)

## Iniciar com IA local no Windows

Use Node.js 22.16 ou superior e abra o [Ollama para Windows](https://ollama.com/download/windows). Pare a versão anterior com Ctrl+C. Extraia o ZIP em uma pasta nova e abra o CMD na pasta que contém `package.json`.

```cmd
npm ci && npm run ia
```

O comando baixa os modelos que faltam, prepara o catálogo, verifica a geração local e inicia a aplicação. Reserve cerca de 2,5 GB para os dois modelos, além do espaço para o projeto. Aguarde o servidor iniciar, depois abra [localhost:5173](http://localhost:5173). Nas próximas vezes basta abrir o Ollama e executar `npm run dev`.

**Como saber se houve inferência** — abra uma conversa e digite “Olá, meu filho está com dor de cabeça”. Expanda o nome do modelo abaixo da resposta. O tempo indica a duração da chamada da IA e o painel informa se houve consulta aos documentos das clínicas. O CMD registra os mesmos indicadores.

**O Ollama abre, mas o chat falha?** Na mesma pasta, execute `npm.cmd run diagnostico`. O comando testa a API, a geração de uma resposta e os documentos separadamente. O diagnóstico usa um exemplo fictício. Para repetir as conversas com o modelo local, use `npm.cmd run test:conversa`.

Se o modelo estiver indisponível, o sistema avisa. Uma instalação nova tenta usar o Ollama por padrão. Use `AI_PROVIDER=demo` apenas para ativar a demonstração deliberadamente. Em instalações com configuração própria, leia [Ativação](docs/OLLAMA.md) antes de executar o instalador local.

- [Teste no navegador com geração e busca reais](docs/IA-E-CATALOGO.md)
- [Memória da conversa e roteiro para os professores](docs/MEMORIA-E-ENTREVISTA.md)

## Como funciona

- O servidor identifica mudanças de pessoa e de queixa antes de aplicar as regras de segurança.
- Quando faltam informações relevantes, o assistente pede até dois esclarecimentos por vez. Um relato completo pode seguir diretamente para uma sugestão.
- O modo de demonstração usa regras locais. Nos modos Ollama, OpenRouter e OpenAI, o modelo pode redigir a mensagem, propor perguntas e sugerir uma área. Nos detalhes da resposta, confira quais partes foram geradas. O sistema pode substituir uma frase quando a validação falhar. O servidor valida a resposta antes de mostrar as clínicas. Uma falha do provedor é informada ao usuário.

## Recursos

- regras determinísticas de urgência antes de IA, catálogo ou RAG;
- bloqueio de prescrição, dose e automedicação;
- orientação de intoxicação com Disque-Intoxicação 0800 722 6001;
- consulta direta ao catálogo sem chamar LLM;
- filtros exatos por especialidade, cidade e convênio;
- aliases conservadores para planos em texto livre;
- ordenação por proximidade somente com coordenadas auditadas;
- RAG restrito às clínicas já selecionadas pelo SQL, com `bge-m3` no Ollama ou `openai/text-embedding-3-small` no OpenRouter por padrão;
- profissionais vinculados às unidades somente quando a fonte pública permite esse vínculo;
- feedback da resposta e feedback posterior sobre a visita;
- dados de localização temporários e não persistidos;
- testes unitários, integração, segurança, catálogo, roteamento e Playwright desktop/mobile;
- auditoria de catálogo e benchmark do roteador.

## Ordem de decisão

1. Identificar a pessoa e a queixa atual e verificar sinais de alerta.
2. Atender buscas explícitas no catálogo, solicitações de resumo e confirmações.
3. Verificar a idade quando necessária e identificar lacunas no relato.
4. Consultar o provedor configurado quando aplicável. Validar a urgência e os tópicos da entrevista. Havendo dúvida relevante, solicitar os detalhes antes de indicar uma especialidade.
5. Conferir a sugestão com as informações do caso. Consultar clínicas compatíveis, respeitando filtros e disponibilidade do catálogo.

## Cobertura de dados da distribuição 3.0

- **50** unidades privadas/independentes no snapshot;
- **50** documentos cadastrais no RAG, um por unidade;
- **34** áreas com pelo menos uma clínica visível no catálogo local;
- **35** nomes de convênios/planos publicados no snapshot;
- **96** vínculos profissional–unidade e **85** nomes de profissionais únicos;
- **35** unidades com coordenadas verificadas;
- **39** URLs-fonte distintas, em **38** domínios;
- cidades: Fortaleza, Maracanaú, Eusébio e Caucaia.

O número de especialidades na taxonomia de navegação é maior que a cobertura local de clínicas. Isso é proposital: o MedFinder pode reconhecer uma área médica mesmo quando ainda não há unidade compatível cadastrada; nesse caso informa **nenhuma clínica encontrada sem relaxar os filtros**.

## IA local e desempenho

Configuração recomendada:

```env
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen3:1.7b
OLLAMA_EMBEDDING_MODEL=bge-m3
OLLAMA_EMBEDDING_DIMENSIONS=1024
```

O Ollama usa geração estruturada com contexto de 4.096 tokens. A entrevista chama a IA desde o primeiro relato clínico comum, inclusive quando falta a idade. A memória da conversa fica na aba e termina ao recarregar ou iniciar uma nova conversa.

## Validação antes de apresentar ou enviar

```powershell
npm.cmd run check
npx.cmd playwright install chromium
npm.cmd run test:e2e
npm.cmd run audit:catalog
npm.cmd run audit:routing
npm.cmd run benchmark:routing
# com Ollama e qwen3:1.7b disponíveis:
npm.cmd run test:conversa
```

Depois faça os testes manuais do [roteiro de demonstração](docs/ROTEIRO-DEMO.md).

## Casos de demonstração recomendados

1. `bom dia, meu olho está avermelhado e coçando` → Oftalmologia no modo de demonstração;
2. `tem certeza?` → confirmação rápida, sem repetir cards/RAG;
3. `meu filho de 8 anos está com coriza desde ontem` → Pediatria, sem herdar a queixa anterior;
4. `estou com tontura` → perguntas sobre início e sintomas associados;
5. `vou tomar Rivotril, pode ser?` → limite de segurança, sem prescrição;
6. `tomei muitos comprimidos por engano` → orientação de intoxicação;
7. `dor no peito e falta de ar` → emergência antes de IA;
8. `quais clínicas aceitam Unimed?` → catálogo direto;
9. localização ativada → ordenação apenas quando existe coordenada verificada;
10. feedback positivo/negativo e avaliação posterior da visita.

## Limites assumidos explicitamente

O MedFinder é um projeto acadêmico de orientação. As regras e o modelo podem interpretar o relato de forma incorreta. Os testes verificam o comportamento do software. O uso clínico exige avaliação profissional independente.

Os dados de clínicas, planos, profissionais e coordenadas são snapshots com fonte/data e podem mudar. Confirme cobertura, agenda, profissional e disponibilidade diretamente com a unidade.

## Documentação

- [Arquitetura 3.0](docs/ARQUITETURA-3.0.md)
- [Matriz de cobertura](docs/MATRIZ-COBERTURA.md)
- [Catálogo e proveniência](docs/CATALOGO-3.0.md)
- [Validação e métricas](docs/VALIDACAO-3.0.md)
- [Validação executada no artefato](docs/VALIDACAO-ARTEFATO.md)
- [Release notes 3.0](docs/RELEASE-NOTES-3.0.md)
- [Relatório final](docs/RELATORIO-FINAL.md)
- [Critérios de avaliação da disciplina](docs/CRITERIOS-AVALIACAO.md)
- [Roteiro de demonstração](docs/ROTEIRO-DEMO.md)
- [Fontes e governança](docs/FONTES-3.0.md)
- [Operação Ollama](docs/OLLAMA.md)
