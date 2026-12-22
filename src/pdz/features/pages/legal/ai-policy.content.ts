import { PRIVACY_PATH } from '@pdz/core/route-paths';
import { LegalDocument } from './legal-document';

export const AI_USE_POLICY: LegalDocument = {
  title: 'AI Use Policy',
  updated: 'December 22, 2026',
  intro:
    'Pokémon DraftZone ("DraftZone", "we") is built by people who play drafts. Here is where we use AI, and where we don\'t.',
  sections: [
    {
      id: 'use',
      label: 'How We Use AI',
      blocks: [
        {
          kind: 'p',
          text: 'People decide what DraftZone does and how it works. AI is one of the tools we use along the way, to help us:',
        },
        {
          kind: 'list',
          items: [
            'write and check code',
            'try out theories and ideas',
            'build test cases and catch bugs early',
          ],
        },
        {
          kind: 'p',
          text: 'A person on our team reviews all of it before it goes live.',
        },
      ],
    },
    {
      id: 'features',
      label: 'No AI Features',
      blocks: [
        {
          kind: 'p',
          text: 'There is no AI in DraftZone itself. There are no chatbots, and no tool on the site uses AI to give its results.',
        },
        {
          kind: 'list',
          items: [
            'The replay analyzer reads the battle log and follows the rules of the game.',
            'Pokémon scores are formulas based on their stats.',
            'Power rankings come from votes by the community.',
          ],
        },
      ],
    },
    {
      id: 'artwork',
      label: 'Artwork',
      blocks: [
        {
          kind: 'list',
          items: [
            "DraftZone's own artwork, including the team logos we provide, is made by human artists.",
            "If we use an AI-generated placeholder while building something, it's replaced with real artwork before release.",
            "We don't sell anything AI-generated in our store.",
          ],
        },
        {
          kind: 'p',
          text: 'The Pokémon sprites come from the games and from community sprite projects.',
        },
        {
          kind: 'p',
          text: "Users can also upload their own images, such as a custom team logo. We can't verify how those are made, and we don't remove them for being AI-generated.",
        },
      ],
    },
    {
      id: 'data',
      label: 'User Data and AI',
      blocks: [
        {
          kind: 'p',
          text: "We don't sell user data, and we don't track users. If something breaks, the site sends us an error report so we can fix it.",
        },
        {
          kind: 'p',
          text: 'No feature on DraftZone sends user information to an AI tool.',
        },
        {
          kind: 'p',
          text: "What we do and don't store:",
        },
        {
          kind: 'list',
          items: [
            "Login is handled by Auth0, which holds email addresses and passwords and keeps its own login records. We don't store emails or passwords in our database.",
            'For each account, we store only the basic information we need to run the site, such as a username, settings and connected Discord.',
            "We don't store home addresses. If someone wins a prize in a tournament DraftZone hosts, we may ask where to send it, and we use that address only for the delivery.",
            'Our web server keeps standard connection logs, which can include IP addresses, for about 14 days for troubleshooting and security.',
          ],
        },
        {
          kind: 'link',
          text: 'For the full details, read our',
          link: ['/', PRIVACY_PATH],
          label: 'Privacy Policy',
        },
      ],
    },
    {
      id: 'contact',
      label: 'Contact',
      blocks: [
        {
          kind: 'contact',
          text: 'Have a question about how we use AI, or think some of our own artwork looks AI-generated? Tell us at:',
        },
        {
          kind: 'p',
          text: 'This policy may change as the site grows. The date at the top shows when it was last updated.',
        },
      ],
    },
  ],
};
