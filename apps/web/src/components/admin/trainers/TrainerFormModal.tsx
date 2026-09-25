import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { Icon } from '@/components/ui/Icon';
import { useAdminTrainerMutations } from '@/hooks/use-admin-trainers';
import { getApiError } from '@/lib/api-error';
import { httpPost } from '@/lib/axios';
import { resolveMediaUrl } from '@/lib/format';
import type { CreateTrainerInput, Trainer } from '@/types';

interface TrainerFormModalProps {
  open: boolean;
  onClose: () => void;
  trainer: Trainer | null;
}

interface FormState {
  name: string;
  qualification: string;
  experience: string;
  specialization: string;
  bio: string;
  image: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  qualification: '',
  experience: '',
  specialization: '',
  bio: '',
  image: '',
};

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

function toForm(trainer: Trainer | null): FormState {
  if (!trainer) {
    return EMPTY_FORM;
  }
  return {
    name: trainer.name,
    qualification: trainer.qualification ?? '',
    experience: trainer.experience ?? '',
    specialization: trainer.specialization ?? '',
    bio: trainer.bio ?? '',
    image: trainer.image ?? '',
  };
}

export function TrainerFormModal({
  open,
  onClose,
  trainer,
}: TrainerFormModalProps) {
  const toast = useToast();
  const mutations = useAdminTrainerMutations();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<FormState>(() => toForm(trainer));
  const [error, setError] = useState<unknown>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(toForm(trainer));
      setError(null);
      setUploadError(null);
      setUploading(false);
    }
  }, [open, trainer]);

  const isPending =
    mutations.createTrainer.isPending || mutations.updateTrainer.isPending;

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setError(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleImageFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setError(null);

    if (!ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) {
      setUploadError('Invalid image format. Supported formats: JPG, PNG, WEBP.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setUploadError('File size exceeds the 5 MB limit.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const result = await httpPost<{ url: string }>('/uploads/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      update('image', result.url);
    } catch {
      setUploadError('Upload failed. Please try again.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const input: CreateTrainerInput = {
      name: form.name,
      qualification: form.qualification || undefined,
      experience: form.experience || undefined,
      specialization: form.specialization || undefined,
      bio: form.bio || undefined,
      image: form.image || undefined,
    };

    const onSuccess = () => {
      toast.success(trainer ? 'Trainer updated' : 'Trainer created');
      onClose();
    };
    const onError = (err: unknown) => {
      setError(err);
      toast.error(getApiError(err) || 'Something went wrong. Please try again.');
    };

    if (trainer) {
      mutations.updateTrainer.mutate(
        { id: trainer.id, input },
        { onSuccess, onError },
      );
    } else {
      mutations.createTrainer.mutate(input, { onSuccess, onError });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={trainer ? 'Edit Trainer' : 'Add Trainer'}
      maxWidth="max-w-2xl"
      error={error}
      onClearError={() => setError(null)}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="trainer-name" className="input-label">
            Name <span className="text-red-500">*</span>
          </label>
          <input
            id="trainer-name"
            required
            minLength={2}
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            className="input-base"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="trainer-qualification" className="input-label">
              Qualification
            </label>
            <input
              id="trainer-qualification"
              value={form.qualification}
              onChange={(event) =>
                update('qualification', event.target.value)
              }
              placeholder="e.g. M.Tech, IIT Madras"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="trainer-experience" className="input-label">
              Experience
            </label>
            <input
              id="trainer-experience"
              value={form.experience}
              onChange={(event) => update('experience', event.target.value)}
              placeholder="e.g. 12+ years"
              className="input-base"
            />
          </div>
        </div>

        <div>
          <label htmlFor="trainer-specialization" className="input-label">
            Specialization
          </label>
          <input
            id="trainer-specialization"
            value={form.specialization}
            onChange={(event) => update('specialization', event.target.value)}
            placeholder="e.g. Full Stack Development"
            className="input-base"
          />
        </div>

        <div>
          <label className="input-label">Trainer Photo</label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleImageFileSelect}
          />

          {form.image ? (
            <div className="flex items-center gap-4 rounded-surface border border-slate-200/80 bg-slate-50/70 p-3">
              <img
                src={resolveMediaUrl(form.image)}
                alt="Trainer photo preview"
                className="h-16 w-16 shrink-0 rounded-full object-cover shadow-soft ring-2 ring-white"
              />
              <div className="flex flex-col gap-1 overflow-hidden">
                <span className="truncate text-xs font-semibold text-slate-800">
                  {form.image.split('/').pop() || 'trainer-photo'}
                </span>
                <div className="flex items-center gap-3 mt-0.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading || isPending}
                    className="text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline disabled:opacity-50"
                  >
                    Change Image
                  </button>
                  <span className="text-slate-300">•</span>
                  <button
                    type="button"
                    onClick={() => update('image', '')}
                    disabled={uploading || isPending}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline disabled:opacity-50"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              onClick={() => !uploading && !isPending && fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center rounded-surface border-2 border-dashed p-5 text-center cursor-pointer transition-colors ${
                uploading
                  ? 'border-brand-300 bg-brand-50/20 cursor-wait'
                  : 'border-slate-200 bg-slate-50/50 hover:border-brand-400 hover:bg-brand-50/30'
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-600 mb-2">
                <Icon name="academic" size={20} />
              </div>
              <p className="text-xs font-semibold text-slate-800">
                {uploading ? 'Uploading image…' : 'Choose Image'}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Supported formats: JPG, PNG, WEBP (Max 5 MB)
              </p>
            </div>
          )}

          {uploadError && <p className="input-error mt-1.5">{uploadError}</p>}
        </div>

        <div>
          <label htmlFor="trainer-bio" className="input-label">
            Bio
          </label>
          <textarea
            id="trainer-bio"
            rows={3}
            value={form.bio}
            onChange={(event) => update('bio', event.target.value)}
            className="input-base"
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending || uploading}
            className="btn-secondary px-5 py-2.5"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending || uploading}
            className="btn-primary px-5 py-2.5"
          >
            {isPending ? 'Saving…' : uploading ? 'Uploading…' : trainer ? 'Save Changes' : 'Create Trainer'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
