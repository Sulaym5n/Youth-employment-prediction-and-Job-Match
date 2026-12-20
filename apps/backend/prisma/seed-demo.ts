/**
 * DEMO / TEST data — never run against production.
 *
 *   npm run db:seed:demo            (from the repo root)
 *
 * Creates 10 fictional Gambian employers (approved companies), 20 published
 * vacancies each (200 total) and one complete job-seeker profile, so the
 * matching model can be exercised end to end. All demo accounts use the
 * reserved `@demo.test` domain and are deleted and recreated on every run.
 *
 * Password for every demo account: DEMO_PASSWORD env var, or "DemoPass2026".
 * Requires `npm run db:seed` first (categories + base skills).
 */
import {
  CompanySize,
  CredentialType,
  EducationLevel as E,
  EmploymentType as ET,
  Gender,
  JobType as JT,
  PrismaClient,
  Region,
  Role,
  SalaryPeriod,
  SkillImportance,
  SkillProficiency,
  SkillType,
  VacancyStatus,
} from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();
const DEMO_DOMAIN = '@demo.test';
const PASSWORD = process.env.DEMO_PASSWORD ?? 'DemoPass2026';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Refusing to seed demo data with NODE_ENV=production');
}

// Skills not in the base vocabulary get created with these types (default TECHNICAL).
const EXTRA_SKILL_TYPES: Record<string, SkillType> = {
  'Front desk operations': SkillType.NON_TECHNICAL,
  Bartending: SkillType.VOCATIONAL,
  'Tour guiding': SkillType.NON_TECHNICAL,
  Baking: SkillType.VOCATIONAL,
  Laundry: SkillType.VOCATIONAL,
  Lifeguarding: SkillType.VOCATIONAL,
  Gardening: SkillType.VOCATIONAL,
  Negotiation: SkillType.NON_TECHNICAL,
  'Report writing': SkillType.NON_TECHNICAL,
  'Community mobilisation': SkillType.NON_TECHNICAL,
  'Monitoring and evaluation': SkillType.TECHNICAL,
  'Project management': SkillType.NON_TECHNICAL,
  'Patient care': SkillType.TECHNICAL,
  Midwifery: SkillType.TECHNICAL,
  'Pharmacy dispensing': SkillType.TECHNICAL,
  'Laboratory testing': SkillType.TECHNICAL,
  'Forklift operation': SkillType.VOCATIONAL,
  'Heavy vehicle driving': SkillType.VOCATIONAL,
  'Inventory management': SkillType.TECHNICAL,
  'Mobile money': SkillType.TECHNICAL,
  'Loan appraisal': SkillType.TECHNICAL,
  'Tiling': SkillType.VOCATIONAL,
  'Painting and decorating': SkillType.VOCATIONAL,
  'Steel fixing': SkillType.VOCATIONAL,
  'AutoCAD': SkillType.TECHNICAL,
  'Quantity surveying': SkillType.TECHNICAL,
  'Irrigation': SkillType.VOCATIONAL,
  'Poultry farming': SkillType.VOCATIONAL,
  'Food processing': SkillType.VOCATIONAL,
  'Tractor operation': SkillType.VOCATIONAL,
  'Customs clearance': SkillType.TECHNICAL,
};

type Role_ = [
  title: string,
  category: string,
  jobType: JT,
  employmentType: ET,
  education: E | null,
  minExp: number,
  salaryMin: number,
  salaryMax: number,
  required: string[],
  preferred: string[],
  blurb: string,
];

interface DemoEmployer {
  first: string;
  last: string;
  email: string;
  phone: string;
  company: string;
  industry: string;
  size: CompanySize;
  region: Region;
  address: string;
  description: string;
  roles: Role_[];
}

const C = {
  agri: 'Agriculture & Fisheries',
  trades: 'Construction & Skilled Trades',
  hosp: 'Hospitality & Tourism',
  health: 'Healthcare',
  edu: 'Education & Training',
  ict: 'ICT & Software',
  fin: 'Finance & Accounting',
  sales: 'Sales & Retail',
  admin: 'Administration & Office',
  transport: 'Transport & Logistics',
  manuf: 'Manufacturing & Production',
  security: 'Security Services',
  domestic: 'Domestic & Cleaning Services',
  ngo: 'NGO & Development',
  media: 'Media & Communications',
  eng: 'Engineering & Energy',
  cs: 'Customer Service',
  labour: 'General Labour',
};

