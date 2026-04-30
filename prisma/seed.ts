import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma";
import { encryptKey } from "../src/lib/crypto";

const connectionString = process.env.DATABASE_URL!;
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Cleaning up database...");
  await prisma.user.deleteMany();

  console.log("Seeding dev user...");

  const user = await prisma.user.create({
    data: {
      email: "test@example.com",
      passwordHash: "$2b$12$taE/VKIzE2Yu8orytoEYae4TykW2bBl8q4W3koncOgWZquhQuRyRq", // password123
      anthropicKeyEnc: encryptKey("sk-ant-api03-placeholder-key-for-dev-seed"),
      keyVerifiedAt: new Date(),
    },
  });

  await prisma.profile.create({
    data: {
      userId: user.id,
      fullName: "John Doe",
      firstName: "John",
      lastName: "Doe",
      email: "john.doe@example.com",
      phone: "+49 123 4567890",
      city: "Berlin",
      country: "Germany",
      linkedinUrl: "https://linkedin.com/in/johndoe",
      githubUrl: "https://github.com/johndoe",
      currentRole: "Senior Fullstack Engineer",
      currentCompany: "Tech Corp",
      yearsExperience: 8,
      technicalSkills: ["React", "Next.js", "TypeScript", "Node.js", "PostgreSQL", "Docker", "AWS"],
      softSkills: ["Team Leadership", "Agile Methodologies", "Problem Solving"],
      languages: [
        { language: "German", level: "native" },
        { language: "English", level: "fluent" },
      ],
      onboardingDone: true,
      onboardingStep: 5,
      targetRoles: [],
    },
  });

  console.log("Seeding completed. No jobs seeded — use the import UI to add jobs.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
