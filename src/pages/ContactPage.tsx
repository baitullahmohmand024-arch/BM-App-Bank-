import { CheckCircle2, Mail, Send, Shield } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useToast } from '../context/ToastContext';
import { submitContactMessage } from '../services/appsService';

export function ContactPage() {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [inquiryType, setInquiryType] = useState<'general' | 'support' | 'security' | 'developer'>('general');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please provide a valid email address.');
      return;
    }
    if (subject.trim().length < 2) {
      setError('Please add a brief subject line.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Please provide at least 10 characters in your message.');
      return;
    }

    setSubmitting(true);
    try {
      await submitContactMessage({ name, email, inquiryType, subject, message });
      setSubmitted(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      showToast('Your message has been submitted to BM Apps.', 'success');
    } catch {
      setError('Unable to send your message right now. Please try again in a moment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="border-b border-slate-200 pb-8 dark:border-[#183052]">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#071426] sm:text-4xl dark:text-white">
          Contact &amp; Support
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-300">
          Need help downloading an APK, reporting a security concern, or inquiring about future developer publishing? Send us a message directly.
        </p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {submitted ? (
            <div className="rounded-2xl border border-emerald-200 bg-white p-8 dark:border-emerald-900/60 dark:bg-[#10213B]">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              <h2 className="mt-4 text-xl font-bold text-[#071426] dark:text-white">
                Message received
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Thank you for contacting BM Apps. Your inquiry has been securely logged for our
                administrators to review.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-5 cursor-pointer rounded-lg bg-[#071426] px-4 py-2 text-xs font-semibold text-white dark:bg-[#E9B84C] dark:text-[#071426]"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-[#183052] dark:bg-[#10213B]"
            >
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </div>
              )}

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] focus:border-[#2C5AA0] focus:bg-white focus:outline-none dark:border-[#243E63] dark:bg-[#071426] dark:text-white dark:focus:border-[#E9B84C]"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] focus:border-[#2C5AA0] focus:bg-white focus:outline-none dark:border-[#243E63] dark:bg-[#071426] dark:text-white dark:focus:border-[#E9B84C]"
                  />
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-type" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Inquiry Type
                  </label>
                  <select
                    id="contact-type"
                    value={inquiryType}
                    onChange={(e) =>
                      setInquiryType(e.target.value as 'general' | 'support' | 'security' | 'developer')
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] focus:border-[#2C5AA0] focus:bg-white focus:outline-none dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
                  >
                    <option value="general">General Inquiry</option>
                    <option value="support">Application Support</option>
                    <option value="security">Security Report</option>
                    <option value="developer">Developer Publishing</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="contact-subject" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Subject
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    required
                    maxLength={140}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Brief summary"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] focus:border-[#2C5AA0] focus:bg-white focus:outline-none dark:border-[#243E63] dark:bg-[#071426] dark:text-white dark:focus:border-[#E9B84C]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  required
                  rows={5}
                  maxLength={3000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share details about your question, app version, or security finding..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] focus:border-[#2C5AA0] focus:bg-white focus:outline-none dark:border-[#243E63] dark:bg-[#071426] dark:text-white dark:focus:border-[#E9B84C]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#071426] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#10213B] disabled:opacity-60 dark:bg-[#E9B84C] dark:text-[#071426] dark:hover:bg-[#D4A236]"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>

        <aside className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
            <Mail className="h-5 w-5 text-[#2C5AA0] dark:text-[#E9B84C]" />
            <h2 className="mt-3 text-base font-bold text-[#071426] dark:text-white">
              Application Support
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Experiencing installation trouble on Android? Include your Android OS version,
              application name, and the version number shown on the download page.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
            <Shield className="h-5 w-5 text-[#2C5AA0] dark:text-[#E9B84C]" />
            <h2 className="mt-3 text-base font-bold text-[#071426] dark:text-white">
              Responsible Security Disclosure
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              If you notice a checksum mismatch, unexpected permission, or platform vulnerability,
              select &ldquo;Security Report&rdquo; so it is prioritized immediately inside the Admin Console.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
