import { Seo } from '@/components/ui/Seo';
import { Hero } from '@/components/home/Hero';
import { CourseGridSection } from '@/components/home/CourseGridSection';
import { CategoriesSection } from '@/components/home/CategoriesSection';
import { WhyUs } from '@/components/home/WhyUs';
import { TrainersSection } from '@/components/home/TrainersSection';
import { Testimonials } from '@/components/home/Testimonials';
import { FaqSection } from '@/components/home/FaqSection';
import { CtaBanner } from '@/components/home/CtaBanner';
import {
  useFeaturedCourses,
  useNewCourses,
  usePopularCourses,
} from '@/hooks/use-courses';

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

      <CourseGridSection
        title="Featured Courses"
        subtitle="Handpicked by our trainers to kick-start your learning."
        courses={featured.data}
        isLoading={featured.isLoading}
        isError={featured.isError}
        viewAllTo="/courses"
      />

      <CategoriesSection />

      <WhyUs />

      <CourseGridSection
        title="Newly Added"
        subtitle="The latest courses, fresh out of the studio."
        courses={newCourses.data}
        isLoading={newCourses.isLoading}
        isError={newCourses.isError}
        viewAllTo="/courses"
      />

      <TrainersSection />

      <CourseGridSection
        title="Popular Right Now"
        subtitle="The courses our students love the most."
        courses={popular.data}
        isLoading={popular.isLoading}
        isError={popular.isError}
        viewAllTo="/courses"
      />

      <Testimonials />
      <FaqSection />
      <CtaBanner />
    </>
  );
}
