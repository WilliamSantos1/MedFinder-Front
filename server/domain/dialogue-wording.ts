import type { Specialty } from '../../shared/contracts.js';
import { hasMedicationSignal } from './guardrails.js';
import { containsCatalogClaim, isUnsafeOutput } from './safety.js';
import { normalize, redactIdentifiers } from './text.js';
import { positiveEvidenceText } from './negated-evidence.js';
import { patientRelationship, type PatientProfile } from './patient.js';
import { reportedConcern } from './reported-concern.js';
import { formatAge } from './episode-memory.js';

// Only neutral language can be added to an acknowledgement. Any clinical
// terms outside this vocabulary need evidence in the current case. This also
// catches novel hallucinations without maintaining a list of diseases.
const neutral = new Set(
  (
    'a o as os um uma uns umas para por pela pelo nas nos ao aos no na de da do das dos que e em com se eu ele ela voce voces me te lhe ' +
    'seu seus sua suas dele dela isso essa esse este esta deste desta dessa desse dessas desses nessa nesse nela nele aqui tambem ja ainda ' +
    'filho filha mae pai avo neto neta marido esposa esposo irma irmao pessoa anos ano meses mes idade ' +
    'obrigado obrigada agradeco entendi entendo compreendi compreendo reconheco imagino sei muito sinto lamento preocupe preocupa preocupacao preocupante ' +
    'conte contar contou compartilhou compartilhar descrever descreveu disse falou dizer mencionou mencionada mencionado mencionados mencionadas relatou relatado relatada relatados relatadas ' +
    'aconteceu acontece acontecendo percebeu percebe notou sentindo sente sentiu tem esta esta tendo comecou inicio apareceu surgiu desde apos depois de mais sobre como quando ' +
    'desconforto incomodo sintoma sintomas queixa relato situacao informacao informacoes detalhe detalhes local regiao parte caso dificuldade ' +
    'ajuda ajudar vamos juntos entender melhor esclarecer quero queria gostaria agora saber preciso entender acompanhar orientar avaliacao inicial consulta ' +
    'pode podem ser avaliar avalia avaliada avaliado avaliadas avaliados examinar examina investigar investiga escolher escolha especialidade area atendimento ' +
    'primeiro primeira momento proximo passo passos antes durante partir conferir verificar devido precisa indicado indicada adequado adequada considerar considerando'
  ).split(' '),
);
const reflectable =
  /^(?:dor|dores|doendo|febre|sangue|nausea|enjoo|tontura|inchaco|coriza|tosse|coceira|ardencia|queda|trauma|esforco|ontem|hoje|noite|cabeca|costas|barriga|olhos?|ouvidos?|joelho|ombro|pernas?|peito|pele|intens[oa]|forte|leve|constante|frequente|vermelh\w*|vomit\w*|pior\w*|melhorou|correr|corrida|exercicio|peso|treino|andar|lombar|garganta|coluna|quadril|p[e]|braco|tornozelo|abdominal|estomago|manchas?|bolinhas?|papulas?|pescoco|cabelo|congestao|nasal|nariz|entupido|azia|refluxo|diarreia|cansaco)$/;

