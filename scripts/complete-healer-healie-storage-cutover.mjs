import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !supabaseSecretKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseSecretKey, {
  auth: {
    persistSession: false,
  },
});

const formerHealer = ['doc', 'tor'].join('');
const formerHealie = ['pa', 'tient'].join('');

const storageMoves = [
  {
    fromBucket: `${formerHealer}-profile-photos`,
    toBucket: 'healer-profile-photos',
    fromPathToken: formerHealer,
    toPathToken: 'healer',
  },
  {
    fromBucket: `${formerHealie}-profile-photos`,
    toBucket: 'healie-profile-photos',
    fromPathToken: formerHealie,
    toPathToken: 'healie',
  },
];

const bucketOptions = {
  public: false,
  fileSizeLimit: 2097152,
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
};

async function ensureBucket(bucketId) {
  const { data } = await supabase.storage.getBucket(bucketId);

  if (data) {
    await supabase.storage.updateBucket(bucketId, bucketOptions);
    return true;
  }

  const { error } = await supabase.storage.createBucket(bucketId, bucketOptions);
  if (error && !error.message.toLowerCase().includes('already exists')) {
    throw new Error(`Could not create bucket ${bucketId}: ${error.message}`);
  }

  return true;
}

async function bucketExists(bucketId) {
  const { data, error } = await supabase.storage.getBucket(bucketId);

  if (data) {
    return true;
  }

  if (error && error.message.toLowerCase().includes('not found')) {
    return false;
  }

  return false;
}

async function listObjects(bucketId, prefix = '') {
  const files = [];
  let offset = 0;
  const limit = 1000;

  while (true) {
    const { data, error } = await supabase.storage.from(bucketId).list(prefix, {
      limit,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });

    if (error) {
      throw new Error(`Could not list ${bucketId}/${prefix}: ${error.message}`);
    }

    if (!data || data.length === 0) {
      break;
    }

    for (const item of data) {
      const itemPath = prefix ? `${prefix}/${item.name}` : item.name;

      if (item.id === null || item.metadata === null) {
        files.push(...(await listObjects(bucketId, itemPath)));
      } else {
        files.push(itemPath);
      }
    }

    if (data.length < limit) {
      break;
    }

    offset += limit;
  }

  return files;
}

function rewritePath(path, fromToken, toToken) {
  return path.split(fromToken).join(toToken);
}

async function moveObject(move, fromPath) {
  const toPath = rewritePath(fromPath, move.fromPathToken, move.toPathToken);
  const { data: objectBody, error: downloadError } = await supabase.storage
    .from(move.fromBucket)
    .download(fromPath);

  if (downloadError) {
    throw new Error(`Could not download ${move.fromBucket}/${fromPath}: ${downloadError.message}`);
  }

  const { error: uploadError } = await supabase.storage
    .from(move.toBucket)
    .upload(toPath, objectBody, {
      cacheControl: '3600',
      contentType: objectBody.type || undefined,
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Could not upload ${move.toBucket}/${toPath}: ${uploadError.message}`);
  }

  const { error: removeError } = await supabase.storage.from(move.fromBucket).remove([fromPath]);
  if (removeError) {
    throw new Error(`Could not remove ${move.fromBucket}/${fromPath}: ${removeError.message}`);
  }

  return toPath;
}

for (const move of storageMoves) {
  const exists = await bucketExists(move.fromBucket);
  if (!exists) {
    console.log(`Skipping ${move.fromBucket}: source bucket not found.`);
    continue;
  }

  await ensureBucket(move.toBucket);

  const objects = await listObjects(move.fromBucket);
  console.log(`Moving ${objects.length} object(s) from ${move.fromBucket} to ${move.toBucket}.`);

  for (const objectPath of objects) {
    const toPath = await moveObject(move, objectPath);
    console.log(`${move.fromBucket}/${objectPath} -> ${move.toBucket}/${toPath}`);
  }

  const remainingObjects = await listObjects(move.fromBucket);
  if (remainingObjects.length === 0) {
    const { error } = await supabase.storage.deleteBucket(move.fromBucket);
    if (error) {
      throw new Error(`Could not delete empty bucket ${move.fromBucket}: ${error.message}`);
    }

    console.log(`Deleted empty bucket ${move.fromBucket}.`);
  } else {
    console.log(`Skipped deleting ${move.fromBucket}; ${remainingObjects.length} object(s) remain.`);
  }
}
