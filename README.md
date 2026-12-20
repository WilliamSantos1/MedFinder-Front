<a name="inicio"></a>
<div align="center">

# MedFinder 3.0 · Assistente de saúde

<p>
  <img src="docs/readme/capa.svg" alt="MedFinder — Da conversa à escolha do atendimento" width="100%">
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-08799a?style=for-the-badge&amp;logo=react&amp;logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-6-305da8?style=for-the-badge&amp;logo=typescript&amp;logoColor=white" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Node.js-22.16%2B-2c7341?style=for-the-badge&amp;logo=nodedotjs&amp;logoColor=white" alt="Node.js 22.16 ou superior">
  <br>
  <img src="https://img.shields.io/badge/Fastify-5-20282b?style=for-the-badge&amp;logo=fastify&amp;logoColor=white" alt="Fastify 5">
  <img src="https://img.shields.io/badge/PostgreSQL-pgvector-285880?style=for-the-badge&amp;logo=postgresql&amp;logoColor=white" alt="PostgreSQL e pgvector">
  <img src="https://img.shields.io/badge/IA-Ollama-0c6051?style=for-the-badge&amp;logo=ollama&amp;logoColor=white" alt="IA local com Ollama">
</p>

<p>
  <a href="#previa"><strong>Prévia</strong></a> ·
  <a href="#recursos"><strong>Funcionalidades</strong></a> ·
  <a href="#ia"><strong>IA e RAG</strong></a> ·
  <a href="#catalogo"><strong>Catálogo</strong></a> ·
  <a href="#executar"><strong>Como executar</strong></a> ·
  <a href="#equipe"><strong>Equipe</strong></a>
</p>

</div>

---

## 📌 Sobre o projeto

> “Sei o que estou sentindo, mas qual especialista devo procurar? E onde encontro uma clínica que aceita meu convênio?”

O **MedFinder** é uma aplicação web desenvolvida na disciplina de **Extensão 3** para ajudar a responder a essas duas perguntas. A pessoa descreve o que está sentindo, complementa o relato quando necessário e recebe uma sugestão de especialidade. Em seguida, pode comparar clínicas por cidade, convênio e proximidade.

O catálogo reúne **34 especialidades** em quatro cidades do Ceará. Quem já sabe qual atendimento procura pode ir direto a **Encontrar clínicas** e buscar por nome, bairro ou endereço.

<table width="100%">
  <tr align="center">
    <td width="25%"><h2>🏥 50</h2>Unidades</td>
    <td width="25%"><h2>🩺 34</h2>Áreas</td>
    <td width="25%"><h2>📍 4</h2>Cidades</td>
    <td width="25%"><h2>💳 35</h2>Planos</td>
  </tr>
</table>

> [!IMPORTANT]
> O MedFinder é um projeto acadêmico de orientação. A sugestão pode conter erros. O sistema não faz diagnósticos, não prescreve medicamentos e não substitui uma avaliação profissional.

---

<a name="previa"></a>

## ▶️ Demonstração do projeto

<table width="100%">
  <tr align="center">
    <th width="12%">Ícone</th>
    <th width="38%">Material</th>
    <th width="50%">Acesso</th>
  </tr>
  <tr align="center">
    <td>🎬</td>
    <td><strong>MedFinder em funcionamento</strong></td>
    <td><a href="docs/readme/medfinder.gif">Abrir a demonstração ampliada</a></td>
  </tr>
  <tr align="center">
    <td>💬</td>
    <td><strong>Conversa com IA local</strong></td>
    <td><a href="docs/evidencias/conversa-local.png">Ver a captura com o Qwen no Ollama</a></td>
  </tr>
  <tr align="center">
    <td>🎓</td>
    <td><strong>Apresentação da disciplina</strong></td>
    <td><a href="docs/ROTEIRO-DEMO.md">Abrir o roteiro de 8 a 10 minutos</a></td>
  </tr>
</table>

<p align="center">
  <a href="docs/readme/medfinder.gif"><img width="100%" src="docs/readme/medfinder.gif" alt="Tela inicial, relato fictício sobre um filho, pergunta sobre a idade, sugestão de Pediatria, consulta à memória e busca de clínicas"></a>
  <br>
  <em>Os GIFs mostram a aplicação em modo de demonstração, com relatos fictícios e respostas locais sem IA generativa.</em>
