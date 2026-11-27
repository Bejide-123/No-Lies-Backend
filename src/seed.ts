import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';
import { buildQuestions } from './data/questions';

const connectionString = process.env.DATABASE_URL_UNPOOLED;
if (!connectionString) {
  throw new Error('DATABASE_URL_UNPOOLED is required to run the seed script.');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const questions = buildQuestions();
  const batchSize = 50;

  // Upsert by stable id so completed batches are safe to retry.
  for (let i = 0; i < questions.length; i += batchSize) {
    const batch = questions.slice(i, i + batchSize);
    await prisma.$transaction(
      batch.map((q) =>
        prisma.question.upsert({
          where: { id: q.id },
          update: {
            mode: q.mode,
            text: q.text,
            options: q.options,
            rating: q.rating,
            tags: q.tags,
            active: true,
          },
          create: {
            id: q.id,
            mode: q.mode,
            text: q.text,
            options: q.options,
            rating: q.rating,
            tags: q.tags,
          },
        })
      ),
      { maxWait: 10_000, timeout: 30_000 }
    );
  }

  // Anything no longer in the file (retired lines) is switched off, not deleted.
  const retired = await prisma.question.updateMany({
    where: { id: { notIn: questions.map((q) => q.id) } },
    data: { active: false },
  });

  const byMode = await prisma.question.groupBy({
    by: ['mode', 'rating'],
    where: { active: true },
    _count: true,
    orderBy: { mode: 'asc' },
  });

  console.log(`Seeded ${questions.length} questions (${retired.count} retired).`);
  for (const row of byMode) console.log(`  ${row.mode.padEnd(20)} ${row.rating.padEnd(8)} ${row._count}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());