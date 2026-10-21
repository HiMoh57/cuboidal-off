import React, { useEffect } from 'react';
import { ArrowLeft, Shield, Mail } from 'lucide-react';

const CDN_LOGO = 'https://vugowambqcrfqevnoyhl.supabase.co/storage/v1/object/public/app-assets/web/logo.png';

export default function PrivacyPolicy() {
  useEffect(() => {
    window.scrollTo(0, 0);
    if (typeof window !== 'undefined' && (window as any).posthog) {
      (window as any).posthog.capture('$pageview', {
        $current_url: window.location.href,
        $pathname: '/privacy-policy',
        title: 'Cuboidal — Privacy Policy',
      });
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#f4faff] text-[#0d0d0d] font-inter selection:bg-[#6d1f93] selection:text-white flex flex-col justify-between">
      
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-neutral-200/80 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <a href="/" className="flex items-center gap-2.5 transition-transform hover:scale-105 active:scale-95" title="Cuboidal Home">
            <img 
              src={CDN_LOGO} 
              alt="Cuboidal Logo" 
              className="w-7 h-7 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/assets/logo.png';
              }}
            />
            <span className="font-agdasima font-bold text-2xl tracking-wider text-neutral-900">
              CUBOIDAL
            </span>
          </a>

          <a 
            href="/" 
            className="inline-flex items-center gap-2 text-xs font-inter font-semibold text-neutral-700 hover:text-neutral-900 bg-neutral-100 hover:bg-neutral-200/80 px-4 py-2 rounded-full transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-6 py-12 sm:py-16 flex-1">
        
        {/* Document Header */}
        <div className="border-b border-neutral-200 pb-8 mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-[#6d1f93] text-xs font-mono font-semibold uppercase tracking-wider mb-4 border border-purple-100">
            <Shield className="w-3.5 h-3.5" />
            <span>Legal Documentation</span>
          </div>

          <h1 className="font-agdasima font-bold uppercase text-4xl sm:text-6xl text-neutral-900 tracking-tight leading-none mb-3">
            Privacy Policy
          </h1>

          <div className="flex flex-wrap gap-4 text-xs font-mono text-neutral-500">
            <span><strong>Effective date:</strong> 20/10/2026</span>
            <span>•</span>
            <span><strong>Last updated:</strong> 20/10/2026</span>
          </div>
        </div>

        {/* Prose Body */}
        <article className="prose prose-neutral max-w-none text-neutral-700 leading-relaxed space-y-8 font-afacad text-lg">
          
          <p className="font-inter text-base text-neutral-900 font-medium">
            Cuboidal (“Cuboidal,” “we,” “us,” or “our”) provides a desktop application designed to help users dictate text using their voice and transform existing text through natural-language instructions.
          </p>

          <p>
            This Privacy Policy explains how we collect, use, disclose, store, and protect information when you use Cuboidal, visit our website, or communicate with us.
          </p>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">1. Who We Are</h2>
            <p>
              Cuboidal is operated by <strong>Wizang</strong>, based in India.
            </p>
            <div className="bg-white p-4 rounded-xl border border-neutral-200 text-sm font-inter space-y-1 text-neutral-700">
              <div><strong>Privacy contact:</strong> <a href="mailto:buddyai.business@gmail.com" className="text-[#6d1f93] hover:underline">buddyai.business@gmail.com</a></div>
              <div><strong>General contact:</strong> <a href="mailto:mohitrai267@gmail.com" className="text-[#6d1f93] hover:underline">mohitrai267@gmail.com</a></div>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">2. Information We Collect</h2>
            <p>Depending on how you use Cuboidal, we may collect the following categories of information.</p>

            <div className="space-y-4 pt-2">
              <h3 className="font-inter font-semibold text-lg text-neutral-900">A. Account and contact information</h3>
              <p>
                If account registration or an account-based service is available, we may collect your name, email address, account identifiers, authentication information, and related account preferences.
              </p>

              <h3 className="font-inter font-semibold text-lg text-neutral-900">B. Voice and dictation data</h3>
              <p>
                When you use voice dictation, Cuboidal processes audio captured through your microphone to convert speech into text.
              </p>
              <p>
                Depending on the feature and technical implementation, this may involve transmitting audio to third-party speech-recognition providers, including Sarvam AI, for processing.
              </p>
              <p>
                We may also process the resulting transcription, detected language, and relevant technical information needed to operate and improve the service.
              </p>
              <p>
                Audio recordings and transcripts may be processed or temporarily retained by Cuboidal or its service providers as necessary to deliver the service, troubleshoot problems, maintain security, or comply with legal obligations. Actual retention depends on the feature, configuration, and applicable provider practices.
              </p>

              <h3 className="font-inter font-semibold text-lg text-neutral-900">C. Text and editing instructions</h3>
              <p>
                When you use Cuboidal's editing features, we process the text you select or provide, together with your instruction. For example, if you select a paragraph and say “Make this more professional,” Cuboidal may process the selected text and instruction through an AI service to generate an edited version.
              </p>
              <p>
                Depending on the implementation, selected text, instructions, and generated output may be transmitted to our backend and third-party AI providers. Please avoid submitting confidential, sensitive, or highly personal information unless you are comfortable with the applicable processing.
              </p>

              <h3 className="font-inter font-semibold text-lg text-neutral-900">D. Device and technical information</h3>
              <p>
                We may collect technical information such as application version, operating system, device identifiers, crash reports, diagnostic events, performance metrics, feature usage, and error logs. We use this information to maintain reliability, diagnose failures, detect abuse, and understand product performance.
              </p>

              <h3 className="font-inter font-semibold text-lg text-neutral-900">E. Website and communications information</h3>
              <p>
                If you visit our website, join a waitlist, submit a form, contact support, or participate in user research, we may collect the information you provide, such as your email address, messages, feedback, and survey responses.
              </p>

              <h3 className="font-inter font-semibold text-lg text-neutral-900">F. Payment information</h3>
              <p>
                If paid subscriptions become available, payment information may be processed by a third-party payment provider. We generally receive the transaction status and limited billing information necessary to manage subscriptions, rather than storing complete payment-card details ourselves.
              </p>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">3. How We Use Information</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>Providing voice dictation and text-editing functionality.</li>
              <li>Converting speech into text and processing editing instructions.</li>
              <li>Returning generated text and displaying results.</li>
              <li>Operating, securing, and maintaining Cuboidal.</li>
              <li>Diagnosing technical errors and measuring performance.</li>
              <li>Managing accounts, subscriptions, and customer support.</li>
              <li>Preventing fraud, abuse, and unauthorized access.</li>
              <li>Understanding product usage and improving reliability.</li>
              <li>Communicating service updates and responding to enquiries.</li>
              <li>Complying with applicable legal obligations.</li>
            </ul>
            <p>
              We will not use personal information for purposes materially different from those described here without an appropriate legal basis or notice where required.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">4. AI Providers and Third-Party Services</h2>
            <p>
              Cuboidal may rely on third-party providers for speech recognition, language processing, translation, hosting, databases, authentication, analytics, and other infrastructure.
            </p>
            <p>
              Depending on the features you use, these providers may process relevant audio, text, instructions, technical data, or account information on our behalf or under their own applicable terms.
            </p>
            <p>
              Third-party providers operate under their own terms and privacy practices. Their retention, security, and model-training policies may differ depending on the service and agreement in effect.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">5. Local Processing and Data Storage</h2>
            <p>
              Cuboidal is a desktop application, and certain operations may occur on your device. However, some functionality requires remote services.
            </p>
            <p className="bg-purple-50/80 p-4 rounded-xl border border-purple-200/60 font-medium text-neutral-800 text-sm font-inter">
              <strong>Using Cuboidal does not necessarily mean that all your data stays on your device.</strong> Voice, selected text, editing instructions, or other information may be transmitted to our servers or service providers when necessary to provide a feature.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">6. When We Share Information</h2>
            <p>We may share information with:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Service providers:</strong> Infrastructure, hosting, database, speech-recognition, AI-processing, analytics, authentication, payment, and customer-support providers.</li>
              <li><strong>Legal and safety requirements:</strong> Where reasonably necessary to comply with applicable law, respond to valid legal process, protect users, or investigate fraud.</li>
              <li><strong>Business transfers:</strong> In connection with a merger, acquisition, financing, restructuring, or sale of assets.</li>
              <li><strong>With your direction or consent:</strong> When you ask us to share information.</li>
            </ul>
            <p>We do not sell personal information in exchange for money.</p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">7. Data Retention</h2>
            <p>
              We retain information only for as long as reasonably necessary for the purpose for which it was collected, including service delivery, security, troubleshooting, legal compliance, and dispute resolution.
            </p>
            <ul className="list-disc pl-6 space-y-1.5 text-base">
              <li><strong>Audio:</strong> Processed according to the feature's implementation and relevant provider settings.</li>
              <li><strong>Transcripts and editing content:</strong> Retained only as needed for the relevant feature, subject to applicable system logs, user settings, and provider policies.</li>
              <li><strong>Account information:</strong> Retained while the account is active and for a reasonable period afterward where necessary.</li>
              <li><strong>Diagnostic and security logs:</strong> Retained for a period appropriate to operational and security needs.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">8. Security</h2>
            <p>
              We use reasonable technical and organizational measures designed to protect information against unauthorized access, alteration, disclosure, loss, and misuse. No system can be guaranteed completely secure. You are responsible for protecting access to your device, email account, and credentials.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">9. Your Privacy Rights and Choices</h2>
            <p>
              Depending on applicable law, you may have rights to request access, correction, or deletion of your personal information, or withdraw consent. To submit a privacy request, contact <a href="mailto:buddyai.business@gmail.com" className="text-[#6d1f93] font-medium hover:underline">buddyai.business@gmail.com</a>.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">10. Children's Privacy</h2>
            <p>
              Cuboidal is not intended for children below the minimum age permitted by applicable law to use the service independently.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">11. International Data Transfers</h2>
            <p>
              Cuboidal and its service providers may process or store information in India or other countries, depending on the infrastructure and providers used.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">12. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy to reflect changes in Cuboidal, our data practices, our providers, or applicable law. We will update the “Last updated” date and provide additional notice where required.
            </p>
          </section>

          <section className="space-y-3 border-t border-neutral-200 pt-8 mt-10">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">13. Contact Us</h2>
            <p>For questions, complaints, or requests concerning this Privacy Policy, contact:</p>
            <div className="bg-neutral-900 text-white p-5 rounded-2xl space-y-1 text-sm font-inter">
              <div className="font-bold text-base text-white">Cuboidal</div>
              <div className="text-neutral-300">Email: <a href="mailto:ideopark.help@gmail.com" className="text-purple-300 hover:underline">ideopark.help@gmail.com</a></div>
              <div className="text-neutral-300">Privacy queries: <a href="mailto:buddyai.business@gmail.com" className="text-purple-300 hover:underline">buddyai.business@gmail.com</a></div>
            </div>
          </section>

        </article>

      </main>

      {/* Footer */}
      <footer className="border-t border-neutral-200 bg-white py-8 px-6 text-center text-xs font-afacad text-neutral-500">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>© 2026 Cuboidal. All rights reserved.</span>
          <div className="flex gap-4">
            <a href="/terms-of-service" className="hover:text-neutral-900 transition-colors">Terms of Service</a>
            <a href="/privacy-policy" className="hover:text-neutral-900 transition-colors font-semibold text-neutral-900">Privacy Policy</a>
            <a href="mailto:ideopark.help@gmail.com" className="hover:text-neutral-900 transition-colors">Contact</a>
          </div>
        </div>
      </footer>

    </div>
  );
}
