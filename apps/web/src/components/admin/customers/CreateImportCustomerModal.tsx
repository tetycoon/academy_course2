import { useState, useRef, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';
import { Select } from '@/components/admin/Select';
import { useToast } from '@/components/ui/Toast';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import { useAdminCustomerMutations } from '@/hooks/use-admin-customers';
import { getApiError } from '@/lib/api-error';
import type { CourseAccessType, ImportCustomersResult } from '@/types';

interface CreateImportCustomerModalProps {
  open: boolean;
  onClose: () => void;
}

interface ParsedCustomerRow {
  name: string;
  email: string;
  phone?: string;
  location?: string;
  price?: number;
  isValid: boolean;
  isDuplicate: boolean;
  error?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseCsvContent(text: string): ParsedCustomerRow[] {
  const lines: string[][] = [];
  let currentRow: string[] = [];
  let currentVal = '';
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentVal += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentVal.trim());
      currentVal = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentVal.trim());
      if (currentRow.some((field) => field.length > 0)) {
        lines.push(currentRow);
      }
      currentRow = [];
      currentVal = '';
    } else {
      currentVal += char;
    }
  }
  if (currentVal.length > 0 || currentRow.length > 0) {
    currentRow.push(currentVal.trim());
    if (currentRow.some((field) => field.length > 0)) {
      lines.push(currentRow);
    }
  }

  if (lines.length === 0) return [];

  const header = lines[0].map((cell) => cell.toLowerCase().trim());
  let nameIndex = header.findIndex((h) => h.includes('name'));
  let emailIndex = header.findIndex((h) => h.includes('email') || h.includes('mail'));
  let phoneIndex = header.findIndex((h) => h.includes('phone') || h.includes('mobile') || h.includes('contact'));
  let locationIndex = header.findIndex((h) => h.includes('location') || h.includes('city') || h.includes('state') || h.includes('address'));
  let priceIndex = header.findIndex((h) => h.includes('price') || h.includes('amount') || h.includes('fee'));

  let dataRows = lines;
  if (emailIndex !== -1) {
    dataRows = lines.slice(1);
  } else {
    nameIndex = 0;
    emailIndex = 1;
    phoneIndex = 2;
    locationIndex = 3;
    priceIndex = 4;
  }

  const seenEmails = new Set<string>();
  const parsedRows: ParsedCustomerRow[] = [];

  for (const row of dataRows) {
    const name = (nameIndex !== -1 && row[nameIndex] ? row[nameIndex] : '').trim();
    const rawEmail = (emailIndex !== -1 && row[emailIndex] ? row[emailIndex] : '').trim().toLowerCase();
    const phone = (phoneIndex !== -1 && row[phoneIndex] ? row[phoneIndex] : '').trim();
    const location = (locationIndex !== -1 && row[locationIndex] ? row[locationIndex] : '').trim();
    const rawPrice = priceIndex !== -1 && row[priceIndex] ? parseFloat(row[priceIndex]) : undefined;
    const price = rawPrice !== undefined && !isNaN(rawPrice) && rawPrice >= 0 ? rawPrice : undefined;

    if (!name && !rawEmail) continue;

    let isValid = true;
    let error: string | undefined;
    let isDuplicate = false;

    if (!rawEmail) {
      isValid = false;
      error = 'Missing email';
    } else if (!EMAIL_REGEX.test(rawEmail)) {
      isValid = false;
      error = 'Invalid email format';
    } else if (seenEmails.has(rawEmail)) {
      isDuplicate = true;
      isValid = false;
      error = 'Duplicate in file';
    } else if (!name) {
      isValid = false;
      error = 'Missing name';
    }

    if (rawEmail && !isDuplicate) {
      seenEmails.add(rawEmail);
    }

    parsedRows.push({
      name,
      email: rawEmail,
      phone: phone || undefined,
      location: location || undefined,
      price,
      isValid,
      isDuplicate,
      error,
    });
  }

  return parsedRows;
}

