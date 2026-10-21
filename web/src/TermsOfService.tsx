import React, { useEffect } from 'react';
import { ArrowLeft, FileText } from 'lucide-react';

const CDN_LOGO = 'https://vugowambqcrfqevnoyhl.supabase.co/storage/v1/object/public/app-assets/web/logo.png';

export default function TermsOfService() {
  useEffect(() => {
    window.scrollTo(0, 0);
    if (typeof window !== 'undefined' && (window as any).posthog) {
      (window as any).posthog.capture('$pageview', {
        $current_url: window.location.href,
        $pathname: '/terms-of-service',
        title: 'Cuboidal — Terms of Service',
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
            <FileText className="w-3.5 h-3.5" />
            <span>Legal Agreement</span>
          </div>

          <h1 className="font-agdasima font-bold uppercase text-4xl sm:text-6xl text-neutral-900 tracking-tight leading-none mb-3">
            Terms of Service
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
            These Terms of Service (“Terms”) govern your access to and use of Cuboidal, including its desktop application, website, and related services.
          </p>

          <p className="bg-amber-50 p-4 rounded-xl border border-amber-200 text-amber-900 text-sm font-inter">
            By installing, accessing, or using Cuboidal, you agree to these Terms. If you do not agree, do not use the service.
          </p>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">1. Who We Are</h2>
            <p>
              Cuboidal is operated by <strong>Wizang</strong> (“Cuboidal,” “we,” “us,” or “our”), based in India.
            </p>
            <p className="text-sm font-inter text-neutral-600">
              Contact: <a href="mailto:ideopark.help@gmail.com" className="text-[#6d1f93] font-medium hover:underline">ideopark.help@gmail.com</a>
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">2. What Cuboidal Does</h2>
            <p>Cuboidal is a voice interaction layer for computers. Depending on the version and features available, it may enable you to:</p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>Dictate speech into text.</li>
              <li>Process speech in supported languages.</li>
              <li>Edit, rewrite, summarize, or transform selected text using natural-language instructions.</li>
              <li>Translate text.</li>
              <li>Access additional productivity features introduced in future releases.</li>
            </ul>
            <p>
              Features may change, improve, be restricted, or be discontinued over time. We may offer preview, experimental, beta, or early-access features that are not yet fully reliable.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">3. Eligibility and Accounts</h2>
            <p>
              You must be legally capable of entering into these Terms under the laws applicable to you. If you are a minor, you may use Cuboidal only where permitted by applicable law and with parental or guardian consent.
            </p>
            <p>
              You agree to provide accurate information when registering and to keep your account details reasonably up to date. You are responsible for protecting your credentials, securing your device, and activity conducted through your account. Notify us promptly if you suspect unauthorized access.
            </p>
            <p>
              We may suspend or restrict an account where reasonably necessary to protect the service, investigate abuse, or comply with law.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">4. Acceptable Use</h2>
            <p>You agree not to:</p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>Use Cuboidal for unlawful, fraudulent, deceptive, or harmful activities.</li>
              <li>Violate another person's privacy, intellectual-property rights, or other legal rights.</li>
              <li>Use the application to create or distribute content in violation of applicable law.</li>
              <li>Attempt to bypass security controls, usage limits, or access restrictions.</li>
              <li>Reverse engineer, disrupt, exploit, or interfere with the service except to the extent prohibited by law.</li>
              <li>Introduce malicious code or attempt unauthorized access to our systems.</li>
              <li>Use Cuboidal to process another person's information without an appropriate legal basis.</li>
            </ul>
            <p>
              You are responsible for ensuring that your use of Cuboidal complies with applicable laws, workplace rules, confidentiality obligations, and third-party terms.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">5. Your Content and Instructions</h2>
            <p>
              You retain any rights you hold in the audio, text, prompts, instructions, and other material you submit to Cuboidal (“User Content”).
            </p>
            <p>
              You grant Cuboidal a limited, non-exclusive permission to process, transmit, reproduce, and temporarily store User Content as reasonably necessary to provide, secure, maintain, and troubleshoot the service. <strong>This permission does not transfer ownership of your content to Cuboidal.</strong>
            </p>
            <p>
              You represent that you have the rights and permissions necessary to submit the content and request the processing you choose. Please do not submit confidential business information, sensitive personal information, or privileged communications unless authorized to do so.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">6. AI-Generated Output</h2>
            <p>
              Cuboidal may use automated speech recognition, machine-learning models, and other AI systems to produce transcripts, translations, rewrites, and other output.
            </p>
            <p>
              AI-generated output may be inaccurate, incomplete, misleading, or unsuitable for your intended purpose. Speech recognition may misinterpret names, numbers, punctuation, language switches, technical terminology, and context.
            </p>
            <p className="bg-purple-50/80 p-4 rounded-xl border border-purple-200/60 font-medium text-neutral-800 text-sm font-inter">
              You are responsible for reviewing output before relying on it, publishing it, sending it to another person, or using it for an important decision. Cuboidal does not guarantee that output will be factually correct, grammatically perfect, or suitable for a particular purpose.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">7. Editing and Actions in Other Applications</h2>
            <p>
              Certain features may read selected text, interact with other applications, or insert generated text into another application via keyboard injection.
            </p>
            <p>
              You are responsible for checking the target application, selected content, and resulting changes. Before using Cuboidal with sensitive documents, ensure that you understand which information the feature accesses. Cuboidal is not a substitute for your own judgment.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">8. Third-Party Services</h2>
            <p>
              Cuboidal may rely on third-party services, including speech-recognition providers, AI model providers, hosting platforms, databases, authentication providers, and payment processors.
            </p>
            <p>
              Your use of features that depend on those services may be subject to additional terms, restrictions, or privacy policies. We are not responsible for the independent operation, availability, or policies of third-party services.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">9. Availability and Changes</h2>
            <p>
              We aim to provide a useful and reliable service but do not guarantee uninterrupted availability, error-free operation, compatibility with every device or application, or support for every language and accent.
            </p>
            <p>
              We may update, modify, suspend, or discontinue features for maintenance, security, technical, commercial, or legal reasons. We may impose reasonable usage limits to protect service reliability and prevent abuse.
            </p>
          </section>

          <section className="space-y-3 border-t border-neutral-200 pt-8 mt-10">
            <h2 className="font-inter font-bold text-2xl text-neutral-900 tracking-tight">10. Contact Us</h2>
            <p>For questions or notices concerning these Terms, contact:</p>
            <div className="bg-neutral-900 text-white p-5 rounded-2xl space-y-1 text-sm font-inter">
              <div className="font-bold text-base text-white">Cuboidal (Wizang)</div>
              <div className="text-neutral-300">Email: <a href="mailto:ideopark.help@gmail.com" className="text-purple-300 hover:underline">ideopark.help@gmail.com</a></div>
            </div>
          </section>

        </article>

      </main>

      {/* Footer */}
      <footer className="border-t border-neutral-200 bg-white py-8 px-6 text-center text-xs font-afacad text-neutral-500">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>© 2026 Cuboidal. All rights reserved.</span>
          <div className="flex gap-4">
            <a href="/terms-of-service" className="hover:text-neutral-900 transition-colors font-semibold text-neutral-900">Terms of Service</a>
            <a href="/privacy-policy" className="hover:text-neutral-900 transition-colors">Privacy Policy</a>
            <a href="mailto:ideopark.help@gmail.com" className="hover:text-neutral-900 transition-colors">Contact</a>
          </div>
        </div>
      </footer>

    </div>
  );
}
