import { validateProductionConfiguration } from '@/src/shared/lib/productionConfig';

export async function register() {
  if (process.env.VERCEL_ENV === 'production') {
    validateProductionConfiguration(process.env);
  }
}
