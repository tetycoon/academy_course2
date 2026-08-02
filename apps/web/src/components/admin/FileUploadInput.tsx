import { useRef, useState } from 'react';
import { httpPost } from '@/lib/axios';

interface FileUploadInputProps {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  accept?: string;
  kind?: 'image' | 'file';
}

export function FileUploadInput({
  label,
  value,
  onChange,
  accept,
  kind = 'file',
}: FileUploadInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const result = await httpPost<{ url: string }>(
        `/uploads/${kind}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      onChange(result.url);
    } catch {
      setError('Upload failed. Try again.');
    } finally {
      setUploading(false);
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
          className="btn shrink-0 border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {uploading ? 'Uploading…' : 'Upload'}
        </button>
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