const EMPLOYERS: DemoEmployer[] = [
  {
    first: 'Fatou', last: 'Sowe', email: 'hr.kombocoast', phone: '+220 7701001',
    company: 'Kombo Coast Resort & Spa', industry: 'Hospitality & Tourism', size: CompanySize.LARGE,
    region: Region.KANIFING, address: 'Bertil Harding Highway, Kololi',
    description: 'A 180-room beachfront resort in the Senegambia tourism strip employing over 250 Gambians year-round.',
    roles: [
      ['Front Desk Receptionist', C.hosp, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 6000, 8500, ['Customer service', 'English', 'Front desk operations'], ['French', 'Microsoft Excel'], 'Welcome guests, manage check-in/check-out and handle reservations.'],
      ['Housekeeping Attendant', C.domestic, JT.ENTRY_LEVEL, ET.FULL_TIME, null, 0, 4000, 5000, ['Housekeeping'], ['Teamwork', 'Laundry'], 'Clean and prepare guest rooms to resort standards. Training provided.'],
      ['Commis Chef', C.hosp, JT.VOCATIONAL, ET.FULL_TIME, E.VOCATIONAL, 1, 6500, 9000, ['Cooking', 'Food safety'], ['Baking', 'Teamwork'], 'Prepare dishes in the main kitchen under the sous chef.'],
      ['Head Chef', C.hosp, JT.VOCATIONAL, ET.FULL_TIME, E.DIPLOMA, 6, 25000, 35000, ['Cooking', 'Food safety', 'Leadership'], ['Inventory management', 'Time management'], 'Lead a kitchen team of 15 and design Gambian and international menus.'],
      ['Waiter / Waitress', C.hosp, JT.ENTRY_LEVEL, ET.FULL_TIME, E.PRIMARY, 0, 4000, 5500, ['Customer service', 'Communication'], ['English', 'French', 'Cash handling'], 'Serve guests in the restaurant and beach bar.'],
      ['Bartender', C.hosp, JT.VOCATIONAL, ET.FULL_TIME, E.LOWER_SECONDARY, 1, 5000, 7000, ['Bartending', 'Customer service'], ['Cash handling', 'English'], 'Prepare drinks and cocktails at the pool bar.'],
      ['Tour Guide', C.hosp, JT.NON_TECHNICAL, ET.CONTRACT, E.UPPER_SECONDARY, 1, 5000, 9000, ['Tour guiding', 'English', 'Communication'], ['French', 'Mandinka', 'Wolof'], 'Lead excursions to Kachikally, Abuko and Kunta Kinteh Island.'],
      ['Lifeguard', C.hosp, JT.VOCATIONAL, ET.FULL_TIME, null, 0, 4500, 6000, ['Lifeguarding', 'First aid'], ['English'], 'Supervise the pool and beach area; first aid certificate required.'],
      ['Spa Therapist', C.hosp, JT.VOCATIONAL, ET.FULL_TIME, E.VOCATIONAL, 1, 6000, 8500, ['Customer service'], ['Hairdressing', 'English'], 'Provide massages and beauty treatments in the resort spa.'],
      ['Maintenance Electrician', C.trades, JT.SKILLED_TRADE, ET.FULL_TIME, E.VOCATIONAL, 2, 8000, 11000, ['Electrical installation'], ['Solar PV installation', 'Plumbing'], 'Maintain electrical systems, generators and air conditioning.'],
      ['Plumber', C.trades, JT.SKILLED_TRADE, ET.FULL_TIME, E.VOCATIONAL, 2, 7000, 10000, ['Plumbing'], ['Problem solving'], 'Repair and maintain water systems across the property.'],
      ['Gardener', C.labour, JT.GENERAL, ET.FULL_TIME, null, 0, 3500, 4500, ['Gardening'], ['Horticulture'], 'Maintain lawns, flower beds and palm trees.'],
      ['Laundry Attendant', C.domestic, JT.ENTRY_LEVEL, ET.FULL_TIME, null, 0, 3500, 4500, ['Laundry'], ['Teamwork'], 'Wash, iron and fold guest and staff linen.'],
      ['Night Security Guard', C.security, JT.GENERAL, ET.FULL_TIME, E.PRIMARY, 1, 4000, 5500, ['Security'], ['First aid', 'Communication'], 'Patrol the resort at night and control access.'],
      ['Reservations Agent', C.cs, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 6000, 8000, ['Customer service', 'Microsoft Excel', 'English'], ['French', 'Data entry'], 'Handle phone and email bookings from tour operators.'],
      ['Restaurant Supervisor', C.hosp, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 3, 10000, 14000, ['Leadership', 'Customer service'], ['Cash handling', 'Time management'], 'Supervise floor staff and ensure excellent guest service.'],
      ['Accounts Assistant', C.fin, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 1, 8000, 11000, ['Bookkeeping', 'Microsoft Excel'], ['Accounting'], 'Process invoices, reconcile accounts and support month-end close.'],
      ['Social Media Coordinator', C.media, JT.TECHNICAL, ET.PART_TIME, E.UPPER_SECONDARY, 1, 5000, 7000, ['Social media marketing'], ['Graphic design', 'English'], 'Run the resort Instagram and Facebook pages.'],
      ['Kitchen Steward', C.hosp, JT.ENTRY_LEVEL, ET.DAILY_WAGE, null, 0, 200, 300, ['Teamwork'], ['Food safety'], 'Wash dishes and keep the kitchen clean. Paid daily.'],
      ['Hospitality Apprentice', C.hosp, JT.ENTRY_LEVEL, ET.APPRENTICESHIP, E.LOWER_SECONDARY, 0, 2500, 3500, ['Communication'], ['English', 'Customer service'], 'Six-month rotation through front office, kitchen and housekeeping.'],
    ],
  },
  {
    first: 'Ousman', last: 'Jallow', email: 'careers.smilingcoast', phone: '+220 7701002',
    company: 'Smiling Coast Digital', industry: 'ICT & Software', size: CompanySize.MEDIUM,
    region: Region.KANIFING, address: 'Kairaba Avenue, Serrekunda',
    description: 'A Gambian software house building web, mobile and payment solutions for businesses across West Africa.',
    roles: [
      ['Junior Frontend Developer', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 0, 10000, 15000, ['JavaScript'], ['React', 'Graphic design'], 'Build responsive web interfaces for client projects.'],
      ['Backend Developer (Node.js)', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 2, 20000, 30000, ['JavaScript', 'Node.js', 'SQL'], ['Python'], 'Design APIs and databases for our payments platform.'],
      ['Python Developer', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 2, 20000, 30000, ['Python', 'SQL'], ['Problem solving'], 'Build data pipelines and backend services.'],
      ['Mobile App Developer', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 18000, 28000, ['JavaScript', 'React'], ['Node.js'], 'Develop Android and iOS apps for local banks and retailers.'],
      ['Senior Software Engineer', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 5, 35000, 50000, ['JavaScript', 'SQL', 'Leadership'], ['Python', 'Project management'], 'Lead a team of developers and own system architecture.'],
      ['IT Support Technician', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 1, 8000, 12000, ['Computer repair', 'Networking'], ['Customer service', 'Problem solving'], 'Support staff and clients with hardware, software and network issues.'],
      ['Network Administrator', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 3, 15000, 22000, ['Networking'], ['Problem solving', 'Computer repair'], 'Manage LAN/WAN, firewalls and fibre links.'],
      ['Database Administrator', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 20000, 28000, ['SQL'], ['Python', 'Networking'], 'Maintain PostgreSQL databases, backups and performance.'],
      ['Data Analyst', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 1, 15000, 22000, ['SQL', 'Microsoft Excel'], ['Python', 'Report writing'], 'Turn transaction data into dashboards and insights.'],
      ['QA / Software Tester', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 1, 10000, 15000, ['Problem solving'], ['JavaScript', 'SQL'], 'Test web and mobile releases and report defects.'],
      ['UI/UX Designer', C.media, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 14000, 20000, ['Graphic design'], ['JavaScript', 'Communication'], 'Design user-friendly screens for our products.'],
      ['Graphic Designer', C.media, JT.TECHNICAL, ET.CONTRACT, E.UPPER_SECONDARY, 1, 8000, 12000, ['Graphic design'], ['Social media marketing'], 'Create marketing materials and brand assets.'],
      ['Digital Marketing Officer', C.media, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 1, 10000, 14000, ['Social media marketing', 'Communication'], ['Graphic design', 'Report writing'], 'Plan and run online campaigns for our products.'],
      ['Customer Support Agent', C.cs, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 0, 6000, 8000, ['Customer service', 'English'], ['Wolof', 'Mandinka', 'Computer repair'], 'Help users of our payment app by phone and chat.'],
      ['Data Entry Clerk', C.admin, JT.ENTRY_LEVEL, ET.TEMPORARY, E.UPPER_SECONDARY, 0, 5000, 6500, ['Data entry', 'Microsoft Excel'], ['Microsoft Word'], 'Digitise paper records for a three-month client project.'],
      ['Software Development Intern', C.ict, JT.ENTRY_LEVEL, ET.INTERNSHIP, E.UPPER_SECONDARY, 0, 3000, 4000, ['JavaScript'], ['Python', 'SQL'], 'Learn professional software development on real projects.'],
      ['IT Project Manager', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 4, 25000, 35000, ['Project management', 'Leadership', 'Communication'], ['Report writing'], 'Deliver client projects on time and on budget.'],
      ['Sales Executive (Software)', C.sales, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 10000, 16000, ['Sales', 'Negotiation', 'Communication'], ['Microsoft Excel'], 'Sell our software products to SMEs and institutions.'],
      ['Office Administrator', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 8000, 11000, ['Microsoft Word', 'Microsoft Excel', 'Time management'], ['Bookkeeping'], 'Run office operations, procurement and HR records.'],
      ['Cybersecurity Analyst', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 25000, 35000, ['Networking'], ['Python', 'Problem solving'], 'Monitor and protect our systems and client data.'],
    ],
  },
  {
    first: 'Momodou', last: 'Darboe', email: 'jobs.rivergambiaagro', phone: '+220 7701003',
    company: 'River Gambia Agro Ltd', industry: 'Agriculture & Agro-processing', size: CompanySize.MEDIUM,
    region: Region.BRIKAMA, address: 'Brikama–Kalagi Road, Brikama',
    description: 'Horticulture farms, a poultry unit and a cashew and mango processing plant serving local and export markets.',
    roles: [
      ['Farm Supervisor', C.agri, JT.VOCATIONAL, ET.FULL_TIME, E.DIPLOMA, 3, 9000, 13000, ['Horticulture', 'Leadership'], ['Irrigation', 'Report writing'], 'Supervise 30 farm workers across our vegetable fields.'],
      ['Farm Worker', C.agri, JT.GENERAL, ET.DAILY_WAGE, null, 0, 150, 250, ['Horticulture'], ['Teamwork'], 'Planting, weeding and harvesting. No qualification required.'],
      ['Irrigation Technician', C.agri, JT.VOCATIONAL, ET.FULL_TIME, E.VOCATIONAL, 2, 7000, 10000, ['Irrigation', 'Plumbing'], ['Solar PV installation'], 'Install and maintain drip and solar-pumped irrigation.'],
      ['Poultry Attendant', C.agri, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 0, 3500, 5000, ['Poultry farming'], ['Livestock management'], 'Feed and care for layers and broilers.'],
      ['Livestock Officer', C.agri, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 9000, 13000, ['Livestock management'], ['Report writing', 'Poultry farming'], 'Manage animal health and production records.'],
      ['Agronomist', C.agri, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 18000, 25000, ['Horticulture', 'Report writing'], ['Irrigation', 'Microsoft Excel'], 'Plan crop rotations, soil fertility and pest control.'],
      ['Tractor Operator', C.agri, JT.VOCATIONAL, ET.TEMPORARY, null, 1, 5000, 7000, ['Tractor operation', 'Driving'], ['Auto mechanics'], 'Plough and transport during the rainy season.'],
      ['Factory Machine Operator', C.manuf, JT.VOCATIONAL, ET.FULL_TIME, E.LOWER_SECONDARY, 1, 5000, 7000, ['Food processing'], ['Teamwork', 'Food safety'], 'Run cashew shelling and mango drying machines.'],
      ['Quality Control Officer', C.manuf, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 10000, 14000, ['Food safety', 'Report writing'], ['Laboratory testing'], 'Inspect products to meet export standards.'],
      ['Packing Assistant', C.manuf, JT.ENTRY_LEVEL, ET.TEMPORARY, null, 0, 3500, 4500, ['Teamwork'], ['Food safety'], 'Sort, pack and label produce for shipment.'],
      ['Warehouse Storekeeper', C.transport, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 6000, 8000, ['Inventory management'], ['Microsoft Excel', 'Data entry'], 'Track stock of seeds, feed and finished goods.'],
      ['Delivery Driver', C.transport, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 2, 5500, 7500, ['Driving'], ['Auto mechanics'], 'Deliver produce to Serrekunda market and hotels.'],
      ['Farm Accountant', C.fin, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 10000, 14000, ['Accounting', 'Microsoft Excel'], ['Bookkeeping'], 'Manage payroll, payables and cost tracking.'],
      ['Agricultural Extension Worker', C.agri, JT.NON_TECHNICAL, ET.CONTRACT, E.DIPLOMA, 1, 8000, 11000, ['Horticulture', 'Community mobilisation'], ['Mandinka', 'Fula'], 'Train outgrower farmers in good practices.'],
      ['Fish Pond Attendant', C.agri, JT.VOCATIONAL, ET.FULL_TIME, null, 0, 4000, 5000, ['Fishing'], ['Livestock management'], 'Feed and monitor tilapia ponds.'],
      ['Mechanic (Farm Equipment)', C.trades, JT.SKILLED_TRADE, ET.FULL_TIME, E.VOCATIONAL, 2, 7000, 10000, ['Auto mechanics'], ['Welding'], 'Service tractors, pumps and processing machinery.'],
      ['Welder / Fabricator', C.trades, JT.SKILLED_TRADE, ET.CONTRACT, E.VOCATIONAL, 2, 6500, 9500, ['Welding'], ['Carpentry'], 'Fabricate drying racks and repair equipment.'],
      ['Sales Representative (Produce)', C.sales, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 6000, 9000, ['Sales', 'Negotiation'], ['Wolof', 'Driving'], 'Sell produce to supermarkets and hotels.'],
      ['Night Watchman', C.security, JT.GENERAL, ET.FULL_TIME, null, 0, 3500, 4500, ['Security'], [], 'Guard the farm and factory at night.'],
      ['Agriculture Apprentice', C.agri, JT.ENTRY_LEVEL, ET.APPRENTICESHIP, null, 0, 2000, 3000, ['Teamwork'], ['Horticulture'], 'Learn modern farming on the job; housing provided.'],
    ],
  },
  {
    first: 'Isatou', last: 'Ceesay', email: 'recruitment.saheltrust', phone: '+220 7701004',
    company: 'Sahel Trust Microfinance', industry: 'Finance & Microfinance', size: CompanySize.MEDIUM,
    region: Region.BANJUL, address: 'Liberation Avenue, Banjul',
    description: 'A licensed microfinance institution serving market traders, farmers and women’s groups through 9 branches nationwide.',
    roles: [
      ['Loan Officer', C.fin, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 1, 9000, 13000, ['Loan appraisal', 'Communication'], ['Mandinka', 'Wolof', 'Driving'], 'Appraise and monitor loans for small businesses.'],
      ['Senior Loan Officer (Basse Branch)', C.fin, JT.NON_TECHNICAL, ET.FULL_TIME, E.BACHELORS, 4, 16000, 22000, ['Loan appraisal', 'Leadership'], ['Fula', 'Serahule'], 'Lead the credit team in our URR branch.'],
      ['Bank Teller', C.fin, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 0, 7000, 9000, ['Cash handling', 'Customer service'], ['Mobile money'], 'Handle deposits, withdrawals and transfers.'],
      ['Accountant', C.fin, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 18000, 25000, ['Accounting', 'Microsoft Excel'], ['Report writing'], 'Prepare financial statements and regulatory returns.'],
      ['Accounts Clerk', C.fin, JT.TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 6500, 8500, ['Bookkeeping', 'Data entry'], ['Microsoft Excel'], 'Record transactions and reconcile branch cash.'],
      ['Internal Auditor', C.fin, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 18000, 25000, ['Accounting', 'Report writing'], ['Microsoft Excel'], 'Audit branch operations and controls.'],
      ['Mobile Money Agent Supervisor', C.fin, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 2, 8000, 10000, ['Mobile money', 'Leadership'], ['Driving'], 'Recruit and supervise mobile money agents.'],
      ['Customer Service Officer', C.cs, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 7000, 9000, ['Customer service', 'Communication'], ['Wolof', 'Mandinka'], 'Open accounts and resolve customer complaints.'],
      ['Credit Analyst', C.fin, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 2, 15000, 20000, ['Loan appraisal', 'Microsoft Excel'], ['Report writing'], 'Analyse loan portfolio risk.'],
      ['Branch Manager (Farafenni)', C.fin, JT.NON_TECHNICAL, ET.FULL_TIME, E.BACHELORS, 5, 22000, 30000, ['Leadership', 'Loan appraisal'], ['Wolof'], 'Run the Farafenni branch and meet growth targets.'],
      ['Compliance Officer', C.fin, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 18000, 24000, ['Report writing'], ['Accounting'], 'Ensure compliance with Central Bank and AML rules.'],
      ['IT Officer', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 12000, 16000, ['Networking', 'Computer repair'], ['SQL'], 'Support the core banking system and branch networks.'],
      ['Receptionist', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 0, 5000, 6500, ['Customer service', 'Microsoft Word'], ['English'], 'Greet visitors and manage head office calls.'],
      ['Field Collections Officer', C.fin, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 6500, 8500, ['Negotiation', 'Driving'], ['Mandinka', 'Fula'], 'Follow up on overdue loans with clients.'],
      ['Financial Literacy Trainer', C.edu, JT.NON_TECHNICAL, ET.CONTRACT, E.DIPLOMA, 2, 9000, 12000, ['Teaching', 'Communication'], ['Mandinka', 'Wolof', 'Fula'], 'Train women’s groups in savings and budgeting.'],
      ['HR Assistant', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 1, 8000, 10000, ['Microsoft Excel', 'Communication'], ['Report writing'], 'Handle recruitment logistics and staff files.'],
      ['Driver', C.transport, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 3, 5000, 7000, ['Driving'], ['Auto mechanics'], 'Drive staff and cash-in-transit vehicle.'],
      ['Security Guard', C.security, JT.GENERAL, ET.FULL_TIME, E.PRIMARY, 1, 4000, 5500, ['Security'], ['First aid'], 'Protect the branch premises.'],
      ['Office Cleaner', C.domestic, JT.GENERAL, ET.PART_TIME, null, 0, 2500, 3500, ['Housekeeping'], [], 'Clean head office each morning.'],
      ['Graduate Trainee (Finance)', C.fin, JT.ENTRY_LEVEL, ET.INTERNSHIP, E.BACHELORS, 0, 7000, 8000, ['Microsoft Excel'], ['Accounting', 'Communication'], 'One-year rotation through credit, finance and operations.'],
    ],
  },
  {
    first: 'Mariama', last: 'Touray', email: 'hr.serrekundaclinic', phone: '+220 7701005',
    company: 'Serrekunda Family Clinic', industry: 'Healthcare', size: CompanySize.MEDIUM,
    region: Region.KANIFING, address: 'Sayerr Jobe Avenue, Serrekunda',
    description: 'A private 40-bed clinic with maternity, outpatient, laboratory and pharmacy services.',
    roles: [
      ['Registered Nurse', C.health, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 12000, 16000, ['Nursing care', 'Patient care'], ['First aid'], 'Provide ward and outpatient nursing care.'],
      ['Enrolled Nurse', C.health, JT.TECHNICAL, ET.FULL_TIME, E.VOCATIONAL, 1, 8000, 11000, ['Nursing care', 'Patient care'], ['Communication'], 'Assist registered nurses with patient care.'],
      ['Midwife', C.health, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 13000, 17000, ['Midwifery', 'Patient care'], ['Mandinka', 'Wolof'], 'Provide antenatal, delivery and postnatal care.'],
      ['Medical Officer', C.health, JT.TECHNICAL, ET.FULL_TIME, E.MASTERS, 2, 40000, 55000, ['Patient care'], ['Leadership'], 'Diagnose and treat patients; MBChB required.'],
      ['Pharmacist', C.health, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 2, 25000, 32000, ['Pharmacy dispensing'], ['Inventory management'], 'Run the clinic pharmacy.'],
      ['Pharmacy Technician', C.health, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 1, 9000, 12000, ['Pharmacy dispensing'], ['Cash handling', 'Inventory management'], 'Dispense medicines and manage stock.'],
      ['Laboratory Technician', C.health, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 11000, 15000, ['Laboratory testing'], ['Report writing'], 'Run blood, malaria and other diagnostic tests.'],
      ['Community Health Worker', C.health, JT.NON_TECHNICAL, ET.CONTRACT, E.LOWER_SECONDARY, 0, 5000, 7000, ['Community mobilisation', 'Communication'], ['Mandinka', 'Wolof', 'Fula'], 'Conduct home visits and health education.'],
      ['Nursing Assistant', C.health, JT.ENTRY_LEVEL, ET.FULL_TIME, E.LOWER_SECONDARY, 0, 5000, 6500, ['Patient care'], ['First aid'], 'Help patients with daily care on the wards.'],
      ['Medical Records Clerk', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 0, 5500, 7000, ['Data entry', 'Microsoft Excel'], ['Microsoft Word'], 'Maintain patient files and the electronic register.'],
      ['Clinic Receptionist', C.cs, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 0, 5500, 7000, ['Customer service', 'Communication'], ['Wolof', 'Mandinka', 'Cash handling'], 'Register patients and manage appointments.'],
      ['Cashier', C.fin, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 6000, 7500, ['Cash handling'], ['Mobile money', 'Customer service'], 'Collect payments and issue receipts.'],
      ['Clinic Cleaner', C.domestic, JT.GENERAL, ET.FULL_TIME, null, 0, 3500, 4500, ['Housekeeping'], ['Teamwork'], 'Keep wards and theatres clean and hygienic.'],
      ['Ambulance Driver', C.transport, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 3, 6000, 8000, ['Driving', 'First aid'], [], 'Transport patients safely, day and night shifts.'],
      ['Clinic Administrator', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 15000, 20000, ['Leadership', 'Microsoft Excel'], ['Accounting', 'Report writing'], 'Manage clinic operations, staff rotas and budgets.'],
      ['Cook (Patients’ Kitchen)', C.hosp, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 1, 4500, 6000, ['Cooking', 'Food safety'], [], 'Prepare nutritious meals for in-patients.'],
      ['Health Educator', C.health, JT.NON_TECHNICAL, ET.PART_TIME, E.DIPLOMA, 1, 6000, 8000, ['Teaching', 'Communication'], ['Mandinka', 'Wolof'], 'Run maternal and child health sessions.'],
      ['Security Officer', C.security, JT.GENERAL, ET.FULL_TIME, E.PRIMARY, 1, 4000, 5500, ['Security'], ['First aid'], 'Control visitor access to the clinic.'],
      ['Nursing Intern', C.health, JT.ENTRY_LEVEL, ET.INTERNSHIP, E.DIPLOMA, 0, 4000, 5000, ['Nursing care'], ['Patient care'], 'Supervised clinical placement for nursing graduates.'],
      ['Biomedical Equipment Technician', C.eng, JT.TECHNICAL, ET.CONTRACT, E.DIPLOMA, 2, 10000, 14000, ['Electrical installation', 'Problem solving'], ['Computer repair'], 'Maintain medical equipment and generators.'],
    ],
  },
  {
    first: 'Lamin', last: 'Sanneh', email: 'jobs.sunshinesolar', phone: '+220 7701006',
    company: 'Sunshine Solar Gambia', industry: 'Renewable Energy', size: CompanySize.SMALL,
    region: Region.BRIKAMA, address: 'Brusubi Phase 2, Brusubi',
    description: 'Designs and installs solar home systems, solar water pumps and mini-grids for homes, farms and health posts.',
    roles: [
      ['Solar PV Installer', C.eng, JT.SKILLED_TRADE, ET.FULL_TIME, E.VOCATIONAL, 1, 7000, 10000, ['Solar PV installation', 'Electrical installation'], ['Driving'], 'Install rooftop and ground-mounted solar systems.'],
      ['Senior Solar Technician', C.eng, JT.SKILLED_TRADE, ET.FULL_TIME, E.DIPLOMA, 4, 13000, 18000, ['Solar PV installation', 'Leadership'], ['Problem solving'], 'Lead installation crews across the country.'],
      ['Electrical Engineer', C.eng, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 22000, 30000, ['Electrical installation', 'AutoCAD'], ['Project management'], 'Design solar mini-grids and pumping systems.'],
      ['Electrician', C.trades, JT.SKILLED_TRADE, ET.FULL_TIME, E.VOCATIONAL, 2, 7000, 10000, ['Electrical installation'], ['Solar PV installation'], 'Wire homes and businesses for solar systems.'],
      ['Solar Sales Agent (Basse)', C.sales, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 5000, 9000, ['Sales', 'Communication'], ['Fula', 'Serahule', 'Mandinka'], 'Sell solar home kits in the Upper River Region; commission paid.'],
      ['Solar Sales Agent (Kerewan)', C.sales, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 5000, 9000, ['Sales', 'Communication'], ['Wolof', 'Mandinka'], 'Sell solar home kits in the North Bank Region; commission paid.'],
      ['Installation Helper', C.labour, JT.GENERAL, ET.DAILY_WAGE, null, 0, 200, 300, ['Teamwork'], ['Electrical installation'], 'Carry panels and assist installers; training given.'],
      ['Warehouse Assistant', C.transport, JT.ENTRY_LEVEL, ET.FULL_TIME, E.LOWER_SECONDARY, 0, 4500, 6000, ['Inventory management'], ['Forklift operation'], 'Receive, store and dispatch equipment.'],
      ['Customer Care Officer', C.cs, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 6000, 8000, ['Customer service', 'Communication'], ['Mobile money'], 'Handle after-sales calls and pay-as-you-go payments.'],
      ['Project Coordinator', C.eng, JT.NON_TECHNICAL, ET.CONTRACT, E.BACHELORS, 3, 18000, 24000, ['Project management', 'Report writing'], ['Microsoft Excel'], 'Coordinate a donor-funded health-post solarisation project.'],
      ['Driver', C.transport, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 2, 5500, 7000, ['Driving'], ['Auto mechanics'], 'Transport crews and equipment upcountry.'],
      ['Welder (Mounting Structures)', C.trades, JT.SKILLED_TRADE, ET.CONTRACT, E.VOCATIONAL, 2, 6500, 9000, ['Welding'], [], 'Fabricate steel panel mounting frames.'],
      ['Borehole Pump Technician', C.eng, JT.SKILLED_TRADE, ET.FULL_TIME, E.VOCATIONAL, 2, 8000, 11000, ['Plumbing', 'Electrical installation'], ['Irrigation'], 'Install and repair solar water pumps.'],
      ['Accounts Officer', C.fin, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 9000, 12000, ['Bookkeeping', 'Microsoft Excel'], ['Accounting'], 'Manage invoicing and supplier payments.'],
      ['Marketing Assistant', C.media, JT.NON_TECHNICAL, ET.PART_TIME, E.UPPER_SECONDARY, 0, 4000, 5500, ['Social media marketing'], ['Graphic design'], 'Promote solar products online and at events.'],
      ['Solar Apprentice', C.eng, JT.ENTRY_LEVEL, ET.APPRENTICESHIP, E.LOWER_SECONDARY, 0, 2500, 3500, ['Teamwork'], ['Electrical installation'], 'One-year apprenticeship leading to a solar installer certificate.'],
      ['Monitoring Data Officer', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 1, 9000, 12000, ['Microsoft Excel', 'Data entry'], ['SQL'], 'Track system performance through remote monitoring.'],
      ['Office Receptionist', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 0, 4500, 6000, ['Customer service'], ['Microsoft Word'], 'Front office and phone handling.'],
      ['Health & Safety Officer', C.eng, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 10000, 14000, ['First aid', 'Report writing'], ['Leadership'], 'Enforce safe working at height and electrical safety.'],
      ['Security Guard', C.security, JT.GENERAL, ET.FULL_TIME, null, 0, 3500, 4500, ['Security'], [], 'Guard the warehouse and stock yard.'],
    ],
  },
  {
    first: 'Ebrima', last: 'Bojang', email: 'hr.westbankbuilders', phone: '+220 7701007',
    company: 'Westbank Builders & Construction', industry: 'Construction', size: CompanySize.MEDIUM,
    region: Region.BRIKAMA, address: 'Sukuta Highway, Sukuta',
    description: 'A civil works and building contractor delivering housing estates, schools and roads in the Greater Banjul Area.',
    roles: [
      ['Mason', C.trades, JT.SKILLED_TRADE, ET.DAILY_WAGE, null, 2, 400, 600, ['Masonry'], ['Tiling'], 'Block-laying and plastering on housing projects.'],
      ['Carpenter', C.trades, JT.SKILLED_TRADE, ET.DAILY_WAGE, null, 2, 400, 600, ['Carpentry'], [], 'Formwork, roofing and door frames.'],
      ['Steel Fixer', C.trades, JT.SKILLED_TRADE, ET.DAILY_WAGE, null, 1, 350, 550, ['Steel fixing'], ['Welding'], 'Cut, bend and fix reinforcement steel.'],
      ['Tiler', C.trades, JT.SKILLED_TRADE, ET.CONTRACT, null, 2, 6000, 9000, ['Tiling'], ['Masonry'], 'Floor and wall tiling for finished houses.'],
      ['Painter', C.trades, JT.SKILLED_TRADE, ET.CONTRACT, null, 1, 5000, 7500, ['Painting and decorating'], [], 'Interior and exterior painting.'],
      ['Site Electrician', C.trades, JT.SKILLED_TRADE, ET.FULL_TIME, E.VOCATIONAL, 2, 7500, 10500, ['Electrical installation'], ['Solar PV installation'], 'First and second fix wiring on building sites.'],
      ['Site Plumber', C.trades, JT.SKILLED_TRADE, ET.FULL_TIME, E.VOCATIONAL, 2, 7000, 10000, ['Plumbing'], [], 'Install water and drainage systems.'],
      ['Construction Labourer', C.labour, JT.GENERAL, ET.DAILY_WAGE, null, 0, 200, 300, ['Teamwork'], [], 'Mix concrete, carry materials and clear sites.'],
      ['Site Foreman', C.trades, JT.SKILLED_TRADE, ET.FULL_TIME, E.VOCATIONAL, 6, 13000, 18000, ['Masonry', 'Leadership'], ['Report writing'], 'Run daily site activity and labour teams.'],
      ['Civil Engineer', C.eng, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 25000, 35000, ['AutoCAD', 'Project management'], ['Report writing'], 'Design and supervise road and building works.'],
      ['Quantity Surveyor', C.eng, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 22000, 30000, ['Quantity surveying', 'Microsoft Excel'], ['AutoCAD'], 'Prepare bills of quantities and cost control.'],
      ['Draughtsman (AutoCAD)', C.eng, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 11000, 15000, ['AutoCAD'], ['Quantity surveying'], 'Produce architectural and structural drawings.'],
      ['Heavy Equipment Operator', C.transport, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 3, 8000, 12000, ['Heavy vehicle driving'], ['Auto mechanics'], 'Operate excavators, graders and rollers.'],
      ['Tipper Truck Driver', C.transport, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 3, 6500, 9000, ['Heavy vehicle driving', 'Driving'], [], 'Haul sand, gravel and laterite.'],
      ['Welder', C.trades, JT.SKILLED_TRADE, ET.CONTRACT, E.VOCATIONAL, 2, 6500, 9500, ['Welding'], ['Steel fixing'], 'Fabricate gates, grilles and steel structures.'],
      ['Site Storekeeper', C.transport, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 5500, 7500, ['Inventory management'], ['Data entry'], 'Control materials issued to site.'],
      ['Health & Safety Supervisor', C.eng, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 3, 11000, 15000, ['First aid', 'Leadership'], ['Report writing'], 'Enforce PPE and site safety rules.'],
      ['Procurement Officer', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 10000, 14000, ['Negotiation', 'Microsoft Excel'], ['Bookkeeping'], 'Source cement, steel and other materials.'],
      ['Site Security Guard', C.security, JT.GENERAL, ET.FULL_TIME, null, 0, 3500, 4500, ['Security'], [], 'Guard construction sites overnight.'],
      ['Construction Apprentice', C.trades, JT.ENTRY_LEVEL, ET.APPRENTICESHIP, null, 0, 2000, 3000, ['Teamwork'], ['Masonry', 'Carpentry'], 'Learn masonry and carpentry on site.'],
    ],
  },
  {
    first: 'Abdoulie', last: 'Njie', email: 'careers.banjulportlogistics', phone: '+220 7701008',
    company: 'Banjul Port Logistics Services', industry: 'Transport & Logistics', size: CompanySize.LARGE,
    region: Region.BANJUL, address: 'Wellington Street, Banjul',
    description: 'Clearing, forwarding, warehousing and haulage between the Port of Banjul and markets in The Gambia, Senegal and Mali.',
    roles: [
      ['Clearing & Forwarding Agent', C.transport, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 10000, 15000, ['Customs clearance'], ['Data entry', 'Negotiation'], 'Process import and export documentation with GRA customs.'],
      ['Heavy Goods Vehicle Driver', C.transport, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 3, 8000, 11000, ['Heavy vehicle driving'], ['French', 'Auto mechanics'], 'Haul containers to Basse and across the border.'],
      ['Forklift Operator', C.transport, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 1, 6000, 8000, ['Forklift operation'], ['Inventory management'], 'Load and unload containers in the warehouse.'],
      ['Warehouse Supervisor', C.transport, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 3, 11000, 15000, ['Inventory management', 'Leadership'], ['Microsoft Excel'], 'Supervise 25 warehouse staff and stock accuracy.'],
      ['Dock Worker', C.labour, JT.GENERAL, ET.DAILY_WAGE, null, 0, 250, 350, ['Teamwork'], [], 'Load and unload cargo at the port.'],
      ['Logistics Coordinator', C.transport, JT.NON_TECHNICAL, ET.FULL_TIME, E.BACHELORS, 2, 14000, 20000, ['Microsoft Excel', 'Communication'], ['French', 'Project management'], 'Plan routes and track shipments.'],
      ['Fleet Mechanic', C.trades, JT.SKILLED_TRADE, ET.FULL_TIME, E.VOCATIONAL, 3, 8000, 12000, ['Auto mechanics'], ['Welding'], 'Service and repair trucks and trailers.'],
      ['Inventory Clerk', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 0, 5500, 7000, ['Data entry', 'Inventory management'], ['Microsoft Excel'], 'Record goods received and dispatched.'],
      ['Customer Service Representative', C.cs, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 6500, 8500, ['Customer service', 'English'], ['French', 'Wolof'], 'Update importers on shipment status.'],
      ['Accounts Payable Officer', C.fin, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 10000, 13000, ['Accounting', 'Microsoft Excel'], ['Bookkeeping'], 'Process supplier and customs payments.'],
      ['Shipping Documentation Officer', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 7000, 9500, ['Data entry', 'Microsoft Word'], ['Customs clearance'], 'Prepare bills of lading and manifests.'],
      ['Motorcycle Dispatch Rider', C.transport, JT.ENTRY_LEVEL, ET.FULL_TIME, E.PRIMARY, 0, 4000, 5500, ['Driving'], [], 'Deliver documents between Banjul and Kanifing offices.'],
      ['Security Supervisor', C.security, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 4, 8000, 10000, ['Security', 'Leadership'], ['First aid'], 'Lead the yard security team.'],
      ['IT Systems Officer', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 12000, 17000, ['Networking', 'SQL'], ['Computer repair'], 'Run the tracking system and office network.'],
      ['Sales & Business Development Officer', C.sales, JT.NON_TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 15000, 22000, ['Sales', 'Negotiation'], ['French'], 'Win new importer and transit customers.'],
      ['HR Officer', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 15000, 20000, ['Communication', 'Report writing'], ['Microsoft Excel'], 'Manage recruitment, payroll inputs and labour relations.'],
      ['Cleaner', C.domestic, JT.GENERAL, ET.FULL_TIME, null, 0, 3000, 4000, ['Housekeeping'], [], 'Keep offices and washrooms clean.'],
      ['Tally Clerk', C.transport, JT.ENTRY_LEVEL, ET.TEMPORARY, E.LOWER_SECONDARY, 0, 4500, 5500, ['Data entry'], ['Teamwork'], 'Count and record cargo during vessel discharge.'],
      ['Transport Manager', C.transport, JT.NON_TECHNICAL, ET.FULL_TIME, E.BACHELORS, 6, 25000, 35000, ['Leadership', 'Project management'], ['French', 'Report writing'], 'Manage a fleet of 40 trucks and drivers.'],
      ['Logistics Graduate Intern', C.transport, JT.ENTRY_LEVEL, ET.INTERNSHIP, E.BACHELORS, 0, 5000, 6000, ['Microsoft Excel'], ['Communication'], 'Six-month internship across operations.'],
    ],
  },
  {
    first: 'Haddy', last: 'Jobe', email: 'jobs.youthfutures', phone: '+220 7701009',
    company: 'Gambia Youth Futures Foundation', industry: 'NGO & Development', size: CompanySize.MEDIUM,
    region: Region.MANSAKONKO, address: 'Main Road, Soma',
    description: 'A national NGO running youth skills, girls’ education and climate-smart agriculture programmes in rural Gambia.',
    roles: [
      ['Programme Officer (Youth Skills)', C.ngo, JT.NON_TECHNICAL, ET.CONTRACT, E.BACHELORS, 3, 18000, 25000, ['Project management', 'Report writing'], ['Community mobilisation', 'Mandinka'], 'Manage a TVET programme for 1,000 rural youth.'],
      ['Monitoring & Evaluation Officer', C.ngo, JT.TECHNICAL, ET.CONTRACT, E.BACHELORS, 2, 16000, 22000, ['Monitoring and evaluation', 'Microsoft Excel'], ['Report writing', 'SQL'], 'Design surveys and track programme indicators.'],
      ['Community Mobiliser (Basse)', C.ngo, JT.NON_TECHNICAL, ET.CONTRACT, E.UPPER_SECONDARY, 1, 6000, 8000, ['Community mobilisation', 'Communication'], ['Fula', 'Serahule'], 'Engage communities in the Upper River Region.'],
      ['Community Mobiliser (Janjanbureh)', C.ngo, JT.NON_TECHNICAL, ET.CONTRACT, E.UPPER_SECONDARY, 1, 6000, 8000, ['Community mobilisation', 'Communication'], ['Mandinka', 'Fula'], 'Engage communities in the Central River Region.'],
      ['Field Officer (Kuntaur)', C.ngo, JT.NON_TECHNICAL, ET.CONTRACT, E.DIPLOMA, 1, 8000, 11000, ['Community mobilisation', 'Report writing'], ['Driving', 'Wolof'], 'Support climate-smart farming groups.'],
      ['Gender & Inclusion Officer', C.ngo, JT.NON_TECHNICAL, ET.CONTRACT, E.BACHELORS, 2, 16000, 22000, ['Communication', 'Report writing'], ['Community mobilisation'], 'Ensure programmes reach women and people with disabilities.'],
      ['Vocational Trainer (Tailoring)', C.edu, JT.VOCATIONAL, ET.CONTRACT, E.VOCATIONAL, 3, 7000, 10000, ['Tailoring', 'Teaching'], ['Mandinka'], 'Teach tailoring to young women in Soma.'],
      ['Vocational Trainer (Electrical)', C.edu, JT.VOCATIONAL, ET.CONTRACT, E.VOCATIONAL, 3, 8000, 11000, ['Electrical installation', 'Teaching'], ['Solar PV installation'], 'Teach electrical installation to youth.'],
      ['Literacy Facilitator', C.edu, JT.NON_TECHNICAL, ET.PART_TIME, E.UPPER_SECONDARY, 0, 3500, 5000, ['Teaching'], ['Mandinka', 'Fula', 'Arabic'], 'Run adult literacy classes in the evenings.'],
      ['Primary School Teacher (Kerewan)', C.edu, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 1, 7000, 9000, ['Teaching', 'English'], ['Wolof'], 'Teach at a foundation-supported lower basic school.'],
      ['Finance Officer', C.fin, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 18000, 24000, ['Accounting', 'Microsoft Excel'], ['Report writing'], 'Manage donor grants and financial reporting.'],
      ['Admin & Logistics Assistant', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 6000, 8000, ['Microsoft Word', 'Time management'], ['Driving'], 'Organise trainings, travel and supplies.'],
      ['Communications Officer', C.media, JT.NON_TECHNICAL, ET.CONTRACT, E.BACHELORS, 2, 14000, 19000, ['Communication', 'Social media marketing'], ['Graphic design', 'Report writing'], 'Tell programme stories to donors and the public.'],
      ['Driver (4x4)', C.transport, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 3, 5500, 7500, ['Driving'], ['Auto mechanics'], 'Drive field teams on rural roads.'],
      ['Data Collector (Enumerator)', C.ngo, JT.ENTRY_LEVEL, ET.TEMPORARY, E.UPPER_SECONDARY, 0, 4000, 5000, ['Data entry', 'Communication'], ['Mandinka', 'Fula', 'Wolof'], 'Collect household survey data on tablets for six weeks.'],
      ['Agricultural Trainer', C.agri, JT.VOCATIONAL, ET.CONTRACT, E.DIPLOMA, 2, 9000, 12000, ['Horticulture', 'Teaching'], ['Irrigation', 'Poultry farming'], 'Train women’s gardens in climate-smart practices.'],
      ['Youth Volunteer Coordinator', C.ngo, JT.NON_TECHNICAL, ET.VOLUNTEER, E.UPPER_SECONDARY, 0, 1500, 2500, ['Leadership', 'Communication'], ['Community mobilisation'], 'Coordinate youth volunteers; stipend provided.'],
      ['Psychosocial Counsellor', C.ngo, JT.TECHNICAL, ET.CONTRACT, E.DIPLOMA, 2, 10000, 14000, ['Communication', 'Problem solving'], ['Mandinka', 'Wolof'], 'Support vulnerable young people.'],
      ['Office Cleaner / Cook', C.domestic, JT.GENERAL, ET.FULL_TIME, null, 0, 3000, 4000, ['Housekeeping', 'Cooking'], [], 'Clean the field office and prepare staff lunch.'],
      ['Development Studies Intern', C.ngo, JT.ENTRY_LEVEL, ET.INTERNSHIP, E.BACHELORS, 0, 4000, 5000, ['Report writing'], ['Monitoring and evaluation'], 'Support programme and M&E teams.'],
    ],
  },
  {
    first: 'Binta', last: 'Camara', email: 'hr.kairabamarket', phone: '+220 7701010',
    company: 'Kairaba Market Retail Group', industry: 'Retail & Wholesale', size: CompanySize.LARGE,
    region: Region.KANIFING, address: 'Westfield Junction, Serrekunda',
    description: 'Supermarkets, a wholesale depot and a bakery in Serrekunda, Brikama, Farafenni and Basse.',
    roles: [
      ['Supermarket Cashier', C.sales, JT.ENTRY_LEVEL, ET.FULL_TIME, E.UPPER_SECONDARY, 0, 5000, 6500, ['Cash handling', 'Customer service'], ['Mobile money'], 'Operate tills and serve customers.'],
      ['Shop Assistant', C.sales, JT.ENTRY_LEVEL, ET.FULL_TIME, E.LOWER_SECONDARY, 0, 4000, 5500, ['Customer service'], ['Wolof', 'Mandinka'], 'Stock shelves and help customers find products.'],
      ['Store Supervisor (Brikama)', C.sales, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 3, 10000, 14000, ['Leadership', 'Inventory management'], ['Cash handling'], 'Run the Brikama supermarket floor.'],
      ['Store Manager (Basse)', C.sales, JT.NON_TECHNICAL, ET.FULL_TIME, E.BACHELORS, 5, 18000, 25000, ['Leadership', 'Sales'], ['Fula', 'Serahule', 'Accounting'], 'Open and manage our new Basse store.'],
      ['Sales Representative (Farafenni)', C.sales, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 6000, 9000, ['Sales', 'Negotiation'], ['Wolof', 'Driving'], 'Sell wholesale goods to North Bank shops.'],
      ['Baker', C.manuf, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 1, 5000, 7000, ['Baking', 'Food safety'], [], 'Bake tapalapa, pastries and cakes (night shift).'],
      ['Butcher', C.manuf, JT.VOCATIONAL, ET.FULL_TIME, null, 2, 5000, 7000, ['Food safety'], ['Customer service'], 'Cut and package meat at the deli counter.'],
      ['Stock Controller', C.transport, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 8000, 11000, ['Inventory management', 'Microsoft Excel'], ['Data entry'], 'Manage stock counts and reordering.'],
      ['Delivery Driver', C.transport, JT.VOCATIONAL, ET.FULL_TIME, E.PRIMARY, 2, 5500, 7500, ['Driving'], ['Customer service'], 'Deliver wholesale orders across the Kombos.'],
      ['Merchandiser', C.sales, JT.ENTRY_LEVEL, ET.PART_TIME, E.LOWER_SECONDARY, 0, 3000, 4000, ['Teamwork'], ['Sales'], 'Arrange displays and promotional stands.'],
      ['Accountant', C.fin, JT.TECHNICAL, ET.FULL_TIME, E.BACHELORS, 3, 18000, 24000, ['Accounting', 'Microsoft Excel'], ['Report writing'], 'Group accounts, VAT and management reporting.'],
      ['Purchasing Officer', C.admin, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 2, 10000, 14000, ['Negotiation', 'Inventory management'], ['French'], 'Buy goods from local and Senegalese suppliers.'],
      ['Customer Service Desk Officer', C.cs, JT.NON_TECHNICAL, ET.FULL_TIME, E.UPPER_SECONDARY, 1, 5500, 7000, ['Customer service', 'Communication'], ['Mobile money'], 'Handle returns, complaints and loyalty cards.'],
      ['Security Guard', C.security, JT.GENERAL, ET.FULL_TIME, E.PRIMARY, 1, 4000, 5000, ['Security'], ['First aid'], 'Prevent theft and keep customers safe.'],
      ['Cleaner', C.domestic, JT.GENERAL, ET.FULL_TIME, null, 0, 3000, 4000, ['Housekeeping'], [], 'Keep the store floor clean.'],
      ['Warehouse Loader', C.labour, JT.GENERAL, ET.DAILY_WAGE, null, 0, 200, 300, ['Teamwork'], [], 'Load and offload delivery trucks.'],
      ['IT & POS Support Officer', C.ict, JT.TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 1, 9000, 13000, ['Computer repair', 'Networking'], ['SQL', 'Customer service'], 'Maintain tills, scanners and the store network.'],
      ['Tailor (In-store Alterations)', C.trades, JT.VOCATIONAL, ET.PART_TIME, null, 2, 3500, 5000, ['Tailoring'], ['Customer service'], 'Alter clothing sold in the fashion section.'],
      ['Social Media & Promotions Officer', C.media, JT.NON_TECHNICAL, ET.FULL_TIME, E.DIPLOMA, 1, 8000, 11000, ['Social media marketing', 'Graphic design'], ['Communication'], 'Run weekly promotions online and in-store.'],
      ['Retail Management Trainee', C.sales, JT.ENTRY_LEVEL, ET.INTERNSHIP, E.UPPER_SECONDARY, 0, 4000, 5000, ['Customer service', 'Communication'], ['Microsoft Excel'], 'Twelve-month programme towards store supervisor.'],
    ],
  },
];

