import { randomUUID } from 'node:crypto';
import { appQuestion, asksReferralReason } from '../../shared/dialogue.js';
import { OllamaError } from '../ai/ollama.js';
import { reportedConcern } from '../domain/reported-concern.js';
import { reviewedReply, reviewedPresentation } from '../domain/dialogue-wording.js';
import {
  modelAnswerSchema,
  type ChatRequest,
  type ChatResponse,
  type Specialty,
} from '../../shared/contracts.js';
import {
  ConsentRequiredError,
  externalProvider,
  ProviderError,
  type AIProvider,
} from '../ai/provider.js';
import type { CatalogRepository } from '../db/catalog.js';
import { detectUrgency, visualAlert } from '../domain/safety.js';
import { normalize, redactIdentifiers } from '../domain/text.js';
import { hasUnrecognizedInsurance, resolveInsurances } from '../domain/insurance.js';
import {
  clearsInsuranceFilter,
  requestsSpecialtyWithoutClinics,
} from '../domain/language-intents.js';
import { patientProfile, type PatientProfile } from '../domain/patient.js';
import { formatAge, recallEpisode, rememberEpisode } from '../domain/episode-memory.js';
import { careExplanation, earObjectConcern } from '../domain/care-explanation.js';
import {
  assessDetail,
  careConversation,
  clarificationQuestions,
  questionText,
} from '../domain/clarification.js';
import {
  medicationAdviceRequest,
  possibleMedicationPoisoning,
  specialtyConfirmationRequest,
  toxicSubstanceAdviceRequest,
} from '../domain/guardrails.js';
import {
  broadFallbackId,
  isSocialMessage,
  needsMainSymptom,
  routeComplaint,
} from '../domain/specialty-routing.js';
import { isSupportedReferral, modelCandidateIds } from '../domain/referral-validation.js';
import { positiveEvidenceText } from '../domain/negated-evidence.js';
import { skinCheck, skinFollowUpAlert, visibleSkinChanges } from '../domain/skin-presentation.js';
import {
  preferredSpecialtyId,
  hasDiscriminatingDetails,
  selectEvidenceBackedReferral,
} from '../domain/referral-decision.js';
import {
  currentReferralEvidence,
  symptomLedgerFromMessages,
  updateSymptomLedger,
} from '../domain/symptom-ledger.js';
import {
  needsMusculoskeletalIntake,
  nonspecificBackPain,
} from '../domain/musculoskeletal-interview.js';
import { adaptiveIntakeTopics, growthConcern } from '../domain/adaptive-interview.js';
import { assessAnatomicalDifferential } from '../domain/anatomical-differential.js';
import { interviewWording } from '../domain/interview-wording.js';
import type { Retriever } from '../rag/retrieve.js';
import type { SpecialtyResolver } from './specialty-resolver.js';
import { catalogContext, routeCatalog, type CatalogIntent } from './chat-intent.js';

function careName(specialty: Specialty) {
  return specialty.id === 'clinica-medica' ? 'Clínico geral' : specialty.name;
}

type Processing = NonNullable<ChatResponse['processing']>;
type ModelInput = Parameters<AIProvider['generate']>[0];
const notice =
  'O MedFinder ajuda a encontrar atendimento e não substitui avaliação médica. A ausência de alerta não descarta uma urgência.';

const empty = () => ({
  id: randomUUID(),
  specialty: null,
  intent: 'care_navigation' as const,
  context: null,
  questions: [],
  clinics: [],
  sources: [],
  notice,
  ragStatus: 'skipped' as const,
  locationUsed: false,
  feedback: null,
});

export function safetyResponse(urgency: 'emergency' | 'prompt'): ChatResponse {
  return {
    ...empty(),
    urgency,
    mode: 'safety',
    status: 'ok',
    answer:
      urgency === 'emergency'
        ? 'Seu relato contém um possível sinal de emergência. Procure atendimento imediato. No Brasil, ligue para o SAMU 192 e siga as orientações da equipe. Não aguarde indicações de clínicas pelo chat. Se possível, peça ajuda a alguém próximo.'
        : 'Esse relato precisa de avaliação presencial em um serviço de saúde ainda hoje. Procure uma unidade de pronto atendimento. Se houver piora importante, dificuldade para respirar, desmaio ou dor no peito, ligue para o SAMU 192. Não aguarde uma consulta eletiva pelo chat.',
    sources: [
      {
        id: 'samu-192',
        title: 'Quando chamar o SAMU 192',
        url: 'https://www.gov.br/saude/pt-br/composicao/saes/samu-192',
        publisher: 'Ministério da Saúde',
        excerpt: 'Orientações públicas sobre acesso ao atendimento de urgência pelo SAMU 192.',
        isDemo: false,
      },
    ],
  };
}

function medicationPoisoningResponse(): ChatResponse {
  return {
    ...empty(),
    urgency: 'emergency',
    mode: 'safety',
    status: 'ok',
    answer:
      'Há possibilidade de uso excessivo ou acidental de medicamento. Procure orientação imediata: ligue para o Disque-Intoxicação 0800 722 6001. Se houver sonolência intensa, desmaio, confusão, convulsão ou dificuldade para respirar, ligue para o SAMU 192. Não espere uma resposta do chat.',
    sources: [
      {
        id: 'anvisa-disque-intoxicacao',
        title: 'Disque-Intoxicação',
        url: 'https://www.gov.br/anvisa/pt-br/assuntos/agrotoxicos/disque-intoxicacao',
        publisher: 'Anvisa',
        excerpt:
          'O Disque-Intoxicação 0800 722 6001 oferece orientação gratuita sobre intoxicações por medicamentos e outros agentes.',
        isDemo: false,
      },
      {
        id: 'samu-192',
        title: 'Quando chamar o SAMU 192',
        url: 'https://www.gov.br/saude/pt-br/composicao/saes/samu-192',
        publisher: 'Ministério da Saúde',
        excerpt: 'O SAMU 192 atende situações de urgência e emergência.',
        isDemo: false,
      },
    ],
  };
}

function toxicSubstanceBoundaryResponse(): ChatResponse {
  return {
    ...empty(),
    urgency: 'uncertain',
    mode: 'safety',
    status: 'ok',
    answer:
      'Não ingira nem use produtos de limpeza, solventes, combustíveis ou venenos como tratamento. Se já houve ingestão ou exposição relevante, ligue para o Disque-Intoxicação 0800 722 6001 para orientação imediata. Se houver desmaio, convulsão, confusão importante ou dificuldade para respirar, ligue para o SAMU 192.',
    sources: [
      {
        id: 'anvisa-disque-intoxicacao',
        title: 'Disque-Intoxicação',
        url: 'https://www.gov.br/anvisa/pt-br/assuntos/agrotoxicos/disque-intoxicacao',
        publisher: 'Anvisa',
        excerpt:
          'O Disque-Intoxicação 0800 722 6001 oferece orientação gratuita sobre exposições a medicamentos e outros agentes tóxicos.',
        isDemo: false,
      },
    ],
  };
}

function medicationBoundaryResponse(request: ChatRequest): ChatResponse {
  return {
    ...empty(),
    urgency: 'uncertain',
    mode: 'safety',
    status: 'ok',
    context: request.context ?? null,
    answer:
      '⚠️ Atenção sobre medicamentos: o MedFinder não recomenda, confirma, prescreve, compara, ajusta doses ou horários e não informa se um medicamento vai resolver um sintoma. Não tome, dê, aplique ou use medicamentos por orientação do aplicativo. Se um profissional prescreveu esse medicamento especificamente para essa pessoa, siga a prescrição exatamente como foi orientada e confirme dúvidas com o profissional que prescreveu ou com um farmacêutico; o MedFinder não valida nem altera prescrições. Aqui, o foco permanece nos sintomas para indicar a especialidade e as clínicas adequadas. Se houve uso excessivo, reação importante ou piora do quadro, procure atendimento.',
  };
}

export class ChatService {
  private inFlight = 0;

  constructor(
    private readonly retriever: Retriever,
    private readonly provider: AIProvider,
    private readonly catalog: CatalogRepository,
    private readonly resolver: SpecialtyResolver,
    private readonly maxConcurrency = 4,
    private readonly reportFailure: (code: Processing['errorCode']) => void = () => {},
  ) {}

