import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Reveal } from '@/components/motion/Reveal';
import { Scroll3D } from '@/components/motion/Scroll3D';
import { Icon } from '@/components/ui/Icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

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
      'Checkout is handled securely through Razorpay. Choose a plan, verify your email and complete the payment — your course unlocks immediately.',
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const reducedMotion = useReducedMotion();

  return (
    <section className="section-pad">
      <div className="container-page max-w-3xl">
        <SectionHeading
          eyebrow="FAQ"
          title="Frequently asked questions"
          subtitle="Everything you need to know before you start."
        />

        {/* `depth` rather than `rise`: an accordion the reader is actively
            opening should not also be rotating under the cursor. */}
        <Scroll3D preset="depth" intensity={0.7} className="mt-12 space-y-3">
          {FAQS.map((faq, index) => {
            const isOpen = openIndex === index;
            const panelId = `faq-panel-${index}`;
            const buttonId = `faq-button-${index}`;

            return (
              <Reveal key={faq.question} delay={index * 0.04} distance={16}>
                <div
                  className={`overflow-hidden rounded-panel border bg-white transition-all duration-300 ${
                    isOpen
                      ? 'border-brand-200 shadow-lift'
                      : 'border-slate-200/80 shadow-soft hover:border-slate-300'
                  }`}
                >
                  <h3>
                    <button
                      type="button"
                      id={buttonId}
                      onClick={() => setOpenIndex(isOpen ? null : index)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                    >
                      <span
                        className={`text-sm font-semibold transition-colors sm:text-base ${
                          isOpen ? 'text-brand-700' : 'text-slate-900'
                        }`}
                      >
                        {faq.question}
                      </span>
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all duration-300 ${
                          isOpen ? 'rotate-180 bg-brand-50 text-brand-600' : 'bg-slate-50 text-slate-400'
                        }`}
                      >
                        <Icon name="chevron-down" size={16} />
                      </span>
                    </button>
                  </h3>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        initial={reducedMotion ? false : { height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={reducedMotion ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="border-t border-slate-100 px-5 py-4 text-sm leading-7 text-slate-600">
                          {faq.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </Reveal>
            );
          })}
        </Scroll3D>
      </div>
    </section>
  );
}