</p>

## 🖼️ Prévia da conversa

<table width="100%">
  <tr align="center">
    <th width="47%">💬 Como usar o assistente</th>
    <th width="53%">🩺 Atendimento passo a passo</th>
  </tr>
  <tr>
    <td><strong>01 · Descreva a queixa</strong><br>“Meu filho está com coriza.”</td>
    <td rowspan="5" align="center" valign="middle">
      <a href="docs/readme/conversa.gif"><img src="docs/readme/conversa.gif" width="100%" alt="O assistente confirma a idade, sugere Pediatria, mostra a ficha de uma clínica e recorda os 12 anos"></a>
      <br><a href="docs/readme/conversa.gif">Ampliar conversa</a>
    </td>
  </tr>
  <tr>
    <td><strong>02 · Complete o relato</strong><br>O assistente pergunta a idade. A pessoa responde “12 anos”.</td>
  </tr>
  <tr>
    <td><strong>03 · Veja a sugestão</strong><br>Neste exemplo, o chat sugere Pediatria e mostra opções do catálogo.</td>
  </tr>
  <tr>
    <td><strong>04 · Consulte a memória</strong><br>“Quantos anos tem o meu filho?” O assistente recupera os 12 anos.</td>
  </tr>
  <tr>
    <td>
      <strong>⌨️ Controles</strong><br>
      <kbd>Enter</kbd> Enviar mensagem<br>
      <kbd>Shift</kbd> + <kbd>Enter</kbd> Quebrar linha<br>
      <strong>＋ Nova conversa</strong> Limpar o contexto
    </td>
  </tr>
</table>

---

<a name="recursos"></a>

## 🧩 Funcionalidades principais

Clique em qualquer GIF para ver os detalhes da interface.

<table width="100%">
  <tr align="center">
    <th width="21%">Funcionalidade</th>
    <th width="43%">Como funciona</th>
    <th width="36%">GIF</th>
  </tr>
  <tr>
    <td align="center">💬<br><strong>Memória e entrevista</strong></td>
    <td>O assistente relaciona a idade à pessoa mencionada e usa as mensagens anteriores para interpretar respostas curtas. Uma pergunta sobre a idade pode ser respondida sem reiniciar a entrevista.</td>
    <td align="center"><a href="docs/readme/memoria.gif"><img src="docs/readme/memoria.gif" width="100%" alt="O usuário informa 12 anos e o chat recupera a idade na mensagem seguinte"></a></td>
  </tr>
  <tr>
    <td align="center">🎛️<br><strong>Filtros combinados</strong></td>
    <td>Cidade, convênio e especialidade podem ser usados juntos. A contagem muda a cada seleção, e os filtros escolhidos continuam ativos.</td>
    <td align="center"><a href="docs/readme/filtros.gif"><img src="docs/readme/filtros.gif" width="100%" alt="A lista passa de 50 para 39, 10 e 3 opções com os filtros Fortaleza, Unimed e Oftalmologia"></a></td>
  </tr>
  <tr>
    <td align="center">🔍<br><strong>Busca no catálogo</strong></td>
    <td>O campo de busca aceita nome, bairro ou endereço. No exemplo, “Aldeota” encontra 15 opções e “Massilon” localiza uma clínica.</td>
    <td align="center"><a href="docs/readme/busca.gif"><img src="docs/readme/busca.gif" width="100%" alt="Busca por bairro e por parte do nome de uma clínica"></a></td>
  </tr>
  <tr>
    <td align="center">🏥<br><strong>Ficha da unidade</strong></td>
    <td>Cada ficha reúne as informações disponíveis sobre a unidade. A fonte e a data de consulta permitem conferir especialidades, convênios e formas de contato.</td>
    <td align="center"><a href="docs/readme/clinicas.gif"><img src="docs/readme/clinicas.gif" width="100%" alt="Fichas com bairro, especialidades, telefone, convênios e fonte do cadastro"></a></td>
  </tr>
  <tr>
    <td align="center">👍<br><strong>Feedback</strong></td>
    <td>A pessoa pode avaliar a resposta com “Sim” ou “Não”, atualizar o voto e, depois da visita, avaliar a clínica indicada.</td>
    <td align="center"><a href="docs/readme/feedback.gif"><img src="docs/readme/feedback.gif" width="100%" alt="O usuário seleciona Sim e o sistema confirma o registro do voto"></a></td>
  </tr>
