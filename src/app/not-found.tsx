import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-white text-[#2c2c2b]">
      <h1 className="m-0 text-[32px] font-bold">Oh snap — lost here?</h1>
      <p className="mt-2 mb-5 text-[15px] text-[#78736f]">
        It seems you&apos;re lost. Do you want to check out our events or reach out to us?
      </p>
      <div className="flex gap-3">
        <Link href="/events" className="px-4 py-2 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] no-underline transition-colors">
          Check Events
        </Link>
        <Link href="/contact" className="px-4 py-2 rounded-full bg-[#ffffff] hover:bg-[#eef6f1] text-[#006837] border border-[#008751]/30 text-[14px] no-underline transition-colors">
          Contact Us
        </Link>
      </div>
    </div>
  );
}
