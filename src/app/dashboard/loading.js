export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#f6f5f2] text-[#1d221e]">
      <div className="fixed left-0 right-0 top-0 z-50 h-[3px] overflow-hidden bg-[#fff4c5]">
        <div className="h-full w-1/2 animate-pulse rounded-r-full bg-[#ffda42]" />
      </div>

      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        {/* Skeleton Sidebar Desktop */}
        <aside className="hidden w-[240px] shrink-0 border-r border-[#e7e6e0] bg-[#ffffff] p-5 lg:block">
          <div className="flex items-center gap-2.5">
            <div className="size-[35px] animate-pulse rounded-[9px] bg-[#fff4c5]" />
            <div className="h-5 w-32 animate-pulse rounded bg-[#f0efe9]" />
          </div>
          <div className="mt-8 space-y-2.5">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="h-[40px] w-full animate-pulse rounded-[10px] bg-[#f6f5f2]"
              />
            ))}
          </div>
        </aside>

        {/* Skeleton Main Panel */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-[76px] items-center justify-between border-b border-[#e7e6e0]/70 bg-white px-4 sm:px-[28px]">
            <div className="h-5 w-44 animate-pulse rounded bg-[#f0efe9]" />
            <div className="flex items-center gap-3">
              <div className="hidden h-[38px] w-[200px] animate-pulse rounded-[9px] bg-[#f6f5f2] md:block" />
              <div className="size-[35px] animate-pulse rounded-full bg-[#f0efe9]" />
            </div>
          </header>

          <main className="flex-1 space-y-4 px-4 py-5 sm:px-[28px] sm:py-[24px]">
            <div className="space-y-2">
              <div className="h-3 w-36 animate-pulse rounded bg-[#fce8db]" />
              <div className="h-9 w-64 animate-pulse rounded-lg bg-[#e7e6e0]" />
              <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[#f0efe9]" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-[116px] animate-pulse rounded-[16px] border border-[#e7e6e0] bg-white p-4"
                >
                  <div className="h-4 w-24 rounded bg-[#f6f5f2]" />
                  <div className="mt-4 h-8 w-20 rounded bg-[#f0efe9]" />
                </div>
              ))}
            </div>

            <div className="h-[260px] animate-pulse rounded-[16px] border border-[#e7e6e0] bg-white p-5" />
          </main>
        </div>
      </div>
    </div>
  );
}
