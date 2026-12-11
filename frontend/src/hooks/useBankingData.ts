import { useEffect, useState } from 'react';
import { ApiError } from '../services/api';
import { getAccounts, getTransfers } from '../services/bankingService';
import type { Account, Operation } from '../types';

export function useBankingData() {
  const [accounts, setAccounts] = useState<Account[]>();
  const [operations, setOperations] = useState<Operation[]>();
  const [revision, setRevision] = useState(0);
  const [accountsError, setAccountsError] = useState('');
  const [historyError, setHistoryError] = useState('');

  function reload() {
    setRevision(value => value + 1);
  }

  useEffect(() => {
    const request = new AbortController();
    getAccounts(request.signal)
      .then(items => {
        if (request.signal.aborted) return;
        setAccounts(items);
        setAccountsError('');
      })
      .catch(failure => {
        if (request.signal.aborted) return;
        if (!(failure instanceof ApiError && failure.status === 401)) setAccountsError('Impossible de charger les comptes.');
      });
    return () => request.abort();
  }, [revision]);

  useEffect(() => {
    const request = new AbortController();
    setOperations(undefined);
    setHistoryError('');
    getTransfers(request.signal)
      .then(items => {
        if (!request.signal.aborted) setOperations(items);
      })
      .catch(failure => {
        if (request.signal.aborted) return;
        if (!(failure instanceof ApiError && failure.status === 401)) setHistoryError('Impossible de charger les opérations.');
      });
    return () => request.abort();
  }, [revision]);

  return { accounts, operations, accountsError, historyError, reload };
}
