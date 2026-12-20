# Arquitetura MedFinder 3.0

## Da conversa ao catálogo

A configuração padrão em desenvolvimento usa o Ollama local. A demonstração continua disponível de forma explícita para testes isolados.

```mermaid
flowchart TD
  A["Mensagem e episódio atual"] --> B{"Exige ação de segurança?"}
  B -->|Sim| C["Orientação imediata"]
  B -->|Não| D{"Tipo de mensagem"}
  D -->|Lembrança ou confirmação| E["Memória da aba"]
  D -->|Pedido de catálogo| F["Filtros em SQL"]
  D -->|Relato ou complemento| G["Modelo com contexto da entrevista"]
  G -->|Falha| H["Aviso de indisponibilidade"]
  G -->|Resposta| I{"Validação pelo servidor"}
  I -->|Alerta| C
  I -->|Faltam dados| J["Até duas perguntas"]
  I -->|Área validada ou porta de entrada geral| F
  F -->|Busca simples| K["Resultados do catálogo"]
  F -->|Documentos complementares| L["RAG restrito às clínicas filtradas"]
  L --> K
```

## 1. Segurança determinística

`server/domain/safety.ts` e `server/domain/guardrails.ts` são executados antes do modelo. Sinais de emergência, possível intoxicação e pedidos de automedicação não esperam Qwen, embedding, localização ou catálogo eletivo.

Isso reduz latência e evita que um modelo pequeno precise decidir sozinho questões críticas.

## 2. Roteador híbrido

`server/domain/specialty-routing.ts` calcula candidatas com pesos sobre:

- sistema corporal;
- sintoma e contexto;
- condição já conhecida pelo usuário;
- faixa etária do paciente;
- sobreposição entre especialidades.

A regra é de **navegação**, não de diagnóstico.

### Limites das regras locais

Somente a demonstração pode concluir a queixa normal com base na pontuação local. Com IA, o servidor valida os tópicos obrigatórios e restringe as candidatas. O modelo interpreta o relato mesmo quando faltam idade ou correspondências no vocabulário. As rotas de emergência, limites de medicação, memória, confirmação e consultas administrativas têm tratamento próprio.

## 3. Entrevista com IA

O Qwen recebe mensagem atual, histórico do episódio, perfil, sintomas, perguntas anteriores, respostas, assuntos pendentes e opções de especialidade em ordem alfabética. Os textos das clínicas, correspondências de palavras, prioridades do roteador e trechos de diretrizes clínicas ficam fora do prompt. A geração produz perguntas curtas com tópico, urgência e especialidade candidata. A aplicação preserva verificações obrigatórias e usa perguntas revisadas quando necessário.

Se a proposta for rejeitada, o servidor pode apresentar uma porta de entrada geral, identificada no detalhe da resposta. Falhas do provedor interrompem a orientação sem inventar perguntas ou clínicas. O modo `demo` continua separado e explícito. Ver [evidências de execução](IA-E-CATALOGO.md).

## 4. Continuidade da conversa

`careConversation()` impede que respostas como “começou ontem” sejam interpretadas isoladamente. Troca explícita de pessoa/queixa invalida a herança clínica. Confirmações curtas (“tem certeza?”) reaproveitam a especialidade já validada sem nova inferência ou RAG.

## 5. Catálogo e filtros

`CatalogRepository.search()` aplica no SQL:

- cidade exata quando selecionada;
- convênio exato/canônico;
- especialidade ativa;
- nome/bairro/endereço;
- IDs de clínicas quando a conversa referencia unidades anteriores.

O sistema **não relaxa automaticamente filtros** para “achar alguma coisa”. Zero resultados é um resultado válido e transparente.

## 6. Localização

A posição do usuário só é solicitada após clique e não é persistida. Haversine é calculado apenas quando a clínica possui latitude/longitude e procedência de verificação. Clínicas sem ponto auditado continuam disponíveis, com `distanceKm=null`.

## 7. RAG

O RAG não decide especialidade. Depois do SQL, `Retriever.search()` recebe somente os IDs das clínicas candidatas. `bge-m3` recupera texto cadastral para enriquecer a resposta e mostrar fontes sem expandir o universo de clínicas.

Esse desenho evita o erro “RAG escolheu uma clínica de outra especialidade”.

## 8. Privacidade

- localização do usuário não é persistida;
- identificadores comuns são redigidos antes do provedor;
- Ollama é validado como modelo local GGUF;
- respostas/feedback usam tokens separados;
- o navegador não armazena a conversa; apenas o mecanismo específico de follow-up pode usar a chave prevista pelo projeto.

## 9. Complexidade técnica demonstrável

O projeto combina React/TypeScript, Fastify, PGlite/PostgreSQL, pgvector, RAG, embeddings, LLM local, roteamento determinístico, validação Zod, geolocalização, Haversine, migrações, rate limiting, feedback, testes unitários/integrados/E2E e governança de dados.
