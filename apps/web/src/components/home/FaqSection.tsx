import { useState } from 'react';

const FAQS = [
  {
    question: 'How do I enroll in a course?',
    answer:
      'Open any course and click Enroll. You will receive a one-time password (OTP) on your email to verify your enrollment instantly.',
  },
  {
    question: 'Do I get lifetime access to course materials?',
    answer:
      'Yes. Once enrolled, you can access the lectures, materials and batch details forever at your own pace.',
  },
  {
    question: 'Will I receive a certificate?',
    answer:
      'Yes. Every course includes a verified certificate that you can share on LinkedIn and your resume.',
  },
  {
    question: 'Are the batches live or recorded?',
    answer:
      'Courses combine live interactive batches with recorded lectures, so you can ask questions live and revise later.',
  },
  {
    question: 'How do I pay for a course?',
    answer:
      'Course fees are collected via the admin after enrollment verification. Contact us for current offers and batch-wise pricing.',
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="section-pad bg-slate-50">
      <div className="container-page max-w-3xl">
        <div className="text-center">
          <h2 className="section-title">Frequently Asked Questions</h2>
          <p className="section-subtitle">
            Everything you need to know before you start.
          </p>
        </div>

        <div className="mt-10 space-y-3">
          {FAQS.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={faq.question}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  aria-expanded={isOpen}
                >
                  <span className="font-medium text-slate-900">
                    {faq.question}
                  </span>
                  <span
                    className={`shrink-0 text-slate-500 transition-transform ${
                      isOpen ? 'rotate-45' : ''
                    }`}
                  >
                    +
                  </span>
                </button>
                {isOpen && (
                  <p className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
