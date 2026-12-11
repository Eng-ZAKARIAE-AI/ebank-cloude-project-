import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError } from '../services/api';

export function useAuthSubmission<Result>(
  send: (fields: FormData, signal: AbortSignal) => Promise<Result>,
  onSuccess: (result: Result) => void,
) {
  const [error, setError] = useState<ApiError>();
  const [pending, setPending] = useState(false);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requestRef.current) return;

    const request = new AbortController();
    const fields = new FormData(event.currentTarget);
    requestRef.current = request;
    setError(undefined);
    setPending(true);
    try {
      const result = await send(fields, request.signal);
      if (!request.signal.aborted) onSuccess(result);
    } catch (failure) {
      if (!request.signal.aborted) {
        setError(failure instanceof ApiError ? failure : new ApiError(0, 'Connexion au service impossible.'));
      }
    } finally {
      requestRef.current = null;
      if (!request.signal.aborted) setPending(false);
    }
  }

  return { error, pending, submit };
}