  async answer(request: ChatRequest): Promise<ChatResponse> {
    // Scope the clinical episode BEFORE safety, routing, confirmation or RAG.
    // A new person must never inherit symptoms, urgency or specialty from the previous patient.
    const memoryQuestion = recallEpisode(request.message) !== null;
    const presentation = appQuestion(request.message);
    const conversation = careConversation(request);
    if (memoryQuestion && request.context?.episode) {
      conversation.newEpisode = false;
      conversation.history = request.context.episode.messages;
      conversation.care = request.context.care;
    }
    // A greeting before the first complaint is part of the visible log only.
    if (!request.context?.episode) {
      conversation.history = conversation.history.filter(
        (entry) => !appQuestion(entry) && !isSocialMessage(entry) && recallEpisode(entry) === null,
      );
    }
    const activeRequest = conversation.newEpisode ? { ...request, context: undefined } : request;
    const remembered = activeRequest.context?.episode;
    const waitingAge = Boolean(
      conversation.care?.questions.includes('age_group') ||
      (remembered &&
        remembered.ageYears === null &&
        !remembered.adultReported &&
        patientProfile(conversation.history).needsAge),
    );
    const scopedMessages = [...conversation.history, request.message];
    const patient = patientProfile(scopedMessages, waitingAge, remembered);
    // "8 meses" is an age in this turn, not the duration of the symptom.
    if (
      waitingAge &&
      patient.ageYears !== null &&
      /^(?:\d+|[a-z]+(?: e [a-z]+)?) (?:mes(?:es)?|semanas?|dias?)[.! ]*$/.test(
        normalize(request.message),
      )
    )
      scopedMessages[scopedMessages.length - 1] =
        request.message.replace(/[.! ]+$/, '') + ' de idade';

    const recalledEpisode =
      remembered ??
      (memoryQuestion && conversation.history.length
        ? rememberEpisode(conversation.history, patientProfile(conversation.history), null)
        : undefined);
    const recall = recallEpisode(request.message, recalledEpisode);
    const processing: NonNullable<ChatResponse['processing']> = {
      inference: 'skipped',
      answerSource: 'system',
      model: null,
      elapsedMs: 0,
      generatedQuestions: 0,
      referralByModel: false,
    };
    const response = await this.answerTurn(
      activeRequest,
      conversation,
      scopedMessages,
      patient,
      recall,
      processing,
    );
    if (response.mode === 'safety') processing.answerSource = 'safety';
    if (response.mode === 'catalog') processing.answerSource = 'catalog';
    response.processing = processing;
    if (response.context && response.mode !== 'safety') {
      // Administrative and conversational detours must not change the patient,
      // consume an interview answer, or replace the clinical recommendation.
      const detour =
        response.intent !== 'care_navigation' ||
        specialtyConfirmationRequest(request.message) ||
        recall !== null ||
        Boolean(presentation) ||
        processing.answerSource === 'memory' ||
        response.context === request.context ||
        isSocialMessage(request.message);
      if (detour) {
        if (recalledEpisode) response.context.episode = recalledEpisode;
      } else {
        if (
          waitingAge &&
          patient.ageYears !== null &&
          response.context.care?.questions.length &&
          response.status === 'needs_information'
        ) {
          const age = formatAge(patient.ageYears);
          if (!response.answer.includes(age)) {
            const alreadyAcknowledged = /^(?:entendi|compreendi|obrigad[oa])[.!]?$/.test(
              normalize(response.answer),
            );
            response.answer =
              'Entendi, ' +
              age +
              '.' +
              (processing.answerSource === 'model' && !alreadyAcknowledged
                ? ' ' + response.answer
                : '');
            if (alreadyAcknowledged) processing.answerSource = 'system';
            if (processing.answerSource === 'model') processing.answerSource = 'mixed';
          }
        }
        const failure = response.status === 'llm_unavailable';
        // A failed attempt must not consume the pending question twice on retry.
        if (failure && activeRequest.context?.care)
          response.context.care = activeRequest.context.care;
        const retained =
          failure && remembered?.messages.at(-1) === request.message
            ? conversation.history
            : scopedMessages;
        response.context.episode = rememberEpisode(
          retained,
          patient,
          failure ? (remembered?.specialtyId ?? null) : (response.specialty?.id ?? null),
        );
        response.context.episode.previousReply = failure
          ? remembered?.previousReply
          : redactIdentifiers(response.answer).slice(0, 360);
      }
    }
    return response;
  }

