import { defineCollection, type ImageFunction } from 'astro:content';
import { sectionBackgroundNames, zigzagNames } from '@utils/backgrounds';
import type { ImageMetadata } from 'astro';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import blogCategories from './content/categories/blog.json';
import datasetCategories from './content/categories/data.json';
import kbCategories from './content/categories/kb.json';
import partnerCategories from './content/categories/partners.json';
import peopleCategories from './content/categories/people.json';
import publicationsCategories from './content/categories/publications.json';
import testKinds from './content/categories/test-kind.json';
import testStatuses from './content/categories/test-status.json';

// Shared status field for content visibility across all collections
const statusSchema = z
  .enum(['draft', 'published', 'archived'])
  .default('draft');

// Shared color palette enum matching the site's design tokens
const colorPaletteSchema = z.enum([
  'primary',
  'secondary',
  'supporting1',
  'supporting2',
  'neutral',
  'speed',
]);

export type ColorPaletteType = z.infer<typeof colorPaletteSchema>;

// Atoms (no image dependency, can be shared)
// Both enums mirror the unions in Button.tsx, which in turn mirror the classes in
// styles/components.css. A bare z.string() here let a typo through to render as
// `class="button-base undefined"` — an unstyled button with no build error.
const buttonSchema = z.object({
  variant: z.enum([
    'primary',
    'secondary',
    'supporting1',
    'supporting2',
    'speed',
    'outline',
    'ghost',
  ]),
  size: z.enum(['sm', 'md', 'lg', 'xl', 'square']),
  // Pages CMS writes '' (and can write null) for the "None" choice on an optional
  // select, neither of which a bare .optional() enum accepts. Decode both to
  // undefined so picking "None" doesn't fail the build; a typo'd icon name still does.
  icon: z
    .enum(['arrowDown', 'arrowRight', 'measurement'])
    .or(z.literal(''))
    .nullish()
    .transform((v) => v || undefined),
  href: z.string(),
  text: z.string(),
});

const cardBaseSchema = z.object({
  title: z.string(),
  content: z.string().optional(),
  button: buttonSchema.optional(),
  color: colorPaletteSchema.optional(),
  icon: z
    .enum(['measurement', 'insights', 'community', 'mlab-blue', 'mlab-white'])
    .optional(),
});

export type ButtonType = z.infer<typeof buttonSchema>;
export type CardType = z.infer<typeof cardBaseSchema> & {
  image?: ImageMetadata;
};

