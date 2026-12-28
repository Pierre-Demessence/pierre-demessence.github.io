export interface Job {
  company: string;
  description: string;
  location: string;
  role: string;
  /** First month, `YYYY-MM`. */
  from: string;
  highlights: string[];
  link?: { label: string; url: string };
  /** Last month, `YYYY-MM`. */
  to: string;
}

export interface Education {
  degree: string;
  location: string;
  period: string;
  school: string;
}

export const experience: Job[] = [
  {
    role: 'Software Lead Developer',
    company: 'Yuzu.hr',
    location: 'Remote',
    from: '2025-03',
    to: '2025-09',
    description: 'Contract engagement leading software development.',
    highlights: [
      'Migrated the whole codebase from JavaScript to TypeScript and removed its duplication',
      'Built new features for the organisation and individual dashboards',
      'Wrote the engine that generates PDF reports',
    ],
  },
  {
    role: 'Lead Developer',
    company: 'CareGame',
    location: 'Paris, France',
    from: '2017-10',
    to: '2025-02',
    description: 'Cloud gaming platform that streams Android games to mobile browsers.',
    highlights: [
      'Built the first prototype that streamed and controlled Android games on mobile',
      'Built the back end, the CMS and the customer-facing web app',
      'Managed the team and its Kanban',
      'Technical contact for partners',
    ],
    link: {
      label: 'Press coverage',
      url: 'https://www.hardwarezone.com.sg/mobile/telco/tech-news-starhub-mobile-gaming-caregame-onmobile-price',
    },
  },
  {
    role: 'Unity Developer',
    company: 'Le Schmilblick',
    location: 'Paris, France',
    from: '2016-10',
    to: '2017-10',
    description: 'Quiz game for Android and iOS, made with Unity and Azure PlayFab.',
    highlights: [],
  },
  {
    role: 'Web Developer',
    company: 'Le Schmilblick',
    location: 'Paris, France',
    from: '2016-01',
    to: '2016-10',
    description: 'A contract on the MEAN stack, then an internship.',
    highlights: [
      'Built a weekly webzine with its back end and editorial panel',
      'Built a charity quiz platform with secure payments and a CMS',
    ],
  },
  {
    role: 'Teacher',
    company: 'Coding Academy by Epitech',
    location: 'Paris, France',
    from: '2015-09',
    to: '2016-02',
    description: 'Taught C and web development to about 15 people changing careers.',
    highlights: [
      'Covered HTML, CSS, JavaScript, PHP and Symfony, Ruby on Rails and the MEAN stack',
      'Wrote the lessons and sample projects',
    ],
  },
  {
    role: 'Teaching Assistant',
    company: 'Epitech',
    location: 'Paris, France',
    from: '2014-09',
    to: '2015-02',
    description: 'Helped students through the intensive bootcamp and graded their projects.',
    highlights: [],
  },
];

export const education: Education[] = [
  {
    degree: 'Master\'s Degree in Computer Science',
    school: 'Epitech, European Institute of Technology',
    location: 'Paris, France',
    period: '2013 – 2016',
  },
  {
    degree: 'Two-Year Technical Degree in Computer Science',
    school: 'University of Reims Champagne-Ardenne',
    location: 'Reims, France',
    period: '2011 – 2013',
  },
];

export const skills = [
  { group: 'Front end', items: ['TypeScript', 'JavaScript', 'React', 'Vue', 'Svelte', 'Angular'] },
  { group: 'Back end and tools', items: ['Node.js', 'Docker', 'AWS', 'Linux', 'Git'] },
  { group: 'Games and graphics', items: ['C#', 'Unity', 'Rust', 'WebGPU', 'Three.js'] },
];

export function months({ from, to }: Job): number {
  const [y1, m1] = from.split('-').map(Number) as [number, number];
  const [y2, m2] = to.split('-').map(Number) as [number, number];
  return (y2 - y1) * 12 + m2 - m1;
}

/** Whole years, or months for a job shorter than a year. */
export function duration(job: Job): string {
  const total = months(job);
  const [count, unit] = total < 12 ? [total, 'month'] : [Math.round(total / 12), 'year'];
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

export function period({ from, to }: Job): string {
  const format = (month: string): string =>
    new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `${format(from)} – ${format(to)}`;
}
