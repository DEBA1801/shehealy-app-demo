const keyId = process.env.RAZORPAY_KEY_ID?.trim();
const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
const configuredPlanId =
  process.env.RAZORPAY_EIVA_STANDARD_PLAN_ID?.trim();

if (!keyId || !keySecret) {
  throw new Error(
    "RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required.",
  );
}

const authorization = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;

async function readPayload(response) {
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const description = payload?.error?.description;
    throw new Error(
      typeof description === "string"
        ? description
        : `Razorpay request failed with status ${response.status}.`,
    );
  }

  return payload;
}

function assertStandardPlan(plan) {
  const isStandard =
    plan?.period === "monthly" &&
    plan?.interval === 1 &&
    plan?.item?.name === "Standard" &&
    plan?.item?.amount === 9900 &&
    plan?.item?.currency === "INR";

  if (!isStandard) {
    throw new Error(
      "The configured Razorpay plan does not match Standard (₹99/month).",
    );
  }

  return plan;
}

let plan;

if (configuredPlanId) {
  const response = await fetch(
    `https://api.razorpay.com/v1/plans/${encodeURIComponent(configuredPlanId)}`,
    { headers: { Authorization: authorization } },
  );
  plan = assertStandardPlan(await readPayload(response));
  console.info(`Verified existing EIVA Standard plan: ${plan.id}`);
} else {
  const response = await fetch("https://api.razorpay.com/v1/plans", {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      period: "monthly",
      interval: 1,
      item: {
        name: "Standard",
        description: "Unlimited EIVA conversations after 15 free questions",
        amount: 9900,
        currency: "INR",
      },
      notes: {
        product: "EIVA",
        plan_code: "standard",
      },
    }),
  });
  plan = assertStandardPlan(await readPayload(response));
  console.info(`Created EIVA Standard plan: ${plan.id}`);
}

console.info(`RAZORPAY_EIVA_STANDARD_PLAN_ID=${plan.id}`);