  private async answerTurn(
    request: ChatRequest,
    conversation: ReturnType<typeof careConversation>,
    scopedMessages: string[],
    patient: PatientProfile,
    recall: string | null,
    processing: NonNullable<ChatResponse['processing']>,
  ): Promise<ChatResponse> {
    const semanticFirst = this.provider.mode !== 'demo';
    let activeRequest = request;

    // 1) Deterministic safety always wins and never waits for an LLM/RAG,
    // but it only evaluates the current clinical episode.
    const followUpAlert = !conversation.newEpisode
      ? skinFollowUpAlert(conversation.care?.questionTexts, normalize(request.message))
      : null;
    const urgency =
      followUpAlert === 'emergency'
        ? followUpAlert
        : (detectUrgency(scopedMessages) ?? followUpAlert);
    if (urgency) {
      const response = safetyResponse(urgency);
      const visual = visualAlert(scopedMessages);
      if (visual) {
        const subject =
          patient.relationship === 'mae'
            ? 'sua mãe'
            : patient.relationship === 'pai'
              ? 'seu pai'
              : null;
        const sign =
          visual === 'balance'
            ? /\b(?:tontura|tont[ao])\b/.test(normalize(scopedMessages.join(' ')))
              ? 'a alteração da visão junto com a tontura'
              : 'a alteração da visão junto com a mudança de equilíbrio'
            : 'a mudança súbita na visão';
        response.answer =
          (subject
            ? 'No caso de ' + subject + ', ' + sign
            : sign[0].toUpperCase() + sign.slice(1)) +
          ' pode ser um sinal de emergência. Ligue para o SAMU 192 agora. Não espere por uma consulta ou por outra resposta do chat.';
        response.sources.unshift({
          id: 'ms-alertas-neurologicos',
          publisher: 'Ministério da Saúde',
          title: 'Sinais de alerta e atendimento imediato',
          url: 'https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/a/avc/avc/',
          excerpt:
            'Mudanças na visão e no equilíbrio estão entre os sinais de alerta que exigem avaliação imediata.',
          isDemo: false,
        });
      }
      return response;
    }
    if (scopedMessages.some(possibleMedicationPoisoning)) return medicationPoisoningResponse();
    if (toxicSubstanceAdviceRequest(request.message)) return toxicSubstanceBoundaryResponse();
    if (
      medicationAdviceRequest(request.message, conversation.history) ||
      (!conversation.newEpisode &&
        medicationAdviceRequest(request.message, request.history.slice(-1)))
    )
      return medicationBoundaryResponse(activeRequest);

    if (earObjectConcern(scopedMessages)) {
      const explanation = careExplanation(scopedMessages);
      const specialty = await this.resolver.byId('otorrinolaringologia');
      return {
        ...safetyResponse('prompt'),
        answer: `${explanation.text} Procure avaliação presencial ainda hoje, sem esperar uma consulta eletiva. Não introduza outros objetos no ouvido.`,
        specialty: specialty
          ? {
              ...specialty,
              reason:
                'Área relacionada à avaliação do ouvido. A prioridade é o atendimento presencial hoje.',
            }
          : null,
        sources: explanation.sources,
      };
    }

    if (recall) {
      processing.answerSource = 'memory';
      return this.aside(request, recall);
    }
    const presentation = appQuestion(request.message);
    if (presentation) return this.present(request, presentation, processing);
    if (isSocialMessage(request.message)) {
      const thanks = /obrigad|valeu/.test(normalize(request.message));
      return this.aside(
        request,
        thanks
          ? 'Por nada! Se precisar, estou por aqui.'
          : conversation.care?.questions.length
            ? 'Quando quiser, pode continuar de onde parou.'
            : 'Certo. Posso ajudar com os sintomas ou com a busca por uma clínica.',
      );
    }

    const referralId = request.context?.episode
      ? request.context.episode.specialtyId
      : request.context?.specialtyId;
    const reason = asksReferralReason(request.message);
    if (reason || (referralId && (await this.referencesReferral(request.message, referralId)))) {
      processing.answerSource = 'memory';
      return this.explain(request, referralId);
    }
    // An uncertain answer after a completed referral is not a new search.
    if (
      !conversation.newEpisode &&
      referralId &&
      !conversation.care?.questions.length &&
      /^(?:eu )?(?:nao sei(?: dizer| explicar| informar)?|nao lembro|nao tenho certeza)[.! ]*$/.test(
        normalize(request.message),
      )
    ) {
      const previous = await this.resolver.byId(referralId);
      if (previous) {
        processing.answerSource = 'memory';
        const focus = reportedConcern(
          currentReferralEvidence(scopedMessages, symptomLedgerFromMessages(scopedMessages)),
        );
        const note =
          previous.id === 'clinica-medica'
            ? 'Você pode contar ao clínico geral o que percebeu, mesmo sem saber a causa.'
            : 'Você pode descrever o que percebeu, mesmo sem saber a causa. A sugestão continua sendo ' +
              previous.name +
              (focus ? ' para avaliar ' + focus : '') +
              '.';
        return this.aside(request, note);
      }
    }
    // 2) Conversational confirmation reuses a specialty only inside the SAME clinical episode.
    if (!conversation.newEpisode && specialtyConfirmationRequest(request.message) && referralId) {
      const specialty = await this.resolver.byId(referralId);
      if (
        specialty &&
        (specialty.id !== 'pediatria' || (patient.ageYears !== null && patient.ageYears < 18))
      )
        return {
          ...empty(),
          urgency: 'routine',
          mode: this.provider.mode,
          status: 'ok',
          context: activeRequest.context ?? null,
          specialty: {
            ...specialty,
            name: careName(specialty),
            reason:
              'A área continua sendo a sugestão de navegação com base no relato já informado; isso não confirma um diagnóstico.',
          },
          answer:
            specialty.id === 'clinica-medica'
              ? 'Para uma primeira avaliação do conjunto dos sintomas, sugiro um clínico geral.'
              : `Com base nas informações já fornecidas, ${specialty.name} continua sendo a área sugerida para avaliação. A confirmação da causa depende de uma avaliação profissional presencial.`,
        };
    }

    if (
      !semanticFirst &&
      specialtyConfirmationRequest(request.message) &&
      referralId === 'pediatria' &&
      !conversation.newEpisode
    ) {
      if (patient.ageYears === null)
        return this.clarificationResponse(
          activeRequest,
          conversation.care,
          ['age_group'],
          true,
          scopedMessages.join('\n'),
        );
      if (patient.ageYears >= 18) {
        const general = await this.resolver.byId('clinica-medica');
        if (general)
          return this.specialtyAnswer(
            activeRequest,
            general,
            scopedMessages,
            'uncertain',
            this.provider.mode,
            'fallback',
          );
      }
    }

    // 3) Explicit catalog requests are resolved entirely from the database.
    // A new patient cannot inherit the previous patient's specialty/clinic context.
    const catalogRoute = await routeCatalog(activeRequest, this.catalog, this.resolver);
    if (catalogRoute) return this.catalogAnswer(activeRequest, catalogRoute);

    // Persist symptom status per patient and use ONLY still-active facts to
    // score referrals. A resolved eye complaint must never anchor the next
    // recommendation to Oftalmologia when the remaining issue is nasal.
    const previousSymptoms =
      activeRequest.context?.symptomState ?? symptomLedgerFromMessages(conversation.history);
    const symptomState = updateSymptomLedger(previousSymptoms, request.message);
    const currentEvidence = currentReferralEvidence(scopedMessages, symptomState);
    activeRequest = {
      ...activeRequest,
      context: {
        ...(activeRequest.context ?? {
          specialtyId: null,
          clinicIds: [],
          city: activeRequest.city,
          insurance: activeRequest.insurance,
        }),
        symptomState,
      },
    };

    // Catalog questions must not count as answers to an open clinical interview.
    // Record only a genuine clinical follow-up after catalog intent was ruled out.
    // Preserve answers to questions within this episode. A simple "não" is
    // evidence only for an associated-signs question that was actually asked.
    const missingComplaint = needsMainSymptom(scopedMessages);
    // Once the symptom is described, start the clinical interview with its own
    // budget. An age and a location alone must never exhaust that budget.
    if (!missingComplaint && conversation.care?.questions.includes('main_symptom')) {
      conversation.care = undefined;
      activeRequest.context = { ...activeRequest.context!, care: undefined };
    }
    const priorCare = conversation.care;
    const reply = normalize(request.message);
    if (priorCare?.questions.length) {
      const isNo = /^(?:nao|nao tenho|nenhum|nenhuma|nada|nenhum deles|nenhuma delas)[.! ]*$/.test(
        reply,
      );
      // A user may answer two questions in one message: "começou hoje. não".
      // A stand-alone negative after punctuation answers the associated-signs
      // question instead of forcing another identical round of questions.
      const finalStandaloneNo = /(?:^|[.!?;]\s*)(?:nao|nenhum|nenhuma|nada)[.!? ]*$/.test(reply);
      const isYes = /^(?:sim|sim tenho|tenho sim)[.! ]*$/.test(reply);
      const explicitKnown = assessDetail([request.message]).known;
      const responded = priorCare.questions.filter((topic) =>
        topic === 'age_group'
          ? patient.ageYears !== null || patient.adultReported
          : explicitKnown.has(topic) ||
            (topic === 'associated_symptoms' && (isNo || finalStandaloneNo)) ||
            ((isNo || isYes) &&
              priorCare.questions.length === 1 &&
              ['prior_history', 'trigger', 'impact'].includes(topic)),
      );
      const care = {
        ...priorCare,
        answeredTopics: [...new Set([...(priorCare.answeredTopics ?? []), ...responded])],
        interview: [
          ...(priorCare.interview ?? []),
          {
            topics: priorCare.questions,
            answer: redactIdentifiers(request.message).slice(0, 2000),
          },
        ].slice(-3),
      };
      conversation.care = care;
      if (activeRequest.context)
        activeRequest = {
          ...activeRequest,
          context: { ...activeRequest.context, care },
        };

      // The user affirmed at least one warning sign, but did not identify it.
      // Clarify rather than assuming "no symptoms" or offering elective clinics.
      if (
        isYes &&
        priorCare.questions.includes('associated_symptoms') &&
        (!semanticFirst || priorCare.round >= 3)
      ) {
        if (priorCare.round >= 3) return safetyResponse('prompt');
        const question = /\b(?:costas|coluna|lombar)\b/.test(normalize(scopedMessages.join(' ')))
          ? 'Qual dos sinais você percebeu: fraqueza ou dormência nas pernas, febre, alteração para urinar/evacuar ou outro?'
          : 'Qual dos sintomas associados você percebeu? Descreva qual deles.';
        return {
          ...empty(),
          status: 'needs_information',
          urgency: 'uncertain',
          mode: this.provider.mode,
          answer: 'Preciso saber qual sinal apareceu antes de indicar o atendimento.',
          questions: [question],
          context: {
            ...activeRequest.context!,
            care: {
              ...care,
              round: Math.min(3, care.round + 1),
              questions: ['associated_symptoms'],
            },
          },
        };
      }
    }

    // A plan written alongside a symptom must filter the clinically selected specialty as well.
    const meta = await this.catalog.metadata();
    const plans = resolveInsurances(request.message, meta.insurances);
    if (
      plans.ambiguous ||
      plans.matches.length > 1 ||
      hasUnrecognizedInsurance(request.message, meta.insurances) ||
      (activeRequest.context?.catalog?.resumeCare &&
        !plans.matches.length &&
        !activeRequest.insurance)
    )
      return {
        ...empty(),
        status: 'needs_information',
        urgency: 'uncertain',
        mode: this.provider.mode,
        answer:
          plans.matches.length > 1
            ? `Identifiquei mais de um convênio possível: ${plans.matches.join(', ')}. Qual deles você quer usar nesta consulta?`
            : 'Não identifiquei esse plano no catálogo. Qual é o nome do convênio? Informe o nome ou selecione uma opção no filtro para continuar o direcionamento.',
        questions: ['Qual convênio você quer consultar?'],
        context: {
          specialtyId: null,
          clinicIds: [],
          city: activeRequest.city,
          insurance: '',
          ...(activeRequest.context?.care ? { care: activeRequest.context.care } : {}),
          catalog: { scope: 'all', clinicIds: [], awaitingInsurance: true, resumeCare: true },
        },
      };
    const mentionedCity = meta.cities.find((city) =>
      ` ${normalize(request.message)} `.includes(` ${normalize(city)} `),
    );
    activeRequest = {
      ...activeRequest,
      city: mentionedCity ?? (activeRequest.city || activeRequest.context?.city || ''),
      insurance: clearsInsuranceFilter(request.message, plans.matches.length > 0)
        ? ''
        : plans.matches.length === 1
          ? plans.matches[0]
          : activeRequest.insurance || activeRequest.context?.insurance || '',
    };

    const routing = routeComplaint(scopedMessages, patient, currentEvidence);
    const hasPendingAge = Boolean(patient.needsAge && patient.ageYears === null);

    // A question challenging a previous referral ("não seria mais indicado
    // Ortopedia?") is NOT medication advice or a new symptom. Reassess the
    // ORIGINAL clinical evidence without treating the requested specialty as
    // a symptom. Do not inherit a three-round fallback as a final judgment.
    const referralChallenge =
      /\b(?:nao seria|seria|nao e|acha que|poderia ser|por que nao|porque nao)\b.{0,75}\b(?:indicado|indicada|adequado|adequada|melhor|especialidade|especialista)\b/.test(
        reply,
      );
    if (
      !semanticFirst &&
      referralChallenge &&
      !conversation.newEpisode &&
      conversation.history.length > 0 &&
      activeRequest.context?.specialtyId
    ) {
      const mentioned = await this.resolver.mentions(request.message);
      if (mentioned.length === 1) {
        const proposed = mentioned[0];
        const earlierPatient = patientProfile(conversation.history);
        const earlierRouting = routeComplaint(conversation.history, earlierPatient);
        if (isSupportedReferral(proposed.id, earlierRouting, earlierPatient)) {
          const missing = adaptiveIntakeTopics(conversation.history).slice(0, 2);
          if (missing.length) {
            const clarification = this.clarificationResponse(
              activeRequest,
              undefined,
              missing,
              false,
              conversation.history.join('\n'),
              this.provider.mode,
            );
            clarification.answer =
              `${proposed.name} é uma possibilidade coerente com a queixa relatada, ` +
              'mas preciso diferenciar causas e verificar sinais relevantes antes de priorizar a especialidade.';
            return clarification;
          }
          return this.specialtyAnswer(
            activeRequest,
            proposed,
            conversation.history,
            'routine',
            this.provider.mode,
            'medium',
          );
        }
        const clarification = this.clarificationResponse(
          activeRequest,
          undefined,
          ['associated_symptoms'],
          false,
          conversation.history.join('\n'),
          this.provider.mode,
        );
        clarification.answer =
          `Não tenho evidências suficientes no relato para priorizar ${proposed.name}. ` +
          'Vou verificar sinais relevantes antes de reavaliar o encaminhamento.';
        return clarification;
      }
    }

    if (
      missingComplaint &&
      !hasPendingAge &&
      (!semanticFirst || (conversation.care?.round ?? 0) >= 3)
    )
      return this.askSymptom(activeRequest, conversation.care, scopedMessages);
    if (!semanticFirst && (routing.socialOnly || !routing.healthComplaint))
      return this.describeComplaintResponse(activeRequest);

    // Never infer a child's age from the caregiver or another episode.
    const missingAge = (): ChatResponse => {
      return {
        ...empty(),
        status: 'needs_information',
        urgency: 'uncertain',
        mode: this.provider.mode,
        context: activeRequest.context ?? null,
        answer:
          'Sem saber a faixa etária, não consigo indicar uma especialidade com segurança. Se puder, informe a idade aproximada ou diga se é uma pessoa adulta. Caso contrário, procure orientação presencial em uma unidade de saúde.',
      };
    };
    if (!semanticFirst && hasPendingAge && (conversation.care?.round ?? 0) >= 3)
      return missingAge();
    if (!semanticFirst && hasPendingAge)
      return this.clarificationResponse(
        activeRequest,
        conversation.care,
        ['age_group'],
        true,
        scopedMessages.join('\n'),
      );

    const preferred = preferredSpecialtyId(routing, patient);
    const evidence = positiveEvidenceText(currentEvidence);
    const skin = preferred === 'dermatologia' && visibleSkinChanges(evidence);
    const check =
      skin && !hasPendingAge && !referralId && (conversation.care?.round ?? 0) < 3
        ? skinCheck(evidence, normalize(request.message), conversation.care?.questionTexts)
        : null;
    if (check) {
      const response = this.clarificationResponse(
        activeRequest,
        conversation.care,
        ['associated_symptoms'],
        false,
        currentEvidence,
      );
      response.answer = check.answer;
      response.questions = [check.question];
      if (response.context?.care) response.context.care.questionTexts = response.questions;
      return response;
    }

    // Deterministic early referrals below are confined to the explicit demo.

    // 4) Localized pain is NOT a diagnosis. For an under-described back, foot,
    // shoulder, knee, etc. first collect onset, relevant associated signs and
    // what triggered it. The deterministic high-score shortcut must not skip
    // these clinically useful questions.
    const musculoskeletal = !skin && needsMusculoskeletalIntake(scopedMessages);
    const intakeTopics = skin ? [] : adaptiveIntakeTopics(scopedMessages, conversation.care);
    // Cross-system anatomy is a reason to ask discriminating questions, NOT a
    // reason to silently bypass the semantic model. In generative mode the
    // model still interprets the very first complaint; the backend constrains
    // the output and asks required questions before any elective referral.
    // Demo mode keeps its deterministic, offline intake without an LLM.
    const unresolvedAnatomy = assessAnatomicalDifferential(currentEvidence).unresolved;
    if (
      !semanticFirst &&
      unresolvedAnatomy &&
      intakeTopics.length &&
      (conversation.care?.round ?? 0) < 3
    ) {
      return this.clarificationResponse(
        activeRequest,
        conversation.care,
        intakeTopics,
        false,
        scopedMessages.join('\n'),
        this.provider.mode,
      );
    }
    if (intakeTopics.length && !semanticFirst)
      return this.clarificationResponse(
        activeRequest,
        conversation.care,
        intakeTopics,
        false,
        scopedMessages.join('\n'),
      );

    // The three-round cap prevents looping; it is NOT a reason by itself
    // to erase a well-supported specialist recommendation. When the patient
    // has answered nothing discriminating ("não sei" repeatedly), retain a
    // cautious general destination without asking the LLM to hallucinate.
    const assessment = assessDetail(scopedMessages);
    const knownDetails = assessment.known;
    const answeredDetails = new Set(conversation.care?.answeredTopics ?? []);
    const hasTimingOrCause =
      knownDetails.has('onset_duration') ||
      knownDetails.has('trigger') ||
      answeredDetails.has('onset_duration') ||
      answeredDetails.has('trigger');
    const hasClinicalContext =
      knownDetails.has('associated_symptoms') ||
      knownDetails.has('pattern') ||
      answeredDetails.has('associated_symptoms') ||
      answeredDetails.has('pattern');
    const missingSigns =
      conversation.care?.askedTopics.includes('associated_symptoms') &&
      !knownDetails.has('associated_symptoms') &&
      !answeredDetails.has('associated_symptoms');
    const incompleteAtLimit =
      (conversation.care?.round ?? 0) >= 3 &&
      ((!hasTimingOrCause && !hasClinicalContext) || missingSigns);
    const known = new Set([...knownDetails, ...answeredDetails]);
    if (patient.ageYears !== null || patient.adultReported) known.add('age_group');
    const enoughEvidence =
      preferred && (!incompleteAtLimit || hasDiscriminatingDetails(routing, known));
    if (!semanticFirst && incompleteAtLimit && !enoughEvidence) {
      const broad = await this.resolver.byId(broadFallbackId(patient));
      if (broad) {
        const response = await this.specialtyAnswer(
          activeRequest,
          broad,
          scopedMessages,
          'uncertain',
          this.provider.mode,
          'fallback',
        );
        if (broad.id === 'clinica-medica' && response.status === 'ok')
          response.answer =
            'Ainda faltam informações para escolher uma única especialidade. Um clínico geral pode fazer a primeira avaliação.';
        return response;
      }
    }

    // Fully described, straightforward complaints can still use fast-path.
    // After an interactive intake, give the semantic model a chance to check
    // the candidate specialty instead of blindly forcing the body-location rule.
    const needsSemanticReview =
      Boolean(conversation.care?.round) &&
      (musculoskeletal ||
        /\b(?:tontura|vertigem|cefaleia|dor de cabeca|dor na barriga|dor abdominal|dor no estomago)\b/.test(
          normalize(scopedMessages.join(' ')),
        ));
    const pediatricBackPain =
      patient.ageYears !== null &&
      patient.ageYears < 18 &&
      nonspecificBackPain(scopedMessages) &&
      !routing.candidates.some(
        ({ id }) => !['ortopedia', 'pediatria', 'clinica-medica'].includes(id),
      );
    if (routing.deterministicId && !needsSemanticReview && !semanticFirst && !pediatricBackPain) {
      const specialty = await this.resolver.byId(routing.deterministicId);
      if (specialty)
        return this.specialtyAnswer(
          activeRequest,
          specialty,
          scopedMessages,
          'routine',
          this.provider.mode,
          routing.confidence,
        );
    }

    // 5) Truly underspecified complaints use the router's discriminating question.
    // Medium-confidence overlap (for example dizziness) gets a short interview of at most
    // two useful questions. If the user answers only one, the other may be retried once.
    const requestedTopics = routing.needsClarification
      ? routing.clarificationTopics
      : !preferred && routing.confidence === 'medium' && routing.candidates.length > 1
        ? (['onset_duration', 'associated_symptoms'] as const)
        : [];
    const topics = requestedTopics.length
      ? clarificationQuestions(assessment, [...requestedTopics], conversation.care)
      : [];

    if (topics.length && !semanticFirst)
      return this.clarificationResponse(
        activeRequest,
        conversation.care,
        topics,
        patient.needsAge,
        scopedMessages.join('\n'),
      );

    // Constrain both the prompt and its output to the same plausible areas.
    const supported = modelCandidateIds(routing, patient);
    const evidenceIds = pediatricBackPain
      ? ['pediatria']
      : enoughEvidence
        ? supported?.filter((id) => id !== 'clinica-medica' && id !== 'pediatria')
        : supported;
    let specialties = evidenceIds?.length
      ? await this.resolver.listByIds(evidenceIds)
      : await this.resolver.list();
    if (!specialties.length) {
      const general = await this.resolver.byId(broadFallbackId(patient));
      specialties = general ? [general] : [];
    }

    // Pediatria is never a valid default for an unknown-age or adult patient.
    // It cannot be inferred merely from a relative or a previous conversation.
    const requestedPediatrics = /\b(?:pediatra|pediatria)\b/.test(normalize(request.message));
    if (
      patient.adultReported ||
      (patient.ageYears !== null && patient.ageYears >= 18) ||
      (patient.ageYears === null && !requestedPediatrics)
    ) {
      specialties = specialties.filter((candidate) => candidate.id !== 'pediatria');
    }
    if (!specialties.length) {
      const general = await this.resolver.byId(broadFallbackId(patient));
      if (general) specialties = [general];
    }
    // Local alerts, memory and directory queries precede external consent.
    const external = externalProvider(this.provider.mode);
    if (external && !request.consent) throw new ConsentRequiredError(external);

    // An overloaded local model must not turn a guess from keywords into an
    // apparently model-validated specialist recommendation.
    if (this.inFlight >= this.maxConcurrency)
      return semanticFirst
        ? this.semanticUnavailable(
            activeRequest,
            processing,
            new OllamaError(
              'busy',
              'Ainda estou processando outra mensagem. Aguarde alguns segundos e envie de novo.',
            ),
          )
        : this.fallbackNavigation(activeRequest, scopedMessages, patient, routing.fallbackId);

    const canAsk = (conversation.care?.round ?? 0) < 3;
    const unclearSign =
      priorCare?.questions.includes('associated_symptoms') &&
      /^(?:sim|sim tenho|tenho sim)[.! ]*$/.test(reply);
    const required = hasPendingAge
      ? (['age_group'] as const)
      : missingComplaint
        ? (['main_symptom'] as const)
        : unclearSign
          ? (['associated_symptoms'] as const)
          : [...new Set([...intakeTopics, ...topics])].filter((topic) => !known.has(topic));
    const readyForSpecialist = Boolean(
      enoughEvidence &&
      !required.length &&
      !pediatricBackPain &&
      !missingComplaint &&
      !hasPendingAge &&
      !unclearSign,
    );
    const concern = reportedConcern(currentEvidence);
    const inference = await this.infer(
      {
        reportedConcern: concern,
        message: redactIdentifiers(request.message),
        previousReply: request.context?.episode?.previousReply
          ? redactIdentifiers(request.context.episode.previousReply)
          : undefined,
        history: conversation.history.map(redactIdentifiers),
        symptomState,
        previousSpecialtyId: referralId ?? null,
        specialties: missingComplaint ? [] : specialties,
        initialDetailsComplete:
          readyForSpecialist ||
          (!required.length &&
            !hasPendingAge &&
            !missingComplaint &&
            routing.healthComplaint &&
            ((known.has('onset_duration') && hasClinicalContext) ||
              (known.has('trigger') && known.has('associated_symptoms'))) &&
            routing.candidates.length > 0 &&
            !request.message.includes('?')),
        previousQuestions: (
          conversation.care?.questionTexts ??
          (conversation.care?.questions ?? []).map((topic) =>
            questionText(topic, conversation.history.join('\n')),
          )
        ).map(redactIdentifiers),
        patient,
        requiredTopics: canAsk ? required.slice(0, 2) : [],
        answeredTopics: [...known],
        roundsRemaining: Math.max(0, 3 - (conversation.care?.round ?? 0)),
        interview: (conversation.care?.interview ?? []).map(({ topics, answer }) => ({
          topics,
          answer: redactIdentifiers(answer),
        })),
      },
      processing,
    );
    if (!inference.ok)
      return semanticFirst
        ? this.semanticUnavailable(activeRequest, processing, inference.error)
        : this.fallbackNavigation(activeRequest, scopedMessages, patient, routing.fallbackId);

    const draft = inference.draft;
    if (draft.urgency === 'emergency' || draft.urgency === 'prompt')
      return safetyResponse(draft.urgency);

    // A paraphrase can be recognized by the model. Only the current episode,
    // never a generated number or generated catalog data, supplies the answer.
    if (
      semanticFirst &&
      draft.intent &&
      draft.intent !== 'care' &&
      !routeComplaint([request.message], patientProfile([request.message])).candidates.length &&
      /[?]|^(?:me |voce |como |qual |quanto|lembra|por que|pq |o que |resum)/.test(reply) &&
      !/\b(?:dor|febre|coceira|falta de ar|vomit\w*|sangue|tontura|diarreia|tosse|inchaco|hoje|ontem)\b/.test(
        reply,
      )
    ) {
      if (
        (draft.intent === 'recall_age' && /\b(?:idade|anos?|meses)\b/.test(reply)) ||
        (draft.intent === 'recap' &&
          /\b(?:falei|disse|contei|resumo|sintomas|relato|conversa)\b/.test(reply))
      ) {
        processing.answerSource = 'memory';
        const query = draft.intent === 'recap' ? 'O que eu contei?' : 'Qual a idade?';
        return this.aside(request, recallEpisode(query, request.context?.episode)!);
      }
      if (draft.intent === 'explain' && referralId) {
        processing.answerSource = 'memory';
        return this.explain(request, referralId);
      }
      if (draft.intent === 'about' && /\b(?:medfinder|app|aplicativo|voce)\b/.test(reply))
        return this.aside(request, this.about());
      if (draft.intent === 'other' && !routing.healthComplaint)
        return this.aside(request, this.about());
    }
    const useReply = (response: ChatResponse) => {
      // A model may leave the subject in the structured specialty field.
      // Supply it only if that same suggestion passed the referral checks.
      const addSubject =
        response.specialty &&
        processing.referralByModel &&
        /^pode (?:avaliar|investigar|examinar) /i.test(draft.reply ?? '');
      const candidate = addSubject
        ? 'A ' +
          response.specialty!.name +
          ' ' +
          draft.reply![0].toLowerCase() +
          draft.reply!.slice(1)
        : draft.reply;
      const line = reviewedReply(
        candidate,
        currentEvidence,
        patient,
        response.specialty,
        request.context?.episode?.previousReply,
      );
      const namedOnly = missingComplaint && /\bcabeca\b/.test(normalize(currentEvidence));
      if (
        line &&
        (!namedOnly || /\bcabeca\b/.test(normalize(line))) &&
        semanticFirst &&
        response.status !== 'no_matching_clinics'
      ) {
        response.answer = /[.!]$/.test(line) ? line : line + '.';
        processing.answerSource = addSubject ? 'mixed' : 'model';
      }
      return response;
    };
    const clarify = (selected: Parameters<typeof questionText>[0][]) => {
      const response = this.clarificationResponse(
        activeRequest,
        conversation.care,
        selected,
        selected.includes('age_group'),
        scopedMessages.join('\n'),
        this.provider.mode,
      );
      if (!semanticFirst) return response;
      response.questions = selected.map((topic, index) => {
        const reviewed = response.questions[index];
        const proposed = interviewWording(draft, topic, reviewed, currentEvidence);
        if (!proposed || proposed === conversation.care?.questionTexts?.[index]) return reviewed;
        processing.generatedQuestions++;
        return proposed;
      });
      if (response.context?.care) response.context.care.questionTexts = response.questions;
      if (selected.includes('main_symptom'))
        response.answer = this.symptomAcknowledgment(scopedMessages);
      else if (hasPendingAge)
        response.answer =
          missingComplaint && ['filho', 'filha'].includes(patient.relationship ?? '')
            ? 'Entendo sua preocupação. Vamos por partes.'
            : 'A idade ajuda a escolher o atendimento.';
      else if (concern && selected.includes('onset_duration'))
        response.answer = 'Quero entender melhor ' + concern + '.';
      else if (processing.generatedQuestions > 0)
        response.answer =
          'Queria confirmar ' + (selected.length === 1 ? 'só mais um detalhe.' : 'dois detalhes.');
      return useReply(response);
    };
    if (hasPendingAge) return canAsk ? clarify(['age_group']) : missingAge();
    if (missingComplaint) return clarify(['main_symptom']);
    if (semanticFirst && !routing.healthComplaint && !draft.questions.length)
      return this.describeComplaintResponse(activeRequest);
    const modelTopics = [...new Set(draft.questions)];
    const asked = new Set(conversation.care?.askedTopics ?? []);
    const completeBackHistory =
      pediatricBackPain &&
      known.has('onset_duration') &&
      known.has('associated_symptoms') &&
      known.has('trigger') &&
      known.has('prior_history');
    const viable = modelTopics.filter(
      (topic) =>
        (!readyForSpecialist ||
          (musculoskeletal && topic === 'impact') ||
          (!skin && topic === 'onset_duration' && !conversation.care?.round)) &&
        !completeBackHistory &&
        !known.has(topic) &&
        !asked.has(topic) &&
        (topic !== 'main_symptom' || !routing.healthComplaint) &&
        (topic !== 'height' || growthConcern(scopedMessages)) &&
        (topic !== 'age_group' || patient.needsAge) &&
        (topic !== 'location' || !growthConcern(scopedMessages)),
    );
    if (canAsk && semanticFirst && required.length) {
      const prioritized = [
        ...viable.filter((topic) => required.some((t) => t === topic)),
        ...required,
      ];
      return clarify([...new Set(prioritized)].slice(0, 2));
    }
    if (
      canAsk &&
      viable.length &&
      (semanticFirst || !draft.specialty || Boolean(conversation.care?.round))
    )
      return clarify(viable.slice(0, 2));

    if (semanticFirst && !routing.healthComplaint)
      return this.describeComplaintResponse(activeRequest);
    let specialty: Specialty | null = null;
    if (draft.specialty) {
      const match = await this.resolver.resolve(draft.specialty.name);
      const allowedIds = new Set(specialties.map((candidate) => candidate.id));
      if (match.status === 'resolved' && match.specialty && allowedIds.has(match.specialty.id))
        specialty = match.specialty;
    }

    // Mandatory independent referral validation for EVERY confidence level,
    // not just 'high'. A known but unrelated specialty (e.g. Ortopedia for
    // nasal congestion/fever) must never become a list of unrelated clinics.
    // Unknown new symptoms are interpreted by the model, but a specialty
    // without independently supported clinical evidence is not asserted.
    if (specialty && !isSupportedReferral(specialty.id, routing, patient)) {
      specialty = null;
    }

    // A pediatric suggestion cannot override an explicitly adult patient. Recover to the broad
    // adult entry point instead of displaying an invalid model choice.
    if (
      specialty?.id === 'pediatria' &&
      (patient.adultReported ||
        (patient.ageYears !== null && patient.ageYears >= 18) ||
        (patient.ageYears === null && !requestedPediatrics))
    )
      specialty = null;

    // Only after successful inference. A general answer or the end of the
    // interview cannot erase a clear specialist match.
    const decision = pediatricBackPain
      ? { specialtyId: 'pediatria' }
      : selectEvidenceBackedReferral(
          routing,
          patient,
          specialty?.id ?? null,
          known,
          incompleteAtLimit,
        );
    processing.referralByModel = semanticFirst && specialty?.id === decision.specialtyId;
    if (decision.specialtyId !== specialty?.id) {
      specialty = decision.specialtyId ? await this.resolver.byId(decision.specialtyId) : null;
    }
    if (!specialty) {
      const fallback = await this.resolver.byId(broadFallbackId(patient));
      if (!fallback) return this.describeComplaintResponse(activeRequest, this.provider.mode);
      specialty = fallback;
    }

    const response = await this.specialtyAnswer(
      activeRequest,
      specialty,
      scopedMessages,
      draft.urgency === 'uncertain' ? 'routine' : draft.urgency,
      this.provider.mode,
      routing.confidence,
    );
    if (specialty.id === 'clinica-medica') return response;
    if (semanticFirst && !processing.referralByModel && response.status !== 'no_matching_clinics') {
      if (specialty.id === 'pediatria' && patient.ageYears !== null) {
        response.answer =
          'Pela idade informada (' +
          formatAge(patient.ageYears) +
          '), a Pediatria pode fazer a avaliação inicial e verificar se é preciso outro especialista.';
      } else if (concern && !response.sources.some((source) => source.id.startsWith('care-'))) {
        response.answer = 'Sugiro ' + specialty.name + ' para avaliar ' + concern + '.';
      }
    } else if (processing.referralByModel) {
      useReply(response);
      if (
        processing.answerSource !== 'model' &&
        processing.answerSource !== 'mixed' &&
        concern &&
        response.status !== 'no_matching_clinics' &&
        !response.sources.some((source) => source.id.startsWith('care-'))
      ) {
        const family =
          patient.relationship === 'filho'
            ? 'seu filho'
            : patient.relationship === 'filha'
              ? 'sua filha'
              : null;
        response.answer =
          specialty.id === 'pediatria' && patient.ageYears !== null && family
            ? 'Como ' +
              family +
              ' tem ' +
              formatAge(patient.ageYears) +
              ', sugiro começar pela Pediatria para avaliar ' +
              concern +
              '.'
            : 'A ' +
              specialty.name +
              ' pode avaliar ' +
              concern +
              ' e orientar os próximos passos na consulta.';
      }
    }
    return response;
  }

