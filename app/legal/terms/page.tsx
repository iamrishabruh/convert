import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms of Service — Con-vrt' };

const EFFECTIVE = 'May 8, 2026';
const EMAIL     = 'rishabh@reachmindllc.com'; // update to real address

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-20 md:px-8">
      <h1 className="text-4xl font-black tracking-[-0.06em]">Terms of Service</h1>
      <p className="mt-2 text-sm text-muted">Effective: {EFFECTIVE}</p>

      <div className="prose-legal mt-12 space-y-10">

        <Section title="1. Acceptance of Terms">
          <p>
            By accessing or using Con-vrt (the "Service"), you agree to be bound by these Terms of
            Service ("Terms"). If you do not agree, do not use the Service. These Terms apply to all
            visitors, users, and others who access the Service.
          </p>
        </Section>

        <Section title="2. Description of Service">
          <p>
            Con-vrt is an image-processing platform that generates platform-ready image packs from
            user-uploaded photographs. Output formats and dimensions depend on the selected workflow
            ("Pack"). Con-vrt reserves the right to modify, suspend, or discontinue any part of the
            Service at any time without notice.
          </p>
        </Section>

        <Section title="3. Accounts">
          <ul>
            <li>You must provide accurate, current, and complete registration information.</li>
            <li>You are responsible for maintaining the confidentiality of your account credentials.</li>
            <li>You are responsible for all activity that occurs under your account.</li>
            <li>You must be at least 18 years old (or the age of legal majority in your jurisdiction) to create an account.</li>
            <li>You may not share, sell, or transfer your account to another person.</li>
          </ul>
        </Section>

        <Section title="4. Subscriptions and Billing">
          <ul>
            <li>The Service offers a free tier and paid subscription plans. Plan details, pricing, and credit limits are described on the Pricing page and are subject to change.</li>
            <li>Paid plans are billed in advance on a monthly or annual basis via Stripe. All fees are non-refundable except as required by applicable law or as expressly stated herein.</li>
            <li>Credits are monthly allowances; unused credits do not roll over.</li>
            <li>If your payment fails, your account may be downgraded to the free tier until payment is resolved.</li>
            <li>You may cancel your subscription at any time. Access to paid features continues until the end of the current billing period.</li>
          </ul>
        </Section>

        <Section title="5. User Content">
          <p>
            You retain all intellectual property rights in the photographs and other content you upload
            ("User Content"). By uploading User Content, you grant Con-vrt a limited, non-exclusive,
            royalty-free licence to store, process, and transmit your User Content solely to provide the
            Service.
          </p>
          <p>
            You represent and warrant that: (a) you own or have the necessary rights in the User
            Content; (b) the User Content does not infringe any third-party intellectual property right,
            privacy right, or applicable law; and (c) you have all necessary consents for any identifiable
            persons depicted in the User Content.
          </p>
          <p>
            Con-vrt does not claim ownership of your User Content. Source files and output files are
            retained for a limited period to enable downloads and job history. Uploaded files may be
            deleted after 30 days from the date of processing.
          </p>
        </Section>

        <Section title="6. Prohibited Conduct">
          <p>You may not use the Service to:</p>
          <ul>
            <li>Upload content that is illegal, obscene, defamatory, or infringes third-party rights.</li>
            <li>Attempt to reverse-engineer, decompile, or extract source code from the Service.</li>
            <li>Use automated scripts or bots to access the Service in a manner that exceeds normal usage.</li>
            <li>Circumvent, disable, or interfere with security features, rate limits, or access controls.</li>
            <li>Resell or sublicence access to the Service without our written consent.</li>
            <li>Use the Service for any unlawful purpose or in violation of these Terms.</li>
          </ul>
        </Section>

        <Section title="7. Intellectual Property">
          <p>
            The Con-vrt name, logo, software, and documentation are the exclusive property of Con-vrt
            and its licensors. Nothing in these Terms grants you any right to use Con-vrt's trademarks,
            trade names, or branding without prior written consent.
          </p>
        </Section>

        <Section title="8. Watermarks">
          <p>
            Output images generated under the free tier include a Con-vrt watermark. Upgrading to a
            paid plan removes this watermark in accordance with the plan features described on the
            Pricing page. You may not attempt to remove or obscure the watermark on free-tier outputs
            except by upgrading your plan.
          </p>
        </Section>

        <Section title="9. Disclaimers">
          <p>
            THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND,
            EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR
            A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. CON-VRT DOES NOT WARRANT THAT THE SERVICE
            WILL BE UNINTERRUPTED, ERROR-FREE, OR THAT DEFECTS WILL BE CORRECTED.
          </p>
        </Section>

        <Section title="10. Limitation of Liability">
          <p>
            TO THE MAXIMUM EXTENT PERMITTED BY LAW, CON-VRT AND ITS OFFICERS, EMPLOYEES, AND
            LICENSORS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR
            PUNITIVE DAMAGES, INCLUDING LOSS OF PROFITS, DATA, OR GOODWILL, ARISING FROM YOUR USE OF
            OR INABILITY TO USE THE SERVICE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.
          </p>
          <p>
            OUR AGGREGATE LIABILITY ARISING OUT OF OR RELATED TO THESE TERMS SHALL NOT EXCEED THE
            GREATER OF (A) THE AMOUNTS YOU PAID CON-VRT IN THE TWELVE MONTHS PRIOR TO THE CLAIM OR
            (B) $50 USD.
          </p>
        </Section>

        <Section title="11. Indemnification">
          <p>
            You agree to indemnify, defend, and hold harmless Con-vrt and its officers, directors,
            employees, and agents from any claims, damages, losses, or expenses (including reasonable
            attorneys' fees) arising from: (a) your use of the Service; (b) your User Content; or (c)
            your violation of these Terms.
          </p>
        </Section>

        <Section title="12. Governing Law">
          <p>
            These Terms are governed by the laws of the State of Delaware, United States, without
            regard to its conflict-of-laws principles. Any dispute arising under these Terms shall be
            resolved exclusively in the state or federal courts located in Delaware.
          </p>
        </Section>

        <Section title="13. Changes to These Terms">
          <p>
            We may update these Terms from time to time. If we make material changes, we will notify
            you by email or by posting a prominent notice in the Service before the changes take
            effect. Continued use of the Service after changes constitutes acceptance of the revised
            Terms.
          </p>
        </Section>

        <Section title="14. Contact">
          <p>
            Questions about these Terms? Contact us at{' '}
            <a href={`mailto:${EMAIL}`} className="underline hover:no-underline">{EMAIL}</a>.
          </p>
        </Section>

      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 text-xl font-black tracking-[-0.03em]">{title}</h2>
      <div className="space-y-3 text-sm leading-7 text-muted [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}
