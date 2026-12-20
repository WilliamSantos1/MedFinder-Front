# IA local no Windows

Abra o [Ollama](https://ollama.com/download/windows) pelo menu Iniciar. Abra o CMD dentro da pasta extraída que contém `package.json`. Para a primeira execução, use Node.js 22.16 ou superior e execute o comando abaixo.

```cmd
npm ci && npm run ia
```

O comando verifica se o serviço local responde, baixa os modelos ausentes, prepara o ambiente, indexa o catálogo, testa a geração e inicia o aplicativo. Se for preciso baixar ambos os modelos, o volume aproximado é 2,5 GB. Na primeira inicialização, espere o CMD informar que o servidor da API está pronto. Acesse [localhost:5173](http://localhost:5173).

Nas próximas vezes, mantenha o Ollama aberto e use `npm run dev`. O comando `npm run ia` pode ser repetido para preparar o índice novamente depois de corrigir um problema de instalação. Pare o processo anterior com Ctrl+C antes de reabrir o projeto.

## Como conferir

1. No cabeçalho do chat, confira **IA local · Ollama**.
2. Envie uma queixa fictícia. Por exemplo, “Olá, meu filho está com dor de cabeça”.
3. Clique no nome do modelo abaixo da resposta. O detalhe mostra o tempo medido e se houve busca no índice das clínicas.
4. Para conferir pelo CMD, veja as linhas “MedFinder · processamento do turno”. Quando a geração termina com uma resposta válida, aparece `inference=completed`. A primeira pergunta deve trazer `clinicRag=skipped`.

[Exemplo comprovado no navegador](IA-E-CATALOGO.md)

## Configuração e diagnóstico

Após instalar as dependências, execute `npm.cmd run diagnostico` para testar o modelo sem abrir o site. Se a API estiver no ar e o chat falhar, consulte o [guia de códigos e testes de conversa](CONVERSA-E-DIAGNOSTICO.md).

- **Ollama indisponível** — abra o aplicativo pelo menu Iniciar. Em outra janela do CMD, execute `ollama list` para conferir os modelos disponíveis. Se instalou o Ollama agora, reabra o CMD.
- **Ainda em demonstração** — pare o servidor anterior. Confira se abriu a pasta desta revisão e se a variável `AI_PROVIDER` não está fixada em `demo` no sistema ou no arquivo `.env`. O comando `set AI_PROVIDER=ollama` no CMD aplica o provedor apenas à janela atual.
- **Início sem índice textual** — o Qwen pode interpretar a conversa mesmo sem o índice. O catálogo SQL continua disponível. Para refazer a preparação, execute `npm run ia` com a internet disponível para baixar os modelos que faltarem.
- **Configuração anterior** — use uma pasta nova. O comando de preparação mantém um `.env` local já configurado com Ollama. Se houver outro provedor, ele cria uma cópia local de segurança com o nome `.env.backup-...` e instala a configuração local. Evite compartilhar arquivos de ambiente, inclusive as cópias de segurança. Ambientes com banco externo ou em produção exigem configuração própria.

O padrão de desenvolvimento é `qwen3:1.7b` para conversa e `bge-m3` para documentos do catálogo. O instalador cria o arquivo local com os ajustes necessários. Veja a [configuração dos ambientes](ATIVACAO.md). O modo OpenAI é separado, exige configuração própria e autorização na interface. Para testar a versão determinística isoladamente, use `set AI_PROVIDER=demo` em outra janela do CMD e execute `npm run dev` nessa mesma janela com a aplicação anterior encerrada.
