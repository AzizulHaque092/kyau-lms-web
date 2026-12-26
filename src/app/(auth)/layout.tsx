export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <div className="mb-8 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white">
          K
        </div>
        <p className="mt-3 text-sm font-medium tracking-wide text-slate-500">KHWAJA YUNUS ALI UNIVERSITY</p>
        <p className="text-lg font-semibold text-slate-900">Learning Management System</p>
      </div>
      <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">{children}</div>
    </main>
  );
}
