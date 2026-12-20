<a name="inicio"></a>
<div align="center">

# MedFinder 3.0 · Assistente de saúde

<p>
  <img src="docs/readme/capa.svg" alt="MedFinder — Da conversa à escolha do atendimento" width="100%">
</p>

<p>
  <img src="https://img.shields.io/badge/React%2019-61DAFB?style=for-the-badge&amp;logo=react&amp;logoColor=081923" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript%206-3178C6?style=for-the-badge&amp;logo=typescript&amp;logoColor=white" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Node.js%2022.16%2B-388E3C?style=for-the-badge&amp;logo=nodedotjs&amp;logoColor=white" alt="Node.js 22.16+">
  <br>
  <img src="https://img.shields.io/badge/Fastify%205-000000?style=for-the-badge&amp;logo=fastify&amp;logoColor=white" alt="Fastify 5">
  <img src="https://img.shields.io/badge/PostgreSQL%20%2B%20pgvector-336791?style=for-the-badge&amp;logo=postgresql&amp;logoColor=white" alt="PostgreSQL + pgvector">
  <img src="https://img.shields.io/badge/Ollama%20%C2%B7%20IA%20local-FFFFFF?style=for-the-badge&amp;logo=ollama&amp;logoColor=black" alt="Ollama · IA local">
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
    <td width="25%" align="center" valign="middle">
      <img src="docs/readme/indicadores/unidades.svg" alt="50" width="100%" height="84"><br>
      Unidades
    </td>
    <td width="25%" align="center" valign="middle">
      <img src="docs/readme/indicadores/areas.svg" alt="34" width="100%" height="84"><br>
      Áreas
    </td>
    <td width="25%" align="center" valign="middle">
      <img src="docs/readme/indicadores/cidades.svg" alt="4" width="100%" height="84"><br>
      Cidades
    </td>
    <td width="25%" align="center" valign="middle">
      <img src="docs/readme/indicadores/planos.svg" alt="35" width="100%" height="84"><br>
      Planos
    </td>
  </tr>
</table>

> [!IMPORTANT]
> O MedFinder é um projeto acadêmico de orientação. A sugestão pode conter erros. O sistema não faz diagnósticos, não prescreve medicamentos e não substitui uma avaliação profissional.

---

<a name="previa"></a>

## ▶️ Demonstração do projeto

<table width="100%">
  <tr align="center">
    <th width="37%">O que observar<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="63%">MedFinder em funcionamento<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
  </tr>
  <tr>
    <td><strong>01 · Conversa</strong><br>A idade do filho ajuda a orientar a sugestão de especialidade.</td>
    <td rowspan="3" valign="middle" align="center">
      <a href="docs/readme/medfinder.gif"><img src="docs/readme/medfinder.gif" alt="Do relato inicial à indicação de Pediatria e à busca por clínicas no catálogo" width="100%"></a>
      <br><a href="docs/readme/medfinder.gif">Ampliar demonstração</a>
    </td>
  </tr>
  <tr>
    <td><strong>02 · Catálogo</strong><br>A busca combina cidade, convênio e especialidade.</td>
  </tr>
  <tr>
    <td><strong>03 · Apresentação</strong><br><a href="docs/evidencias/conversa-local.png">Conversa com o Qwen</a><br><a href="docs/ROTEIRO-DEMO.md">Roteiro de 8 a 10 minutos</a></td>
  </tr>
</table>

<p align="center"><em>Os GIFs mostram o modo de demonstração, com relatos fictícios e respostas locais sem IA generativa.</em></p>

## 🖼️ Prévia da conversa

<table width="100%">
  <tr align="center">
    <th width="47%">💬 Como usar o assistente<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="53%">🩺 Atendimento passo a passo<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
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
    <th width="21%">Recurso<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="43%">Como funciona<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="36%">GIF<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
  </tr>
  <tr>
    <td align="center">💬<br><strong>Memória e entrevista</strong></td>
    <td>O assistente relaciona a idade à pessoa mencionada e usa as mensagens anteriores para interpretar respostas curtas. Uma pergunta sobre a idade pode ser respondida sem reiniciar a entrevista.</td>
    <td align="center"><a href="docs/readme/memoria.gif"><img src="docs/readme/memoria.gif" width="100%" alt="O usuário informa 12 anos e o chat recupera a idade na mensagem seguinte"></a></td>
  </tr>
  <tr>
    <td align="center">🎛️<br><strong>Filtros</strong></td>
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