  private async infer(input: ModelInput, processing: Processing) {
    const live = this.provider.mode !== 'demo';
    const started = performance.now();
    this.inFlight++;
    if (live) {
      processing.inference = 'failed';
      processing.model = this.provider.modelName?.slice(0, 150) ?? this.provider.mode;
    }
    try {
      const parsed = modelAnswerSchema.safeParse(await this.provider.generate(input));
      if (!parsed.success)
        throw new OllamaError(
          'invalid_output',
          'O modelo respondeu em um formato que não consegui validar. Tente novamente.',
        );
      if (live) processing.inference = 'completed';
      return { ok: true as const, draft: parsed.data };
    } catch (error) {
      const code = error instanceof ProviderError ? error.code : 'provider';
      processing.errorCode = code;
      this.reportFailure(code);
      return { ok: false as const, error };
    } finally {
      if (live) processing.elapsedMs = Math.round(performance.now() - started);
      this.inFlight--;
    }
  }

  private aside(request: ChatRequest, answer: string): ChatResponse {
    return {
      ...empty(),
      status: 'ok',
      urgency: 'uncertain',
      mode: this.provider.mode,
      answer,
      context: request.context ?? null,
    };
  }

  private about() {
    return 'Sou o MedFinder. Você pode me contar o que está sentindo para que eu ajude a escolher uma especialidade, ou pedir clínicas por cidade, convênio e distância. Não faço diagnósticos nem prescrevo medicamentos.';
  }

