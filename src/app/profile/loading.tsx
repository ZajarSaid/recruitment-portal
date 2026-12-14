const bar = "rounded-full bg-slate-200 dark:bg-zinc-800";
const panel = "rounded-xl border border-indigo-100 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950";

export default function ProfileLoading() {
  return (
    <main className="mx-auto w-full max-w-[100rem] px-3 py-4 sm:px-5 sm:py-6">
      <p role="status" className="sr-only">Loading profile.</p>
      <div aria-hidden="true" className="grid overflow-hidden rounded-2xl border border-indigo-100 bg-slate-50 motion-safe:animate-pulse md:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)] dark:border-zinc-800 dark:bg-zinc-900">
        <div className="bg-white p-4 dark:bg-zinc-950">
          <div className={`${bar} size-6 md:hidden`} />
          <div className="hidden space-y-8 md:block">
            <div className={`${bar} mx-auto size-20`} />
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className={`${bar} h-4 w-3/4 even:w-1/2`} />
            ))}
          </div>
        </div>
        <div className="space-y-5 p-4 sm:p-6 lg:p-8">
          <div className={`${bar} h-8 w-2/5`} />
          <div className={`${bar} h-4 w-3/5`} />
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-indigo-100 sm:grid-cols-4 dark:bg-zinc-800">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-3 bg-white p-4 dark:bg-zinc-950">
                <div className={`${bar} mx-auto h-4 w-2/3`} />
                <div className={`${bar} mx-auto size-7`} />
              </div>
            ))}
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_15rem] xl:grid-cols-[minmax(0,1fr)_17rem]">
            <div className={panel}>
              <div className={`${bar} mb-8 h-6 w-1/2`} />
              <div className="grid gap-8 sm:grid-cols-2">
                {Array.from({ length: 10 }, (_, i) => (
                  <div key={i} className="space-y-2">
                    <div className={`${bar} h-3 w-1/3`} />
                    <div className={`${bar} h-4 w-3/4`} />
                  </div>
                ))}
              </div>
            </div>
            <div className={`${panel} space-y-5`}>
              <div className={`${bar} h-6 w-3/4`} />
              <div className={`${bar} h-7 w-14`} />
              <div className={`${bar} h-2.5 bg-indigo-100 dark:bg-indigo-950`} />
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className={`${bar} h-4 w-5/6 even:w-2/3`} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