export function CreateImportCustomerModal({ open, onClose }: CreateImportCustomerModalProps) {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'single' | 'bulk'>('single');

  // Courses query
  const coursesQuery = useAdminCourses({ page: 1, pageSize: 100 });
  const courses = coursesQuery.data?.data.filter((c) => c.status !== 'ARCHIVED') ?? [];

  const mutations = useAdminCustomerMutations();
  const [error, setError] = useState<unknown>(null);

  // Reset errors when modal opens or tab changes
  useEffect(() => {
    if (open) {
      setError(null);
    }
  }, [open, activeTab]);

  // Tab 1: Single Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [courseId, setCourseId] = useState('');
  const [accessType, setAccessType] = useState<CourseAccessType>('ADMIN_ACCESS');
  const [customPrice, setCustomPrice] = useState<string>('0');
  const [sendInvitation, setSendInvitation] = useState(true);

  // Tab 2: Bulk CSV State
  const [bulkCourseId, setBulkCourseId] = useState('');
  const [bulkAccessType, setBulkAccessType] = useState<CourseAccessType>('ADMIN_ACCESS');
  const [bulkPrice, setBulkPrice] = useState<string>('0');
  const [bulkSendInvitation, setBulkSendInvitation] = useState(true);
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedCustomerRow[]>([]);
  const [importResult, setImportResult] = useState<ImportCustomersResult | null>(null);

  const selectedCourse = courses.find((c) => c.id === courseId);
  const selectedCoursePrice = selectedCourse
    ? selectedCourse.isFree
      ? 0
      : selectedCourse.plans && selectedCourse.plans.length > 0
        ? Math.min(...selectedCourse.plans.map((p) => Number(p.price)))
        : 0
    : 0;

  const selectedBulkCourse = courses.find((c) => c.id === bulkCourseId);
  const selectedBulkCoursePrice = selectedBulkCourse
    ? selectedBulkCourse.isFree
      ? 0
      : selectedBulkCourse.plans && selectedBulkCourse.plans.length > 0
        ? Math.min(...selectedBulkCourse.plans.map((p) => Number(p.price)))
        : 0
    : 0;

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDownloadSampleCsv = () => {
    const csvContent =
      'Name,Email,Phone,Location,Price\n' +
      'Ravi Kumar,ravi@gmail.com,9876543210,"Chennai, Tamil Nadu",0\n' +
      'Priya Sharma,priya@gmail.com,9123456780,"Bangalore, Karnataka",499\n' +
      'Anand Verma,anand@gmail.com,9845012345,Coimbatore,\n';

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'techtycoon_students_sample.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (!selected) return;

    setFileName(selected.name);
    setImportResult(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = (e.target?.result as string) || '';
      const rows = parseCsvContent(content);
      setParsedRows(rows);
      if (rows.length === 0) {
        toast.error('No rows found in CSV file.');
      } else {
        const validCount = rows.filter((r) => r.isValid).length;
        toast.success(`Loaded ${rows.length} rows (${validCount} valid).`);
      }
    };
    reader.readAsText(selected);
  };

  const handleClearFile = () => {
    setFileName('');
    setParsedRows([]);
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Submit Single Invite
  const handleSingleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!courseId) {
      const msg = 'Please select a course';
      setError(msg);
      toast.error(msg);
      return;
    }

    const numericPrice = accessType === 'FREE' ? 0 : parseFloat(customPrice) || 0;
    if (accessType === 'ADMIN_ACCESS') {
      if (numericPrice < 0) {
        const msg = 'Price cannot be negative';
        setError(msg);
        toast.error(msg);
        return;
      }
      if (selectedCoursePrice > 0 && numericPrice > selectedCoursePrice) {
        const msg = `Admin access price cannot exceed the standard course price of ₹${selectedCoursePrice}`;
        setError(msg);
        toast.error(msg);
        return;
      }
    }

    mutations.inviteCustomer.mutate(
      {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        location: location.trim() || undefined,
        courseId,
        accessType,
        price: accessType === 'FREE' ? 0 : numericPrice,
        sendInvitation,
      },
      {
        onSuccess: (res) => {
          const isFree = (accessType === 'FREE' || numericPrice === 0);
          const msg = res.invitationSent
            ? isFree
              ? `Customer "${name}" created, enrolled (Free), and invitation sent!`
              : `Invitation sent to "${name}" to purchase at ₹${numericPrice}!`
            : `Customer "${name}" processed!`;
          toast.success(msg);
          setName('');
          setEmail('');
          setPhone('');
          setLocation('');
          onClose();
        },
        onError: (err) => {
          setError(err);
          toast.error(getApiError(err) || 'Failed to create customer and invitation');
        },
      },
    );
  };

  // Submit Bulk Import
  const handleBulkSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!bulkCourseId) {
      const msg = 'Please select a course to enroll students in';
      setError(msg);
      toast.error(msg);
      return;
    }

    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      const msg = 'No valid rows to import.';
      setError(msg);
      toast.error(msg);
      return;
    }

    const numericBulkPrice = bulkAccessType === 'FREE' ? 0 : parseFloat(bulkPrice) || 0;
    if (bulkAccessType === 'ADMIN_ACCESS') {
      if (numericBulkPrice < 0) {
        const msg = 'Price cannot be negative';
        setError(msg);
        toast.error(msg);
        return;
      }
      if (selectedBulkCoursePrice > 0 && numericBulkPrice > selectedBulkCoursePrice) {
        const msg = `Price cannot exceed the course standard price of ₹${selectedBulkCoursePrice}`;
        setError(msg);
        toast.error(msg);
        return;
      }
    }

    mutations.importCustomers.mutate(
      {
        courseId: bulkCourseId,
        accessType: bulkAccessType,
        price: bulkAccessType === 'FREE' ? 0 : numericBulkPrice,
        sendInvitation: bulkSendInvitation,
        customers: validRows.map((r) => ({
          name: r.name,
          email: r.email,
          phone: r.phone,
          location: r.location,
          price: r.price,
        })),
      },
      {
        onSuccess: (result) => {
          setImportResult(result);
          toast.success(
            `Import complete: ${result.createdEnrollments} enrolled, ${result.invitationsSent} invitations sent.`,
          );
        },
        onError: (err) => {
          setError(err);
          toast.error(getApiError(err) || 'Failed to import customers');
        },
      },
    );
  };

  const validRowsCount = parsedRows.filter((r) => r.isValid).length;
  const invalidRowsCount = parsedRows.length - validRowsCount;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create / Import Customer"
      maxWidth="max-w-2xl"
      error={error}
      onClearError={() => setError(null)}
    >
      {/* Tabs */}
      <div className="mb-6 flex gap-2 border-b border-slate-200" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'single'}
          onClick={() => setActiveTab('single')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === 'single'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Create Customer
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bulk'}
          onClick={() => setActiveTab('bulk')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === 'bulk'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Import Customers (CSV)
        </button>
      </div>

      {/* Tab 1: Single Customer Form */}
      {activeTab === 'single' && (
        <form onSubmit={handleSingleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="customer-name" className="input-label">
                Name <span className="text-red-500">*</span>
              </label>
              <input
                id="customer-name"
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ravi Kumar"
                className="input-base"
              />
            </div>
            <div>
              <label htmlFor="customer-email" className="input-label">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                id="customer-email"
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. ravi@gmail.com"
                className="input-base"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="customer-phone" className="input-label">
                Phone
              </label>
              <input
                id="customer-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="input-base"
              />
            </div>
            <div>
              <label htmlFor="customer-location" className="input-label">
                Location (Optional)
              </label>
              <input
                id="customer-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Chennai, Tamil Nadu"
                className="input-base"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="customer-course" className="input-label">
                Course Name <span className="text-red-500">*</span>
              </label>
              <Select
                id="customer-course"
                value={courseId}
                onChange={(e) => {
                  const newId = e.target.value;
                  setCourseId(newId);
                  const newCourse = courses.find((c) => c.id === newId);
                  const priceVal = newCourse
                    ? newCourse.isFree
                      ? 0
                      : newCourse.plans && newCourse.plans.length > 0
                        ? Math.min(...newCourse.plans.map((p) => Number(p.price)))
                        : 0
                    : 0;
                  if (accessType === 'PAID_COURSE_INVITATION') {
                    setCustomPrice(String(priceVal));
                  }
                }}
                required
              >
                <option value="">Select a course...</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="customer-access-type" className="input-label">
                Access Type <span className="text-red-500">*</span>
              </label>
              <Select
                id="customer-access-type"
                value={accessType}
                onChange={(e) => {
                  const val = e.target.value as CourseAccessType;
                  setAccessType(val);
                  if (val === 'FREE') {
                    setCustomPrice('0');
                  } else if (val === 'PAID_COURSE_INVITATION') {
                    setCustomPrice(String(selectedCoursePrice));
                  }
                }}
                required
              >
                <option value="ADMIN_ACCESS">Admin Access (Customer-specific pricing)</option>
                <option value="FREE">Free Access (₹0 - Invited student only)</option>
                <option value="PAID_COURSE_INVITATION">Paid Course Invitation (Standard price)</option>
              </Select>
            </div>
          </div>

          {/* Pricing detail box */}
          {accessType === 'ADMIN_ACCESS' && (
            <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-4">
              <label htmlFor="customer-custom-price" className="input-label text-indigo-950">
                Customer-Specific Price (₹) <span className="text-red-500">*</span>
              </label>
              <div className="mt-1 flex items-center gap-3">
                <input
                  id="customer-custom-price"
                  type="number"
                  min="0"
                  max={selectedCoursePrice > 0 ? selectedCoursePrice : undefined}
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  placeholder={`0 to ${selectedCoursePrice}`}
                  className="input-base max-w-xs bg-white"
                  required
                />
                <span className="text-xs font-semibold text-slate-500">
                  Standard course price: ₹{selectedCoursePrice}
                </span>
              </div>
              <p className="mt-2 text-xs text-indigo-900/80 leading-relaxed">
                • <strong>₹0:</strong> Grants active enrollment immediately upon verification without payment.<br />
                • <strong>&gt; ₹0:</strong> Student receives a private invitation to pay via Razorpay at this approved price before getting active access.
              </p>
            </div>
          )}

          {accessType === 'FREE' && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4">
              <div className="text-xs text-emerald-900">
                <span className="font-semibold text-emerald-950 block text-sm">
                  Free Access (₹0 - Complimentary)
                </span>
                Tied specifically to this invited student. Grants active enrollment upon verification without payment.
              </div>
            </div>
          )}

          {accessType === 'PAID_COURSE_INVITATION' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs text-slate-700">
                <span className="font-semibold text-slate-900 block text-sm">
                  Standard Course Invitation (₹{selectedCoursePrice})
                </span>
                Sends a private checkout invitation to this student. No active access is granted until Razorpay payment is verified server-side.
              </div>
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={sendInvitation}
                onChange={(e) => setSendInvitation(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <div className="text-xs text-slate-700">
                <span className="font-semibold text-slate-900 block">
                  Send Invitation Email
                </span>
                Sends an email with a direct login link and instructions to log in using OTP. The student will immediately see the course under My Courses.
              </div>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={mutations.inviteCustomer.isPending}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutations.inviteCustomer.isPending || !name || !email || !courseId}
              className="btn-primary px-5 py-2 inline-flex items-center gap-2"
            >
              {mutations.inviteCustomer.isPending ? (
                <>
                  <Icon name="sparkles" className="h-4 w-4 animate-spin" />
                  Creating & Enrolling...
                </>
              ) : sendInvitation ? (
                'Create & Send Invitation'
              ) : (
                'Create Customer'
              )}
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Bulk CSV Import Form */}
      {activeTab === 'bulk' && (
        <div className="space-y-4">
          {importResult ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-base">
                <Icon name="check-circle" className="h-5 w-5 text-emerald-600" />
                Import & Invitation Completed
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
                <div className="bg-white rounded-lg p-2.5 shadow-sm border border-emerald-100">
                  <div className="text-lg font-bold text-slate-900">{importResult.total}</div>
                  <div className="text-slate-500">Processed</div>
                </div>
                <div className="bg-white rounded-lg p-2.5 shadow-sm border border-emerald-100">
                  <div className="text-lg font-bold text-emerald-600">{importResult.createdCustomers}</div>
                  <div className="text-slate-500">New Customers</div>
                </div>
                <div className="bg-white rounded-lg p-2.5 shadow-sm border border-emerald-100">
                  <div className="text-lg font-bold text-brand-600">{importResult.createdEnrollments}</div>
                  <div className="text-slate-500">New Enrollments</div>
                </div>
                <div className="bg-white rounded-lg p-2.5 shadow-sm border border-emerald-100">
                  <div className="text-lg font-bold text-indigo-600">{importResult.invitationsSent}</div>
                  <div className="text-slate-500">Invites Sent</div>
                </div>
              </div>

              {importResult.errors.length > 0 && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 space-y-1">
                  <div className="font-semibold">Errors encountered ({importResult.errors.length}):</div>
                  {importResult.errors.slice(0, 5).map((e, idx) => (
                    <div key={idx}>• {e.email}: {e.error}</div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClearFile}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-white"
                >
                  Import Another File
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-primary px-4 py-2 text-xs"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleBulkSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="bulk-course" className="input-label">
                    Course <span className="text-red-500">*</span>
                  </label>
                  <Select
                    id="bulk-course"
                    value={bulkCourseId}
                    onChange={(e) => setBulkCourseId(e.target.value)}
                    required
                  >
                    <option value="">Select course to enroll in...</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label htmlFor="bulk-access-type" className="input-label">
                    Access Type <span className="text-red-500">*</span>
                  </label>
                  <Select
                    id="bulk-access-type"
                    value={bulkAccessType}
                    onChange={(e) => {
                      const val = e.target.value as CourseAccessType;
                      setBulkAccessType(val);
                      if (val === 'FREE') {
                        setBulkPrice('0');
                      } else if (val === 'PAID_COURSE_INVITATION') {
                        setBulkPrice(String(selectedBulkCoursePrice));
                      }
                    }}
                    required
                  >
                    <option value="ADMIN_ACCESS">Admin Access (Customer-specific pricing)</option>
                    <option value="FREE">Free Access (₹0 - Invited students only)</option>
                    <option value="PAID_COURSE_INVITATION">Paid Course Invitation (Standard price)</option>
                  </Select>
                </div>
              </div>

              {bulkAccessType === 'ADMIN_ACCESS' && (
                <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3 text-xs">
                  <label htmlFor="bulk-price" className="font-semibold text-indigo-950 block mb-1">
                    Default Price (₹) for imported rows without specific price:
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      id="bulk-price"
                      type="number"
                      min="0"
                      max={selectedBulkCoursePrice > 0 ? selectedBulkCoursePrice : undefined}
                      value={bulkPrice}
                      onChange={(e) => setBulkPrice(e.target.value)}
                      className="input-base max-w-xs bg-white text-sm"
                    />
                    <span className="text-slate-500">
                      Standard course price: ₹{selectedBulkCoursePrice}
                    </span>
                  </div>
                  <span className="text-slate-500 block mt-1">
                    Rows with a &quot;Price&quot; column in the CSV file will override this value.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={bulkSendInvitation}
                    onChange={(e) => setBulkSendInvitation(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <span>Send invitation email to each imported user</span>
                </label>

                <button
                  type="button"
                  onClick={handleDownloadSampleCsv}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:text-brand-700"
                >
                  <Icon name="download" className="h-3.5 w-3.5" />
                  Download Sample CSV
                </button>
              </div>

              {/* Upload Dropzone */}
              {!fileName ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-brand-500 hover:bg-brand-50/30 transition cursor-pointer"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div className="flex flex-col items-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-600 mb-2">
                      <Icon name="cloud" className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      Click to upload CSV file
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Supports columns: Name, Email, Phone, Location (CSV format exported from Google Sheets or Excel)
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                        <Icon name="book" className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{fileName}</div>
                        <div className="text-xs text-slate-500">
                          {validRowsCount} valid rows {invalidRowsCount > 0 && `• ${invalidRowsCount} issues`}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearFile}
                      className="text-xs font-medium text-slate-500 hover:text-red-600"
                    >
                      Remove
                    </button>
                  </div>

                  {/* Preview Table */}
                  <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2 font-medium text-slate-600">#</th>
                          <th className="px-3 py-2 font-medium text-slate-600">Name</th>
                          <th className="px-3 py-2 font-medium text-slate-600">Email</th>
                          <th className="px-3 py-2 font-medium text-slate-600">Phone</th>
                          <th className="px-3 py-2 font-medium text-slate-600">Location</th>
                          <th className="px-3 py-2 font-medium text-slate-600 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedRows.slice(0, 20).map((row, idx) => (
                          <tr key={idx} className={row.isValid ? 'hover:bg-slate-50' : 'bg-red-50/40'}>
                            <td className="px-3 py-2 text-slate-400">{idx + 1}</td>
                            <td className="px-3 py-2 font-medium text-slate-900">{row.name || '—'}</td>
                            <td className="px-3 py-2 text-slate-600 font-mono text-[11px]">{row.email || '—'}</td>
                            <td className="px-3 py-2 text-slate-500">{row.phone || '—'}</td>
                            <td className="px-3 py-2 text-slate-500">{row.location || '—'}</td>
                            <td className="px-3 py-2 text-right">
                              {row.isValid ? (
                                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  Valid
                                </span>
                              ) : row.isDuplicate ? (
                                <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                                  Duplicate
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700" title={row.error}>
                                  {row.error || 'Invalid'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {parsedRows.length > 20 && (
                    <div className="text-center text-[11px] text-slate-400">
                      Showing preview of first 20 of {parsedRows.length} rows
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={mutations.importCustomers.isPending}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    mutations.importCustomers.isPending ||
                    !bulkCourseId ||
                    validRowsCount === 0
                  }
                  className="btn-primary px-5 py-2 inline-flex items-center gap-2"
                >
                  {mutations.importCustomers.isPending ? (
                    <>
                      <Icon name="sparkles" className="h-4 w-4 animate-spin" />
                      Importing & Inviting...
                    </>
                  ) : (
                    `Import & Invite (${validRowsCount} Students)`
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
}
