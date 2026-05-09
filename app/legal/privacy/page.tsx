import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy Policy — Con-vrt' };

const EFFECTIVE = 'May 8, 2026';
const EMAIL     = 'rishabh@reachmindllc.com'; // update to real address

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-20 md:px-8">
      <h1 className="text-4xl font-black tracking-[-0.06em]">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted">Effective: {EFFECTIVE}</p>

      <div className="mt-12 space-y-10">

        <Section title="1. Introduction">
          <p>
            Con-vrt ("we", "our", or "us") is committed to protecting your personal information. This
            Privacy Policy explains what data we collect, how we use it, and your rights regarding that
            data. By using Con-vrt (the "Service"), you agree to the practices described here.
          </p>
        </Section>

        <Section title="2. Information We Collect">
          <p><strong>Account information.</strong> When you sign up, we collect your email address and,
          optionally, your business or brand name.</p>
          <p><strong>Payment information.</strong> Billing is handled by Stripe. We do not store your
          full card number or CVV — only the last four digits, card brand, and expiry provided by
          Stripe for display purposes.</p>
          <p><strong>Uploaded content.</strong> Images you upload are stored temporarily in order to
          process your job and generate output files. Source images may be retained for up to 30 days
          to support re-downloads and job history.</p>
          <p><strong>Usage data.</strong> We collect information about the packs you run, the number
          of images processed, and your monthly credit consumption in order to enforce plan limits and
          improve the Service.</p>
          <p><strong>Log data.</strong> Our servers automatically record your IP address, browser type,
          pages visited, and timestamps when you access the Service.</p>
          <p><strong>Cookies & local storage.</strong> We use essential browser storage (cookies and
          localStorage) to maintain your session and remember active job state between page
          navigations. We do not use third-party advertising cookies.</p>
        </Section>

        <Section title="3. How We Use Your Information">
          <ul>
            <li>To provide, operate, and improve the Service.</li>
            <li>To process your image jobs and deliver output ZIP files.</li>
            <li>To manage your subscription and process payments via Stripe.</li>
            <li>To send transactional emails (e.g., job completion, billing receipts). We do not send
            marketing emails without your explicit consent.</li>
            <li>To enforce our Terms of Service and plan limits.</li>
            <li>To diagnose technical issues and monitor Service health.</li>
            <li>To comply with applicable legal obligations.</li>
          </ul>
        </Section>

        <Section title="4. Data Sharing and Disclosure">
          <p>We do not sell your personal data. We share data only as follows:</p>
          <ul>
            <li><strong>Stripe</strong> — payment processing. Subject to Stripe's own privacy policy.</li>
            <li><strong>Supabase</strong> — authentication and database hosting. Data is stored in
            secure, access-controlled infrastructure.</li>
            <li><strong>Vercel</strong> — hosting and edge delivery of the web application.</li>
            <li><strong>Redis / BullMQ</strong> — ephemeral job queue data; not persisted beyond job
            completion.</li>
            <li><strong>Law enforcement</strong> — we may disclose data if required by applicable law,
            court order, or to protect the rights, property, or safety of Con-vrt, our users, or
            the public.</li>
          </ul>
          <p>All sub-processors are contractually bound to protect your data and may only use it to
          deliver services on our behalf.</p>
        </Section>

        <Section title="5. Data Retention">
          <ul>
            <li>Account data is retained for as long as your account is active, or as needed to
            provide the Service.</li>
            <li>Uploaded source images are deleted within 30 days of processing.</li>
            <li>Output ZIP files hosted via signed URLs expire within 7 days of generation.</li>
            <li>Log data is retained for up to 90 days.</li>
            <li>If you delete your account, we will delete your personal data within 30 days, except
            where retention is required by law (e.g., billing records).</li>
          </ul>
        </Section>

        <Section title="6. Security">
          <p>
            We implement industry-standard security measures including TLS encryption in transit,
            access controls, and regular dependency audits. However, no system is completely secure.
            You are responsible for keeping your account credentials confidential. Notify us
            immediately at{' '}
            <a href={`mailto:${EMAIL}`} className="underline hover:no-underline">{EMAIL}</a>{' '}
            if you suspect unauthorized access to your account.
          </p>
        </Section>

        <Section title="7. Your Rights">
          <p>Depending on your jurisdiction, you may have the following rights:</p>
          <ul>
            <li><strong>Access</strong> — request a copy of the personal data we hold about you.</li>
            <li><strong>Correction</strong> — request correction of inaccurate data.</li>
            <li><strong>Deletion</strong> — request deletion of your personal data ("right to be forgotten").</li>
            <li><strong>Portability</strong> — receive your data in a structured, machine-readable format.</li>
            <li><strong>Objection</strong> — object to processing based on legitimate interests.</li>
            <li><strong>Restriction</strong> — request we restrict processing of your data in certain
            circumstances.</li>
          </ul>
          <p>
            To exercise any of these rights, email us at{' '}
            <a href={`mailto:${EMAIL}`} className="underline hover:no-underline">{EMAIL}</a>.
            We will respond within 30 days. We may need to verify your identity before fulfilling
            your request.
          </p>
        </Section>

        <Section title="8. Children's Privacy">
          <p>
            The Service is not directed at children under the age of 13 (or 16 in the EU/EEA). We do
            not knowingly collect personal data from children. If we become aware that a child has
            provided us with personal data, we will delete it promptly.
          </p>
        </Section>

        <Section title="9. International Transfers">
          <p>
            Con-vrt is operated from the United States. If you access the Service from outside the
            United States, your data may be transferred to and processed in the United States. By using
            the Service, you consent to this transfer. Where required, we rely on Standard Contractual
            Clauses (SCCs) approved by the European Commission for transfers from the EEA.
          </p>
        </Section>

        <Section title="10. California Privacy Rights (CCPA)">
          <p>
            If you are a California resident, you have the right to: (a) know what personal information
            we collect and how it is used; (b) delete your personal information; (c) opt out of the
            sale of your personal information (we do not sell personal information); and (d) non-
            discrimination for exercising your rights. To submit a request, email{' '}
            <a href={`mailto:${EMAIL}`} className="underline hover:no-underline">{EMAIL}</a>.
          </p>
        </Section>

        <Section title="11. Changes to This Policy">
          <p>
            We may update this Privacy Policy from time to time. When we do, we will update the
            "Effective" date at the top and, for material changes, notify you by email or in-app
            notice before the change takes effect. Your continued use of the Service constitutes
            acceptance of the revised Policy.
          </p>
        </Section>

        <Section title="12. Contact Us">
          <p>
            Questions, requests, or concerns about this Privacy Policy? Contact us at{' '}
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
      <div className="space-y-3 text-sm leading-7 text-muted [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_strong]:text-paper">
        {children}
      </div>
    </section>
  );
}
