import { Seo } from '@/components/ui/Seo';
import { Hero } from '@/components/home/Hero';
import { TrustStats } from '@/components/home/TrustStats';
import { CourseGridSection } from '@/components/home/CourseGridSection';
import { CategoriesSection } from '@/components/home/CategoriesSection';
import { LearningJourney } from '@/components/home/LearningJourney';
import { WhyUs } from '@/components/home/WhyUs';
import { TrainersSection } from '@/components/home/TrainersSection';
import { Testimonials } from '@/components/home/Testimonials';
import { FaqSection } from '@/components/home/FaqSection';
import { CtaBanner } from '@/components/home/CtaBanner';
import { useFeaturedCourses, useNewCourses, usePopularCourses } from '@/hooks/use-courses';

export default function Home() {
  const featured = useFeaturedCourses();
  const newCourses = useNewCourses();
  const popular = usePopularCourses();

  return (
    <>
      <Seo
        title="Antony Online Courses — Learn Without Limits"
        description="Expert-led online courses, live batches and verified certificates. Build in-demand skills at your own pace."
      />

      <Hero />
      <TrustStats />
      <WhyUs />

      <CourseGridSection
        eyebrow="Handpicked"
        title="Featured courses"
        subtitle="Chosen by our trainers to kick-start your learning."
        courses={featured.data}
        isLoading={featured.isLoading}
        isError={featured.isError}
        viewAllTo="/courses"
        tone="tinted"
      />

      <CategoriesSection />
      <LearningJourney />

      <CourseGridSection
        eyebrow="Fresh"
        title="Newly added"
        subtitle="The latest courses, straight out of the studio."
        courses={newCourses.data}
        isLoading={newCourses.isLoading}
        isError={newCourses.isError}
        viewAllTo="/courses"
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

      <Testimonials />
      <FaqSection />
      <CtaBanner />
    </>
  );
}