A resposta “12 anos” pode indicar a idade de alguém ou há quanto tempo um sintoma começou. Por isso, o assistente usa o histórico da aba para identificar de quem se fala e qual queixa está em discussão. Se a pessoa mudar de “meu filho” para “agora sou eu”, o sistema separa os relatos.

<table width="100%">
  <tr align="center">
    <th width="29%">Etapa<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="71%">Responsabilidade<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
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

<table width="100%">
  <tr align="center">
    <th width="40%">Exemplo na mesma conversa<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="60%">O que o sistema pode fazer<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
  </tr>
  <tr>
    <td>“Meu filho está com dor de cabeça.”</td>
    <td>Usar o modelo para interpretar o relato e perguntar a idade quando ela for relevante.</td>
  </tr>
  <tr>
    <td>“Ele tem 12 anos.”</td>
    <td>Associar a informação ao filho e continuar a conversa sem repetir a pergunta.</td>
  </tr>
  <tr>
    <td>“Quantos anos ele tem?”</td>
    <td>Recuperar a idade da conversa. Essa consulta pode ser resolvida sem nova geração e sem listar clínicas.</td>
  </tr>
  <tr>
    <td>“Quais clínicas aceitam Unimed?”</td>
    <td>Consultar diretamente os cadastros, sem precisar de uma entrevista sobre sintomas.</td>
  </tr>
</table>

**O RAG é restrito ao catálogo de clínicas.** A busca usa os nomes das unidades selecionadas e a especialidade, quando disponível. O relato dos sintomas fica fora da consulta vetorial. A escolha da especialidade acontece antes dessa etapa.

Para conferir o que ocorreu em cada resposta, expanda os **detalhes de processamento** no chat. O painel informa a participação do modelo, o tempo de execução e a consulta aos documentos.

<table width="100%">
  <tr align="center">
    <th width="50%">🤖 Entrevista com o modelo local<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="50%">🧠 Recuperação da memória<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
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
    <th colspan="2" width="41%">📍 Unidades por cidade<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th colspan="2" width="59%">📚 Dados disponíveis<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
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
    <th width="17%">Logo<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="30%">Tecnologia<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="53%">Aplicação no MedFinder<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg" width="31" height="31" alt="react"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg" width="31" height="31" alt="typescript"></td>
    <td align="center"><strong>React 19 e TypeScript</strong></td>
    <td>Telas do chat, filtros, estado da conversa e tipos comuns à API e à interface.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vitejs/vitejs-original.svg" width="31" height="31" alt="vitejs"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/tailwindcss/tailwindcss-original.svg" width="31" height="31" alt="tailwindcss"></td>
    <td align="center"><strong>Vite e Tailwind CSS</strong></td>
    <td>Servidor local, build da interface e estilos para telas de vários tamanhos.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nodejs/nodejs-original.svg" width="31" height="31" alt="nodejs"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/fastify/fastify-original.svg" width="31" height="31" alt="fastify"></td>
    <td align="center"><strong>Node.js, Fastify e Zod</strong></td>
    <td>API, validação dos dados e controle das etapas do chat.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.simpleicons.org/ollama/208B7C" width="31" height="31" alt="ollama"> <img src="https://cdn.simpleicons.org/openrouter/208B7C" width="31" height="31" alt="openrouter"></td>
    <td align="center"><strong>Ollama e OpenRouter</strong></td>
    <td>Geração local ou online. A API também aceita o uso direto da OpenAI.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/postgresql/postgresql-original.svg" width="31" height="31" alt="postgresql"></td>
    <td align="center"><strong>PostgreSQL, PGlite e pgvector</strong></td>
    <td>Filtros SQL e busca por vetores nos dados das clínicas.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.simpleicons.org/leaflet/269960" width="31" height="31" alt="leaflet"></td>
    <td align="center"><strong>Leaflet e OSRM</strong></td>
    <td>Mapa e cálculo da rota até a clínica.</td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vitest/vitest-original.svg" width="31" height="31" alt="vitest"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/playwright/playwright-original.svg" width="31" height="31" alt="playwright"></td>
    <td align="center"><strong>Vitest e Playwright</strong></td>
    <td>Testes das regras, da API e dos fluxos no navegador.</td>
  </tr>
</table>

---