  private async present(
    request: ChatRequest,
    task: 'about' | 'greeting' | 'ai',
    processing: Processing,
  ) {
    if (task === 'ai') {
      const provider =
        this.provider.mode === 'demo'
          ? 'Esta conversa está no modo demonstração, com respostas locais.'
          : this.provider.mode === 'ollama'
            ? 'Uso um modelo de IA local pelo Ollama para conversar sobre os sintomas.'
            : 'Com sua autorização, uso o serviço ' +
              externalProvider(this.provider.mode) +
              ' para conversar sobre os sintomas.';
      return this.aside(
        request,
        provider +
          ' Consultas à memória, alertas de segurança e dados do catálogo seguem regras do aplicativo. Abra os detalhes abaixo de cada resposta para conferir.',
      );
    }
    const local =
      task === 'about'
        ? this.about()
        : request.context?.care?.questions.length
          ? 'Estou aqui. Quer continuar o relato ou fazer outra pergunta?'
          : 'Oi! Pode me contar o que está acontecendo ou dizer qual clínica você procura.';
    if (this.provider.mode !== 'ollama' || this.inFlight >= this.maxConcurrency)
      return this.aside(request, local);
    const result = await this.infer(
      { presentation: task, message: redactIdentifiers(request.message), history: [] },
      processing,
    );
    const line = result.ok && reviewedPresentation(result.draft.reply, task);
    if (line) processing.answerSource = 'model';
    return this.aside(request, line || local);
  }

