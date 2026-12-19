interface LegalPageProps {
  mode: 'privacy' | 'terms';
}

export function LegalPage({ mode }: LegalPageProps) {
  const isPrivacy = mode === 'privacy';

  return (
    <div className="mx-auto max-w-[820px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="border-b border-slate-200 pb-6 dark:border-[#183052]">
        <p className="text-xs font-semibold text-[#2C5AA0] dark:text-[#E9B84C]">BM Apps Legal</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#071426] sm:text-4xl dark:text-white">
          {isPrivacy ? 'Privacy Policy' : 'Terms of Distribution'}
        </h1>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Effective date: December 2026
        </p>
      </div>

      <div className="mt-8 space-y-8 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {isPrivacy ? (
          <>
            <section>
              <h2 className="text-lg font-bold text-[#071426] dark:text-white">1. Data Collection</h2>
              <p className="mt-2">
                Visitors can browse BM Apps and download published Android APK files without
                creating an account. We only collect personal contact details (name, email, and
                message content) when you voluntarily submit an inquiry via the Contact page.
                Administrator authentication uses verified Google sign-in strictly to authorize
                publishing and platform management.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-[#071426] dark:text-white">2. Download Tracking</h2>
              <p className="mt-2">
                When a visitor clicks to download a published APK, BM Apps records an anonymized
                download event containing only the application ID, version identifier, and UTC date.
                These events are used solely to compute aggregate download analytics and never store
                personal profiles or advertise to visitors.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-[#071426] dark:text-white">3. Local Storage &amp; Cookies</h2>
              <p className="mt-2">
                The platform uses minimal browser storage to remember your preferred Light or Dark
                display theme and maintain administrator authentication sessions when signed in. We
                do not run third-party advertising trackers or cross-site marketing pixels.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-[#071426] dark:text-white">4. Security &amp; Retention</h2>
              <p className="mt-2">
                Contact messages are accessible strictly to verified platform administrators and
                protected by access rules. Individual applications distributed on BM Apps may maintain
                their own privacy policies linked from their detail pages.
              </p>
            </section>
          </>
        ) : (
          <>
            <section>
              <h2 className="text-lg font-bold text-[#071426] dark:text-white">1. Direct APK Distribution</h2>
              <p className="mt-2">
                BM Apps distributes Android application packages (APKs) directly over HTTPS for
                informational and personal/business use in accordance with each application’s stated
                license. Redistribution, tampering, or repackaging of BM binaries is prohibited.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-[#071426] dark:text-white">2. Automated Verification &amp; Limitations</h2>
              <p className="mt-2">
                Before publication, uploaded APKs undergo file-signature verification, archive
                structure inspection, SHA-256 checksum generation, and automated heuristic checks.
                Suspicious packages are quarantined automatically. However, automated scanning cannot
                guarantee that any software is completely free of bugs or security risks. Users are
                responsible for reviewing permissions and verifying checksums prior to installation.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-[#071426] dark:text-white">3. Third-Party Developer Responsibilities</h2>
              <p className="mt-2">
                In future phases supporting external developers, submitting publishers remain solely
                responsible for software ownership, compliance with applicable laws, accurate
                permission disclosures, timely security patches, and maintaining valid privacy
                policies for their distributed applications.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-[#071426] dark:text-white">4. Availability &amp; Updates</h2>
              <p className="mt-2">
                Applications listed as pending publication do not yet have an active APK download.
                BM Apps reserves the right to unpublish, quarantine, or archive versions when security
                or compatibility concerns arise.
              </p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