const REGION_FROM_TITLE: Array<[RegExp, Region, string]> = [
  [/Basse/, Region.BASSE, 'Basse Santa Su'],
  [/Farafenni/, Region.KEREWAN, 'Farafenni'],
  [/Kerewan/, Region.KEREWAN, 'Kerewan'],
  [/Janjanbureh/, Region.JANJANBUREH, 'Janjanbureh'],
  [/Kuntaur/, Region.KUNTAUR, 'Kuntaur'],
  [/Brikama/, Region.BRIKAMA, 'Brikama'],
];

const DAY = 24 * 60 * 60 * 1000;

async function main() {
  const categories = new Map((await prisma.jobCategory.findMany()).map((c) => [c.name, c.id]));
  if (categories.size === 0) throw new Error('No job categories found — run `npm run db:seed` first.');

  // --- skills: make sure every skill used exists -------------------------------
  const skillNames = new Set<string>();
  for (const e of EMPLOYERS) for (const r of e.roles) [...r[8], ...r[9]].forEach((s) => skillNames.add(s));
  const SEEKER_SKILLS = ['JavaScript', 'React', 'Python', 'SQL', 'Networking', 'Computer repair', 'Microsoft Excel', 'Customer service', 'Communication', 'Problem solving', 'English', 'Wolof', 'Mandinka'];
  SEEKER_SKILLS.forEach((s) => skillNames.add(s));
  const skillIds = new Map<string, string>();
  for (const name of skillNames) {
    const normalizedName = name.toLowerCase();
    const s = await prisma.skill.upsert({
      where: { normalizedName },
      create: { name, normalizedName, type: EXTRA_SKILL_TYPES[name] ?? SkillType.TECHNICAL },
      update: {},
    });
    skillIds.set(name, s.id);
  }

  // --- wipe previous demo data --------------------------------------------------
  const demoUsers = { email: { endsWith: DEMO_DOMAIN } };
  await prisma.vacancy.deleteMany({ where: { company: { owner: demoUsers } } });
  const removed = await prisma.user.deleteMany({ where: demoUsers });
  if (removed.count) console.log(`Removed ${removed.count} previous demo users`);

  const passwordHash = await hash(PASSWORD, 12);
  const now = Date.now();

  // --- employers, companies, vacancies -------------------------------------------
  let vacancyCount = 0;
  for (const [i, e] of EMPLOYERS.entries()) {
    const owner = await prisma.user.create({
      data: {
        email: `${e.email}${DEMO_DOMAIN}`,
        passwordHash,
        role: Role.EMPLOYER,
        firstName: e.first,
        lastName: e.last,
        phone: e.phone,
        emailVerifiedAt: new Date(),
      },
    });
    const company = await prisma.company.create({
      data: {
        ownerId: owner.id,
        name: e.company,
        industry: e.industry,
        size: e.size,
        description: e.description,
        email: `${e.email}${DEMO_DOMAIN}`,
        phone: e.phone,
        region: e.region,
        address: e.address,
        status: 'APPROVED',
        reviewedAt: new Date(),
        registrationNumber: `DEMO-${String(i + 1).padStart(3, '0')}`,
      },
    });

    for (const [j, r] of e.roles.entries()) {
      const [title, category, jobType, employmentType, education, minExp, salaryMin, salaryMax, required, preferred, blurb] = r;
      const loc = REGION_FROM_TITLE.find(([re]) => re.test(title));
      const town = loc ? loc[2] : e.address.split(',').pop()!.trim();
      const dailyOrMonthly = employmentType === ET.DAILY_WAGE ? SalaryPeriod.DAILY : SalaryPeriod.MONTHLY;
      const publishedAt = new Date(now - ((i * 20 + j) % 21) * DAY);
      await prisma.vacancy.create({
        data: {
          companyId: company.id,
          createdById: owner.id,
          categoryId: categories.get(category) ?? null,
          title,
          description:
            `${e.company} is hiring a ${title} in ${town}. ${blurb}\n\n` +
            `About us: ${e.description}`,
          responsibilities: blurb,
          region: loc ? loc[1] : e.region,
          location: town,
          employmentType,
          jobType,
          mandatoryRequirements: [
            ...(minExp > 0 ? [`At least ${minExp} year${minExp > 1 ? 's' : ''} of relevant experience`] : []),
            ...required.map((s) => `Ability in ${s.toLowerCase()}`),
          ],
          educationRequirement: education,
          educationRequirementMandatory: education === E.BACHELORS || education === E.MASTERS,
          minExperienceYears: minExp,
          salaryMin,
          salaryMax,
          salaryCurrency: 'GMD',
          salaryPeriod: dailyOrMonthly,
          positions: jobType === JT.GENERAL || jobType === JT.ENTRY_LEVEL ? 3 : 1,
          applicationDeadline: new Date(now + (21 + ((i + j) % 40)) * DAY),
          status: VacancyStatus.PUBLISHED,
          publishedAt,
          createdAt: publishedAt,
          skills: {
            create: [
              ...required.map((s) => ({ skillId: skillIds.get(s)!, importance: SkillImportance.REQUIRED })),
              ...preferred.filter((s) => !required.includes(s)).map((s) => ({ skillId: skillIds.get(s)!, importance: SkillImportance.PREFERRED })),
            ],
          },
        },
      });
      vacancyCount++;
    }
    console.log(`  ✓ ${e.company} (${e.roles.length} vacancies) — login ${e.email}${DEMO_DOMAIN}`);
  }

  // --- one ready-to-test job seeker -----------------------------------------------
  const seeker = await prisma.user.create({
    data: {
      email: `jobseeker${DEMO_DOMAIN}`,
      passwordHash,
      role: Role.JOB_SEEKER,
      firstName: 'Modou',
      lastName: 'Ceesay',
      phone: '+220 3301234',
      emailVerifiedAt: new Date(),
    },
  });
  await prisma.jobSeekerProfile.create({
    data: {
      userId: seeker.id,
      headline: 'IT support technician and junior web developer',
      summary:
        'Diploma holder in Computer Science from Serrekunda with 3 years of experience fixing computers, setting up office networks and building small websites with JavaScript and React. Looking for a role in software development or IT support in the Greater Banjul Area.',
      dateOfBirth: new Date('1999-04-12'),
      gender: Gender.MALE,
      region: Region.KANIFING,
      town: 'Serrekunda',
      highestEducationLevel: E.DIPLOMA,
      yearsOfExperience: 3,
      isCurrentlyWorking: true,
      preferredRegions: [Region.KANIFING, Region.BANJUL, Region.BRIKAMA],
      preferredEmploymentTypes: [ET.FULL_TIME, ET.CONTRACT],
      willingToRelocate: false,
      expectedSalaryMin: 10000,
      educations: {
        create: [
          { level: E.UPPER_SECONDARY, institution: 'Nusrat Senior Secondary School', qualification: 'WASSCE', fieldOfStudy: 'Science', startYear: 2014, endYear: 2017 },
          { level: E.DIPLOMA, institution: 'Gambia Technical Training Institute', qualification: 'Diploma', fieldOfStudy: 'Computer Science', startYear: 2018, endYear: 2020 },
        ],
      },
      experiences: {
        create: [
          { jobTitle: 'IT Support Technician', employerName: 'Kanifing computer shop', location: 'Serrekunda', employmentType: ET.FULL_TIME, startDate: new Date('2022-01-01'), isCurrent: true, description: 'Repair laptops and desktops, install software, set up small office networks.' },
          { jobTitle: 'Freelance Web Developer', location: 'Serrekunda', employmentType: ET.SELF_EMPLOYED, isInformal: true, startDate: new Date('2020-09-01'), endDate: new Date('2021-12-31'), description: 'Built websites for local shops using JavaScript and React.' },
        ],
      },
      certifications: {
        create: [{ type: CredentialType.CERTIFICATION, name: 'CompTIA A+', issuingOrganization: 'CompTIA', issueDate: new Date('2021-06-01') }],
      },
      skills: {
        create: SEEKER_SKILLS.map((name) => ({
          skillId: skillIds.get(name)!,
          proficiency: ['English', 'Computer repair', 'Customer service'].includes(name) ? SkillProficiency.ADVANCED : SkillProficiency.INTERMEDIATE,
        })),
      },
      preferredCategories: {
        create: ['ICT & Software', 'Customer Service'].map((n) => ({ categoryId: categories.get(n)! })).filter((c) => c.categoryId),
      },
    },
  });

  console.log(`\nSeeded ${EMPLOYERS.length} employers, ${vacancyCount} published vacancies and 1 job seeker.`);
  console.log(`Job seeker login: jobseeker${DEMO_DOMAIN}`);
  console.log(`Password for all demo accounts: ${process.env.DEMO_PASSWORD ? '(DEMO_PASSWORD)' : PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
