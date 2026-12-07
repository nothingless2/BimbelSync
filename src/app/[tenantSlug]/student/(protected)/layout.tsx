import { redirect } from 'next/navigation';
import { requireStudentSession } from '@/lib/session';
import { StudentMobileNav } from './mobile-nav';
import { StudentDesktopNav } from './desktop-nav';

export default async function StudentDashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  const auth = await requireStudentSession();

  if ('error' in auth) {
    redirect(`/${tenantSlug}/student/login`);
  }

  const session = auth.session;

  if (session.tenant_slug !== tenantSlug) {
    redirect(`/${session.tenant_slug}/student/dashboard`);
  }

  const needsProfileCompletion =
    !session.student.email?.trim() || !session.student.parent_whatsapp?.trim();

  if (needsProfileCompletion) {
    redirect(`/${tenantSlug}/student/complete-profile`);
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col md:flex-row print:block print:bg-white print:min-h-0">
      
      {/* Sidebar for Desktop (Hidden on Mobile) */}
      <aside className="hidden md:flex flex-col w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-screen sticky top-0 print:hidden">
        <div className="p-6 flex items-center gap-3 border-b border-slate-100 dark:border-slate-800">
          <div className="bg-blue-600 text-white p-2 rounded-xl">
            <BookOpen size={20} />
          </div>
          <span className="font-bold text-lg text-slate-900 dark:text-white">Portal Siswa</span>
        </div>
        
        <StudentDesktopNav tenantSlug={tenantSlug} />
      </aside>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-0 overflow-y-auto print:overflow-visible print:pb-0">
        <div className="max-w-3xl mx-auto w-full print:max-w-none">
          {children}
        </div>
      </main>

      {/* Bottom Navigation for Mobile */}
      <div className="print:hidden">
        <StudentMobileNav tenantSlug={tenantSlug} />
      </div>
    </div>
  );
}



// Temporary BookOpen icon just for desktop sidebar
function BookOpen(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}
