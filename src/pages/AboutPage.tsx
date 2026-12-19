import type { RouteView } from '../types';

interface AboutPageProps {
  onNavigate: (route: RouteView) => void;
}

const PRINCIPLES = [
  {
    num: '01.',
    title: 'Trust Through Transparency',
    body: 'Every published listing exposes package identifiers, permissions, release notes, file sizes, and SHA-256 checksums. Users always know exactly what they are downloading.',
  },
  {
    num: '02.',
    title: 'Dedicated Distribution Architecture',
    body: 'APK binaries are stored separately from application metadata, validated against ZIP/APK file signatures, inspected for structural anomalies, and quarantined automatically when warnings occur.',
  },
  {
    num: '03.',
    title: 'Honest Security Posture',
    body: 'We do not promise absolute immunity. Automated container scanning and heuristic checks are valuable safeguards, not guarantees—users are encouraged to verify checksums and review app permissions.',
  },
  {
    num: '04.',
    title: 'Ready for Future Developers',
    body: 'Initially focused on BM’s own software suite—TailorMate, RestaurantOS, Hostel Friend, and BM News—the data model and version API are architected to onboard verified third-party developers in a future phase.',
  },
];

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="mx-auto max-w-[1000px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="border-b border-slate-200 pb-8 dark:border-[#183052]">
        <p className="text-xs font-semibold text-[#2C5AA0] dark:text-[#E9B84C]">About BM Apps</p>
        <h1 className="mt-2 text-balance text-3xl font-extrabold tracking-tight text-[#071426] sm:text-4xl dark:text-white">
          A trustworthy home for independent Android software.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
          BM Apps was built to give businesses, students, and everyday Android users a direct,
          clutter-free destination to discover and download BM applications—without deceptive ads,
          repackaged binaries, or unnecessary account walls.
        </p>
      </div>

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-7 dark:border-[#183052] dark:bg-[#10213B]">
          <h2 className="text-lg font-bold text-[#071426] dark:text-white">Our Mission</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Deliver dependable Android applications with one-click direct downloads, clear update
            histories, and verifiable file integrity—giving administrators effortless release
            publishing and users complete confidence.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-7 dark:border-[#183052] dark:bg-[#10213B]">
          <h2 className="text-lg font-bold text-[#071426] dark:text-white">Our Vision</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Grow from BM’s flagship product suite into an internationally trusted, developer-ready
            distribution ecosystem built on transparent engineering, automated update checking, and
            disciplined security practices.
          </p>
        </div>
      </div>

      <section className="mt-12">
        <h2 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
          Distribution Principles
        </h2>
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          {PRINCIPLES.map((p) => (
            <div key={p.num} className="border-t border-slate-200 pt-5 dark:border-white/10">
              <h3 className="text-base font-bold text-[#071426] dark:text-white">
                <span className="mr-2 font-mono text-sm text-[#2C5AA0] dark:text-[#E9B84C]">{p.num}</span>
                {p.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-2xl bg-[#071426] p-8 text-white sm:flex-row sm:items-center">
        <div>
          <h3 className="text-lg font-bold">Interested in publishing or reporting an issue?</h3>
          <p className="mt-1 text-sm text-slate-300">
            Reach our support and security teams directly through the contact portal.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'contact' })}
          className="cursor-pointer whitespace-nowrap shrink-0 rounded-lg bg-[#E9B84C] px-5 py-2.5 text-sm font-bold text-[#071426] hover:bg-[#D4A236]"
        >
          Contact BM Apps
        </button>
      </div>
    </div>
  );
}