## 📁 Estrutura do projeto

```text
MedFinder-Front/
├── config/                # TypeScript e Playwright
├── data/                  # Unidades, documentos e casos de regressão
├── docs/                  # Guias, evidências e relatórios da disciplina
│   └── readme/            # Capa e demonstrações em GIF
├── e2e/                   # Testes de navegação com Playwright
├── public/                # Ícone da aplicação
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
│   └── scenarios/         # Verificações dos fluxos após a compilação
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

<table width="100%">
  <tr align="center">
    <th width="22%">Modo<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="35%">Comando<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="43%">Requisito<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
  </tr>
  <tr>
    <td>🟢 <strong>IA local</strong></td>
    <td><code>npm.cmd run ia</code></td>
    <td><a href="https://ollama.com/download/windows">Ollama</a> instalado e aberto.</td>
  </tr>
  <tr>
    <td>🌐 <strong>IA online</strong></td>
    <td><code>npm.cmd run openrouter</code></td>
    <td>Internet e chave do OpenRouter.</td>
  </tr>
  <tr>
    <td>🧪 <strong>Demo</strong></td>
    <td>Veja os passos abaixo.</td>
    <td>Use o <strong>CMD</strong>. Dispensa modelos.</td>
  </tr>
</table>

<details>
  <summary><strong>🟢 Ollama • modelos e primeira execução</strong></summary>

O comando `npm.cmd run ia` baixa os modelos que faltam, prepara o catálogo e verifica a geração antes de iniciar a aplicação. Reserve cerca de **2,5 GB** para os modelos.

<table width="100%">
  <tr align="center">
    <th width="47%">Função<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="53%">Modelo padrão<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
  </tr>
  <tr>
    <td>Conversa e perguntas</td>
    <td><code>qwen3:1.7b</code></td>
  </tr>
  <tr>
    <td>Vetores dos documentos das clínicas</td>
    <td><code>bge-m3</code></td>
  </tr>
</table>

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
    <th width="48%">O que conferir<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="52%">Comandos<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
  </tr>
  <tr>
    <td><strong>Qualidade do código</strong><br>Lint, compilação e testes.</td>
    <td><code>npm.cmd run check</code></td>
  </tr>
  <tr>
    <td><strong>Cenários de integração</strong><br>Após o build, teste o chat, os filtros e a indicação de área.</td>
    <td><code>npm.cmd run test:scenarios</code></td>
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
    <td><strong>Roteamento</strong><br>Regressões e tempo de resposta do roteador.</td>
    <td><code>npm.cmd run audit:routing</code><br><code>npm.cmd run benchmark:routing</code></td>
  </tr>
  <tr>
    <td><strong>IA local</strong><br>Memória e sugestões de área com Ollama e Qwen ativos.</td>
    <td><code>npm.cmd run test:conversa</code><br><code>npm.cmd run test:especialidades</code></td>
  </tr>
</table>

Na verificação da versão documentada, **65 de 65 casos** da [base de regressão](data/routing-regression-cases.json) passaram na auditoria de roteamento. Esse resultado mede o comportamento do software nos casos previstos. A validação clínica exige avaliação profissional independente.

### 🎯 Roteiro rápido para a apresentação

<table width="100%">
  <tr align="center">
    <th width="36%">Ação<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="64%">Resultado a observar<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
  </tr>
  <tr>
    <td>Escreva “Meu filho está com coriza” e responda “12 anos”.</td>
    <td>O chat usa a idade para contextualizar a sugestão.</td>
  </tr>
  <tr>
    <td>Pergunte “Quantos anos tem o meu filho?”.</td>
    <td>A resposta recupera a idade sem repetir a lista de clínicas.</td>
  </tr>
  <tr>
    <td>Clique em <strong>Nova conversa</strong> e pergunte a idade novamente.</td>
    <td>A informação da conversa anterior deixa de estar disponível.</td>
  </tr>
  <tr>
    <td>Em <strong>Encontrar clínicas</strong>, selecione <strong>Fortaleza → Unimed → Oftalmologia</strong>.</td>
    <td>Na base distribuída, o total passa de <strong>50</strong> para <strong>39</strong>, depois <strong>10</strong> e finalmente <strong>3</strong> unidades.</td>
  </tr>
</table>

---

## 📚 Documentação complementar

<table width="100%">
  <tr align="center">
    <th width="24%">Área<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="76%">Materiais<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
  </tr>
  <tr>
    <td><strong>🏗️ Arquitetura</strong></td>
    <td><a href="docs/ARQUITETURA-3.0.md">Visão geral</a> · <a href="docs/ATIVACAO.md">Ambientes</a> · <a href="docs/API.md">API</a> · <a href="docs/FEEDBACK.md">Feedback</a></td>
  </tr>
  <tr>
    <td><strong>💬 Conversa</strong></td>
    <td><a href="docs/MEMORIA-E-ENTREVISTA.md">Memória e entrevista</a> · <a href="docs/ESPECIALIDADES.md">Especialidades</a> · <a href="docs/CONVERSA-E-DIAGNOSTICO.md">Diagnóstico do chat</a></td>
  </tr>
  <tr>
    <td><strong>🏥 Catálogo</strong></td>
    <td><a href="docs/IA-E-CATALOGO.md">IA e catálogo</a> · <a href="docs/CATALOGO-3.0.md">Dados e origem</a> · <a href="docs/FONTES-3.0.md">Fontes</a> · <a href="data/clinic-documents.public.json">Documentos das clínicas</a></td>
  </tr>
  <tr>
    <td><strong>🧪 Avaliação</strong></td>
    <td><a href="docs/MATRIZ-COBERTURA.md">Matriz de cobertura</a> · <a href="docs/VALIDACAO-3.0.md">Métricas</a> · <a href="docs/VALIDACAO-ARTEFATO.md">Validação do artefato</a></td>
  </tr>
  <tr>
    <td><strong>🎓 Entrega</strong></td>
    <td><a href="docs/CRITERIOS-AVALIACAO.md">Critérios da disciplina</a> · <a href="docs/RELATORIO-FINAL.md">Relatório final</a> · <a href="docs/RELEASE-NOTES-3.0.md">Notas da versão 3.0</a></td>
  </tr>
</table>

---

<a name="equipe"></a>

## 👨‍💻 Autoria

<table width="100%">
  <tr align="center">
    <th width="19%">Integrante<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
    <th width="81%">Contribuição<br><img src="docs/readme/linha.svg" alt="" width="100%" height="2"></th>
  </tr>
  <tr>
    <td align="center" valign="middle">
      <a href="https://github.com/WilliamSantos1"><img src="docs/readme/equipe/william.svg" width="90" alt="Foto de William"></a>
    </td>
    <td align="left" valign="middle">
      <picture>
        <source media="(max-width: 720px)" srcset="https://readme-typing-svg.demolab.com/?font=Fira+Code&amp;weight=700&amp;size=18&amp;duration=1720&amp;pause=490&amp;color=9065DD&amp;vCenter=true&amp;multiline=true&amp;repeat=true&amp;width=288&amp;height=116&amp;lines=William+%7C+%F0%9F%92%BB+Front-end;Criou+o+chat+e+os+filtros;do+cat%C3%A1logo.+Integrou+o;mapa+e+as+rotas.">
        <img src="https://readme-typing-svg.demolab.com/?font=Fira+Code&amp;weight=700&amp;size=18&amp;duration=3600&amp;pause=2300&amp;color=A78BFA&amp;vCenter=true&amp;multiline=false&amp;repeat=true&amp;width=680&amp;height=72&amp;lines=William+%7C+%F0%9F%92%BB+Criou+a+tela+do+chat+e+os+filtros+do+cat%C3%A1logo.;William+%7C+%F0%9F%93%8D+Integrou+o+mapa+e+as+rotas+at%C3%A9+as+cl%C3%ADnicas." width="100%" alt="William | 💻 Criou a tela do chat e os filtros do catálogo. 📍 Integrou o mapa e as rotas até as clínicas.">
      </picture>
    </td>
  </tr>
  <tr>
    <td align="center" valign="middle">
      <a href="https://github.com/Setanta01"><img src="docs/readme/equipe/leo.svg" width="90" alt="Foto de Leo"></a>
    </td>
    <td align="left" valign="middle">
      <picture>
        <source media="(max-width: 720px)" srcset="https://readme-typing-svg.demolab.com/?font=Fira+Code&amp;weight=700&amp;size=18&amp;duration=1720&amp;pause=490&amp;color=9065DD&amp;vCenter=true&amp;multiline=true&amp;repeat=true&amp;width=288&amp;height=116&amp;lines=Leo+%7C+%E2%9A%99%EF%B8%8F+Back-end;Criou+a+API+de+avalia%C3%A7%C3%B5es;do+chat+e+das+visitas.;Integrou+o+OpenRouter.">
        <img src="https://readme-typing-svg.demolab.com/?font=Fira+Code&amp;weight=700&amp;size=18&amp;duration=3600&amp;pause=2300&amp;color=A78BFA&amp;vCenter=true&amp;multiline=false&amp;repeat=true&amp;width=680&amp;height=72&amp;lines=Leo+%7C+%E2%9A%99%EF%B8%8F+Criou+a+API+de+avalia%C3%A7%C3%B5es+do+chat+e+das+visitas.;Leo+%7C+%F0%9F%94%8C+Integrou+o+back-end+%C3%A0+API+do+OpenRouter." width="100%" alt="Leo | ⚙️ Criou a API de avaliações do chat e das visitas. 🔌 Integrou o back-end à API do OpenRouter.">
      </picture>
    </td>
  </tr>
  <tr>
    <td align="center" valign="middle">
      <a href="https://github.com/vitincmf"><img src="docs/readme/equipe/victor.svg" width="90" alt="Foto de Victor"></a>
    </td>
    <td align="left" valign="middle">
      <picture>
        <source media="(max-width: 720px)" srcset="https://readme-typing-svg.demolab.com/?font=Fira+Code&amp;weight=700&amp;size=18&amp;duration=1720&amp;pause=490&amp;color=9065DD&amp;vCenter=true&amp;multiline=true&amp;repeat=true&amp;width=288&amp;height=116&amp;lines=Victor+%7C+%F0%9F%A4%96+IA+local;Configurou+o+Qwen+3+no;Ollama+e+ajustou+o+uso;do+hist%C3%B3rico+no+chat.">
        <img src="https://readme-typing-svg.demolab.com/?font=Fira+Code&amp;weight=700&amp;size=18&amp;duration=3600&amp;pause=2300&amp;color=A78BFA&amp;vCenter=true&amp;multiline=false&amp;repeat=true&amp;width=680&amp;height=72&amp;lines=Victor+%7C+%F0%9F%A4%96+Configurou+o+Qwen+3+local+com+o+Ollama.;Victor+%7C+%F0%9F%92%AC+Ajustou+o+uso+do+hist%C3%B3rico+nas+respostas+da+IA." width="100%" alt="Victor | 🤖 Configurou o Qwen 3 local com o Ollama. 💬 Ajustou o uso do histórico nas respostas da IA.">
      </picture>
    </td>
  </tr>
  <tr>
    <td align="center" valign="middle">
      <a href="https://github.com/o0-James-0o"><img src="docs/readme/equipe/james.svg" width="90" alt="Foto de James"></a>
    </td>
    <td align="left" valign="middle">
      <picture>
        <source media="(max-width: 720px)" srcset="https://readme-typing-svg.demolab.com/?font=Fira+Code&amp;weight=700&amp;size=18&amp;duration=1720&amp;pause=490&amp;color=9065DD&amp;vCenter=true&amp;multiline=true&amp;repeat=true&amp;width=288&amp;height=116&amp;lines=James+%7C+%F0%9F%94%8E+RAG;Indexou+o+cat%C3%A1logo+e+uniu;os+filtros+SQL+%C3%A0+busca;textual+e+vetorial.">
        <img src="https://readme-typing-svg.demolab.com/?font=Fira+Code&amp;weight=700&amp;size=18&amp;duration=3600&amp;pause=2300&amp;color=A78BFA&amp;vCenter=true&amp;multiline=false&amp;repeat=true&amp;width=680&amp;height=72&amp;lines=James+%7C+%F0%9F%94%8E+Indexou+os+documentos+das+cl%C3%ADnicas+para+o+RAG.;James+%7C+%F0%9F%97%82%EF%B8%8F+Uniu+os+filtros+SQL+%C3%A0+busca+textual+e+vetorial." width="100%" alt="James | 🔎 Indexou os documentos das clínicas para o RAG. 🗂️ Uniu os filtros SQL à busca textual e vetorial.">
      </picture>
    </td>
  </tr>
</table>

---

<p align="center">
  <strong>MedFinder 3.0 · Extensão 3</strong><br>
  <a href="#inicio">⬆ Voltar ao início</a>
</p>
