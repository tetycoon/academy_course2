import { useEffect, useState } from 'react';
import { api } from '@/lib/axios';
import { customerApi } from '@/lib/customer-axios';

export function useCertificatePdf(certificateId: string | undefined, isCustomer = false) {
  const [url, setUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (!certificateId) {
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;
    const client = isCustomer ? customerApi.api : api;

    setIsLoading(true);
    setIsError(false);

    client
      .get(`/certificates/${certificateId}/preview`, {
        responseType: 'arraybuffer',
      })
      .then((data) => {
        if (cancelled) {
          return;
        }
        objectUrl = URL.createObjectURL(
          new Blob([data as unknown as ArrayBuffer], { type: 'application/pdf' }),
        );
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setIsError(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [certificateId, isCustomer]);

  return { url, isLoading, isError };
}