</table>

### 🗺️ Localização e rotas

Com a localização autorizada, o catálogo pode ordenar as unidades por **distância em linha reta**. Quando há coordenadas disponíveis, o botão **Como chegar** abre o mapa com o trajeto de carro, a distância e o tempo estimado.

A consulta de rota envia as coordenadas de origem e destino ao serviço externo **OSRM**. O mapa utiliza **Leaflet** e **OpenStreetMap**. A posição usada pelo MedFinder é temporária.

---

<a name="ia"></a>

## 🧠 Como o MedFinder processa uma mensagem

“12 anos” pode indicar a idade de alguém ou há quanto tempo um sintoma começou. Por isso, o assistente usa o histórico da aba para identificar de quem se fala e qual queixa está em discussão. Se a pessoa mudar de “meu filho” para “agora sou eu”, o sistema separa os relatos.

<table width="100%">
  <tr align="center">
    <th width="29%">Etapa</th>
    <th width="71%">Responsabilidade</th>
  </tr>
  <tr>
    <td><strong>01 · 💬 Contexto</strong></td>
    <td>Relaciona respostas curtas à pergunta anterior e separa as informações de pessoas diferentes. Recarregar a página ou clicar em <strong>Nova conversa</strong> encerra a memória da sessão.</td>
  </tr>
  <tr>
    <td><strong>02 · 🛡️ Segurança</strong></td>
    <td>Verifica sinais de alerta e pedidos de prescrição antes de buscar clínicas ou chamar o modelo. Um alerta pode interromper o fluxo de indicação.</td>
  </tr>
  <tr>
    <td><strong>03 · 🔀 Intenção</strong></td>
    <td>Distingue um relato de sintomas, uma pergunta sobre a conversa e uma busca direta, como “Quais clínicas aceitam Unimed?”.</td>
  </tr>
  <tr>
    <td><strong>04 · 🤖 Entrevista com IA</strong></td>
    <td>Nos modos com IA, o modelo pode redigir a resposta, propor perguntas e sugerir uma especialidade. Se faltarem dados relevantes, o chat pede até dois esclarecimentos por vez.</td>
  </tr>
  <tr>
    <td><strong>05 · 🩺 Encaminhamento</strong></td>
    <td>O servidor valida a indicação com base no relato. Quando os detalhes ainda não apontam para uma área específica, pode sugerir avaliação inicial com clínico geral.</td>
  </tr>
  <tr>
    <td><strong>06 · 🏥 Catálogo e RAG</strong></td>
    <td>O SQL seleciona as unidades compatíveis. Quando habilitada, a busca documental recupera informações apenas das unidades selecionadas.</td>
  </tr>
</table>

### 🔎 Quando entram a IA, a memória e o RAG?

| Exemplo na mesma conversa | O que o sistema pode fazer |
| --- | --- |
| “Meu filho está com dor de cabeça.” | Usar o modelo para interpretar o relato e perguntar a idade quando ela for relevante. |
| “Ele tem 12 anos.” | Associar a informação ao filho e continuar a conversa sem repetir a pergunta. |
| “Quantos anos ele tem?” | Recuperar a idade da conversa. Essa consulta pode ser resolvida sem nova geração e sem listar clínicas. |
| “Quais clínicas aceitam Unimed?” | Consultar diretamente os cadastros, sem precisar de uma entrevista sobre sintomas. |

**O RAG é restrito ao catálogo de clínicas.** A busca usa os nomes das unidades selecionadas e a especialidade, quando disponível. O relato dos sintomas fica fora da consulta vetorial. A escolha da especialidade acontece antes dessa etapa.

Para conferir o que ocorreu em cada resposta, expanda os **detalhes de processamento** no chat. O painel informa a participação do modelo, o tempo de execução e a consulta aos documentos.

