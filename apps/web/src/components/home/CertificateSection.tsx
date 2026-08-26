import { Link } from 'react-router-dom';
import { Scene3D } from '@/components/three/Scene3D';
import { CertificateStaticVisual } from '@/components/three/StaticVisuals';
import { LazyCertificateScene } from '@/scenes/lazy-scenes';
import { Reveal } from '@/components/motion/Reveal';
import { Icon } from '@/components/ui/Icon';

/**
 * The certificate reveal — reuses `Certificate3D`/`CertificateScene` exactly
 * as built for the portal and verify pages. Copy is deliberately aspirational
 * ("every course ends with proof"), never claiming the anonymous visitor has
 * completed anything — that would be fabricated, not real data.
 */
export function CertificateSection() {
  return (
    <section className="section-pad overflow-hidden bg-mesh-soft">
      <div className="container-page grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
        <Reveal>
          <span className="eyebrow">
            <Icon name="award" size={13} />
            Recognised achievement
          </span>

          <h2 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Every course ends with proof.
          </h2>

          <p className="mt-4 max-w-md text-base leading-7 text-slate-600">
            Finish a course and Tech Tycoon Academy issues a certificate with a unique ID
            anyone can verify — a real credential, not just a line on your
            resume.
          </p>

          <div className="mt-8">
            <Link to="/courses" className="btn-primary px-7 py-3.5">
              Explore Courses
              <Icon name="arrow-right" size={16} />
            </Link>
          </div>
        </Reveal>

        <div className="relative mx-auto w-full max-w-lg">
          <Scene3D
            className="aspect-[4/3] w-full rounded-hero"
            fallback={<CertificateStaticVisual />}
          >
            <LazyCertificateScene />
          </Scene3D>
        </div>
      </div>
    </section>
  );
}
