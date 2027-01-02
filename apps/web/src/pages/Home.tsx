import { Seo } from '@/components/ui/Seo';
import { Hero } from '@/components/home/Hero';
import { TrustStats } from '@/components/home/TrustStats';
import { CourseGridSection } from '@/components/home/CourseGridSection';
import { BundleGridSection } from '@/components/home/BundleGridSection';
import { CategoriesSection } from '@/components/home/CategoriesSection';
import { LearningJourney } from '@/components/home/LearningJourney';
import { WhyUs } from '@/components/home/WhyUs';
import { TrainersSection } from '@/components/home/TrainersSection';
import { AchievementSection } from '@/components/home/AchievementSection';
import { CertificateSection } from '@/components/home/CertificateSection';
import { Testimonials } from '@/components/home/Testimonials';
import { VideoTestimonials } from '@/components/home/VideoTestimonials';
import { FaqSection } from '@/components/home/FaqSection';
import { CtaBanner } from '@/components/home/CtaBanner';
import { useFeaturedCourses, useNewCourses, usePopularCourses } from '@/hooks/use-courses';
import { useBundles } from '@/hooks/use-bundles';
import { useEffect, useState } from 'react';
import { HomeRegistrationModal, SEEN_KEY } from '@/components/home/HomeRegistrationModal';
import { useCustomerStore } from '@/store/customer-store';
import { safeGetStorageItem } from '@/lib/safe-storage';

export default function Home() {
  const featured = useFeaturedCourses();
  const newCourses = useNewCourses();
  const popular = usePopularCourses();
  const bundles = useBundles();
  const customer = useCustomerStore((state) => state.customer);
  const [registrationOpen, setRegistrationOpen] = useState(false);

  // Temporarily disabled: do not automatically open registration popup for visitors.
  // The component and its logic remain intact for future manual or event-driven triggers.
  useEffect(() => {
    const autoOpen = false as boolean;
    if (autoOpen && !customer && !safeGetStorageItem(SEEN_KEY, 'session')) {
      setRegistrationOpen(true);
    }
  }, [customer]);

  return (
    <>
      <Seo
        title="Tech Tycoon Academy — Learn Without Limits"
        description="Expert-led online courses, live batches and verified certificates. Build in-demand skills at your own pace."
      />

      <Hero />
      <TrustStats />
      <WhyUs />

      {/* Course Universe — the featured grid, entrance-tuned to feel like the
          catalogue arriving out of depth rather than a plain list appearing. */}
      <CourseGridSection
        eyebrow="Handpicked"
        title="Featured courses"
        subtitle="Chosen by our trainers to kick-start your learning."
        courses={featured.data}
        isLoading={featured.isLoading}
        isError={featured.isError}
        viewAllTo="/courses"
        tone="tinted"
        maxItems={1}
      />

      <CategoriesSection />
      <LearningJourney />

      <BundleGridSection
        eyebrow="Save more"
        title="Bundle deals"
        subtitle="Related skills, one offer price. Unlock a set of courses in a single purchase."
        bundles={bundles.data}
        isLoading={bundles.isLoading}
        isError={bundles.isError}
        viewAllTo="/bundles"
        tone="plain"
      />

      <CourseGridSection
        eyebrow="Fresh"
        title="Newly added"
        subtitle="The latest courses, straight out of the studio."
        courses={newCourses.data}
        isLoading={newCourses.isLoading}
        isError={newCourses.isError}
        viewAllTo="/courses"
        minimalCards
      />

      <TrainersSection />

      <CourseGridSection
        eyebrow="Trending"
        title="Popular right now"
        subtitle="The courses our students love the most."
        courses={popular.data}
        isLoading={popular.isLoading}
        isError={popular.isError}
        viewAllTo="/courses"
        tone="tinted"
      />

      {/* Student Achievement — real platform outcomes, not fabricated per-user stats. */}
      <AchievementSection />

      {/* Certificate reveal — the emotional climax before the closing CTA. */}
      <CertificateSection />

      <Testimonials />
      <VideoTestimonials />
      <FaqSection />
      <CtaBanner />
      <HomeRegistrationModal open={registrationOpen} onClose={() => setRegistrationOpen(false)} />
    </>
  );
}
