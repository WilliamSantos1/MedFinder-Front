import { useEffect, useRef, useState } from 'react';
import type { ChatRequest, ChatResponse } from '../../../shared/contracts';
import { api } from '../../lib/api';
import { rememberRecommendation } from '../followup/storage';

export type Message =
  | { id: string; role: 'user'; text: string; newPatient?: boolean }
  | { id: string; role: 'assistant'; response: ChatResponse };

export function useChat(timeoutMs = 60000) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const lastFilters = useRef<{ city: string; insurance: string } | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function send(
    input: Omit<ChatRequest, 'history' | 'context'>,
    options: { newPatient?: boolean } = {},
  ) {
    if (controller.current) return false;
    const current = new AbortController();
    controller.current = current;
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      text: input.message,
      newPatient: options.newPatient,
    };
    // The visible log can show several patients. Only send the current one's
    // messages. The server also checks patient changes and scopes the episode.
    const turns = messages.filter((item) => item.role === 'user');
    const start = turns.findLastIndex((item) => item.newPatient);
    const history = options.newPatient
      ? []
      : turns.slice(Math.max(start, turns.length - 12, 0)).map((item) => item.text);
    setMessages((previous) => [...previous, userMessage]);
    setError('');
    setPending(true);
    const timeout = window.setTimeout(() => current.abort(), timeoutMs);
    try {
      const previous = [...messages].reverse().find((item) => item.role === 'assistant');
      const context =
        !options.newPatient && previous?.role === 'assistant' && previous.response.context
          ? {
              ...previous.response.context,
              city:
                lastFilters.current?.city === input.city
                  ? previous.response.context.city
                  : input.city,
              insurance:
                lastFilters.current?.insurance === input.insurance
                  ? previous.response.context.insurance
                  : input.insurance,
            }
          : undefined;
      const response = await api.chat({ ...input, history, context }, current.signal);
      lastFilters.current = { city: input.city, insurance: input.insurance };
      setMessages((previous) => [...previous, { id: response.id, role: 'assistant', response }]);
      rememberRecommendation(response);
      return response;
    } catch (failure) {
      setMessages((previous) => previous.filter((item) => item.id !== userMessage.id));
      setError(
        current.signal.aborted
          ? 'Envio interrompido. Sua mensagem foi preservada para tentar novamente.'
          : failure instanceof Error
            ? failure.message
            : 'Não foi possível enviar a mensagem.',
      );
      return false;
    } finally {
      clearTimeout(timeout);
      controller.current = null;
      setPending(false);
    }
  }
  return { messages, pending, error, send, cancel: () => controller.current?.abort() };
}
