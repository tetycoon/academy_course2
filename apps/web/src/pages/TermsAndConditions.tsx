import { Seo } from '@/components/ui/Seo';
import { Reveal } from '@/components/motion/Reveal';
import { Icon } from '@/components/ui/Icon';
import { Link } from 'react-router-dom';

export default function TermsAndConditions() {
  const lastUpdated = 'September 23, 2026';

  return (
    <>
      <Seo
        title="Terms & Conditions — Tech Tycoon Academy"
        description="Review the terms, student code of conduct, course access rules, and payment policies for Tech Tycoon Academy."
      />

      <section className="relative isolate overflow-hidden bg-hero-light">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-200/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/4 h-72 w-72 rounded-full bg-cyan-200/20 blur-3xl" />

        <div className="container-page relative py-12 sm:py-16">
          <Reveal className="max-w-3xl">
            <span className="eyebrow">
              <Icon name="award" size={14} />
              Terms of Service
            </span>
            <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.035em] text-slate-900 sm:text-5xl">
              Terms &amp; Conditions
            </h1>
            <p className="mt-3 text-sm font-medium text-slate-500">
              Last updated: {lastUpdated}
            </p>
            <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
              Welcome to Tech Tycoon Academy. Please read these terms carefully before enrolling in courses,
              accessing learning materials, or using our services.
            </p>
          </Reveal>
        </div>
      </section>

      <div className="bg-aurora py-12 sm:py-16">
        <div className="container-page max-w-4xl">
          <div className="rounded-panel border border-slate-200/80 bg-white p-8 shadow-soft sm:p-12 space-y-10 text-slate-700 leading-relaxed">
            
            <section>
              <h2 className="text-xl font-bold text-slate-900">1. Acceptance of Terms</h2>
              <p className="mt-3 text-sm">
                By accessing, browsing, registering on, or purchasing courses from{' '}
                <a href="https://academy.techtycoon.in" className="text-brand-600 hover:underline">
                  https://academy.techtycoon.in
                </a>{' '}
                (&quot;the Platform&quot;), you enter into a legally binding agreement with Tech Tycoon Academy and agree
                to abide by these Terms and Conditions and our Privacy Policy.
              </p>
              <div className="mt-4 rounded-surface border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1.5 text-slate-600">
                <p><span className="font-semibold text-slate-800">Platform:</span> Tech Tycoon Academy</p>
                <p><span className="font-semibold text-slate-800">Operating Entity:</span> TECH TYCOON DIGITAL SOLUTION LLP</p>
                <p><span className="font-semibold text-slate-800">GSTIN:</span> 33AAZFT9667P1ZP</p>
                <p><span className="font-semibold text-slate-800">Registered Office:</span> NO-31, Ramalinga Nagar, Madipakkam, Chennai, Tamil Nadu, INDIA, PINCODE: 600091</p>
                <p><span className="font-semibold text-slate-800">Support:</span> support@techtycoon.in | +91 6379209689</p>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">2. Account Registration &amp; Single-Session Security</h2>
              <p className="mt-3 text-sm">
                Access to learning portals requires an account tied to your email address:
              </p>
              <ul className="mt-3 list-disc pl-5 space-y-2 text-sm text-slate-600">
                <li>
                  <strong className="text-slate-800">Passwordless Authentication:</strong> Sign-in is verified via an email One-Time Password (OTP). You are responsible for maintaining the confidentiality and security of your email inbox.
                </li>
                <li>
                  <strong className="text-slate-800">Single Active Session Rule:</strong> To protect digital intellectual property and license integrity, each user account is limited to strictly <span className="font-semibold text-slate-900">one active device session</span> at any given time. Logging in on a new device or browser will automatically terminate previous active sessions.
                </li>
                <li>
                  <strong className="text-slate-800">No Account Sharing &amp; Content Use:</strong> User credentials and learning portals are non-transferable. Course content is for the registered learner only. Users are not permitted to share, distribute, reproduce, or provide course access/content to another person. Unauthorized sharing or credential reselling constitutes grounds for immediate termination without refund.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">3. Course Enrollments, Pricing &amp; Payments</h2>
              <ul className="mt-3 list-disc pl-5 space-y-2 text-sm text-slate-600">
                <li>
                  <strong className="text-slate-800">Purchases:</strong> Enrolling in a course or course bundle grants you a limited, revocable, non-exclusive, non-transferable license to view the course content for personal education.
                </li>
                <li>
                  <strong className="text-slate-800">Pricing:</strong> All course and bundle prices are shown in Indian Rupees (INR) unless explicitly stated otherwise. Tech Tycoon Academy reserves the right to adjust fees or promotional offers at any time before purchase confirmation.
                </li>
                <li>
                  <strong className="text-slate-800">Payment Processing:</strong> Transactions are securely handled via Razorpay. We do not store financial credentials or card details on our servers.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">4. Refund and Cancellation Policy</h2>
              <div className="mt-3 rounded-surface border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-900 space-y-2">
                <p className="font-semibold text-amber-950">
                  Standard Refund Policy: No refund is allowed once registration is completed.
                </p>
                <p>
                  No refund is allowed once registration is completed. All course registrations, bundle purchases, and enrollments are final and non-refundable.
                </p>
              </div>
              <p className="mt-3 text-sm">
                If you encounter billing discrepancies, duplicate charges, or technical issues preventing access, please contact{' '}
                <a href="mailto:support@techtycoon.in" className="text-brand-600 hover:underline">
                  support@techtycoon.in
                </a>{' '}
                with your Razorpay Payment ID within 48 hours of purchase.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">5. Intellectual Property &amp; Anti-Piracy</h2>
              <p className="mt-3 text-sm">
                All materials available on Tech Tycoon Academy — including recorded video lectures, lesson outlines, curriculum, session quizzes, course materials, logos, and graphics — are protected under copyright and intellectual property laws:
              </p>
              <ul className="mt-3 list-disc pl-5 space-y-2 text-sm text-slate-600">
                <li>
                  <strong className="text-slate-800">Learner License:</strong> Course content is for the registered learner only. Users are not permitted to share, distribute, reproduce, or provide course access/content to another person.
                </li>
                <li>You may not screen record, scrape, copy, re-upload, distribute, broadcast, or resell any part of the course materials.</li>
                <li>Unauthorized distribution of academy videos or materials will result in immediate account revocation, IP blocking, and potential legal remedies under the Copyright Act, 1957.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">6. Quizzes, Progress &amp; Certificates</h2>
              <p className="mt-3 text-sm">
                Verified digital certificates are awarded upon satisfactory completion of course requirements, including passing required session quizzes:
              </p>
              <ul className="mt-3 list-disc pl-5 space-y-2 text-sm text-slate-600">
                <li>
                  <strong className="text-slate-800">Authorized Recipient:</strong> Only the registered person is authorized to claim the certificate.
                </li>
                <li>Each certificate carries a unique certificate identifier that can be verified publicly at{' '}
                  <span className="font-mono text-xs text-slate-800">/certificates/verify/:certId</span>.
                </li>
                <li>Certificates represent completion of educational modules and do not confer accredited academic degrees or government-chartered diplomas.</li>
                <li>Any attempt to falsify, forge, or tamper with certificate IDs will cause the certificate to be revoked permanently.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">7. Disclaimer of Warranties &amp; Limitation of Liability</h2>
              <p className="mt-3 text-sm">
                The platform and courses are provided &quot;as is&quot; without warranties of any kind, whether express or implied. While we strive to maintain current and high-quality practical curricula, we do not guarantee specific employment outcomes, job placements, or earnings. In no event shall Tech Tycoon Academy be liable for any indirect, incidental, or consequential damages arising from platform usage.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">8. Governing Law &amp; Jurisdiction</h2>
              <p className="mt-3 text-sm">
                These terms are governed by and construed in accordance with the laws of India. Any disputes arising out of or related to these terms shall be subject to the exclusive jurisdiction of the competent courts located in{' '}
                <strong className="text-slate-900">Chennai, Tamil Nadu, India</strong>.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">9. Contact &amp; Support</h2>
              <p className="mt-3 text-sm">
                For questions regarding these Terms &amp; Conditions or support requests, please contact:
              </p>
              <div className="mt-4 rounded-surface border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1.5 text-slate-600">
                <p><span className="font-semibold text-slate-800">Operating Entity:</span> TECH TYCOON DIGITAL SOLUTION LLP</p>
                <p><span className="font-semibold text-slate-800">GSTIN:</span> 33AAZFT9667P1ZP</p>
                <p><span className="font-semibold text-slate-800">Registered Office:</span> NO-31, Ramalinga Nagar, Madipakkam, Chennai, Tamil Nadu, INDIA, PINCODE: 600091</p>
                <p><span className="font-semibold text-slate-800">Email:</span> support@techtycoon.in</p>
                <p><span className="font-semibold text-slate-800">Phone:</span> +91 6379209689</p>
                <p><span className="font-semibold text-slate-800">Hours:</span> Monday – Saturday, 9:00 AM – 7:00 PM IST</p>
              </div>
            </section>

            <div className="pt-6 border-t border-slate-100 flex items-center justify-between text-sm">
              <Link to="/privacy-policy" className="font-medium text-brand-600 hover:text-brand-700">
                &larr; View Privacy Policy
              </Link>
              <Link to="/" className="text-slate-500 hover:text-slate-700">
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
