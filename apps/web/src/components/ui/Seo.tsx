import { useEffect } from 'react';

interface SeoProps {
  title: string;
  description?: string;
}

export function Seo({ title, description }: SeoProps) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = title ? `${title} | Antony Online Courses` : 'Antony Online Courses';

    let previousDescription: string | null = null;
    if (description) {
      const meta = document.querySelector<HTMLMetaElement>(
        'meta[name="description"]',
      );
      previousDescription = meta?.getAttribute('content') ?? null;
      if (meta) {
        meta.setAttribute('content', description);
      }
    }

    return () => {
      document.title = previousTitle;
      if (description && previousDescription !== null) {
        const meta = document.querySelector<HTMLMetaElement>(
          'meta[name="description"]',
        );
        if (meta) {
          meta.setAttribute('content', previousDescription);
        }
      }
    };
  }, [title, description]);

  return null;
}
