"use client";

import { FormEvent, useState } from "react";
import { Mail, MapPin } from "lucide-react";

import {
  MinimalFooter,
  PublicSiteHeader,
  publicMarketingNavLinks,
} from "@/src/features/public/homepage";

const countryCodes = [
  { label: "India", value: "+91" },
  { label: "United States", value: "+1" },
  { label: "United Kingdom", value: "+44" },
  { label: "Australia", value: "+61" },
  { label: "Singapore", value: "+65" },
  { label: "United Arab Emirates", value: "+971" },
  { label: "Germany", value: "+49" },
  { label: "Switzerland", value: "+41" },
  { label: "France", value: "+33" },
] as const;

type ContactFormState = {
  name: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  subject: string;
  remarks: string;
};

const initialFormState: ContactFormState = {
  name: "",
  email: "",
  countryCode: "+91",
  phoneNumber: "",
  subject: "",
  remarks: "",
};

export function ContactPage() {
  const [form, setForm] = useState<ContactFormState>(initialFormState);
  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");

  const updateField = (field: keyof ContactFormState, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    if (status !== "submitting") {
      setStatus("idle");
      setMessage("");
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("submitting");
    setMessage("");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          country_code: form.countryCode,
          phone_number: form.phoneNumber,
          subject: form.subject,
          remarks: form.remarks,
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        success?: boolean;
      };

      if (!response.ok || !payload.success) {
        throw new Error(payload.error || "Unable to send your message.");
      }

      setForm(initialFormState);
      setStatus("success");
      setMessage("Thank you. Your message has been sent to the SheHealy team.");
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to send your message. Please try again.",
      );
    }
  };

  return (
    <>
      <div className="min-h-screen bg-[linear-gradient(180deg,#fffdfd_0%,#f7f2ff_54%,#fff8fb_100%)] pt-6">
        <PublicSiteHeader
          navLinks={publicMarketingNavLinks}
          currentPath="/contact"
        />
        <main>
          <section className="px-6 pb-16 pt-4 sm:px-8 lg:px-10">
            <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
              <div className="space-y-8">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
                    Contact
                  </p>
                  <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
                    Reach out to SheHealy
                  </h1>
                  <p className="mt-6 max-w-xl text-base leading-8 text-shehealy-muted sm:text-lg">
                    Share your question, concern, or request with our team. We
                    will route it to the right person and respond as soon as we
                    can.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                  <div className="rounded-[1.4rem] border border-white/70 bg-white/70 p-5 shadow-[0_14px_36px_rgba(109,87,146,0.07)] backdrop-blur-md">
                    <div className="flex items-start gap-4">
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-shehealy-lilac-100 text-shehealy-lilac-500">
                        <Mail className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-shehealy-ink">
                          Email
                        </p>
                        <a
                          href="mailto:info@shehealy.com"
                          className="mt-1 block text-sm font-medium text-shehealy-muted transition hover:text-shehealy-ink"
                        >
                          info@shehealy.com
                        </a>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-[1.4rem] border border-white/70 bg-white/70 p-5 shadow-[0_14px_36px_rgba(109,87,146,0.07)] backdrop-blur-md sm:col-span-2 lg:col-span-1">
                    <div className="flex items-start gap-4">
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-shehealy-surface-tint text-shehealy-ink">
                        <MapPin className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-shehealy-ink">
                          Office
                        </p>
                        <p className="mt-1 text-sm font-medium leading-6 text-shehealy-muted">
                          Delhi, India
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleSubmit}
                className="rounded-[2rem] border border-white/75 bg-white/82 p-5 shadow-[0_24px_64px_rgba(109,87,146,0.12)] backdrop-blur-xl sm:p-7 lg:p-8"
              >
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="space-y-2">
                    <span className="text-sm font-bold text-shehealy-ink">
                      Name
                    </span>
                    <input
                      required
                      type="text"
                      value={form.name}
                      onChange={(event) =>
                        updateField("name", event.target.value)
                      }
                      className="min-h-12 w-full rounded-2xl border border-shehealy-line bg-white px-4 text-sm text-shehealy-ink outline-none transition focus:border-shehealy-lilac-400 focus:ring-4 focus:ring-shehealy-lilac-100"
                      placeholder="Your name"
                      autoComplete="name"
                    />
                  </label>

                  <label className="space-y-2">
                    <span className="text-sm font-bold text-shehealy-ink">
                      Email
                    </span>
                    <input
                      required
                      type="email"
                      value={form.email}
                      onChange={(event) =>
                        updateField("email", event.target.value)
                      }
                      className="min-h-12 w-full rounded-2xl border border-shehealy-line bg-white px-4 text-sm text-shehealy-ink outline-none transition focus:border-shehealy-lilac-400 focus:ring-4 focus:ring-shehealy-lilac-100"
                      placeholder="you@example.com"
                      autoComplete="email"
                    />
                  </label>

                  <div className="space-y-2 sm:col-span-2">
                    <span className="text-sm font-bold text-shehealy-ink">
                      Phone Number
                    </span>
                    <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                      <select
                        value={form.countryCode}
                        onChange={(event) =>
                          updateField("countryCode", event.target.value)
                        }
                        className="min-h-12 w-full rounded-2xl border border-shehealy-line bg-white px-4 text-sm font-semibold text-shehealy-ink outline-none transition focus:border-shehealy-lilac-400 focus:ring-4 focus:ring-shehealy-lilac-100"
                        aria-label="Country code"
                      >
                        {countryCodes.map((country) => (
                          <option key={country.value} value={country.value}>
                            {country.label} {country.value}
                          </option>
                        ))}
                      </select>
                      <input
                        required
                        type="tel"
                        value={form.phoneNumber}
                        onChange={(event) =>
                          updateField("phoneNumber", event.target.value)
                        }
                        className="min-h-12 w-full rounded-2xl border border-shehealy-line bg-white px-4 text-sm text-shehealy-ink outline-none transition focus:border-shehealy-lilac-400 focus:ring-4 focus:ring-shehealy-lilac-100"
                        placeholder="96341 79237"
                        autoComplete="tel-national"
                      />
                    </div>
                  </div>

                  <label className="space-y-2 sm:col-span-2">
                    <span className="text-sm font-bold text-shehealy-ink">
                      Subject
                    </span>
                    <input
                      required
                      type="text"
                      value={form.subject}
                      onChange={(event) =>
                        updateField("subject", event.target.value)
                      }
                      className="min-h-12 w-full rounded-2xl border border-shehealy-line bg-white px-4 text-sm text-shehealy-ink outline-none transition focus:border-shehealy-lilac-400 focus:ring-4 focus:ring-shehealy-lilac-100"
                      placeholder="How can we help?"
                    />
                  </label>

                  <label className="space-y-2 sm:col-span-2">
                    <span className="text-sm font-bold text-shehealy-ink">
                      Remarks
                    </span>
                    <textarea
                      required
                      value={form.remarks}
                      onChange={(event) =>
                        updateField("remarks", event.target.value)
                      }
                      className="min-h-36 w-full resize-y rounded-2xl border border-shehealy-line bg-white px-4 py-3 text-sm leading-6 text-shehealy-ink outline-none transition focus:border-shehealy-lilac-400 focus:ring-4 focus:ring-shehealy-lilac-100"
                      placeholder="Write your message"
                    />
                  </label>
                </div>

                {message ? (
                  <div
                    className={`mt-5 rounded-2xl border px-4 py-3 text-sm font-semibold ${
                      status === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-red-200 bg-red-50 text-red-700"
                    }`}
                    role={status === "error" ? "alert" : "status"}
                  >
                    {message}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={status === "submitting"}
                  className="mt-6 inline-flex min-h-13 w-full items-center justify-center rounded-full bg-shehealy-ink px-7 text-base font-semibold text-white shadow-[0_18px_38px_rgba(49,41,63,0.2)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#241b32] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {status === "submitting" ? "Sending..." : "Send Message"}
                </button>
              </form>
            </div>
          </section>
        </main>
      </div>
      <MinimalFooter />
    </>
  );
}