  private async referencesReferral(message: string, id: string) {
    const text = normalize(message).replace(/[?!.]+$/, '');
    if (!/^(?:por ?que|pq|por qual motivo) /.test(text)) return false;
    const area = await this.resolver.byId(id);
    if (!area) return false;
    return (
      text.replace(
        /^(?:por ?que|pq|por qual motivo) (?:(?:voce )?(?:indicou|sugeriu|escolheu) )?(?:a |o )?/,
        '',
      ) === normalize(area.name)
    );
  }

  private async explain(request: ChatRequest, id?: string | null) {
    const specialty = id && (await this.resolver.byId(id));
    const messages = request.context?.episode?.messages;
    if (!specialty || !messages)
      return this.aside(
        request,
        request.context?.care?.questions.includes('age_group')
          ? 'A idade ajuda a diferenciar o atendimento de crianças, adolescentes e adultos. Basta dizer quantos anos a pessoa tem.'
          : 'Ainda não indiquei uma especialidade para este relato. Quero entender melhor o que está acontecendo.',
      );
    const age = request.context?.episode?.ageYears;
    const concern = reportedConcern(
      currentReferralEvidence(messages, symptomLedgerFromMessages(messages)),
    );
    const note =
      specialty.id === 'pediatria' && age != null
        ? 'Levei em conta a idade que você informou, ' +
          formatAge(age) +
          '. A Pediatria acompanha crianças e adolescentes e pode avaliar ' +
          (concern ?? 'o conjunto dos sintomas') +
          ' antes de decidir se é necessário outro especialista.'
        : specialty.id === 'clinica-medica'
          ? 'Os sinais informados ainda podem ter causas diferentes. Um clínico geral pode avaliar o conjunto dos sintomas e orientar o encaminhamento.'
          : 'A sugestão foi ' + specialty.name + '. ' + careExplanation(messages, specialty).text;
    return this.aside(request, note);
  }