<table width="100%">
  <tr align="center">
    <th width="50%">🤖 Entrevista com o modelo local</th>
    <th width="50%">🧠 Recuperação da memória</th>
  </tr>
  <tr align="center">
    <td><a href="docs/evidencias/conversa-local.png"><img src="docs/evidencias/conversa-local.png" alt="Captura do projeto durante uma conversa com o modelo local" width="100%"></a></td>
    <td><a href="docs/evidencias/memoria-local.png"><img src="docs/evidencias/memoria-local.png" alt="Captura do projeto mostrando a recuperação de uma informação da conversa" width="100%"></a></td>
  </tr>
</table>

As capturas acima e o [registro de processamento](docs/evidencias/processamento.json) fazem parte das evidências do projeto. Na primeira chamada registrada, o modelo `qwen3:1.7b` gerou **uma pergunta** em **2,83 s**. A terceira interação dispensou uma nova chamada ao modelo. Os tempos variam conforme o equipamento.

---

<a name="catalogo"></a>

## 📊 Cobertura do catálogo

A versão 3.0 reúne dados de unidades da Região Metropolitana de Fortaleza e lista 35 nomes de convênios e planos. Os números abaixo correspondem à [base distribuída com o projeto](data/clinics.public.json).

<table width="100%">
  <tr align="center">
    <th colspan="2" width="41%">📍 Unidades por cidade</th>
    <th colspan="2" width="59%">📚 Dados disponíveis</th>
  </tr>
  <tr>
    <td width="29%">Fortaleza</td><td width="12%" align="center">39</td>
    <td width="47%">Documentos para o RAG</td><td width="12%" align="center">50</td>
  </tr>
  <tr>
    <td>Maracanaú</td><td align="center">5</td>
    <td>Unidades com coordenadas verificadas</td><td align="center">35</td>
  </tr>
  <tr>
    <td>Eusébio</td><td align="center">5</td>
    <td>Vínculos entre profissionais e unidades</td><td align="center">96</td>
  </tr>
  <tr>
    <td>Caucaia</td><td align="center">1</td>
    <td>Nomes distintos de profissionais</td><td align="center">85</td>
  </tr>
  <tr>
    <td><strong>Total</strong></td><td align="center"><strong>50</strong></td>
    <td>Endereços de fontes públicas</td><td align="center">39</td>
  </tr>
</table>

Uma especialidade reconhecida pelo assistente pode ainda não ter uma unidade cadastrada. Se nenhum resultado atender aos critérios, o sistema mantém a sugestão e os filtros. A pessoa decide se quer ampliar a busca.

> Confirme o convênio, a agenda e o profissional diretamente com a unidade. Os dados refletem a data de consulta indicada em cada ficha.

---

## 🛠️ Tecnologias utilizadas

<table width="100%">
  <tr align="center">
    <th width="17%">Ícones</th>
    <th width="30%">Tecnologia</th>
    <th width="53%">Aplicação no MedFinder</th>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg" width="31" height="31" alt="react">&nbsp;&nbsp;<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg" width="31" height="31" alt="typescript"></td>
    <td align="center"><strong>React 19 e TypeScript</strong></td>
    <td>Componentes do chat, filtros, estado da conversa e contratos compartilhados.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vitejs/vitejs-original.svg" width="31" height="31" alt="vitejs">&nbsp;&nbsp;<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/tailwindcss/tailwindcss-original.svg" width="31" height="31" alt="tailwindcss"></td>
    <td align="center"><strong>Vite e Tailwind CSS</strong></td>
    <td>Servidor de desenvolvimento, compilação da interface e estilos responsivos.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nodejs/nodejs-original.svg" width="31" height="31" alt="nodejs">&nbsp;&nbsp;<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/fastify/fastify-original.svg" width="31" height="31" alt="fastify"></td>
    <td align="center"><strong>Node.js, Fastify e Zod</strong></td>
    <td>API, validação das mensagens e coordenação das etapas de atendimento.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.simpleicons.org/ollama/208B7C" width="31" height="31" alt="ollama">&nbsp;&nbsp;<img src="https://cdn.simpleicons.org/openrouter/208B7C" width="31" height="31" alt="openrouter"></td>
    <td align="center"><strong>Ollama e OpenRouter</strong></td>
    <td>Geração local ou online. O servidor também aceita integração direta com a OpenAI.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/postgresql/postgresql-original.svg" width="31" height="31" alt="postgresql"></td>
    <td align="center"><strong>PostgreSQL, PGlite e pgvector</strong></td>
    <td>Catálogo relacional e busca por similaridade nos documentos das unidades.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.simpleicons.org/leaflet/269960" width="31" height="31" alt="leaflet"></td>
    <td align="center"><strong>Leaflet e OSRM</strong></td>
    <td>Visualização do mapa e cálculo de rotas até as clínicas.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vitest/vitest-original.svg" width="31" height="31" alt="vitest">&nbsp;&nbsp;<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/playwright/playwright-original.svg" width="31" height="31" alt="playwright"></td>
    <td align="center"><strong>Vitest e Playwright</strong></td>
    <td>Testes das regras, integração da API e simulação de jornadas no navegador.</td>
  </tr>
