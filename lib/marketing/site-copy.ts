export const siteUrl = 'https://folio.theroks.com';

export const homepageContent = {
  eyebrow: 'A LITTLE MORE SIGNAL, A LITTLE LESS NOISE',
  title: 'A quieter way to read the web.',
  introduction:
    'Folio is a personal RSS, Atom, and JSON Feed reader. Bring the publications you choose into one calm reading space, then catch up at your own pace. Your reading list comes from the sources you follow, not an algorithmic feed.',
  formats: ['RSS', 'Atom', 'JSON Feed'],
  features: [
    {
      number: '01',
      title: 'Follow your own sources',
      description:
        'Add a feed by URL or bring an existing reading list with OPML import and export. Folio supports RSS, Atom, and JSON Feed, so you can keep reading the publishers and writers you already trust.',
    },
    {
      number: '02',
      title: 'Give your reading some shape',
      description:
        'Group subscriptions into folders, save stories for later, and collect articles on boards. Choose a magazine, cards, article, or title-only view to suit the way you want to scan and read.',
    },
    {
      number: '03',
      title: 'Pick up where you left off',
      description:
        'Mark stories read or unread, open the publisher’s original page, and keep your reading preferences with your account. Folio is made for individual reading: a useful place to gather sources and return to the stories that matter to you.',
    },
  ],
  closing:
    'Start with the sources you already love. Folio brings them together in one reader you can make your own.',
};

export const trustPages = {
  about: {
    title: 'About Folio',
    description: 'What Folio is, which feeds it reads, and how its reader is designed.',
    sections: [
      {
        heading: 'A reader for sources you choose',
        body: 'Folio is a personal reader for publications that make their work available through RSS, Atom, or JSON Feed. It brings those subscriptions into one quiet reading space. The project focuses on helping you keep up with sources you chose, read articles in several layouts, and return to stories you save. Folio does not select publishers for you or rank a social feed; you decide which sources belong in your library.',
      },
      {
        heading: 'A small set of reading tools',
        body: 'You can add sources directly, refresh them, organize subscriptions into folders, and save articles to read later. Boards collect articles around a topic or project. OPML import and export help move subscriptions to or from another feed reader. Preferences include the start page, article layout, sorting, theme, typography, and reading behavior. Folio is designed for individual reading rather than team publishing or collaboration.',
      },
      {
        heading: 'A personal software project',
        body: 'Folio is maintained as a personal project by Stefan Roks. Its web application uses Google sign-in and a PostgreSQL database configured for the deployment. Access, availability, and the features available to an account depend on that deployment’s configuration. Folio is not a publisher, news organization, or managed feed service; feed articles remain the work of their original publishers.',
      },
    ],
  },
  contact: {
    title: 'Contact Folio',
    description: 'Contact and support information for the Folio personal reader project.',
    sections: [
      {
        heading: 'About support',
        body: 'Folio is maintained as a personal project, so there is no staffed support desk, guaranteed response time, or service-level commitment. A public support email address and contact form have not been configured for this deployment. This page is intentionally clear about that limitation rather than presenting an unmonitored address as a working way to get help.',
      },
      {
        heading: 'If you already use this deployment',
        body: 'If you know the person who operates the Folio deployment you use, contact them through details they have shared with you separately. Do not send passwords, Google verification codes, database connection strings, private feed URLs, or sensitive article contents through an unverified channel. Signing in uses Google; this website does not publish a public API for agents to create accounts, change subscriptions, or read private account data.',
      },
      {
        heading: 'Product and privacy information',
        body: 'The About page describes Folio’s reader features, and the Privacy page explains the information the application processes. Agent-readable product guidance is available in llms.txt, while sitemap.xml lists the public pages. If a verified public email or contact form is added, this page is where its contact details will be published.',
      },
    ],
  },
  privacy: {
    title: 'Privacy at Folio',
    description: 'Information Folio processes to provide its RSS and personal reading features.',
    sections: [
      {
        heading: 'Information used by the reader',
        body: 'Folio uses Google sign-in to identify an account. The application receives basic account profile details from Google, including the email address used for the account. To provide the reader, it stores account-associated subscriptions and feed metadata, downloaded article fields, read and saved state, folders, boards, and reader preferences in the PostgreSQL database configured for this deployment. Signing out ends a session; it does not itself delete the account’s saved reader data.',
      },
      {
        heading: 'Feed requests, cookies, and browser storage',
        body: 'When a source is refreshed, Folio’s server requests that source’s public feed and stores the returned feed and article information for the reader. Publishers may receive the request from the server that hosts Folio. The application uses an authentication session cookie and a timezone cookie for reader behavior; the selected theme and expanded folders may be kept in browser storage. Publisher-provided article HTML is sanitized before display. Images and source icons may be requested through the application’s image proxy or the icon provider used by the reader.',
      },
      {
        heading: 'Providers, limits, and questions',
        body: 'Google provides sign-in, and the deployment operator chooses the web host and PostgreSQL provider. Those providers process data under their own terms. This repository contains no analytics SDK or advertising integration, but the hosting environment and its logs are controlled by the deployment operator. Folio is a personal project and does not provide a self-service account deletion workflow. Do not store sensitive or confidential material in the reader. Authentication, database isolation, retention, and deletion practices depend on the current deployment and should be confirmed with its operator.',
      },
    ],
  },
} as const;

export function getHomepageMarkdown() {
  const featureMarkdown = homepageContent.features
    .map((feature) => `### ${feature.title}\n\n${feature.description}`)
    .join('\n\n');

  return [
    `# Folio — a personal RSS, Atom, and JSON Feed reader`,
    '',
    homepageContent.introduction,
    '',
    `## ${homepageContent.eyebrow}`,
    '',
    featureMarkdown,
    '',
    `## Start reading`,
    '',
    homepageContent.closing,
    '',
    `[Open the Folio reader](${siteUrl}/reader)`,
    '',
    `Learn more: [About](${siteUrl}/about), [Contact](${siteUrl}/contact), [Privacy](${siteUrl}/privacy), and [agent instructions](${siteUrl}/llms.txt).`,
    '',
  ].join('\n');
}
