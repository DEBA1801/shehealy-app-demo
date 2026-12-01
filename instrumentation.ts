import { validateProductionConfiguration } from '@/src/shared/lib/productionConfig';

export async function register() {
  if (
    process.env.VERCEL_ENV === 'production' &&
    process.env.ENFORCE_PRODUCTION_CONFIG === 'true'
  ) {
    validateProductionConfiguration(process.env);
  }
}
