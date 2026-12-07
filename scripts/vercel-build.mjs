import { execSync } from 'node:child_process';
import { validateDeployEnv } from './lib/validate-deploy-env.mjs';

function run(command) {
  console.log(`\n> ${command}`);
  execSync(command, { stdio: 'inherit' });
}

const isProduction = process.env.VERCEL_ENV === 'production';

if (isProduction) {
  const errors = validateDeployEnv(process.env);
  if (errors.length > 0) {
    console.error('\nDeploy aborted: invalid production environment variables:');
    for (const error of errors) console.error(`  - ${error}`);
    process.exit(1);
  }
  run('pnpm exec drizzle-kit migrate');
} else {
  console.log(`VERCEL_ENV=${process.env.VERCEL_ENV ?? 'unset'}: skipping env validation and migrations.`);
}

run('pnpm exec next build');