// Helper to create schemas with image support
const createSchemas = (image: ImageFunction) => {
  // Card (extends base with image)
  const cardSchema = cardBaseSchema.extend({
    image: image().optional(),
  });

  //  Person
  const personSchema = z.object({
    id: z.string(),
    name: z.string(),
    headshot: image(),
    title: z.string().optional(),
    affiliation: z.string().optional(),
    url: z.string().optional(),
    sections: z.array(
      z.enum(peopleCategories.categories as [string, ...string[]])
    ),
    status: statusSchema,
  });

  //  Partner
  const partnerSchema = z.object({
    name: z.string(),
    affiliation: z.string().optional(),
    url: z.string().optional(),
    category: z
      .array(z.enum(partnerCategories.categories as [string, ...string[]]))
      .min(1),
    image: image().optional(),
  });

  const SectionCommonSchema = z.object({
    background: z
      .object({
        // Sourced from src/utils/backgrounds.ts, the same map SectionLayout and
        // RichTextSection use to pick background, text colour and prose inversion.
        color: z.enum(sectionBackgroundNames).default('white'),
        image: image().optional(),
      })
      .optional(),
  });

  // Sections defined as a union type so they can be used as variable components
  const sectionsSchema = z.discriminatedUnion('type', [
    SectionCommonSchema.extend({
      type: z.literal('hero'),
      title: z.string(),
      subtitle: z.string().optional(),
      zigzag: z.enum(zigzagNames).optional(),
    }),
    SectionCommonSchema.extend({
      type: z.literal('richText'),
      withTOC: z.boolean().optional().default(false),
      content: z.string(),
    }),
    SectionCommonSchema.extend({
      type: z.literal('button'),
      title: z.string().optional(),
      buttons: z.array(buttonSchema).optional(),
    }),
    SectionCommonSchema.extend({
      type: z.literal('card'),
      title: z.string(),
      description: z.string().optional(),
      cards: z.array(cardSchema).optional(),
      buttons: z.array(buttonSchema).optional(),
    }),
    SectionCommonSchema.extend({
      type: z.literal('people'),
      // Sourced from src/content/categories/people.json, the same list that
      // feeds the CMS dropdown. Keeps a typo from silently rendering an empty
      // section instead of failing the build.
      category: z
        .enum(peopleCategories.categories as [string, ...string[]])
        .optional(),
    }),
    SectionCommonSchema.extend({
      type: z.literal('partners'),
      title: z.string(),
      category: z
        .enum(partnerCategories.categories as [string, ...string[]])
        .optional(),
    }),
    // homepage-specific section types
    SectionCommonSchema.extend({
      type: z.literal('speed_test'),
      title: z.string(),
      description: z.string().optional(),
    }),
    SectionCommonSchema.extend({
      type: z.literal('featured_partners'),
      title: z.string(),
      description: z.string().optional(),
      // Optional so entries written before this field existed keep rendering the
      // section's original "Partner with us" CTA — see the fallback in
      // FeaturedPartnersSection.astro.
      button: buttonSchema.optional(),
    }),
    SectionCommonSchema.extend({
      type: z.literal('blog_roll'),
      title: z.string().default('Latest News'),
      description: z.string().optional(),
      limit: z.number().min(1).max(12).default(3),
      showMore: z.boolean().default(false),
    }),
    // Hand-picked counterpart to blog_roll — same layout, editor chooses the posts
    SectionCommonSchema.extend({
      type: z.literal('related_posts'),
      title: z.string().default('Related Posts'),
      description: z.string().optional(),
      posts: z.array(z.string()).max(3).default([]), // Blog post permalinks (max 3)
    }),
    // Hand-picked tests, rendered with the same card as the /tests listing
    SectionCommonSchema.extend({
      type: z.literal('tests'),
      title: z.string().default('Tests'),
      description: z.string().optional(),
      tests: z.array(z.string()).default([]), // Test permalinks (e.g. "/tests/ndt/")
    }),
    // Tiered ladder (e.g. sponsorship levels) with an optional shared side panel
    SectionCommonSchema.extend({
      type: z.literal('tiers'),
      title: z.string().optional(),
      description: z.string().optional(),
      // Highest tier first; each one is drawn a step narrower than the one above.
      tiers: z
        .array(
          z.object({
            name: z.string(),
            value: z.string(),
            // Unset keeps the default blue ramp, darkest at the top.
            color: colorPaletteSchema.optional(),
          })
        )
        .default([]),
      supportTitle: z.string().optional(),
      supportTypes: z.array(z.string()).default([]),
    }),
    // status map section for /status page
    SectionCommonSchema.extend({
      type: z.literal('infrastructureMap'),
      title: z.string().default('Infrastructure Map'),
      description: z.string().optional(),
    }),
  ]);

  const flexiSectionSchema = SectionCommonSchema.extend({
    type: z.literal('flexi'),
    title: z.string(),
    description: z.string().optional(),
    sections: z.array(sectionsSchema).optional(),
  });

  const combinedSectionsSchema = z
    .union([...sectionsSchema.options, flexiSectionSchema])
    .array()
    .optional();

  return {
    buttonSchema,
    cardSchema,
    personSchema,
    partnerSchema,
    sectionsSchema: combinedSectionsSchema,
  };
};

