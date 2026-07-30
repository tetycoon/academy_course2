import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCourses } from '@/hooks/use-courses';
import { Skeleton } from '@/components/ui/Skeleton';

export default function Courses() {
  const [search, setSearch] = useState('');
  const { data, isLoading, error } = useCourses({ search });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <h1 className="text-3xl font-bold">All Courses</h1>
        <input
          type="text"
          placeholder="Search courses..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-72 px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {isLoading && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="border rounded-lg p-6">
              <Skeleton className="h-40 w-full mb-4" variant="rectangular" />
              <Skeleton className="h-6 w-3/4 mb-2" />
              <Skeleton className="h-4 w-full mb-1" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="text-center py-12">
          <p className="text-red-600">Failed to load courses. Please try again.</p>
        </div>
      )}

      {data && data.data.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500 text-lg">No courses found.</p>
        </div>
      )}

      {data && data.data.length > 0 && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.data.map((course) => (
            <Link
              key={course.id}
              to={`/courses/${course.slug}`}
              className="border rounded-lg overflow-hidden hover:shadow-lg transition-shadow"
            >
              <div className="h-40 bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                <span className="text-white text-lg font-semibold">{course.title}</span>
              </div>
              <div className="p-4">
                <h3 className="font-semibold text-lg mb-2">{course.title}</h3>
                <p className="text-gray-600 text-sm line-clamp-2">{course.description}</p>
                <div className="flex items-center justify-between mt-4 text-sm text-gray-500">
                  <span>{course.duration}</span>
                  <span>{course.level}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
