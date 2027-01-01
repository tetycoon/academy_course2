import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPost, httpPatch } from '@/lib/axios';
import type {
  CertificateListItem,
  CertificateStatusType,
  CorrectCertificateNameInput,
  GenerateCertificateInput,
  Paginated,
} from '@/types';

const CERTIFICATES_ADMIN_KEY = ['admin', 'certificates'];

export interface CertificateListParams {
  page?: number;
  pageSize?: number;
  status?: CertificateStatusType;
  search?: string;
  courseId?: string;
}

export function useAdminCertificates(params: CertificateListParams) {
  return useQuery({
    queryKey: [...CERTIFICATES_ADMIN_KEY, params],
    queryFn: () =>
      httpGet<Paginated<CertificateListItem>>('/certificates', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminCertificateMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: CERTIFICATES_ADMIN_KEY });
    queryClient.invalidateQueries({ queryKey: ['portal', 'certificates'] });
  };

  const generateCertificate = useMutation({
    mutationFn: (input: GenerateCertificateInput) => httpPost('/certificates', input),
    onSuccess: invalidate,
  });

  const sendCertificate = useMutation({
    mutationFn: (id: string) => httpPost(`/certificates/${id}/send`),
    onSuccess: invalidate,
  });

  const revokeCertificate = useMutation({
    mutationFn: (id: string) => httpPatch(`/certificates/${id}/revoke`),
    onSuccess: invalidate,
  });

  const correctStudentName = useMutation({
    mutationFn: ({ id, studentName, reason }: CorrectCertificateNameInput) =>
      httpPatch(`/certificates/${id}/correct-name`, { studentName, reason }),
    onSuccess: invalidate,
  });

  return { generateCertificate, sendCertificate, revokeCertificate, correctStudentName };
}
