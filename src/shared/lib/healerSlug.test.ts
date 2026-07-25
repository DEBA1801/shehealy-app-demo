import assert from "node:assert/strict";
import test from "node:test";

import { generateUniqueHealerSlug, slugify } from "./healerSlug.ts";

test("slugify works correctly", () => {
  assert.equal(slugify("Dr. Devesh Rawat"), "dr-devesh-rawat");
  assert.equal(slugify("  John - Doe  "), "john-doe");
  assert.equal(slugify("Healer & Helper"), "healer-helper");
});

test("generateUniqueHealerSlug returns base slug if no conflicts", async () => {
  const mockSupabase = {
    from: () => ({
      select: () => ({
        or: async () => ({
          data: [],
          error: null,
        }),
      }),
    }),
  };

  const slug = await generateUniqueHealerSlug("Dr. Devesh Rawat", "user-123", mockSupabase as any);
  assert.equal(slug, "dr-devesh-rawat");
});

test("generateUniqueHealerSlug appends suffix if conflicts exist", async () => {
  const mockSupabase = {
    from: () => ({
      select: () => ({
        or: async () => ({
          data: [
            { slug: "dr-devesh-rawat", user_id: "other-user-1" },
            { slug: "dr-devesh-rawat-2", user_id: "other-user-2" },
          ],
          error: null,
        }),
      }),
    }),
  };

  const slug = await generateUniqueHealerSlug("Dr. Devesh Rawat", "user-123", mockSupabase as any);
  assert.equal(slug, "dr-devesh-rawat-3");
});

test("generateUniqueHealerSlug allows user to keep their own slug", async () => {
  const mockSupabase = {
    from: () => ({
      select: () => ({
        or: async () => ({
          data: [
            { slug: "dr-devesh-rawat", user_id: "user-123" },
          ],
          error: null,
        }),
      }),
    }),
  };

  const slug = await generateUniqueHealerSlug("Dr. Devesh Rawat", "user-123", mockSupabase as any);
  assert.equal(slug, "dr-devesh-rawat");
});
