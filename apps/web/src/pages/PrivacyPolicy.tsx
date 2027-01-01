import { Seo } from '@/components/ui/Seo';
import { Reveal } from '@/components/motion/Reveal';
import { Icon } from '@/components/ui/Icon';
import { Link } from 'react-router-dom';

export default function PrivacyPolicy() {
  const lastUpdated = 'September 23, 2026';

  return (
    <>
      <Seo
        title="Privacy Policy — Tech Tycoon Academy"
        description="Learn how Tech Tycoon Academy collects, protects, and handles your personal information and learning data."
      />

      <section className="relative isolate overflow-hidden bg-hero-light">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-200/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/4 h-72 w-72 rounded-full bg-cyan-200/20 blur-3xl" />

        <div className="container-page relative py-12 sm:py-16">
          <Reveal className="max-w-3xl">
            <span className="eyebrow">
              <Icon name="shield" size={14} />
              Legal & Trust
            </span>
            <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.035em] text-slate-900 sm:text-5xl">
              Privacy Policy
            </h1>
            <p className="mt-3 text-sm font-medium text-slate-500">
              Last updated: {lastUpdated}
            </p>
            <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
              Tech Tycoon Academy is committed to safeguarding your privacy. This policy explains what
              data we collect, how it is used to deliver your courses and certificates, and how we protect your information.
            </p>
          </Reveal>
        </div>
      </section>

      <div className="bg-aurora py-12 sm:py-16">
        <div className="container-page max-w-4xl">
          <div className="rounded-panel border border-slate-200/80 bg-white p-8 shadow-soft sm:p-12 space-y-10 text-slate-700 leading-relaxed">
            
            <section>
              <h2 className="text-xl font-bold text-slate-900">1. Data Controller & Business Identification</h2>
              <p className="mt-3 text-sm">
                This Privacy Policy applies to the online learning platform operating at{' '}
                <a href="https://academy.techtycoon.in" className="text-brand-600 hover:underline">
                  https://academy.techtycoon.in
                </a>{' '}
                (&quot;Tech Tycoon Academy&quot;, &quot;we&quot;, &quot;our&quot;, or &quot;us&quot;).
              </p>
              <div className="mt-4 rounded-surface border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1.5 text-slate-600">
                <p><span className="font-semibold text-slate-800">Platform:</span> Tech Tycoon Academy</p>
                <p><span className="font-semibold text-slate-800">Legal Entity:</span> TECH TYCOON DIGITAL SOLUTION LLP</p>
                <p><span className="font-semibold text-slate-800">GSTIN:</span> 33AAZFT9667P1ZP</p>
                <p><span className="font-semibold text-slate-800">Registered Office Address:</span> NO-31, Ramalinga Nagar, Madipakkam, Chennai, Tamil Nadu, INDIA, PINCODE: 600091</p>
                <p><span className="font-semibold text-slate-800">Support Email:</span> support@techtycoon.in</p>
                <p><span className="font-semibold text-slate-800">Contact Telephone:</span> +91 6379209689</p>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">2. Information We Collect</h2>
              <p className="mt-3 text-sm">
                We only collect data necessary to provide our educational services, manage student accounts, and secure access:
              </p>
              <ul className="mt-3 list-disc pl-5 space-y-2 text-sm text-slate-600">
                <li>
                  <strong className="text-slate-800">Account & Profile Information:</strong> Your email address and full name. Note that Tech Tycoon Academy uses passwordless email One-Time Passwords (OTP); we never request or store passwords.
                </li>
                <li>
                  <strong className="text-slate-800">Learning & Progress Data:</strong> Enrolled courses, bundles, video playback progress (seconds watched and module completion), session quiz answers and evaluation scores, and earned certificates.
                </li>
                <li>
                  <strong className="text-slate-800">Payment & Billing Details:</strong> Transaction identifiers, payment amounts, and confirmation timestamps processed through Razorpay. We do not store credit card numbers, debit card numbers, or UPI PINs on our servers.
                </li>
                <li>
                  <strong className="text-slate-800">Device & Security Telemetry:</strong> Client IP address, user-agent details, and session authentication tokens. These are used strictly to protect against credential abuse and enforce our single active session policy.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">3. How We Use Your Information</h2>
              <p className="mt-3 text-sm">Your personal information is used exclusively for:</p>
              <ul className="mt-3 list-disc pl-5 space-y-2 text-sm text-slate-600">
                <li>Providing course content, streaming recorded video lectures, and tracking module progress.</li>
                <li>Administering session quizzes and computing certification eligibility.</li>
                <li>Issuing verifiable digital certificates with unique cryptographic identifiers.</li>
                <li>Processing enrollment transactions via authorized payment gateways (Razorpay).</li>
                <li>Sending critical service notifications, login OTP codes, and enrollment confirmations.</li>
                <li>Enforcing account security, detecting unauthorized account sharing, and preventing brute-force access.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">4. Third-Party Service Providers</h2>
              <p className="mt-3 text-sm">
                We share data only with trusted infrastructure providers required to operate the academy:
              </p>
              <ul className="mt-3 list-disc pl-5 space-y-2 text-sm text-slate-600">
                <li><strong className="text-slate-800">Payment Processing:</strong> Razorpay Software Private Limited for checkout and payment verification.</li>
                <li><strong className="text-slate-800">Transactional Messaging:</strong> Automated email delivery for OTP verification codes and enrollment updates.</li>
                <li><strong className="text-slate-800">Content Delivery & Storage:</strong> Cloud infrastructure for secure, authenticated video delivery.</li>
              </ul>
              <p className="mt-3 text-sm">
                We do not sell, rent, or trade your personal data to any third-party advertisers or data brokers.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">5. Single-Session Security & Data Protection</h2>
              <p className="mt-3 text-sm">
                To safeguard learner accounts and protect course copyright, Tech Tycoon Academy enforces an active single-session policy. Signing in from a new device revokes previously active sessions. All data transmitted between your browser and our servers is encrypted using Transport Layer Security (TLS/HTTPS).
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">6. Data Retention & User Rights</h2>
              <p className="mt-3 text-sm">
                We retain your account and learning records for as long as your account remains active. You have the right to request access to your information, request correction of inaccurate data, or request account closure.
              </p>
              <p className="mt-2 text-sm">
                To submit a privacy or data request, please email{' '}
                <a href="mailto:support@techtycoon.in" className="text-brand-600 hover:underline">
                  support@techtycoon.in
                </a>.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-slate-900">7. Grievance Officer & Contact</h2>
              <p className="mt-3 text-sm">
                If you have questions regarding this Privacy Policy or data handling practices, please contact our support desk or Grievance Officer:
              </p>
              <div className="mt-4 rounded-surface border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1.5 text-slate-600">
                <p><span className="font-semibold text-slate-800">Grievance Officer:</span> Rivin</p>
                <p><span className="font-semibold text-slate-800">Designation:</span> Support Executive</p>
                <p><span className="font-semibold text-slate-800">Address / Location:</span> Madipakkam, Chennai, Tamil Nadu, India</p>
                <p><span className="font-semibold text-slate-800">Support Email:</span> support@techtycoon.in</p>
                <p><span className="font-semibold text-slate-800">Helpline:</span> +91 6379209689 (Mon – Sat, 9 AM – 7 PM IST)</p>
              </div>
            </section>

            <div className="pt-6 border-t border-slate-100 flex items-center justify-between text-sm">
              <Link to="/terms-and-conditions" className="font-medium text-brand-600 hover:text-brand-700">
                &larr; View Terms &amp; Conditions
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