// One segment of a page URL. A page is served at its folder path under
// src/content/pages plus its permalink (see getPagePath in @utils/pages), so the
// permalink and every folder name must each be a single web-safe segment.
// Lowercase and hyphens only, because Pages CMS derives file and folder names from the
// permalink by lowercasing it and dropping underscores; anything else would leave a
// page's folder named differently from its permalink.
// Keep in sync with the permalink `pattern` in .pages.yml.
export const pageUrlSegmentPattern = /^[a-z0-9-]+$/;

const pagesCollection = defineCollection({
  loader: glob({
    pattern: '**/*.yaml',
    base: './src/content/pages',
    // The id is the file path as-is. The default would give data.yaml and
    // data/index.yaml the same id and silently keep only one of them, hiding the clash
    // from the duplicate-URL check in [...path].astro.
    generateId: ({ entry }) => entry.replace(/\.yaml$/, ''),
  }),
  schema: ({ image }) => {
    const { sectionsSchema } = createSchemas(image);

    return z.object({
      title: z.string(),
      description: z.string().optional(),
      heroImage: image().optional(),
      permalink: z
        .string()
        .regex(
          pageUrlSegmentPattern,
          "Use lowercase letters, numbers and hyphens only, like 'about-us'. For a nested URL, put the file in the matching folder."
        ),
      status: statusSchema,
      zigzag: z.enum(zigzagNames).optional(),
      sections: sectionsSchema.optional(),
    });
  },
});

const peopleCollection = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/people' }),
  schema: ({ image }) => createSchemas(image).personSchema,
});

const partnersCollection = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/partners' }),
  schema: ({ image }) => {
    const { partnerSchema } = createSchemas(image);
    return partnerSchema.extend({
      id: z.string(),
      order: z.number().optional().default(999),
      // Floats a partner to the front of FeaturedPartnersSection, ahead of `order`
      featured: z.boolean().optional().default(false),
      status: statusSchema,
    });
  },
});

const blogCollection = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: ({ image }) =>
    z.object({
      permalink: z.string(),
      title: z.string(),
      excerpt: z.string().optional(),
      authors: z.array(z.string()).optional(), // References to people collection IDs
      externalAuthors: z.string().optional(), // Comma-separated external author names
      status: statusSchema,
      categories: z.array(
        z.enum(blogCategories.categories as [string, ...string[]])
      ),
      publishedDate: z.date(),
      heroImage: image().optional(),
      relatedPosts: z.array(z.string()).max(3).optional(), // Array of blog post permalinks (max 3)
    }),
});

const siteCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.json', base: './src/content/site' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      url: z.url(),
      favicon: z.string().default('/favicon.svg'),
      defaultOgImage: image().optional(),
      defaultLogoLight: image().optional(),
      defaultLogoDark: image().optional(),
      social: z
        .object({
          bluesky: z.string().optional(),
          github: z.string().optional(),
          mastodon: z.string().optional(),
          linkedin: z.string().optional(),
          x: z.string().optional(),
          facebook: z.string().optional(),
          instagram: z.string().optional(),
          youtube: z.string().optional(),
        })
        .optional(),
      footer: z.object({
        description: z.string().optional(),
        bottom: z.string(),
      }),
      archivedBanner: z
        .object({
          message: z.string(),
          color: colorPaletteSchema,
        })
        .optional(),
      cookieConsent: z
        .object({
          message: z.string(),
          googleAnalyticsId: z.string().optional(),
        })
        .optional(),
    }),
});

// Flexible link schema - can be internal page ref or external URL
const flexibleLink = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('internal'),
    label: z.string(),
    pageRef: z.string(), // Reference to pages collection (permalink)
    description: z.string().optional(),
  }),
  z.object({
    type: z.literal('external'),
    label: z.string(),
    externalUrl: z.url(),
    description: z.string().optional(),
  }),
]);

// Navigation item schema - single link or dropdown menu
const navigationItem = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('single'),
    link: flexibleLink,
  }),
  z.object({
    type: z.literal('dropdown'),
    label: z.string(),
    links: z.array(flexibleLink),
  }),
]);

