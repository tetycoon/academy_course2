import { useAuthStore } from '@/store/auth-store';

export default function Dashboard() {
  const { user } = useAuthStore();

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Welcome, {user?.name || 'User'}</h1>

      <div className="grid md:grid-cols-3 gap-6 mb-8">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-sm font-medium text-blue-600 uppercase tracking-wide">
            Enrolled Courses
          </h3>
          <p className="text-3xl font-bold text-blue-900 mt-2">0</p>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <h3 className="text-sm font-medium text-green-600 uppercase tracking-wide">Completed</h3>
          <p className="text-3xl font-bold text-green-900 mt-2">0</p>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-6">
          <h3 className="text-sm font-medium text-purple-600 uppercase tracking-wide">
            Certificates
          </h3>
          <p className="text-3xl font-bold text-purple-900 mt-2">0</p>
        </div>
      </div>

      <div className="border rounded-lg p-8 text-center">
        <h2 className="text-xl font-semibold mb-2">No courses yet</h2>
        <p className="text-gray-600 mb-4">Start learning by enrolling in a course.</p>
        <a
          href={`${import.meta.env.BASE_URL}courses`}
          className="inline-block px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
        >
          Browse Courses
        </a>
      </div>
    </div>
  );
}
