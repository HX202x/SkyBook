import FlightSkeleton from "@/components/flights/FlightSkeleton";

export default function Loading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-slate-900 py-10 text-white">
        <div className="container-custom">
          <h1 className="text-3xl font-bold">
            Search flights
          </h1>

          <p className="mt-2 text-sm text-slate-300">
            Preparing your flight search...
          </p>
        </div>
      </div>

      <div className="container-custom py-8">
        <FlightSkeleton />
      </div>
    </div>
  );
}