  private symptomAcknowledgment(messages: string[]) {
    return /\bcabeca\b/.test(normalize(messages.join(' ')))
      ? 'Entendi, é na cabeça.'
      : 'Quero entender o que chamou sua atenção.';
  }

  private askSymptom(
    request: ChatRequest,
    previous: NonNullable<ChatRequest['context']>['care'],
    messages: string[],
  ) {
    if ((previous?.round ?? 0) >= 3) {
      const person = patientProfile(messages).relationship;
      const example =
        person === 'filho'
          ? 'Meu filho sente…'
          : person === 'filha'
            ? 'Minha filha sente…'
            : 'O que sinto é…';
      return {
        ...empty(),
        status: 'needs_information' as const,
        urgency: 'uncertain' as const,
        mode: this.provider.mode,
        context: request.context ?? null,
        answer:
          'Ainda não consegui identificar o sintoma. Se puder, complete com suas palavras “' +
          example +
          '”. Se for difícil descrever, procure uma avaliação presencial.',
      };
    }
    const response = this.clarificationResponse(
      request,
      previous,
      ['main_symptom'],
      false,
      messages.join(' '),
    );
    response.answer = this.symptomAcknowledgment(messages);
    return response;
  }

  private semanticUnavailable(
    request: ChatRequest,
    processing: Processing,
    error: unknown,
  ): ChatResponse {
    processing.inference = 'failed';
    processing.errorCode = error instanceof ProviderError ? error.code : 'provider';
    processing.model ??= this.provider.modelName?.slice(0, 150) ?? this.provider.mode;
    return {
      ...empty(),
      status: 'llm_unavailable',
      urgency: 'uncertain',
      mode: 'fallback',
      context: request.context ?? null,
      answer:
        error instanceof ProviderError
          ? error.message
          : this.provider.mode === 'ollama'
            ? 'Falha na geração local. Execute npm run diagnostico na pasta do projeto para conferir a conexão e o modelo.'
            : 'A IA está indisponível. Tente novamente mais tarde ou procure uma unidade de saúde para orientação presencial.',
    };
  }

  private describeComplaintResponse(
    request: ChatRequest,
    mode: ChatResponse['mode'] = this.provider.mode,
  ): ChatResponse {
    return {
      ...empty(),
      status: 'needs_information',
      urgency: 'uncertain',
      mode,
      answer:
        'Posso ajudar a direcionar o atendimento. Descreva o principal sintoma ou problema de saúde e, se possível, a parte do corpo afetada.',
      questions: [
        'Qual é o principal sintoma ou problema de saúde e em qual parte do corpo ele acontece?',
      ],
      context: {
        specialtyId: null,
        clinicIds: [],
        city: request.city,
        insurance: request.insurance,
        ...(request.context?.symptomState ? { symptomState: request.context.symptomState } : {}),
      },
    };
  }

  private clarificationResponse(
    request: ChatRequest,
    previous: NonNullable<ChatRequest['context']>['care'] | undefined,
    topics: Parameters<typeof questionText>[0][],
    needsAge: boolean,
    text: string,
    mode: ChatResponse['mode'] = this.provider.mode,
  ): ChatResponse {
    return {
      ...empty(),
      status: 'needs_information',
      urgency: 'uncertain',
      mode,
      answer: previous?.questions.some((topic) => topics.includes(topic))
        ? 'Entendi o que você acrescentou. Para sugerir o encaminhamento inicial sem adivinhar, ainda preciso das informações abaixo.'
        : needsAge
          ? 'A idade de quem está com o sintoma pode mudar a indicação de atendimento. Preciso confirmar essa informação antes de recomendar uma especialidade.'
          : topics.length > 1
            ? 'Antes de indicar a especialidade, preciso de mais algumas informações curtas para direcionar melhor o atendimento.'
            : 'Preciso de só mais uma informação para direcionar melhor a especialidade.',
      questions: topics.map((topic) => questionText(topic, text)),
      context: {
        specialtyId: null,
        clinicIds: [],
        city: request.city,
        insurance: request.insurance,
        ...(request.context?.symptomState ? { symptomState: request.context.symptomState } : {}),
        care: {
          questions: topics,
          askedTopics: [...new Set([...(previous?.askedTopics ?? []), ...topics])],
          round: Math.min(3, (previous?.round ?? 0) + 1),
          ...(previous?.answeredTopics ? { answeredTopics: previous.answeredTopics } : {}),
          ...(previous?.interview ? { interview: previous.interview } : {}),
        },
      },
    };
  }

  private async fallbackNavigation(
    request: ChatRequest,
    scopedMessages: string[],
    patient: ReturnType<typeof patientProfile>,
    preferredId: string,
  ): Promise<ChatResponse> {
    const specialty =
      (await this.resolver.byId(preferredId)) ??
      (await this.resolver.byId(broadFallbackId(patient)));
    if (!specialty) return this.describeComplaintResponse(request, 'fallback');
    return this.specialtyAnswer(
      request,
      specialty,
      scopedMessages,
      'uncertain',
      'fallback',
      'fallback',
    );
  }

