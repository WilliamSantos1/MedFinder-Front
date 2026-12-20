# Configuração dos ambientes

Para o desenvolvimento, instale as dependências com `npm ci` e escolha um dos modos abaixo na raiz do projeto. Os comandos também funcionam como `npm.cmd` no Windows.

| Ambiente | Como iniciar | Configuração |
| --- | --- | --- |
| Ollama | `npm run ia` | Na primeira execução, o instalador cria o `.env` local, prepara os modelos e indexa o catálogo. |
| OpenRouter | `npm run openrouter` | O terminal solicita a chave sem exibi-la. Use `npm run openrouter -- --rag` para preparar o índice. |
| Demonstração | `AI_PROVIDER=demo npm run dev` | No CMD, execute `set "AI_PROVIDER=demo"` e depois `npm run dev` na mesma janela. |

A interface de desenvolvimento usa a porta 5173 e a API usa a 3001. Os valores padrão estão em [server/config.ts](../server/config.ts).

## Ollama

O instalador define `AI_PROVIDER=ollama`, `AUTO_SEED=false` e `AI_MAX_CONCURRENCY=1`. Os outros valores vêm da configuração do servidor. Para trocar os modelos, ajuste `OLLAMA_MODEL` e `OLLAMA_EMBEDDING_MODEL` no arquivo local. Se alterar o modelo de vetores, confira a dimensão e execute o preparo novamente.

Uma configuração de Ollama existente é preservada. Ao trocar de outro provedor local para Ollama, o instalador faz uma cópia do arquivo anterior. Se a configuração apontar para um servidor de produção ou banco externo, a troca automática é bloqueada.

Consulte os guias de [Ollama](OLLAMA.md) e [OpenRouter](OPENROUTER.md) para testar os modelos. Nunca publique `.env`, `.env.openrouter` ou cópias de segurança com credenciais.

## OpenAI direto

Para usar a API diretamente no desenvolvimento, configure `AI_PROVIDER=openai`, `OPENAI_API_KEY` e `DATA_DIR=./.data/connected` no servidor. Defina `AUTO_SEED=false` e `ALLOW_DEMO_DATA=false`. Execute `npm run setup:connected` para preparar os dados e `npm run dev` para iniciar. As chamadas ao provedor podem consumir créditos.

## PostgreSQL e Docker Compose

O [Compose](../compose.yaml) lê o `.env` da raiz. Para uma instalação de servidor, configure as variáveis abaixo antes de executar `docker compose up --build`.

| Variável | Valor esperado |
| --- | --- |
| `NODE_ENV` | `production` |
| `WEB_ORIGIN` | Origem HTTPS da interface, incluindo o domínio |
| `POSTGRES_PASSWORD` | Senha privada do banco, compatível com a URL de conexão montada pelo Compose |
| `DATABASE_SSL` | `false` para a rede interna deste Compose. Ative o TLS conforme a configuração de um banco externo. |
| `AI_PROVIDER` | `openai` ou `openrouter`, com a respectiva chave no servidor |
| `ALLOW_DEMO_DATA` e `AUTO_SEED` | `false` para ambas |

O Compose define `DATABASE_URL` para o banco interno e vincula a porta 3001 à interface local. O serviço executa as migrações ao iniciar. Configure o acesso HTTPS e carregue o catálogo antes de disponibilizar a aplicação. Em uma instalação sem Compose, forneça a URL do PostgreSQL diretamente ao servidor.
