import { useParams } from 'react-router-dom';
import { useCourse } from '@/hooks/use-courses';
import { Loading } from '@/components/ui/Loading';
import { Button } from '@/components/ui/Button';

export default function CourseDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { data: course, isLoading, error } = useCourse(slug!);

  if (isLoading) {
    return <Loading size="lg" text="Loading course..." />;
  }

  if (error || !course) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Course not found</h2>
        <p className="text-gray-600">The course you're looking for doesn't exist or has been removed.</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <h1 className="text-3xl font-bold mb-4">{course.title}</h1>
          <p className="text-gray-600 text-lg mb-6">{course.description}</p>

          <div className="flex flex-wrap gap-4 mb-8">
            <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm">
              {course.level}
            </span>
            <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm">
              {course.duration}
            </span>
            <span className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm">
              {course.category}
            </span>
          </div>

          <h2 className="text-xl font-semibold mb-4">Course Content</h2>
          {course.modules?.map((module) => (
            <div key={module.id} className="border rounded-lg mb-4">
              <div className="p-4 bg-gray-50 font-medium">{module.title}</div>
              <div className="divide-y">
                {module.lessons?.map((lesson) => (
                  <div key={lesson.id} className="p-4 flex items-center justify-between">
                    <span>{lesson.title}</span>
                    <span className="text-sm text-gray-500">{lesson.duration}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-1">
          <div className="border rounded-lg p-6 sticky top-8">
            <p className="text-3xl font-bold text-blue-600 mb-6">
              {course.price === 0 ? 'Free' : `$${course.price}`}
            </p>
            <Button className="w-full mb-4" size="lg">
              Enroll Now
            </Button>
            <ul className="space-y-3 text-sm text-gray-600">
              <li className="flex items-center gap-2">
                <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                Full lifetime access
              </li>
              <li className="flex items-center gap-2">
                <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                Certificate of completion
              </li>
              <li className="flex items-center gap-2">
                <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                Downloadable resources
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
