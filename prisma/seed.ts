import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, JobStatus, AppStatus, FollowUpType, FollowUpStatus, ClaudeStatus } from "../src/generated/prisma";
import { encryptKey } from "../src/lib/crypto";

const connectionString = process.env.DATABASE_URL!;
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Cleaning up database...');
  await prisma.user.deleteMany();

  console.log('Seeding dummy data...');

  // 1. Create User
  const user = await prisma.user.create({
    data: {
      email: 'test@example.com',
      passwordHash: '$2b$12$taE/VKIzE2Yu8orytoEYae4TykW2bBl8q4W3koncOgWZquhQuRyRq', // Valid hash for 'password123'
      anthropicKeyEnc: encryptKey('sk-ant-api03-placeholder-key-for-dev-seed'),
      keyVerifiedAt: new Date(),
    },
  });

  // 2. Create Profile
  await prisma.profile.create({
    data: {
      userId: user.id,
      fullName: 'John Doe',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
      phone: '+49 123 4567890',
      dateOfBirth: '1990-01-01',
      nationality: 'German',
      address: 'Hauptstraße 1',
      city: 'Berlin',
      postalCode: '10115',
      country: 'Germany',
      linkedinUrl: 'https://linkedin.com/in/johndoe',
      githubUrl: 'https://github.com/johndoe',
      currentRole: 'Senior Fullstack Engineer',
      currentCompany: 'Tech Corp',
      yearsExperience: 8,
      noticePeriod: '3 months',
      salaryExpectationMin: 80000,
      salaryExpectationMax: 95000,
      availableFrom: '2026-07-01',
      headline: 'Passionate Fullstack Developer with 8 years of experience in React and Node.js',
      professionalSummary: 'Detailed professional summary about building scalable systems...',
      motivationSummary: 'I am highly motivated to join a mission-driven company where I can contribute to meaningful projects.',
      technicalSkills: ['React', 'Next.js', 'Typescript', 'Node.js', 'PostgreSQL', 'Docker', 'AWS'],
      softSkills: ['Team Leadership', 'Agile Methodologies', 'Problem Solving'],
      languages: [
        { language: 'German', level: 'native' },
        { language: 'English', level: 'fluent' }
      ],
      education: [
        {
          degree: 'Master of Science in Computer Science',
          institution: 'TU Berlin',
          field: 'Software Engineering',
          startYear: '2012',
          endYear: '2014',
          grade: '1.3',
          location: 'Berlin'
        }
      ],
      experience: [
        {
          title: 'Senior Fullstack Engineer',
          company: 'Tech Corp',
          location: 'Berlin',
          startDate: '2018-01-01',
          endDate: 'Present',
          current: true,
          description: 'Leading a team of 5 developers building a SaaS platform.',
          achievements: ['Reduced latency by 40%', 'Implemented CI/CD pipelines'],
          technologies: ['React', 'Node.js', 'AWS']
        }
      ],
      onboardingDone: true,
      onboardingStep: 5,
    },
  });

  // 3. Create Base CV
  await prisma.cV.create({
    data: {
      userId: user.id,
      name: 'Base CV 2026',
      content: 'This is the raw text of my base CV. I am an experienced software engineer...',
      isBase: true,
    },
  });

  // 4. Create Dummy Job
  const job = await prisma.job.create({
    data: {
      userId: user.id,
      title: 'Senior React Developer',
      company: 'Innovate Solutions',
      companyDomain: 'innovate-solutions.com',
      companyType: 'scaleup',
      location: 'Hamburg',
      remotePolicy: 'hybrid',
      salaryMin: 85000,
      salaryMax: 100000,
      description: 'We are looking for a Senior React Developer to join our growing team...',
      applicationUrl: 'https://innovate-solutions.com/careers/senior-react-dev',
      source: 'linkedin',
      matchScore: 92,
      matchReasons: ['Strong React expertise', 'Experience with similar tech stack'],
      gaps: ['No direct experience with GraphQL'],
      isShortlisted: true,
      status: JobStatus.NOT_APPLIED,
    },
  });

  // 5. Create Application
  await prisma.application.create({
    data: {
      userId: user.id,
      jobId: job.id,
      status: AppStatus.DRAFT,
      portalType: 'greenhouse',
    },
  });

  // 6. Create Contact
  await prisma.contact.create({
    data: {
      userId: user.id,
      jobId: job.id,
      name: 'Jane Smith',
      role: 'Head of Engineering',
      email: 'jane.smith@innovate-solutions.com',
      verified: true,
      source: 'hunter',
    },
  });

  // 7. Create Follow-up
  await prisma.followUp.create({
    data: {
      userId: user.id,
      jobId: job.id,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      type: FollowUpType.EMAIL,
      status: FollowUpStatus.PENDING,
    },
  });

  // 8. Create Claude Job
  await prisma.claudeJob.create({
    data: {
      userId: user.id,
      type: 'evaluate',
      status: ClaudeStatus.DONE,
      jobId: job.id,
      output: { score: 92, reasons: ['Good match'] },
    },
  });

  console.log('Seeding completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
