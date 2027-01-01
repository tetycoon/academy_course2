import { useRef, useState } from 'react';
import { httpPost } from '@/lib/axios';

interface FileUploadInputProps {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  accept?: string;
  kind?: 'image' | 'file' | 'video';
  onPrivateUpload?: (file: File, onProgress: (percent: number) => void) => Promise<string>;
  onFileSelected?: (file: File) => void;
  /**
   * Fires around the plain (non-private) upload path so a parent form can
   * hold off submitting the stale `value` until the new URL has landed —
   * nothing else here blocks a premature Save while a file is mid-upload.
   */
  onUploadingChange?: (uploading: boolean) => void;
  privateUploadProgress?: number;
  privateUploadState?: 'idle' | 'initiating' | 'uploading' | 'completing' | 'failed';
  privateUploadError?: string;
}

export function FileUploadInput({
  label,
  value,
  onChange,
  accept,
  kind = 'file',
  onPrivateUpload,
  onFileSelected,
  onUploadingChange,
  privateUploadProgress,
  privateUploadState,
  privateUploadError,
}: FileUploadInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);

  const handleFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    if (onFileSelected) { onFileSelected(file); return; }
    setUploading(true);
    onUploadingChange?.(true);
    setProgress(0);
    setError('');
    try {
      if (onPrivateUpload) onChange(await onPrivateUpload(file, setProgress));
      else {
        const formData = new FormData(); formData.append('file', file);
        const result = await httpPost<{ url: string }>(`/uploads/${kind}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
        onChange(result.url);
      }
    } catch {
      setError('Upload failed. Try again.');
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  };

  return (
    <div className="w-full">
      {label && <span className="input-label">{label}</span>}
      <div className="flex items-center gap-3">
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Paste URL or upload a file"
          className="input-base"
        />
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="btn-secondary shrink-0 px-4 py-2.5"
        >
          {uploading ? 'Uploading…' : 'Upload'}
        </button>
      </div>
      {(privateUploadError || error) && <p className="input-error">{privateUploadError || error}</p>}
      {privateUploadState && privateUploadState !== 'idle' ? (
        <p className="mt-1 text-xs text-slate-500">
          {privateUploadState === 'initiating'
            ? 'Preparing private upload…'
            : privateUploadState === 'uploading'
              ? `Uploading ${privateUploadProgress ?? 0}%`
              : privateUploadState === 'completing'
                ? 'Verifying upload…'
                : 'Upload failed'}
        </p>
      ) : uploading ? <p className="mt-1 text-xs text-slate-500">Uploading {progress}%</p> : null}
    </div>
  );
}