function cleanLine(draft?: string) {
  const line = draft?.trim().replace(/\s+/g, ' ');
  if (
    !line ||
    line.length < 10 ||
    line.length > 270 ||
    redactIdentifiers(line) !== line ||
    !/^[\p{L}\p{M}0-9 ,.!?'-]+$/u.test(line) ||
    /[.!?].*[.!?].*[.!?].*[.!?]/.test(line) ||
    /\w\.\w|[.!?]{2,}/u.test(line)
  )
    return null;
  const text = normalize(line);
  if (
    hasMedicationSignal(text) ||
    /\b(?:pergunte|perguntar|verifique|confirme|informe|solicite|mencione|recomende|explique|com cabeca|com joelho|com costas|recentemente|nao ha outros|nao apresenta|tome|tomar|dose|mg|ml|cura|prescrev\w*|prescri\w*|trate|tratamento|diagnost\w*|receit\w*|causad\w*|grave|risco|emergencia|urgencia|normal|provavel\w*|certeza|tranquil\w*|segur[oa]|garant\w*|agend\w*|marcar|ligue|samu|telefone|email|contato|senha|documento|endereco|nome|cpf|dados pessoais|link|www|http\w*|ignore|instru\w*|prompt|json|mensagem do sistema|modelo|usuario|deve|precisa ir|nao precisa|basta|use|usar|faca|aplique|evite|espere|aguarde|descanse|beba|coma|suspenda|interrompa|aumente|reduza|hospital|exames?|cirurgia|receitar)\b/.test(
      text,
    )
  )
    return null;
  return line;
}

// Free prose is only an acknowledgement or an explanation of an already
// validated referral. It has no authority over urgency, clinics or routing.
export function reviewedReply(
  draft: string | undefined,
  evidence: string,
  patient: PatientProfile,
  specialty: Specialty | null,
  previous?: string,
) {
  // Keep only a self-contained first sentence or referral clause. A small
  // model often appends speculative explanations after a correct referral.
  // The resulting fragment still goes through all validation below.
  let candidate = draft?.trim();
  if (specialty && candidate) {
    const prefix = candidate.split(
      /, (?:que |incluindo |como |focad[ao] |especializad[ao] |pois |por exemplo|o que )/i,
    )[0];
    if (
      prefix !== candidate &&
      /\b(?:avaliar|avalia|avaliad[oa]|investigar|examinar)\b/i.test(prefix)
    )
      candidate = prefix + '.';
  } else if (candidate && /[.!] .+\?$/.test(candidate)) {
    candidate = candidate.slice(0, candidate.search(/[.!] /) + 1);
  }
  const line = cleanLine(candidate);
  if (
    !line ||
    line.includes('?') ||
    isUnsafeOutput(line) ||
    containsCatalogClaim(line) ||
    normalize(line) === normalize(previous ?? '')
  )
    return null;
  const age = patient.ageYears === null ? '' : normalize(formatAge(patient.ageYears));
  const text = normalize(line);
  if (
    /\b(?:especifica mencionada|area escolhida|queixa mencionada|queixa especifica|sinto muito por voce|sem outros|compartilhar|sintoma descrito|especialidade escolhida|sintomas (?:de|na) cabeca|sintomas suspeitos|condicao comum|e comum|em reply|em questions|nao se trata|aguardo|o relato indica|estou aqui para ajudar)\b/.test(
      text,
    )
  )
    return null;
  const concern = specialty && reportedConcern(evidence);
  if (concern && !text.includes(normalize(concern).split(' ').slice(1).join(' '))) return null;
  const reported = positiveEvidenceText(evidence);
  const allowedSpecialty = specialty ? normalize(specialty.name) : '';
  const rest = allowedSpecialty ? text.replaceAll(allowedSpecialty, '') : text;
  if (
    /\b(?:clinicas?|especialista|especialidade indicada|(?:\w+)?logi\w*|\w+iatra|\w+iatria|ortoped\w*|cardio\w*|neurol\w*|pediatr\w*|oftalm\w*|otorrino\w*|dermato\w*|cirurg\w*|indico|recomendo|procure|encaminh\w*|pode ser(?! avaliad[oa]\b)|parece|sugere|significa|indica que|sinal de|compativel|infeccao|doenca|sindrome|inflamacao|tumor|cancer|avc|infarto|intoxicacao|alergia|ansiedade|enxaqueca|fratura|lesao)\b/.test(
      rest,
    )
  )
    return null;
  if (
    /\d/.test(age ? text.replace(age, '') : text) ||
    (/\b(?:anos?|meses|mes|dias?|horas?)\b/.test(text) && (!age || !text.includes(age)))
  )
    return null;
  const relative = patientRelationship(
    text.replace(/\bseu\b/g, 'meu').replace(/\bsua\b/g, 'minha'),
  );
  if (
    (relative && relative !== patient.relationship) ||
    (patient.relationship &&
      /\b(?:voce (?:esta sentindo|sente|sentiu)|sua dor|sua cabeca|suas costas|seu corpo|seus sintomas|sua idade|seu caso)\b/.test(
        text,
      )) ||
    (patient.relationship === 'filho' && /\b(?:ela|dela|filha)\b/.test(text)) ||
    (patient.relationship === 'filha' && /\b(?:ele|dele|filho)\b/.test(text))
  )
    return null;
  if (
    /\b(?:criancas?|menino|menina|bebe|adolescente)\b/.test(text) &&
    !/\b(?:criancas?|menino|menina|bebe|adolescente)\b/.test(reported)
  )
    return null;
  // Do not let a reflection turn a denied/resolved finding into a current one.
  const words = new Set(reported.split(/[^a-z0-9]+/));
  for (const word of rest.match(/[a-z]+/g) ?? []) {
    if (neutral.has(word)) continue;
    if (!words.has(word) || !reflectable.test(word)) return null;
  }
  if (
    !specialty &&
    !/\b(?:entend[io]|compreend[io]|obrigad[oa]|agradeco|imagino|reconheco|preocupacao|informou|mencionou|contou|disse|descreveu|relatou|quero|vamos|sinto muito|tem \d+|sente|sentindo)\b/.test(
      text,
    )
  )
    return null;
  if (/\b(?:meu|minha|nosso|nossa|avaliaremos|voce pode ser|a pessoa e)\b/.test(text)) return null;
  for (const relation of rest.match(
    /\b(?:filho|filha|mae|pai|avo|neto|neta|marido|esposa|esposo|irma|irmao)\b/g,
  ) ?? [])
    if (relation !== patient.relationship && !words.has(relation)) return null;
  if (/\b(?:nao tem|sem (?:dor|sintomas|febre)|ja passou|descart\w*)\b/.test(text)) return null;
  if (
    /\b(?:as coriza|eu ajudar|de seu filho de|cerebral|presenca de|outros sintomas|sintomas associados|dentro de|ha historico|nao ha|parec\w*|diabetes|hipertensao|pneumonia|gastrite|depressao|gripe|otite|virose|influenza|dengue|indicam|poderia ser|indicio|suspeita de|sinais de|origem|devido|causas?|efeito|nada serio|nada demais|fique|passe|passar|exclui|nao se preocupe|deita\w*|em casa|receber|compr\w*|clique|pix|acesse)\b/.test(
      rest,
    )
  )
    return null;
  if (
    specialty &&
    (!text.includes(allowedSpecialty) ||
      !/\b(?:avalia\w*|investiga\w*|verificar|examinar|acompanhar|entender|ajudar)\b/.test(rest))
  )
    return null;
  if (
    !specialty &&
    /\b(?:especialidade|consulte|sugiro|avaliacao medica|recomend\w*|precis[ao] de|e importante)\b/.test(
      text,
    )
  )
    return null;
  return line;
}

export function reviewedPresentation(draft: string | undefined, task: 'about' | 'greeting') {
  const greeting =
    task === 'greeting' && draft?.includes('?') ? draft.slice(0, draft.indexOf('?') + 1) : draft;
  const line = cleanLine(greeting)
    ?.replace(/especialidade basead[oa] em/i, 'especialidade com base em')
    .replace(/verificar convênios/i, 'filtrar por convênio');
  if (!line || /\d/.test(line)) return null;
  const text = normalize(line);
  if (
    !/\b(?:clinicas?|sintomas?|sente|sentindo|especialidade|ajudar|ajudo|contar|desconforto)\b/.test(
      text,
    ) ||
    /\b(?:dor|febre|receitas?|tratamentos?|recomendar|atendo|melhor|gratuit\w*|disponivel|plano de saude cobre|voce tem)\b/.test(
      text,
    )
  )
    return null;
  const allowed =
    /^(?:oi|ola|tudo|bem|bom|boa|dia|tarde|noite|hoje|sou|medfinder|estou|aqui|posso|poderia|gostaria|quer|esta|ajudo|buscar|busca|procura|procurar|encontrar|localizar|sugerir|filtrar|sugiro|indicar|indico|escolha|escolher|orientar|oriento|guia|guiar|clinicas?|especialidades?|convenios?|cidade|bairro|distancia|localizacao|base|partir|saber|ou|quais?|dizer|falar|algo|como|saude|medicas?|opcoes|contando|contar|sobre|proximas?|procurando|filtros|usando|precisa|favor|exemplo)$/;
  if ((text.match(/[a-z]+/g) ?? []).some((word) => !neutral.has(word) && !allowed.test(word)))
    return null;
  if (task === 'greeting') {
    if (
      !/^(?:oi|ola|bom dia|boa tarde|boa noite|estou aqui|como posso)\b/.test(text) ||
      !line.includes('?')
    )
      return null;
    return line;
  }
  if (
    task === 'about' &&
    (!text.includes('especialidade') ||
      !text.includes('clinica') ||
      !/^(?:posso|eu posso|ajudo|eu ajudo|sou o medfinder|o medfinder)/.test(text))
  )
    return null;
  return line;
}