</table>

---

## 📁 Estrutura do projeto

```text
MedFinder-Front/
├── data/                  # Unidades, documentos e casos de regressão
├── docs/                  # Guias, evidências e relatórios da disciplina
│   └── readme/            # Capa e demonstrações em GIF
├── e2e/                   # Testes de navegação com Playwright
├── public/                # Arquivos estáticos
├── scripts/               # Inicialização, diagnóstico e auditoria
├── server/
│   ├── ai/                # Integração com os provedores de IA
│   ├── db/                # Persistência e consultas ao catálogo
│   ├── domain/            # Regras de contexto, segurança e encaminhamento
│   ├── rag/               # Indexação e recuperação de documentos
│   └── services/          # Fluxo do chat e serviços da aplicação
├── shared/                # Contratos e tipos compartilhados
├── src/
│   ├── components/        # Componentes reutilizáveis
│   ├── features/          # Conversa, catálogo e mapa
│   └── hooks/             # Estado e interações do navegador
├── tests/                 # Testes unitários e de integração
└── package.json           # Dependências e comandos do projeto
```

---

<a name="executar"></a>

## 🚀 Como executar

### 1. Preparar o projeto

Instale o [Node.js](https://nodejs.org/) **22.16 ou superior**. Para baixar o repositório, use o [Git](https://git-scm.com/downloads).

```bash
git clone https://github.com/WilliamSantos1/MedFinder-Front.git
cd MedFinder-Front
```

Se o projeto já estiver aberto no VS Code, vá em **Terminal → Novo Terminal** e confira se a pasta contém `package.json`. Instale as dependências uma vez.

```powershell
npm.cmd ci
```

Os comandos abaixo usam Windows. No Linux ou macOS, use `npm` e `npx` no lugar de `npm.cmd` e `npx.cmd`.

### 2. Escolher um modo de execução

| Modo | Comando | Requisito |
| --- | --- | --- |
| 🟢 **IA local** | `npm.cmd run ia` | [Ollama](https://ollama.com/download/windows) instalado e aberto. |
| 🌐 **IA online** | `npm.cmd run openrouter` | Internet e chave do OpenRouter. |
| 🧪 **Demo** | Veja os passos abaixo. | Use o **CMD**. Dispensa modelos. |

<details>
  <summary><strong>🟢 Ollama • modelos e primeira execução</strong></summary>

O comando `npm.cmd run ia` baixa os modelos que faltam, prepara o catálogo e verifica a geração antes de iniciar a aplicação. Reserve cerca de **2,5 GB** para os modelos.

| Função | Modelo padrão |
| --- | --- |
| Conversa e perguntas | `qwen3:1.7b` |
| Vetores dos documentos das clínicas | `bge-m3` |

Nas próximas execuções, abra o Ollama e rode `npm.cmd run dev`. Para verificar a conexão, a geração e os documentos, use `npm.cmd run diagnostico`. Consulte o [guia do Ollama](docs/OLLAMA.md) para ajustes de configuração.

</details>

<details>
  <summary><strong>🌐 OpenRouter • chave, privacidade e busca documental</strong></summary>

Digite a chave apenas no terminal quando o comando solicitar. A entrada fica oculta. A configuração padrão usa `openai/gpt-4.1-mini` para geração e `openai/text-embedding-3-small` para vetores.

Para preparar os documentos do catálogo, pare o servidor com <kbd>Ctrl</kbd> + <kbd>C</kbd> e execute `npm.cmd run openrouter -- --rag`. O comando `npm.cmd run diagnostico:openrouter` verifica a configuração.

Com autorização, o relato e o contexto da conversa são enviados ao serviço externo. Geração e vetores podem consumir créditos. Use casos fictícios em demonstrações e mantenha a chave fora do Git.

Consulte o [guia do OpenRouter](docs/OPENROUTER.md) ou a [configuração manual dos provedores](docs/ATIVACAO.md).

</details>

<details>
  <summary><strong>🧪 Demonstração • reproduzir os GIFs sem instalar modelos</strong></summary>

No Windows, abra um terminal do tipo **Prompt de Comando (CMD)**. Execute as duas linhas na mesma janela.

```cmd
set "AI_PROVIDER=demo"
npm.cmd run dev
```

No Linux ou macOS, execute `AI_PROVIDER=demo npm run dev`. Confira o indicador **Demonstração** na tela. Para trocar de modo, encerre o processo e abra um terminal novo.

</details>

### 3. Abrir o MedFinder

Aguarde a inicialização e acesse [**http://localhost:5173**](http://localhost:5173). A API usa a porta `3001`. Para encerrar, pressione <kbd>Ctrl</kbd> + <kbd>C</kbd>.

---

## 🧪 Testes e validação

<table width="100%">
  <tr align="center">
    <th width="48%">O que conferir</th>
    <th width="52%">Comandos</th>
  </tr>
  <tr>
    <td><strong>Qualidade do código</strong><br>Lint, compilação e testes automatizados.</td>
    <td><code>npm.cmd run check</code></td>
  </tr>
  <tr>
    <td><strong>Navegador</strong><br>Fluxos da interface no computador e no celular.</td>
    <td><code>npx.cmd playwright install chromium</code><br><code>npm.cmd run test:e2e</code></td>
  </tr>
  <tr>
    <td><strong>Catálogo</strong><br>Unidades, cobertura, coordenadas e documentos.</td>
    <td><code>npm.cmd run audit:catalog</code></td>
  </tr>
  <tr>
    <td><strong>Roteamento</strong><br>Casos de regressão e tempo de processamento do roteador.</td>
    <td><code>npm.cmd run audit:routing</code><br><code>npm.cmd run benchmark:routing</code></td>
  </tr>
  <tr>
    <td><strong>IA local</strong><br>Memória e encaminhamentos com o Ollama e o Qwen disponíveis.</td>
    <td><code>npm.cmd run test:conversa</code><br><code>npm.cmd run test:especialidades</code></td>
  </tr>
</table>

Na verificação da versão documentada, **65 de 65 casos** da [base de regressão](data/routing-regression-cases.json) passaram na auditoria de roteamento. Esse resultado mede o comportamento do software nos casos previstos. A validação clínica exige avaliação profissional independente.

### 🎯 Roteiro rápido para a apresentação

| Ação | Resultado a observar |
| --- | --- |
| Escreva “Meu filho está com coriza” e responda “12 anos”. | O chat usa a idade para contextualizar a sugestão. |
| Pergunte “Quantos anos tem o meu filho?”. | A resposta recupera a idade sem repetir a lista de clínicas. |
| Clique em **Nova conversa** e pergunte a idade novamente. | A informação da conversa anterior deixa de estar disponível. |
| Em **Encontrar clínicas**, selecione **Fortaleza → Unimed → Oftalmologia**. | Na base distribuída, o total passa de **50** para **39**, depois **10** e finalmente **3** unidades. |

---

## 📚 Documentação complementar

| Área | Materiais |
| --- | --- |
| 🏗️ Arquitetura | [Visão geral](docs/ARQUITETURA-3.0.md) · [API](docs/API.md) · [Feedback](docs/FEEDBACK.md) |
| 💬 Conversa | [Memória e entrevista](docs/MEMORIA-E-ENTREVISTA.md) · [Especialidades](docs/ESPECIALIDADES.md) · [Diagnóstico do chat](docs/CONVERSA-E-DIAGNOSTICO.md) |
| 🏥 Catálogo | [IA e catálogo](docs/IA-E-CATALOGO.md) · [Dados e origem](docs/CATALOGO-3.0.md) · [Fontes](docs/FONTES-3.0.md) · [Documentos das clínicas](data/clinic-documents.public.json) |
| 🧪 Avaliação | [Matriz de cobertura](docs/MATRIZ-COBERTURA.md) · [Métricas](docs/VALIDACAO-3.0.md) · [Validação do artefato](docs/VALIDACAO-ARTEFATO.md) |
| 🎓 Entrega | [Critérios da disciplina](docs/CRITERIOS-AVALIACAO.md) · [Relatório final](docs/RELATORIO-FINAL.md) · [Notas da versão 3.0](docs/RELEASE-NOTES-3.0.md) |

---

<a name="equipe"></a>

## 👨‍💻 Autoria

Contribuições registradas no [histórico do MedFinder](https://github.com/WilliamSantos1/MedFinder-Front/commits/main/). Clique no avatar para abrir o perfil ou no texto para ver os commits.

<div align="left">
  <a href="https://github.com/WilliamSantos1"><img src="https://avatars.githubusercontent.com/u/179257118?v=4&amp;s=144" alt="Perfil de WilliamSantos1" width="72" height="72" align="middle"></a>
  &nbsp;&nbsp;
  <a href="https://github.com/WilliamSantos1/MedFinder-Front/commits/main/?author=WilliamSantos1"><img src="https://readme-typing-svg.demolab.com?font=Fira+Code&amp;weight=700&amp;size=18&amp;pause=2500&amp;color=16977F&amp;vCenter=true&amp;width=608&amp;height=72&amp;lines=WilliamSantos1+%7C+Mapa%2C+rotas+e+cart%C3%B5es+das+cl%C3%ADnicas" alt="WilliamSantos1 | Mapa, rotas e cartões das clínicas" width="78%" align="middle"></a>
</div>

<hr>

<div align="left">
  <a href="https://github.com/vitincmf"><img src="https://avatars.githubusercontent.com/u/213121293?v=4&amp;s=144" alt="Perfil de vitincmf" width="72" height="72" align="middle"></a>
  &nbsp;&nbsp;
  <a href="https://github.com/WilliamSantos1/MedFinder-Front/commits/main/?author=vitincmf"><img src="https://readme-typing-svg.demolab.com?font=Fira+Code&amp;weight=700&amp;size=18&amp;pause=2500&amp;color=16977F&amp;vCenter=true&amp;width=608&amp;height=72&amp;lines=vitincmf+%7C+Contexto+da+conversa+e+testes" alt="vitincmf | Contexto da conversa e testes" width="78%" align="middle"></a>
</div>

<hr>

<div align="left">
  <a href="https://github.com/o0-James-0o"><img src="https://avatars.githubusercontent.com/u/116586901?v=4&amp;s=144" alt="Perfil de o0-James-0o" width="72" height="72" align="middle"></a>
  &nbsp;&nbsp;
  <a href="https://github.com/WilliamSantos1/MedFinder-Front/commits/main/?author=o0-James-0o"><img src="https://readme-typing-svg.demolab.com?font=Fira+Code&amp;weight=700&amp;size=18&amp;pause=2500&amp;color=16977F&amp;vCenter=true&amp;width=608&amp;height=72&amp;lines=James+Taylor+%7C+OpenRouter+e+mem%C3%B3ria+da+conversa" alt="James Taylor | OpenRouter e memória da conversa" width="78%" align="middle"></a>
</div>

<hr>

<div align="left">
  <a href="https://github.com/Setanta01"><img src="https://avatars.githubusercontent.com/u/121433394?v=4&amp;s=144" alt="Perfil de Setanta01" width="72" height="72" align="middle"></a>
  &nbsp;&nbsp;
  <a href="https://github.com/WilliamSantos1/MedFinder-Front/commits/main/?author=Setanta01"><img src="https://readme-typing-svg.demolab.com?font=Fira+Code&amp;weight=700&amp;size=18&amp;pause=2500&amp;color=16977F&amp;vCenter=true&amp;width=608&amp;height=72&amp;lines=Setanta01+%7C+Avalia%C3%A7%C3%A3o+das+respostas+e+da+sess%C3%A3o" alt="Setanta01 | Avaliação das respostas e da sessão" width="78%" align="middle"></a>
</div>

---

<p align="center">
  <strong>MedFinder 3.0 · Extensão 3</strong><br>
  <a href="#inicio">⬆ Voltar ao início</a>
</p>
