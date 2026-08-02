import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useAdminTrainerMutations } from '@/hooks/use-admin-trainers';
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
  const [form, setForm] = useState<FormState>(() => toForm(trainer));

  useEffect(() => {
    if (open) {
      setForm(toForm(trainer));
    }
  }, [open, trainer]);

  const isPending =
    mutations.createTrainer.isPending || mutations.updateTrainer.isPending;

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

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
    const onError = () => {
      toast.error('Something went wrong. Please try again.');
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
          <label htmlFor="trainer-image" className="input-label">
            Photo URL
          </label>
          <input
            id="trainer-image"
            value={form.image}
            onChange={(event) => update('image', event.target.value)}
            placeholder="https://example.com/trainer.jpg"
            className="input-base"
          />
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
            disabled={isPending}
            className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isPending ? 'Saving…' : trainer ? 'Save Changes' : 'Create Trainer'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
