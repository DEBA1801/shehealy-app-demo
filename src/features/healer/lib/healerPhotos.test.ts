import test from 'node:test';
import assert from 'node:assert/strict';

// Set up env vars first (before any other module gets loaded/initialized)
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SECRET_KEY = 'test-secret-key';

// Dynamically import the modules after setting env variables
const { supabaseServer } = await import('../../../../lib/supabase-server.ts');
const {
  createHealerProfilePhotoSignedUrl,
  evictHealerProfilePhotoSignedUrls,
} = await import('./healerPhotos.ts');

test('healer photos signed URL caching and eviction', async () => {
  let callCount = 0;
  const originalFrom = supabaseServer.storage.from;

  // Mock supabaseServer.storage.from
  supabaseServer.storage.from = ((bucket: string) => {
    if (bucket === 'healer-profile-photos') {
      return {
        createSignedUrl: async (photoPath: string) => {
          callCount++;
          return {
            data: { signedUrl: `https://example.supabase.co/signed/${photoPath}?version=${callCount}` },
            error: null,
          };
        },
      };
    }
    return originalFrom.call(supabaseServer.storage, bucket);
  }) as unknown as typeof supabaseServer.storage.from;

  try {
    const photoPath = 'healer/test-user-id/profile.jpg';
    
    // First call: should call createSignedUrl (callCount should be 1)
    const url1 = await createHealerProfilePhotoSignedUrl(photoPath);
    assert.equal(callCount, 1);
    assert.ok(url1?.includes('version=1'));

    // Second call: should use cache, callCount remains 1
    const url2 = await createHealerProfilePhotoSignedUrl(photoPath);
    assert.equal(callCount, 1);
    assert.equal(url1, url2);

    // Evict the cache for this user
    evictHealerProfilePhotoSignedUrls('test-user-id');

    // Third call: cache is evicted, should call createSignedUrl (callCount should be 2)
    const url3 = await createHealerProfilePhotoSignedUrl(photoPath);
    assert.equal(callCount, 2);
    assert.ok(url3?.includes('version=2'));
    assert.notEqual(url1, url3);

  } finally {
    // Restore original method
    supabaseServer.storage.from = originalFrom;
  }
});
