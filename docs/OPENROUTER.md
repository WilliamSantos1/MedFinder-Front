# MedFinder com OpenRouter

O modo OpenRouter permite usar o chat e consultar documentos das clínicas sem instalar o Ollama ou baixar os modelos. É necessário ter internet e uma chave válida com acesso aos modelos escolhidos. As chamadas de geração e de vetores podem consumir créditos da conta.

## Primeira execução no Windows

1. Se já houver outra cópia do MedFinder aberta, pare o servidor com Ctrl+C. Extraia o ZIP em uma pasta nova.
2. Com Node.js 22.16 ou superior instalado, abra o PowerShell ou o CMD na pasta que contém `package.json`.
3. Execute os dois comandos abaixo. Nas próximas vezes basta o segundo.

```powershell
npm.cmd ci
npm.cmd run openrouter
```

4. Quando o **terminal** pedir a chave, cole-a e pressione Enter. A chave digitada fica oculta e não é gravada em arquivo pelo comando. Nunca a cole no campo de sintomas. Se uma chave apareceu em conversa, captura de tela ou repositório, [exclua essa chave e crie outra](https://openrouter.ai/settings/keys). Use um limite de gastos adequado.
5. Aguarde a inicialização e abra [http://localhost:5173](http://localhost:5173). O cabeçalho deve mostrar **IA online · OpenRouter**. O servidor fica em 127.0.0.1 na porta 3001. Encerre com Ctrl+C.
6. Use um caso fictício para testar. Marque a autorização e envie “Estou com manchas e bolinhas na pele desde ontem, sem outros sintomas”. Expanda os detalhes da resposta para conferir o modelo, a participação da IA, o tempo e a consulta aos documentos. A resposta exata pode variar.

No macOS e no Linux, use `npm` no lugar de `npm.cmd`. Para voltar ao Ollama, encerre o modo online e execute `npm.cmd run ia` com a configuração local do projeto. O modo online não substitui o arquivo `.env` do Ollama. O comando `npm run dev` sozinho segue o provedor definido no ambiente do servidor e usa Ollama por padrão em desenvolvimento.

## Catálogo e RAG

O início normal valida a chave, prepara o banco em `.data/openrouter` e importa o catálogo público. A pesquisa de clínicas por especialidade, cidade e convênio já funciona sem indexação. Se quiser preparar os documentos para a busca vetorial, pare o servidor e execute o comando abaixo. **Pode consumir créditos**, inclusive na primeira indexação.

```powershell
npm.cmd run openrouter -- --rag
```

O comando gera os vetores dos documentos públicos pendentes e abre o aplicativo. Enquanto mantiver o banco, basta iniciar normalmente nas vezes seguintes. A aplicação só consulta vetores compatíveis com o modelo ativo. Ao mudar o modelo de vetores, repita a indexação. Uma falha nessa etapa não impede a busca comum por clínicas.

O MedFinder seleciona a especialidade antes da pesquisa de documentos. O SQL filtra as clínicas. Se houver documentos elegíveis e autorização, o servidor solicita um vetor com nomes de clínicas e especialidade do catálogo. A busca híbrida combina similaridade vetorial e palavras dos documentos das unidades já selecionadas. Os trechos dão suporte às fontes exibidas. O relato livre não entra no pedido de vetores.

## Configuração e privacidade

| Opção | Padrão ou função |
| --- | --- |
| `OPENROUTER_API_KEY` | Chave privada que só o servidor usa para autenticar os pedidos |
| `OPENROUTER_MODEL` | `openai/gpt-4.1-mini` para conversar em português e gerar JSON estruturado |
| `OPENROUTER_EMBEDDING_MODEL` | `openai/text-embedding-3-small` para vetores de 1.536 dimensões |

O comando aceita as variáveis do ambiente do servidor e, opcionalmente, lê `.env.openrouter` na raiz do projeto. O arquivo `.env.openrouter.example` serve de modelo. Prefira o pedido oculto no terminal. Se optar por persistir uma chave, mantenha o arquivo privado, fora do Git e de qualquer ZIP que compartilhar. Nunca use o prefixo `VITE_` para credenciais. Ao escolher outros modelos, confira se aceitam o formato estruturado estrito ou a dimensão de vetores indicada.

A interface envia as mensagens ao servidor local. Regras de alerta, consultas diretas de memória e filtros simples do catálogo podem responder localmente. Para chamar o modelo externo, o servidor exige que o pedido traga a autorização marcada. O envio bloqueado preserva o texto para nova tentativa. A caixa pode ser desmarcada a qualquer momento antes de outro envio. Se quiser encerrar o contexto anterior, inicie uma conversa nova.

Com autorização, o OpenRouter e o provedor do modelo podem receber o relato, mensagens recentes do caso, perguntas e respostas anteriores, idade e parentesco informados, sintomas, especialidades candidatas e instruções. As coordenadas usadas no filtro de distância não fazem parte do pedido ao modelo. Há remoção de alguns padrões de e-mail, CPF e telefone. Isso não garante anonimato. Evite dados de identificação. O chat pede rotas com `data_collection: deny`. Essa preferência por si só não garante retenção zero. Para a demonstração acadêmica, use casos fictícios.

O servidor valida o formato do retorno, as perguntas e a sugestão de área. Mantém as verificações de segurança da conversa. Em caso de falha do provedor, informa o erro e permite tentar novamente. Não troca automaticamente para outro modelo ou para a demonstração.

## Diagnóstico

| Comando | O que verifica |
| --- | --- |
| `npm.cmd run diagnostico:openrouter` | Verifica a chave em `GET /api/v1/key` sem gerar texto ou vetores. A autenticação, sozinha, não comprova saldo ou permissão para os modelos. |
| `npm.cmd run diagnostico:openrouter -- --gerar` | Faz uma geração com texto fictício e solicita um vetor. Pode consumir créditos. |
| `npm.cmd run check` | Executa a análise de código, compilação e testes automatizados. Os testes de OpenRouter simulam o transporte HTTP. |

Se receber **401**, confira se a chave é válida. Em **402**, confira o saldo e o limite da chave. Em **403**, revise as permissões da conta e as políticas de acesso. Em **429**, aguarde para tentar novamente. Se o modelo recusar o formato, volte aos modelos padrão e confira se estão disponíveis na conta. Em caso de falha de conexão, confira o acesso do servidor a `https://openrouter.ai`. Para erros ao iniciar o servidor, confira se as portas 3001 e 5173 estão livres.

## Integração pelo servidor

Para quem já administra o backend, a fábrica aceita `AI_PROVIDER=openrouter` com as variáveis acima fornecidas ao processo do servidor. O comando local `npm run openrouter` é destinado a desenvolvimento. Para configuração manual, use banco separado do Ollama, desative `AUTO_SEED` e `ALLOW_DEMO_DATA`, aplique as migrações e carregue o catálogo. O comando `npm run setup:connected` também prepara os documentos e pode consumir créditos. Em produção, mantenha as exigências existentes de PostgreSQL e HTTPS e restrinja o acesso ao serviço antes de disponibilizar uma chave paga.

- [Autenticação e proteção de chaves](https://openrouter.ai/docs/api/reference/authentication)
- [Modelos no OpenRouter](https://openrouter.ai/models)
- [Modelo de conversa](https://openrouter.ai/openai/gpt-4.1-mini)
- [Modelo de vetores](https://openrouter.ai/openai/text-embedding-3-small)