const navigationCollection = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/navigation' }),
  schema: z.object({
    slug: z.string(),
    title: z.string(),
    items: z.array(navigationItem),
  }),
});

const richCategorySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  order: z.number(),
});

const categoriesCollection = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/categories' }),
  schema: z.object({
    id: z.string(),
    name: z.string(),
    categories: z.union([z.array(z.string()), z.array(richCategorySchema)]),
  }),
});

const homepageCollection = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/homepage' }),
  schema: ({ image }) => {
    const { sectionsSchema } = createSchemas(image);

    return z.object({
      title: z.string(),
      backgroundImage: image().optional(),
      stats: z.array(
        z.object({
          label: z.string(),
          value: z.string(),
        })
      ),
      sections: sectionsSchema,
    });
  },
});

const testsCollection = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/tests' }),
  schema: ({ image }) =>
    z.object({
      permalink: z.string(),
      title: z.string(),
      description: z.string().optional(),
      parentTest: z.string().optional(), // For nested tests (e.g., /tests/ndt/ for ndt5)
      // What the entry is (test, core service, analysis system) and whether it still
      // runs. Two axes, each sourced from src/content/categories/test-*.json — the
      // same files the CMS dropdowns are generated from and the detail page's badge
      // reads its labels from. A retired core service is kind: core-service +
      // testStatus: retired, so no compound values are needed.
      kind: z
        .enum(testKinds.categories.map((c) => c.id) as [string, ...string[]])
        .default('test'),
      testStatus: z
        .enum(testStatuses.categories.map((c) => c.id) as [string, ...string[]])
        .optional(),
      status: statusSchema,
      icon: image().optional(), // Icon image for tests index page
      order: z.number().optional().default(999),
      showInIndex: z.boolean().optional().default(true),
    }),
});

const publicationsCollection = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/publications' }),
  schema: z.object({
    // Core metadata
    id: z.string(),
    title: z.string(),
    status: statusSchema,
    description: z.string().optional(),
    authors: z.string().optional(), // Official citation string
    contributors: z.array(z.string()).optional(), // References to people collection IDs

    // Classification
    year: z.number(),
    category: z.enum(
      publicationsCategories.categories as [string, ...string[]]
    ),

    // Link types - ALL OPTIONAL, SUPPORTS MULTIPLE
    internalLinks: z
      .array(
        z.object({
          label: z.string(),
          path: z.string(),
        })
      )
      .optional(),

    externalLinks: z
      .array(
        z.object({
          label: z.string(),
          url: z.url(),
        })
      )
      .optional(),

    videoLinks: z
      .array(
        z.object({
          label: z.string(),
          url: z.url(),
          platform: z
            .enum(['youtube', 'vimeo', 'livestream', 'other'])
            .optional(),
        })
      )
      .optional(),

    // Additional metadata
    publishedDate: z.coerce.date().optional(),
    venue: z.string().optional(),
    tags: z.array(z.string()).optional(),
  }),
});

// ---------------------------------------------------------------------------
// Dataset access point - describes one way to access a dataset
// (e.g. BigQuery table, GCS bucket, download URL)
// ---------------------------------------------------------------------------
const accessPointSchema = z.object({
  label: z.string(), // e.g. "BigQuery", "GCS"
  url: z.string(), // access URL or path
  format: z.string(), // e.g. "BigQuery", "Parquet", "CSV"
  type: z.enum(['query', 'download', 'api', 'viz']).optional(),
  description: z.string().optional(),
});