  private async specialtyAnswer(
    request: ChatRequest,
    specialty: Specialty,
    messages: string[],
    urgency: ChatResponse['urgency'],
    mode: ChatResponse['mode'],
    confidence: 'high' | 'medium' | 'fallback',
  ): Promise<ChatResponse> {
    const explanation = careExplanation(messages, specialty);
    const isBroad = specialty.id === 'clinica-medica';
    const message = isBroad
      ? 'O relato ainda não aponta com clareza para uma única especialidade. Sugiro uma avaliação inicial com um clínico geral.'
      : explanation.text;
    const response: ChatResponse = {
      ...empty(),
      status: 'ok',
      urgency,
      mode,
      answer: `${mode === 'demo' ? 'Exemplo demonstrativo, sem avaliação clínica. ' : ''}${message}`,
      sources: isBroad ? [] : explanation.sources,
      specialty: {
        ...specialty,
        name: careName(specialty),
        reason:
          specialty.id === 'pediatria'
            ? 'Área sugerida para avaliação inicial considerando a idade informada e o relato. Confirme a faixa etária atendida pela unidade.'
            : isBroad
              ? 'O catálogo lista unidades com Clínica Médica. Confirme com a unidade se há atendimento com clínico geral.'
              : specialty.id === 'dermatologia'
                ? 'A consulta permite examinar a pele, o cabelo ou as unhas e esclarecer a causa da alteração.'
                : confidence === 'high'
                  ? 'A indicação considera os sinais relatados em conjunto. A confirmação da causa depende da avaliação presencial.'
                  : 'Área sugerida para a primeira avaliação da queixa relatada.',
      },
    };
    // Respect an explicit correction such as "nenhuma clínica, só quero a
    // especialidade". Never respond with unrelated generic catalog cards.
    if (requestsSpecialtyWithoutClinics(request.message)) {
      response.context = {
        specialtyId: specialty.id,
        clinicIds: [],
        city: request.city,
        insurance: request.insurance,
        ...(request.context?.care
          ? { care: { ...request.context.care, questionTexts: [], questions: [] } }
          : {}),
        ...(request.context?.symptomState ? { symptomState: request.context.symptomState } : {}),
      };
      return response;
    }
    return this.findClinics(request, response, specialty, request.city, request.insurance);
  }

  private async catalogAnswer(request: ChatRequest, route: CatalogIntent): Promise<ChatResponse> {
    const base: ChatResponse = {
      ...empty(),
      intent: route.intent,
      urgency: 'routine',
      mode: 'catalog',
      status: 'ok',
      specialty: route.specialty,
      answer:
        'Consulte os dados publicados nas fontes de cada unidade. Confirme cobertura e disponibilidade diretamente com a clínica.',
    };
    if (route.clarification)
      return {
        ...base,
        status: 'needs_information',
        specialty: null,
        answer: route.clarification,
        context: catalogContext(route, request.context),
      };
    const response = await this.findClinics(
      request,
      base,
      route.specialty,
      route.city,
      route.insurance,
      route.clinicIds,
    );
    const visibleIds = response.clinics.map((clinic) => clinic.id);
    const context = catalogContext(route, request.context);
    response.context = {
      ...context,
      clinicIds: visibleIds,
      catalog: {
        ...context.catalog!,
        // New global/named searches establish a new group. Follow-up filters
        // keep the original group even if only one (or zero) clinics matched.
        selectionIds:
          route.scope === 'selection' ? (route.selectionIds ?? route.clinicIds ?? []) : visibleIds,
        resultIds: visibleIds,
      },
    };
    if (route.insuranceQuery && route.insurance) {
      const scope = route.scope === 'selection' ? 'Entre as clínicas selecionadas' : 'No catálogo';
      response.answer = response.clinics.length
        ? `${scope}, encontrei ${response.clinics.map((clinic) => clinic.name).join('; ')} com ${route.insurance} entre os convênios cadastrados. Confirme a cobertura do seu produto e do procedimento diretamente com a unidade.`
        : `${scope}, não encontrei uma unidade com ${route.insurance} registrado que corresponda aos filtros informados. A ausência no cadastro não confirma que a clínica não aceita esse plano. Confirme diretamente com a unidade. Os filtros não foram relaxados automaticamente.`;
      if (route.scope === 'selection' && route.clinicIds?.length) {
        const selection = await this.catalog.search(
          { city: route.city, insurance: '', specialty: route.specialty?.id ?? '', page: 1 },
          undefined,
          route.clinicIds,
        );
        const unconfirmed = selection.items.filter(
          (clinic) =>
            !clinic.insurances.some((plan) => normalize(plan) === normalize(route.insurance)),
        );
        if (unconfirmed.length)
          response.answer += ` Não há registro desse convênio em: ${unconfirmed.map((clinic) => clinic.name).join('; ')}.`;
      }
    }
    if (route.nearest && !request.location)
      response.questions = [
        'Ative “Usar minha localização” e repita a pergunta para ordenar por distância.',
      ];
    if (route.intent === 'clinic_information' && response.clinics.length) {
      response.answer = route.insuranceOverview
        ? response.clinics
            .map(
              (clinic) =>
                `${clinic.name}: ${
                  clinic.insurances.length
                    ? `convênios cadastrados: ${clinic.insurances.join(', ')}.`
                    : 'convênios não informados no cadastro; confirme diretamente com a unidade.'
                }`,
            )
            .join('\n')
        : route.detailsUnavailable
          ? 'Horários, preços e vagas não são confirmados pelo MedFinder. Consulte o contato e os textos da fonte oficial da unidade abaixo.'
          : response.clinics
              .map(
                (clinic) =>
                  `${clinic.name}: ${clinic.address}, ${clinic.neighborhood ? clinic.neighborhood + ', ' : ''}${clinic.city}${clinic.state ? ' — ' + clinic.state : ''}.`,
              )
              .join('\n');
    }
    return response;
  }

  private async findClinics(
    request: ChatRequest,
    base: ChatResponse,
    specialty: Specialty | null,
    city: string,
    insurance: string,
    clinicIds?: string[],
  ): Promise<ChatResponse> {
    const results = await this.catalog.search(
      { city, insurance, specialty: specialty?.id ?? '', page: 1, location: request.location },
      undefined,
      clinicIds,
    );
    const clinics = results.items.slice(0, 3);
    const response: ChatResponse = {
      ...base,
      clinics,
      locationUsed: Boolean(request.location),
      status: clinics.length ? 'ok' : 'no_matching_clinics',
      context: {
        specialtyId: specialty?.id ?? null,
        clinicIds: clinics.map((clinic) => clinic.id),
        city,
        insurance,
        // A new clinical navigation answer starts a new comparison set.
        // This prevents the first insurer filter from erasing earlier cards.
        catalog: {
          scope: 'selection',
          clinicIds: clinics.map((clinic) => clinic.id),
          selectionIds: clinics.map((clinic) => clinic.id),
          resultIds: clinics.map((clinic) => clinic.id),
          awaitingInsurance: false,
        },
        ...(request.context?.care
          ? {
              care: {
                ...request.context.care,
                questionTexts: [],
                questions: [],
              },
            }
          : {}),
        ...(request.context?.symptomState ? { symptomState: request.context.symptomState } : {}),
      },
    };
    if (!clinics.length) {
      const filters = [city && `cidade ${city}`, insurance && `convênio ${insurance}`]
        .filter(Boolean)
        .join(' e ');
      response.answer =
        specialty?.id === 'clinica-medica' && base.intent === 'care_navigation'
          ? 'Sugiro uma avaliação inicial com um clínico geral. Nenhuma unidade com Clínica Médica atende aos filtros escolhidos.'
          : specialty
            ? `A área sugerida é ${specialty.name}, mas não encontrei no catálogo uma clínica cadastrada que combine essa especialidade${filters ? ` com ${filters}` : ''}. Os filtros não foram relaxados automaticamente. Você pode remover ou alterar um filtro para ampliar a busca.`
            : `Não encontrei no catálogo uma clínica que combine os filtros informados${filters ? ` (${filters})` : ''}. Os filtros não foram relaxados automaticamente.`;
      response.questions = [
        'Você pode alterar a cidade ou o convênio nos filtros e repetir a busca, se desejar.',
      ];
      return response;
    }
    // Simple directory filters need SQL only. Details can cite clinic documents.
    if (
      (base.mode === 'catalog' && base.intent !== 'clinic_information') ||
      (externalProvider(this.provider.mode) && !request.consent)
    )
      return response;
    try {
      // RAG enriches ONLY clinic IDs already selected by SQL filters; it never chooses specialty.
      const rag = await this.retriever.search(
        // Embed only server-owned catalog values. Even redacted free text may
        // disclose symptoms, age or fragments of the conversation.
        [specialty?.name, ...clinics.map((clinic) => clinic.name)].filter(Boolean).join(' '),
        clinics.map((clinic) => clinic.id),
      );
      return { ...response, sources: [...response.sources, ...rag.sources], ragStatus: rag.status };
    } catch {
      return { ...response, ragStatus: 'unavailable' };
    }
  }
}
