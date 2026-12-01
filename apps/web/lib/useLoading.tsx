import { useState } from "react"

type ILoading<R, E> = {
  execute: () => void,
  response?: R,
  loading: boolean,
  error?: E
}

export function useLoading<R, E>(action: () => Promise<R>): ILoading<R, E> {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<E | undefined>(undefined);
  const [response, setResponse] = useState<R | undefined>(undefined);

  const execute = () => {
    setLoading(true);
    action()
      .then((value) => setResponse(value))
      .catch((error) => setError(error as E))
      .finally(() => setLoading(false));
    return;
  }

  return {
    execute,
    response,
    loading,
    error,
  }
}