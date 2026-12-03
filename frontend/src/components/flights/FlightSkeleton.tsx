interface Props {
  count?: number;
}

export default function FlightSkeleton({ count = 3 }: Props) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="space-y-4"
    >
      <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
        <p className="font-semibold text-blue-800">
          Searching available flights...
        </p>
        <p className="mt-1 text-sm text-blue-700">
          We are retrieving flight offers from our travel provider.
          This may take a moment.
        </p>
      </div>

      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 motion-reduce:animate-none"
        >
          <div className="mb-6 flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-slate-200" />

            <div className="space-y-2">
              <div className="h-4 w-32 rounded bg-slate-200" />
              <div className="h-3 w-24 rounded bg-slate-100" />
            </div>
          </div>

          <div className="grid grid-cols-3 items-center gap-4">
            <div className="space-y-2">
              <div className="h-7 w-16 rounded bg-slate-200" />
              <div className="h-4 w-12 rounded bg-slate-100" />
            </div>

            <div className="space-y-2">
              <div className="mx-auto h-3 w-16 rounded bg-slate-100" />
              <div className="h-1 w-full rounded bg-slate-200" />
            </div>

            <div className="space-y-2">
              <div className="ml-auto h-7 w-16 rounded bg-slate-200" />
              <div className="ml-auto h-4 w-12 rounded bg-slate-100" />
            </div>
          </div>

          <div className="mt-6 flex justify-between border-t border-slate-100 pt-4">
            <div className="h-8 w-24 rounded bg-slate-200" />
            <div className="h-10 w-28 rounded-lg bg-slate-200" />
          </div>
        </div>
      ))}
    </div>
  );
}