import type { Metadata } from "next";

import { ContactPage } from "@/src/features/public/contact/ContactPage";

export const metadata: Metadata = {
  title: "Contact SheHealy",
  description:
    "Contact SheHealy for questions about online psychotherapy, mental health care, and emotional support.",
};

export default function ContactRoute() {
  return <ContactPage />;
}
