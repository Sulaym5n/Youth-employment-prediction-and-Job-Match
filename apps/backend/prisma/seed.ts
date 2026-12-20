/**
 * Seeds REFERENCE data only (job categories and a starter skills
 * vocabulary). No fake users, companies or vacancies are created.
 * Optionally bootstraps the first administrator from environment variables.
 */
import { PrismaClient, Role, SkillType } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

const CATEGORIES: Array<[string, string]> = [
  ['Agriculture & Fisheries', 'Farming, horticulture, livestock, fishing and agro-processing'],
  ['Construction & Skilled Trades', 'Masonry, carpentry, plumbing, electrical, welding and other trades'],
  ['Hospitality & Tourism', 'Hotels, restaurants, tour guiding and catering'],
  ['Healthcare', 'Nursing, community health, pharmacy and clinical support'],
  ['Education & Training', 'Teaching, early childhood, vocational instruction and tutoring'],
  ['ICT & Software', 'Software development, IT support, networking and data'],
  ['Finance & Accounting', 'Banking, accounting, microfinance and bookkeeping'],
  ['Sales & Retail', 'Shop assistants, sales representatives and merchandising'],
  ['Administration & Office', 'Secretarial, reception, records and office management'],
  ['Transport & Logistics', 'Driving, delivery, warehousing and port operations'],
  ['Manufacturing & Production', 'Factory work, food processing and quality control'],
  ['Security Services', 'Security guards and facility protection'],
  ['Domestic & Cleaning Services', 'Housekeeping, cleaning and caregiving'],
  ['Beauty, Fashion & Tailoring', 'Tailoring, hairdressing, cosmetics and textile work'],
  ['NGO & Development', 'Programme officers, community mobilisation and M&E'],
  ['Media & Communications', 'Journalism, marketing, design and public relations'],
  ['Engineering & Energy', 'Civil, mechanical, electrical engineering and solar energy'],
  ['Customer Service', 'Call centres, front desk and client support'],
  ['Government & Public Service', 'Civil service and public administration'],
  ['General Labour', 'General work with on-the-job training; no formal qualification needed'],
];

const SKILLS: Array<[string, SkillType]> = [
  ['Customer service', SkillType.NON_TECHNICAL],
  ['Communication', SkillType.NON_TECHNICAL],
  ['Teamwork', SkillType.NON_TECHNICAL],
  ['Leadership', SkillType.NON_TECHNICAL],
  ['Problem solving', SkillType.NON_TECHNICAL],
  ['Time management', SkillType.NON_TECHNICAL],
  ['Sales', SkillType.NON_TECHNICAL],
  ['Cash handling', SkillType.NON_TECHNICAL],
  ['Microsoft Excel', SkillType.TECHNICAL],
  ['Microsoft Word', SkillType.TECHNICAL],
  ['Bookkeeping', SkillType.TECHNICAL],
  ['Accounting', SkillType.TECHNICAL],
  ['Data entry', SkillType.TECHNICAL],
  ['JavaScript', SkillType.TECHNICAL],
  ['Python', SkillType.TECHNICAL],
  ['SQL', SkillType.TECHNICAL],
  ['Networking', SkillType.TECHNICAL],
  ['Computer repair', SkillType.TECHNICAL],
  ['Graphic design', SkillType.TECHNICAL],
  ['Social media marketing', SkillType.TECHNICAL],
  ['Electrical installation', SkillType.VOCATIONAL],
  ['Solar PV installation', SkillType.VOCATIONAL],
  ['Plumbing', SkillType.VOCATIONAL],
  ['Masonry', SkillType.VOCATIONAL],
  ['Carpentry', SkillType.VOCATIONAL],
  ['Welding', SkillType.VOCATIONAL],
  ['Auto mechanics', SkillType.VOCATIONAL],
  ['Tailoring', SkillType.VOCATIONAL],
  ['Hairdressing', SkillType.VOCATIONAL],
  ['Cooking', SkillType.VOCATIONAL],
  ['Food safety', SkillType.VOCATIONAL],
  ['Driving', SkillType.VOCATIONAL],
  ['Horticulture', SkillType.VOCATIONAL],
  ['Livestock management', SkillType.VOCATIONAL],
  ['Fishing', SkillType.VOCATIONAL],
  ['First aid', SkillType.VOCATIONAL],
  ['Nursing care', SkillType.TECHNICAL],
  ['Teaching', SkillType.NON_TECHNICAL],
  ['Housekeeping', SkillType.VOCATIONAL],
  ['Security', SkillType.VOCATIONAL],
  ['English', SkillType.LANGUAGE],
  ['French', SkillType.LANGUAGE],
  ['Arabic', SkillType.LANGUAGE],
  ['Mandinka', SkillType.LANGUAGE],
  ['Wolof', SkillType.LANGUAGE],
  ['Fula', SkillType.LANGUAGE],
  ['Jola', SkillType.LANGUAGE],
  ['Serahule', SkillType.LANGUAGE],
];

function slugify(v: string) {
  return v.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function main() {
  for (const [name, description] of CATEGORIES) {
    await prisma.jobCategory.upsert({ where: { slug: slugify(name) }, create: { name, slug: slugify(name), description }, update: {} });
  }
  for (const [name, type] of SKILLS) {
    const normalizedName = name.toLowerCase();
    await prisma.skill.upsert({ where: { normalizedName }, create: { name, normalizedName, type }, update: {} });
  }
  console.log(`Seeded ${CATEGORIES.length} categories and ${SKILLS.length} skills`);

  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (email && password) {
    if (!/^(?=.*[A-Za-z])(?=.*\d).{12,128}$/.test(password)) {
      throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters with letters and numbers');
    }
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      console.log(`Bootstrap admin ${email} already exists; not modified`);
    } else {
      await prisma.user.create({
        data: { email, passwordHash: await hash(password, 12), role: Role.ADMIN, firstName: 'Platform', lastName: 'Administrator', emailVerifiedAt: new Date() },
      });
      console.log(`Created bootstrap admin ${email}`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
