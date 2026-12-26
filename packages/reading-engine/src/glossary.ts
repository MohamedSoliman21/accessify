export interface GlossaryTerm {
  term: string;
  plainExplanation: string;
  category: 'accessibility' | 'web' | 'privacy' | 'legal-general';
}

/**
 * Local offline plain-language terminology dictionary.
 * Provides optional on-demand explanations without modifying original page text
 * or making any network requests.
 */
export const LOCAL_GLOSSARY: readonly GlossaryTerm[] = [
  {
    term: 'WCAG',
    plainExplanation:
      'Web Content Accessibility Guidelines — international standards describing how to make websites usable by people with diverse abilities.',
    category: 'accessibility',
  },
  {
    term: 'ARIA',
    plainExplanation:
      'Accessible Rich Internet Applications — HTML attributes that describe roles, names, and states of interface controls to screen readers.',
    category: 'accessibility',
  },
  {
    term: 'screen reader',
    plainExplanation:
      'Assistive software (such as NVDA, VoiceOver, or Narrator) that reads on-screen text and controls aloud or outputs them to Braille.',
    category: 'accessibility',
  },
  {
    term: 'alt text',
    plainExplanation:
      'A short written description attached to an image so people who cannot see the image still get its meaning.',
    category: 'accessibility',
  },
  {
    term: 'contrast ratio',
    plainExplanation:
      'A number comparing the brightness of text to its background. Higher contrast (4.5:1 or above) makes text easier to read.',
    category: 'accessibility',
  },
  {
    term: 'cookie',
    plainExplanation:
      'A small piece of data a website saves in your browser, often used to remember login status or preferences.',
    category: 'privacy',
  },
  {
    term: 'telemetry',
    plainExplanation:
      'Automatic collection and sending of usage or diagnostic data back to a remote server.',
    category: 'privacy',
  },
  {
    term: 'encryption',
    plainExplanation:
      'Scrambling information into a coded form so only authorized recipients can read it.',
    category: 'privacy',
  },
  {
    term: 'two-factor authentication',
    plainExplanation:
      'A security step requiring two forms of verification (such as a password plus a code on your phone) before signing in.',
    category: 'web',
  },
  {
    term: 'API',
    plainExplanation:
      'Application Programming Interface — a structured way for one piece of software to communicate with another.',
    category: 'web',
  },
  {
    term: 'cache',
    plainExplanation:
      'Temporary local storage that keeps copies of files or data so pages load faster next time.',
    category: 'web',
  },
  {
    term: 'bandwidth',
    plainExplanation:
      'The maximum amount of data that can travel over an internet connection in a given amount of time.',
    category: 'web',
  },
  {
    term: 'indemnification',
    plainExplanation:
      'A legal promise where one party agrees to compensate another for certain losses or legal claims. Review official legal text carefully.',
    category: 'legal-general',
  },
  {
    term: 'arbitration',
    plainExplanation:
      'Resolving a dispute outside of a traditional court using a neutral decision-maker. Review official agreement terms carefully.',
    category: 'legal-general',
  },
  {
    term: 'jurisdiction',
    plainExplanation:
      'The official geographic area or legal system whose laws and courts apply to an agreement or dispute.',
    category: 'legal-general',
  },
  {
    term: 'liability',
    plainExplanation: 'Legal or financial responsibility for damages, losses, or obligations.',
    category: 'legal-general',
  },
];

export function findMatchingGlossaryTerms(text: string): GlossaryTerm[] {
  const lower = text.toLowerCase();
  const matches: GlossaryTerm[] = [];

  for (const entry of LOCAL_GLOSSARY) {
    const escaped = entry.term.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
    const regex = new RegExp(String.raw`\b${escaped}\b`, 'i');
    if (regex.test(lower)) {
      matches.push(entry);
    }
  }

  return matches;
}