// ---------------------------------------------------------------------------
// Data collection (dataset catalog, served at /data)
//
// Dublin Core fields with M-Lab constants pre-populated at render time:
//   dc:creator / dc:publisher  → "Measurement Lab"
//   dc:language                → "en"
//   dc:type                    → "Dataset"
//   dc:rights / license        → "CC0 1.0 Universal" (unless hideLicense is set)
//   dc:subject                 → ["Internet measurement", "Network performance",
//                                  "Broadband", "Open data"]
//
// These are intentionally absent from the CMS form to keep entry simple.
// ---------------------------------------------------------------------------
const dataCollection = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/data' }),
  schema: z.object({
    // Identity
    id: z.string(),
    title: z.string(), // dc:title
    status: statusSchema,

    // Description
    description: z.string(), // dc:description (plain text for JSON-LD)

    // Data category — used to group datasets on the catalog page
    // Sourced from src/content/categories/data.json — the same file the landing
    // page groups by and the CMS dropdown is generated from. Optional: an entry with
    // no category falls back to the "uncategorized" group at render time.
    category: z
      .enum(
        datasetCategories.categories.map((c) => c.id) as [string, ...string[]]
      )
      .optional(),

    // Provenance / relation
    testRef: z.string().optional(), // slug of associated M-Lab test
    relatedDatasets: z.array(z.string()).optional(), // slugs of related datasets

    // Temporal coverage
    temporalCoverageStart: z.string().optional(), // ISO date string e.g. "2009-01-01"
    temporalCoverageEnd: z.string().optional(), // ISO date string or "present"

    // Spatial coverage (defaults to "Global" at render time)
    spatialCoverage: z.string().optional().default('Global'),

    // Leaves out the CC0 license, for datasets that have a different one
    hideLicense: z.boolean().optional().default(false),

    // Update cadence
    updateFrequency: z
      .enum(['continuous', 'daily', 'weekly', 'monthly', 'irregular', 'static'])
      .optional(),

    // Access points (BigQuery, GCS, download links, etc.)
    accessPoints: z.array(accessPointSchema).optional(),

    // Size hint (human-readable, e.g. "~500 GB/year")
    dataSize: z.string().optional(),

    // Dataset-specific search terms. Merged with the shared M-Lab base terms by
    // keywordsFor() in @utils/datasetSchema — do not repeat those here.
    keywords: z.array(z.string()).optional(),

    // Additional documentation / external links
    documentationLinks: z
      .array(z.object({ label: z.string(), url: z.string() }))
      .optional(),
  }),
});

// ---------------------------------------------------------------------------
// Knowledge base collection (served at /kb)
//
// Long-form documentation organised as a book: chapters in the left sidebar,
// articles ordered within each chapter, prev/next at the foot of every page.
//
// `chapter` is a free-text name rather than a categories/*.json enum because
// the chapter list is the table of contents — editors reshape it as the
// knowledge base grows, and an article's chapter is the only thing that puts it
// in the sidebar. `chapterOrder` must be repeated identically on every article
// of a chapter; it orders the chapters themselves, and getKbChapters() reads it
// from whichever article it meets first.
//
// `tags` and `difficulty` carry over from the kb.measurementlab.net source.
// Neither affects reading order — both are filters on the /kb landing page.
//
// Tags are a closed vocabulary from src/content/categories/kb.json, the same
// file the CMS dropdown is generated from by `npm run sync:pages-categories`.
// As with blog categories, the stored value is the display name, so a tag that
// is not in that file fails the build rather than quietly creating a
// one-article filter option.
// ---------------------------------------------------------------------------
const kbCollection = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/kb' }),
  schema: z.object({
    permalink: z.string(),
    title: z.string(),
    chapter: z.string(),
    chapterOrder: z.number(),
    order: z.number(),
    status: statusSchema,
    description: z.string().optional(),
    tags: z
      .array(z.enum(kbCategories.categories as [string, ...string[]]))
      .optional(),
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  }),
});

export const collections = {
  people: peopleCollection,
  pages: pagesCollection,
  blog: blogCollection,
  site: siteCollection,
  navigation: navigationCollection,
  partners: partnersCollection,
  categories: categoriesCollection,
  homepage: homepageCollection,
  publications: publicationsCollection,
  tests: testsCollection,
  data: dataCollection,
  kb: kbCollection,
};
