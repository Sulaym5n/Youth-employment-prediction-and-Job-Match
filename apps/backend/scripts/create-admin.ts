/**
 * Secure administrator provisioning from the command line.
 *
 *   npm run admin:create -- --email admin@example.gm --first Fatou --last Ceesay
 *
 * The password is read from the ADMIN_PASSWORD environment variable or
 * prompted for interactively (never passed as a CLI argument, which would
 * leak into shell history and process listings).
 */
import { PrismaClient, Role } from '@prisma/client';
import { hash } from 'bcryptjs';
import { createInterface } from 'readline';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function promptHidden(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
  out._writeToOutput = (s: string) => {
    if (s.includes(question)) out.output.write(s);
  };
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    }),
  );
}

async function main() {
  const email = arg('email')?.trim().toLowerCase();
  const firstName = arg('first') ?? 'Platform';
  const lastName = arg('last') ?? 'Administrator';
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw new Error('Usage: npm run admin:create -- --email <email> [--first <name>] [--last <name>]');
  }
  const password = process.env.ADMIN_PASSWORD ?? (await promptHidden('Password (min 12 chars, letters and numbers): '));
  if (!/^(?=.*[A-Za-z])(?=.*\d).{12,128}$/.test(password)) {
    throw new Error('Password must be 12-128 characters and contain letters and numbers');
  }
  const prisma = new PrismaClient();
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new Error(`A user with email ${email} already exists`);
    const user = await prisma.user.create({
      data: { email, firstName, lastName, role: Role.ADMIN, passwordHash: await hash(password, 12), emailVerifiedAt: new Date() },
    });
    await prisma.auditLog.create({ data: { action: 'admin.provisioned_cli', entityType: 'User', entityId: user.id } });
    console.log(`Administrator ${email} created (id ${user.id})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
