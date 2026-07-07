"use client";

import { useEffect, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, Upload, Trash2, Plus, Sparkles, Check, ChevronDown } from "lucide-react";

import styles from "./HealerProfileEditor.module.css";
import ProfilePhoto from "@/src/shared/components/ProfilePhoto";
import type { HealerConsultationMode } from "../lib/healerConsultationModes.ts";
import type { HealerEducationEntry } from "@/src/features/healer/lib/healerAuth";
import { normalizeOtpPhoneNumber } from "@/src/shared/lib/authOtp.ts";
import {
  HEALER_SALUTATION_OPTIONS,
  type HealerSalutation,
} from "@/src/shared/lib/healerName";
import {
  HEALER_SPECIALIZATION_OPTIONS,
  type HealerSpecialization,
} from "@/src/shared/lib/healerSpecialization";

export type HealerProfileFormValue = {
  salutation: HealerSalutation;
  specialization: HealerSpecialization | "";
  fullName: string;
  photoPath: string | null;
  photoUrl: string | null;
  phoneNumber: string;
  licenseNumber: string;
  yearsExperience: string;
  bio: string;
  languages: string;
  education: HealerEducationEntry[];
  specializationIds: number[];
  primarySpecializationId: number | null;
  consultationModes: HealerConsultationMode[];
  feeAmount: string;
  isAcceptingHealies: boolean;
};

export type HealerSpecializationOption = {
  id: number;
  name: string;
  code: string;
};

type HealerProfileEditorProps = {
  initialValue: HealerProfileFormValue;
  specializationOptions: HealerSpecializationOption[];
  submitLabel: string;
  pending: boolean;
  succeeded?: boolean;
  variant?: "default" | "compact";
  isVerifiedHealer?: boolean;
  showRequiredFieldMarkers?: boolean;
  onPhotoUpload: (file: File) => Promise<{
    photoPath: string;
    photoUrl: string;
  }>;
  onSubmit: (value: HealerProfileFormValue) => Promise<void> | void;
};

const CONSULTATION_OPTIONS: Array<{
  value: HealerConsultationMode;
  label: string;
}> = [
  { value: "video", label: "Video" },
  { value: "voice", label: "Voice" },
];

export const COUNTRIES = [
  { code: "AF", name: "Afghanistan", dialCode: "+93" },
  { code: "AL", name: "Albania", dialCode: "+355" },
  { code: "DZ", name: "Algeria", dialCode: "+213" },
  { code: "AS", name: "American Samoa", dialCode: "+1684" },
  { code: "AD", name: "Andorra", dialCode: "+376" },
  { code: "AO", name: "Angola", dialCode: "+244" },
  { code: "AI", name: "Anguilla", dialCode: "+1264" },
  { code: "AQ", name: "Antarctica", dialCode: "+672" },
  { code: "AG", name: "Antigua and Barbuda", dialCode: "+1268" },
  { code: "AR", name: "Argentina", dialCode: "+54" },
  { code: "AM", name: "Armenia", dialCode: "+374" },
  { code: "AW", name: "Aruba", dialCode: "+297" },
  { code: "AU", name: "Australia", dialCode: "+61" },
  { code: "AT", name: "Austria", dialCode: "+43" },
  { code: "AZ", name: "Azerbaijan", dialCode: "+994" },
  { code: "BS", name: "Bahamas", dialCode: "+1242" },
  { code: "BH", name: "Bahrain", dialCode: "+973" },
  { code: "BD", name: "Bangladesh", dialCode: "+880" },
  { code: "BB", name: "Barbados", dialCode: "+1246" },
  { code: "BY", name: "Belarus", dialCode: "+375" },
  { code: "BE", name: "Belgium", dialCode: "+32" },
  { code: "BZ", name: "Belize", dialCode: "+501" },
  { code: "BJ", name: "Benin", dialCode: "+229" },
  { code: "BM", name: "Bermuda", dialCode: "+1441" },
  { code: "BT", name: "Bhutan", dialCode: "+975" },
  { code: "BO", name: "Bolivia", dialCode: "+591" },
  { code: "BA", name: "Bosnia and Herzegovina", dialCode: "+387" },
  { code: "BW", name: "Botswana", dialCode: "+267" },
  { code: "BR", name: "Brazil", dialCode: "+55" },
  { code: "IO", name: "British Indian Ocean Territory", dialCode: "+246" },
  { code: "VG", name: "British Virgin Islands", dialCode: "+1284" },
  { code: "BN", name: "Brunei", dialCode: "+673" },
  { code: "BG", name: "Bulgaria", dialCode: "+359" },
  { code: "BF", name: "Burkina Faso", dialCode: "+226" },
  { code: "BI", name: "Burundi", dialCode: "+257" },
  { code: "KH", name: "Cambodia", dialCode: "+855" },
  { code: "CM", name: "Cameroon", dialCode: "+237" },
  { code: "CA", name: "Canada", dialCode: "+1" },
  { code: "CV", name: "Cape Verde", dialCode: "+238" },
  { code: "KY", name: "Cayman Islands", dialCode: "+1345" },
  { code: "CF", name: "Central African Republic", dialCode: "+236" },
  { code: "TD", name: "Chad", dialCode: "+235" },
  { code: "CL", name: "Chile", dialCode: "+56" },
  { code: "CN", name: "China", dialCode: "+86" },
  { code: "CX", name: "Christmas Island", dialCode: "+61" },
  { code: "CC", name: "Cocos Islands", dialCode: "+61" },
  { code: "CO", name: "Colombia", dialCode: "+57" },
  { code: "KM", name: "Comoros", dialCode: "+269" },
  { code: "CK", name: "Cook Islands", dialCode: "+682" },
  { code: "CR", name: "Costa Rica", dialCode: "+506" },
  { code: "HR", name: "Croatia", dialCode: "+385" },
  { code: "CU", name: "Cuba", dialCode: "+53" },
  { code: "CW", name: "Curaçao", dialCode: "+599" },
  { code: "CY", name: "Cyprus", dialCode: "+357" },
  { code: "CZ", name: "Czech Republic", dialCode: "+420" },
  { code: "CD", name: "Democratic Republic of the Congo", dialCode: "+243" },
  { code: "DK", name: "Denmark", dialCode: "+45" },
  { code: "DJ", name: "Djibouti", dialCode: "+253" },
  { code: "DM", name: "Dominica", dialCode: "+1767" },
  { code: "DO", name: "Dominican Republic", dialCode: "+1809" },
  { code: "TL", name: "East Timor", dialCode: "+670" },
  { code: "EC", name: "Ecuador", dialCode: "+593" },
  { code: "EG", name: "Egypt", dialCode: "+20" },
  { code: "SV", name: "El Salvador", dialCode: "+503" },
  { code: "GQ", name: "Equatorial Guinea", dialCode: "+240" },
  { code: "ER", name: "Eritrea", dialCode: "+291" },
  { code: "EE", name: "Estonia", dialCode: "+372" },
  { code: "ET", name: "Ethiopia", dialCode: "+251" },
  { code: "FK", name: "Falkland Islands", dialCode: "+500" },
  { code: "FO", name: "Faroe Islands", dialCode: "+298" },
  { code: "FJ", name: "Fiji", dialCode: "+679" },
  { code: "FI", name: "Finland", dialCode: "+358" },
  { code: "FR", name: "France", dialCode: "+33" },
  { code: "PF", name: "French Polynesia", dialCode: "+689" },
  { code: "GA", name: "Gabon", dialCode: "+241" },
  { code: "GM", name: "Gambia", dialCode: "+220" },
  { code: "GE", name: "Georgia", dialCode: "+995" },
  { code: "DE", name: "Germany", dialCode: "+49" },
  { code: "GH", name: "Ghana", dialCode: "+233" },
  { code: "GI", name: "Gibraltar", dialCode: "+350" },
  { code: "GR", name: "Greece", dialCode: "+30" },
  { code: "GL", name: "Greenland", dialCode: "+299" },
  { code: "GD", name: "Grenada", dialCode: "+1473" },
  { code: "GU", name: "Guam", dialCode: "+1671" },
  { code: "GT", name: "Guatemala", dialCode: "+502" },
  { code: "GG", name: "Guernsey", dialCode: "+44" },
  { code: "GN", name: "Guinea", dialCode: "+224" },
  { code: "GW", name: "Guinea-Bissau", dialCode: "+245" },
  { code: "GY", name: "Guyana", dialCode: "+592" },
  { code: "HT", name: "Haiti", dialCode: "+509" },
  { code: "HN", name: "Honduras", dialCode: "+504" },
  { code: "HK", name: "Hong Kong", dialCode: "+852" },
  { code: "HU", name: "Hungary", dialCode: "+36" },
  { code: "IS", name: "Iceland", dialCode: "+354" },
  { code: "IN", name: "India", dialCode: "+91" },
  { code: "ID", name: "Indonesia", dialCode: "+62" },
  { code: "IR", name: "Iran", dialCode: "+98" },
  { code: "IQ", name: "Iraq", dialCode: "+964" },
  { code: "IE", name: "Ireland", dialCode: "+353" },
  { code: "IM", name: "Isle of Man", dialCode: "+44" },
  { code: "IL", name: "Israel", dialCode: "+972" },
  { code: "IT", name: "Italy", dialCode: "+39" },
  { code: "CI", name: "Ivory Coast", dialCode: "+225" },
  { code: "JM", name: "Jamaica", dialCode: "+1876" },
  { code: "JP", name: "Japan", dialCode: "+81" },
  { code: "JE", name: "Jersey", dialCode: "+44" },
  { code: "JO", name: "Jordan", dialCode: "+962" },
  { code: "KZ", name: "Kazakhstan", dialCode: "+7" },
  { code: "KE", name: "Kenya", dialCode: "+254" },
  { code: "KI", name: "Kiribati", dialCode: "+686" },
  { code: "XK", name: "Kosovo", dialCode: "+383" },
  { code: "KW", name: "Kuwait", dialCode: "+965" },
  { code: "KG", name: "Kyrgyzstan", dialCode: "+996" },
  { code: "LA", name: "Laos", dialCode: "+856" },
  { code: "LV", name: "Latvia", dialCode: "+371" },
  { code: "LB", name: "Lebanon", dialCode: "+961" },
  { code: "LS", name: "Lesotho", dialCode: "+266" },
  { code: "LR", name: "Liberia", dialCode: "+231" },
  { code: "LY", name: "Libya", dialCode: "+218" },
  { code: "LI", name: "Liechtenstein", dialCode: "+423" },
  { code: "LT", name: "Lithuania", dialCode: "+370" },
  { code: "LU", name: "Luxembourg", dialCode: "+352" },
  { code: "MO", name: "Macau", dialCode: "+853" },
  { code: "MK", name: "Macedonia", dialCode: "+389" },
  { code: "MG", name: "Madagascar", dialCode: "+261" },
  { code: "MW", name: "Malawi", dialCode: "+265" },
  { code: "MY", name: "Malaysia", dialCode: "+60" },
  { code: "MV", name: "Maldives", dialCode: "+960" },
  { code: "ML", name: "Mali", dialCode: "+223" },
  { code: "MT", name: "Malta", dialCode: "+356" },
  { code: "MH", name: "Marshall Islands", dialCode: "+692" },
  { code: "MR", name: "Mauritania", dialCode: "+222" },
  { code: "MU", name: "Mauritius", dialCode: "+230" },
  { code: "YT", name: "Mayotte", dialCode: "+262" },
  { code: "MX", name: "Mexico", dialCode: "+52" },
  { code: "FM", name: "Micronesia", dialCode: "+691" },
  { code: "MD", name: "Moldova", dialCode: "+373" },
  { code: "MC", name: "Monaco", dialCode: "+377" },
  { code: "MN", name: "Mongolia", dialCode: "+976" },
  { code: "ME", name: "Montenegro", dialCode: "+382" },
  { code: "MS", name: "Montserrat", dialCode: "+1664" },
  { code: "MA", name: "Morocco", dialCode: "+212" },
  { code: "MZ", name: "Mozambique", dialCode: "+258" },
  { code: "MM", name: "Myanmar", dialCode: "+95" },
  { code: "NA", name: "Namibia", dialCode: "+264" },
  { code: "NR", name: "Nauru", dialCode: "+674" },
  { code: "NP", name: "Nepal", dialCode: "+977" },
  { code: "NL", name: "Netherlands", dialCode: "+31" },
  { code: "NC", name: "New Caledonia", dialCode: "+687" },
  { code: "NZ", name: "New Zealand", dialCode: "+64" },
  { code: "NI", name: "Nicaragua", dialCode: "+505" },
  { code: "NE", name: "Niger", dialCode: "+227" },
  { code: "NG", name: "Nigeria", dialCode: "+234" },
  { code: "NU", name: "Niue", dialCode: "+683" },
  { code: "KP", name: "North Korea", dialCode: "+850" },
  { code: "MP", name: "Northern Mariana Islands", dialCode: "+1670" },
  { code: "NO", name: "Norway", dialCode: "+47" },
  { code: "OM", name: "Oman", dialCode: "+968" },
  { code: "PK", name: "Pakistan", dialCode: "+92" },
  { code: "PW", name: "Palau", dialCode: "+680" },
  { code: "PS", name: "Palestine", dialCode: "+970" },
  { code: "PA", name: "Panama", dialCode: "+507" },
  { code: "PG", name: "Papua New Guinea", dialCode: "+675" },
  { code: "PY", name: "Paraguay", dialCode: "+595" },
  { code: "PE", name: "Peru", dialCode: "+51" },
  { code: "PH", name: "Philippines", dialCode: "+63" },
  { code: "PN", name: "Pitcairn", dialCode: "+64" },
  { code: "PL", name: "Poland", dialCode: "+48" },
  { code: "PT", name: "Portugal", dialCode: "+351" },
  { code: "PR", name: "Puerto Rico", dialCode: "+1787" },
  { code: "QA", name: "Qatar", dialCode: "+974" },
  { code: "CG", name: "Republic of the Congo", dialCode: "+242" },
  { code: "RE", name: "Réunion", dialCode: "+262" },
  { code: "RO", name: "Romania", dialCode: "+40" },
  { code: "RU", name: "Russia", dialCode: "+7" },
  { code: "RW", name: "Rwanda", dialCode: "+250" },
  { code: "BL", name: "Saint Barthélemy", dialCode: "+590" },
  { code: "SH", name: "Saint Helena", dialCode: "+290" },
  { code: "KN", name: "Saint Kitts and Nevis", dialCode: "+1869" },
  { code: "LC", name: "Saint Lucia", dialCode: "+1758" },
  { code: "MF", name: "Saint Martin", dialCode: "+590" },
  { code: "PM", name: "Saint Pierre and Miquelon", dialCode: "+508" },
  { code: "VC", name: "Saint Vincent and the Grenadines", dialCode: "+1784" },
  { code: "WS", name: "Samoa", dialCode: "+685" },
  { code: "SM", name: "San Marino", dialCode: "+378" },
  { code: "ST", name: "Sao Tome and Principe", dialCode: "+239" },
  { code: "SA", name: "Saudi Arabia", dialCode: "+966" },
  { code: "SN", name: "Senegal", dialCode: "+221" },
  { code: "RS", name: "Serbia", dialCode: "+381" },
  { code: "SC", name: "Seychelles", dialCode: "+248" },
  { code: "SL", name: "Sierra Leone", dialCode: "+232" },
  { code: "SG", name: "Singapore", dialCode: "+65" },
  { code: "SX", name: "Sint Maarten", dialCode: "+1721" },
  { code: "SK", name: "Slovakia", dialCode: "+421" },
  { code: "SI", name: "Slovenia", dialCode: "+386" },
  { code: "SB", name: "Solomon Islands", dialCode: "+677" },
  { code: "SO", name: "Somalia", dialCode: "+252" },
  { code: "ZA", name: "South Africa", dialCode: "+27" },
  { code: "KR", name: "South Korea", dialCode: "+82" },
  { code: "SS", name: "South Sudan", dialCode: "+211" },
  { code: "ES", name: "Spain", dialCode: "+34" },
  { code: "LK", name: "Sri Lanka", dialCode: "+94" },
  { code: "SD", name: "Sudan", dialCode: "+249" },
  { code: "SR", name: "Suriname", dialCode: "+597" },
  { code: "SZ", name: "Swaziland", dialCode: "+268" },
  { code: "SE", name: "Sweden", dialCode: "+46" },
  { code: "CH", name: "Switzerland", dialCode: "+41" },
  { code: "SY", name: "Syria", dialCode: "+963" },
  { code: "TW", name: "Taiwan", dialCode: "+886" },
  { code: "TJ", name: "Tajikistan", dialCode: "+992" },
  { code: "TZ", name: "Tanzania", dialCode: "+255" },
  { code: "TH", name: "Thailand", dialCode: "+66" },
  { code: "TG", name: "Togo", dialCode: "+228" },
  { code: "TK", name: "Tokelau", dialCode: "+690" },
  { code: "TO", name: "Tonga", dialCode: "+676" },
  { code: "TT", name: "Trinidad and Tobago", dialCode: "+1868" },
  { code: "TN", name: "Tunisia", dialCode: "+216" },
  { code: "TR", name: "Turkey", dialCode: "+90" },
  { code: "TM", name: "Turkmenistan", dialCode: "+993" },
  { code: "TC", name: "Turks and Caicos Islands", dialCode: "+1649" },
  { code: "TV", name: "Tuvalu", dialCode: "+688" },
  { code: "VI", name: "U.S. Virgin Islands", dialCode: "+1340" },
  { code: "UG", name: "Uganda", dialCode: "+256" },
  { code: "UA", name: "Ukraine", dialCode: "+380" },
  { code: "AE", name: "United Arab Emirates", dialCode: "+971" },
  { code: "GB", name: "United Kingdom", dialCode: "+44" },
  { code: "US", name: "United States", dialCode: "+1" },
  { code: "UY", name: "Uruguay", dialCode: "+598" },
  { code: "UZ", name: "Uzbekistan", dialCode: "+998" },
  { code: "VU", name: "Vanuatu", dialCode: "+678" },
  { code: "VA", name: "Vatican City", dialCode: "+379" },
  { code: "VE", name: "Venezuela", dialCode: "+58" },
  { code: "VN", name: "Vietnam", dialCode: "+84" },
  { code: "WF", name: "Wallis and Futuna", dialCode: "+681" },
  { code: "EH", name: "Western Sahara", dialCode: "+212" },
  { code: "YE", name: "Yemen", dialCode: "+967" },
  { code: "ZM", name: "Zambia", dialCode: "+260" },
  { code: "ZW", name: "Zimbabwe", dialCode: "+263" }
];

export function parsePhoneNumber(phone: string) {
  const sortedCountries = [...COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length);
  const trimmed = phone.trim();
  for (const country of sortedCountries) {
    if (trimmed.startsWith(country.dialCode)) {
      const national = trimmed.slice(country.dialCode.length).trim();
      return { dialCode: country.dialCode, national };
    }
  }
  if (trimmed.startsWith("+")) {
    const match = trimmed.match(/^(\+\d+)\s*(.*)$/);
    if (match) {
      return { dialCode: match[1], national: match[2] };
    }
  }
  return { dialCode: "+91", national: trimmed };
}

export function createEmptyHealerProfileFormValue(
  fullName = "",
): HealerProfileFormValue {
  return {
    salutation: "Dr",
    specialization: "",
    fullName,
    photoPath: null,
    photoUrl: null,
    phoneNumber: "",
    licenseNumber: "",
    yearsExperience: "",
    bio: "",
    languages: "English",
    education: [{ school_college: "", degree: "", passing_year: "" }],
    specializationIds: [],
    primarySpecializationId: null,
    consultationModes: ["video"],
    feeAmount: "",
    isAcceptingHealies: true,
  };
}

function getValidationErrors(value: HealerProfileFormValue): string[] {
  const errors: string[] = [];

  if (!value.fullName.trim()) {
    errors.push("Please enter your full name.");
  }

  if (!value.specialization) {
    errors.push("Please select your specialization.");
  }

  if (value.salutation === "Dr" && !value.licenseNumber.trim()) {
    errors.push("License/RCI Number is required when using Dr.");
  }

  const normalizedPhone = normalizeOtpPhoneNumber(value.phoneNumber);
  if (!normalizedPhone) {
    errors.push("Please enter a valid mobile phone number.");
  }

  const yearsExperience = Number(value.yearsExperience);

  if (!Number.isFinite(yearsExperience) || yearsExperience < 0) {
    errors.push("Please enter a valid number of years of experience.");
  }



  if (
    value.languages
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean).length === 0
  ) {
    errors.push("Please enter at least one language.");
  }

  if (value.education.length === 0) {
    errors.push("Please add at least one educational qualification.");
  } else {
    for (const entry of value.education) {
      if (
        !entry.school_college.trim() ||
        !entry.degree.trim() ||
        !entry.passing_year.trim()
      ) {
        errors.push(
          "Please fill in all education fields (School/College, Degree, and Passing Year).",
        );
        break;
      }
    }
  }

  if (value.specializationIds.length === 0) {
    errors.push("Please select at least one specialization.");
  }

  if (
    value.primarySpecializationId === null ||
    !value.specializationIds.includes(value.primarySpecializationId)
  ) {
    errors.push("Please select a primary specialization.");
  }

  if (value.consultationModes.length === 0) {
    errors.push("Please select at least one consultation mode (e.g., Video, Chat).");
  }

  if (!value.feeAmount.trim()) {
    errors.push("Please enter your consultation fee.");
  } else if (!Number.isFinite(Number(value.feeAmount)) || Number(value.feeAmount) < 0) {
    errors.push("Please enter a valid positive number for your consultation fee.");
  }

  return errors;
}


export default function HealerProfileEditor({
  initialValue,
  specializationOptions,
  submitLabel,
  pending,
  succeeded = false,
  variant = "default",
  isVerifiedHealer = false,
  showRequiredFieldMarkers = false,
  onPhotoUpload,
  onSubmit,
}: HealerProfileEditorProps) {
  const isCompact = variant === "compact";
  const [value, setValue] = useState<HealerProfileFormValue>(initialValue);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const parsedPhone = parsePhoneNumber(value.phoneNumber);
  const countryOptions = [...COUNTRIES];
  if (parsedPhone.dialCode && !countryOptions.some((c) => c.dialCode === parsedPhone.dialCode)) {
    countryOptions.push({
      code: "OTHER",
      name: "Other",
      dialCode: parsedPhone.dialCode,
    });
  }

  useEffect(() => {
    setValue(initialValue);
    setPhotoMessage(null);
    setPhotoError(null);
    setValidationErrors([]);
  }, [initialValue]);

  useEffect(() => {
    if (validationErrors.length > 0) {
      setValidationErrors(getValidationErrors(value));
    }
  }, [value]);

  function toggleMode(mode: HealerConsultationMode) {
    setValue((current) => {
      const exists = current.consultationModes.includes(mode);
      const consultationModes = exists
        ? current.consultationModes.filter((entry) => entry !== mode)
        : [...current.consultationModes, mode];

      return {
        ...current,
        consultationModes:
          consultationModes.length > 0
            ? consultationModes
            : current.consultationModes,
      };
    });
  }

  function toggleSpecialization(specializationId: number) {
    setValue((current) => {
      const exists = current.specializationIds.includes(specializationId);
      const specializationIds = exists
        ? current.specializationIds.filter(
            (entry) => entry !== specializationId,
          )
        : [...current.specializationIds, specializationId];

      return {
        ...current,
        specializationIds,
        primarySpecializationId: exists
          ? current.primarySpecializationId === specializationId
            ? (specializationIds[0] ?? null)
            : current.primarySpecializationId
          : (current.primarySpecializationId ?? specializationId),
      };
    });
  }

  function handlePrimarySpecializationChange(specializationId: number | null) {
    setValue((current) => {
      if (specializationId === null) {
        return {
          ...current,
          specializationIds: [],
          primarySpecializationId: null,
        };
      }

      return {
        ...current,
        specializationIds: current.specializationIds.includes(specializationId)
          ? current.specializationIds
          : [...current.specializationIds, specializationId],
        primarySpecializationId: specializationId,
      };
    });
  }

  async function handlePhotoSelection(file: File | null) {
    if (!file) {
      return;
    }

    setUploadingPhoto(true);
    setPhotoMessage(null);
    setPhotoError(null);

    try {
      const uploadedPhoto = await onPhotoUpload(file);

      setValue((current) => ({
        ...current,
        photoPath: uploadedPhoto.photoPath,
        photoUrl: uploadedPhoto.photoUrl,
      }));
      setPhotoMessage(
        "Photo uploaded. Save changes to publish it to your profile.",
      );
    } catch (error) {
      setPhotoError(
        error instanceof Error
          ? error.message
          : "Failed to upload the profile photo.",
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  function handlePhotoRemoval() {
    setValue((current) => ({
      ...current,
      photoPath: null,
      photoUrl: null,
    }));
    setPhotoError(null);
    setPhotoMessage("Photo removed. Save changes to update your profile.");
  }

  function renderLabel(
    text: string,
    isRequired: boolean = false,
  ): ReactNode {
    return (
      <span className={styles.label}>
        {text}
        {showRequiredFieldMarkers && isRequired ? (
          <span className={styles.requiredMarker} aria-hidden="true">
            *
          </span>
        ) : null}
      </span>
    );
  }

  return (
    <form
      className={`${styles.form} ${isCompact ? styles.formCompact : ""}`.trim()}
      onSubmit={async (event) => {
        event.preventDefault();
        const nextValidationErrors = getValidationErrors(value);

        if (nextValidationErrors.length > 0) {
          setValidationErrors(nextValidationErrors);
          return;
        }

        await onSubmit(value);
      }}
    >
      <AnimatePresence>
        {validationErrors.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.98 }}
            transition={{ duration: 0.25 }}
            className={styles.validationCard}
          >
            <div className={styles.validationHeader}>
              <AlertCircle className={styles.validationHeaderIcon} size={18} />
              <p className={styles.validationTitle}>
                Please fix these before saving
              </p>
            </div>
            <ul className={styles.validationList}>
              {validationErrors.map((entry) => (
                <li key={entry} className={styles.validationItem}>
                  {entry}
                </li>
              ))}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Identity</p>
            <h3 className={styles.sectionTitle}>Profile basics</h3>
          </div>
          <p className={styles.sectionBody}>
            Keep your credentials and public-facing identity easy to scan.
          </p>
        </div>

        <div
          className={`${styles.photoSection} ${isCompact ? styles.photoSectionCompact : ""}`}
        >
          <div className={styles.photoPreview}>
            <div className={styles.photoFrame}>
              <ProfilePhoto
                src={value.photoUrl}
                alt={
                  value.fullName
                    ? `${value.fullName} profile photo`
                    : "Healer profile photo"
                }
                size="lg"
              />
              {isVerifiedHealer && value.photoUrl ? (
                <span
                  className={styles.verifiedPhotoBadge}
                  aria-label="Verified healer"
                >
                  <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                    <path d="M5.2 10.4 8.5 13.6 15.1 6.8" />
                  </svg>
                </span>
              ) : null}
              {value.photoUrl || value.photoPath ? (
                <button
                  type="button"
                  className={styles.photoRemoveButton}
                  onClick={handlePhotoRemoval}
                  disabled={pending || uploadingPhoto}
                  aria-label="Remove healer profile photo"
                >
                  <Trash2 size={16} />
                </button>
              ) : null}
            </div>
            <div className={styles.photoCopy}>
              <span className={styles.label}>Profile photo</span>
              <p className={styles.photoBody}>
                Add a clear headshot so healies can recognize and trust your
                profile.
              </p>
              <label className={styles.photoButton}>
                <input
                  className={styles.fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    void handlePhotoSelection(event.target.files?.[0] ?? null);
                    event.currentTarget.value = "";
                  }}
                  disabled={pending || uploadingPhoto}
                />
                {uploadingPhoto ? (
                  <span className={styles.uploadBtnContent}>
                    <span className={styles.loadingSpinnerBtn} />
                    <span>Uploading...</span>
                  </span>
                ) : (
                  <span className={styles.uploadBtnContent}>
                    <Upload size={14} />
                    <span>{value.photoUrl ? "Replace photo" : "Upload photo"}</span>
                  </span>
                )}
              </label>
            </div>
          </div>

          <AnimatePresence>
            {photoMessage ? (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={styles.photoMessage}
              >
                <Check size={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                {photoMessage}
              </motion.p>
            ) : null}
            {photoError ? (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={styles.photoError}
              >
                <AlertCircle size={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                {photoError}
              </motion.p>
            ) : null}
          </AnimatePresence>
        </div>

        <div className={styles.grid}>
          <div className={styles.namePrefixRow}>
            <label className={`${styles.field} ${styles.salutationField}`}>
              {renderLabel("Salutation", true)}
              <select
                className={`${styles.input} ${styles.salutationSelect}`}
                value={value.salutation}
                onChange={(event) =>
                  setValue((current) => ({
                    ...current,
                    salutation: event.target.value as HealerSalutation,
                  }))
                }
              >
                {HEALER_SALUTATION_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option === "Dr" ? "Dr." : option}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              {renderLabel("Full name", true)}
              <input
                className={styles.input}
                value={value.fullName}
                autoComplete="name"
                onChange={(event) =>
                  setValue((current) => ({
                    ...current,
                    fullName: event.target.value,
                  }))
                }
                placeholder="Jane Doe"
              />
            </label>
          </div>

          <div className={styles.field}>
            {renderLabel("Specialization", true)}
            <div className={styles.specializationRadioGroup}>
              {HEALER_SPECIALIZATION_OPTIONS.map((option) => (
                <label
                  key={option}
                  className={`${styles.specializationRadioOption} ${
                    value.specialization === option
                      ? styles.specializationRadioOptionSelected
                      : ""
                  }`}
                >
                  <input
                    className={styles.radio}
                    type="radio"
                    name="healer-specialization"
                    value={option}
                    checked={value.specialization === option}
                    onChange={() =>
                      setValue((current) => ({
                        ...current,
                        specialization: option,
                      }))
                    }
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </div>

          <label className={styles.field}>
            {renderLabel("License/RCI Number", value.salutation === "Dr")}
            <input
              className={styles.input}
              value={value.licenseNumber}
              required={value.salutation === "Dr"}
              autoCorrect="off"
              autoCapitalize="none"
              onChange={(event) =>
                setValue((current) => ({
                  ...current,
                  licenseNumber: event.target.value,
                }))
              }
              placeholder="MED-12345"
            />
          </label>

          <div className={styles.field}>
            {renderLabel("Mobile number", true)}
            <div className={styles.phoneInputContainer}>
              <div className={styles.countrySelectWrapper}>
                <select
                  className={styles.countrySelect}
                  value={parsedPhone.dialCode}
                  onChange={(event) => {
                    const newDial = event.target.value;
                    const combined = `${newDial}${parsedPhone.national}`;
                    setValue((current) => ({
                      ...current,
                      phoneNumber: combined,
                    }));
                  }}
                  aria-label="Country Dial Code"
                >
                  {countryOptions.map((country) => (
                    <option key={`${country.code}-${country.dialCode}`} value={country.dialCode}>
                      {country.dialCode} ({country.code})
                    </option>
                  ))}
                </select>
                <div className={styles.countrySelectArrow}>
                  <ChevronDown size={16} />
                </div>
              </div>
              <input
                className={`${styles.input} ${styles.phoneInput}`}
                type="tel"
                autoComplete="tel"
                value={parsedPhone.national}
                onChange={(event) => {
                  const newNat = event.target.value;
                  const combined = `${parsedPhone.dialCode}${newNat}`;
                  setValue((current) => ({
                    ...current,
                    phoneNumber: combined,
                  }));
                }}
                placeholder="98765 43210"
              />
            </div>
          </div>

          <label className={styles.field}>
            {renderLabel("Years of experience", true)}
            <input
              className={styles.input}
              inputMode="numeric"
              value={value.yearsExperience}
              onChange={(event) =>
                setValue((current) => ({
                  ...current,
                  yearsExperience: event.target.value,
                }))
              }
              placeholder="8"
            />
          </label>

          <label className={styles.field}>
            {renderLabel("Languages", true)}
            <input
              className={styles.input}
              value={value.languages}
              onChange={(event) =>
                setValue((current) => ({
                  ...current,
                  languages: event.target.value,
                }))
              }
              placeholder="English, Hindi"
            />
          </label>

          <div className={styles.field}>
            {renderLabel("Consultation fee", true)}
            <div className={styles.feeInputContainer}>
              <span className={styles.feeCurrencyPrefix}>₹</span>
              <input
                className={`${styles.input} ${styles.feeInput}`}
                inputMode="decimal"
                value={value.feeAmount}
                onChange={(event) =>
                  setValue((current) => ({
                    ...current,
                    feeAmount: event.target.value,
                  }))
                }
                placeholder="1200"
              />
            </div>
          </div>
        </div>
      </section>

      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Listing</p>
            <h3 className={styles.sectionTitle}>Bio and positioning</h3>
          </div>
          <p className={styles.sectionBody}>
            Summarize your practice clearly so healies can quickly understand
            your fit.
          </p>
        </div>

        <label className={styles.field}>
          {renderLabel("Bio and services summary")}
          <textarea
            className={styles.textarea}
            value={value.bio}
            onChange={(event) =>
              setValue((current) => ({ ...current, bio: event.target.value }))
            }
            placeholder="Describe the kind of support you offer, who you commonly work with, and what healies can expect."
          />
        </label>
      </section>

      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Education</p>
            <h3 className={styles.sectionTitle}>
              Qualifications & Certifications
              {showRequiredFieldMarkers ? (
                <span className={styles.requiredMarker} aria-hidden="true">
                  *
                </span>
              ) : null}
            </h3>
          </div>
          <p className={styles.sectionBody}>
            Add details about your educational degrees, medical qualifications,
            and certifications.
          </p>
        </div>

        <div className={styles.field}>
          <div className={styles.educationList}>
            <AnimatePresence initial={false}>
              {value.education.map((entry, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, height: 0, y: 15 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -15 }}
                  transition={{ duration: 0.25 }}
                  className={styles.educationItem}
                >
                  <label className={styles.field}>
                    {renderLabel("Degree / Certificate", true)}
                    <input
                      className={styles.input}
                      value={entry.degree}
                      onChange={(event) => {
                        const updated = [...value.education];
                        updated[index] = {
                          ...updated[index],
                          degree: event.target.value,
                        };
                        setValue((current) => ({
                          ...current,
                          education: updated,
                        }));
                      }}
                      placeholder="MBBS, MD, Certification"
                    />
                  </label>

                  <label className={styles.field}>
                    {renderLabel("School / College / University", true)}
                    <input
                      className={styles.input}
                      value={entry.school_college}
                      onChange={(event) => {
                        const updated = [...value.education];
                        updated[index] = {
                          ...updated[index],
                          school_college: event.target.value,
                        };
                        setValue((current) => ({
                          ...current,
                          education: updated,
                        }));
                      }}
                      placeholder="All India Institute of Medical Sciences"
                    />
                  </label>

                  <label className={styles.field}>
                    {renderLabel("Passing Year", true)}
                    <input
                      className={styles.input}
                      inputMode="numeric"
                      maxLength={4}
                      pattern="\d{4}"
                      value={entry.passing_year}
                      onChange={(event) => {
                        const updated = [...value.education];
                        updated[index] = {
                          ...updated[index],
                          passing_year: event.target.value,
                        };
                        setValue((current) => ({
                          ...current,
                          education: updated,
                        }));
                      }}
                      placeholder="2020"
                    />
                  </label>

                  <button
                    type="button"
                    className={styles.educationDeleteButton}
                    onClick={() => {
                      const updated = value.education.filter(
                        (_, i) => i !== index,
                      );
                      setValue((current) => ({ ...current, education: updated }));
                    }}
                    title="Remove qualification"
                  >
                    <Trash2 size={18} />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <button
            type="button"
            className={styles.educationAddButton}
            onClick={() => {
              setValue((current) => ({
                ...current,
                education: [
                  ...current.education,
                  { school_college: "", degree: "", passing_year: "" },
                ],
              }));
            }}
          >
            <Plus size={16} />
            <span>Add Qualification / Certification</span>
          </button>
        </div>
      </section>

      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Practice</p>
            <h3 className={styles.sectionTitle}>
              Clinical focus and availability
            </h3>
          </div>
          <p className={styles.sectionBody}>
            Highlight your key focus areas and keep your listing availability
            current.
          </p>
        </div>

        <div className={styles.practiceContainer}>
          <div className={styles.field}>
            {renderLabel("Expertise", true)}
            <div className={styles.specializationsGrid}>
              {specializationOptions.map((option) => {
                const selected = value.specializationIds.includes(option.id);

                return (
                  <div
                    key={option.id}
                    className={`${styles.optionCard} ${selected ? styles.optionCardSelected : ""}`}
                  >
                    <label className={styles.optionChoice}>
                      <input
                        className={styles.checkbox}
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleSpecialization(option.id)}
                      />
                      <div className={styles.optionCopy}>
                        <span>{option.name}</span>
                      </div>
                    </label>
                    {selected ? (
                      <label className={styles.primarySelector}>
                        <input
                          className={styles.radio}
                          type="radio"
                          name="primary-specialization"
                          checked={value.primarySpecializationId === option.id}
                          onChange={() =>
                            setValue((current) => ({
                              ...current,
                              primarySpecializationId: option.id,
                            }))
                          }
                        />
                        <span>Primary</span>
                      </label>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div className={styles.field}>
            {renderLabel("Consultation modes", true)}
            <div className={styles.optionGrid}>
              {CONSULTATION_OPTIONS.map((option) => {
                const selected = value.consultationModes.includes(option.value);
                return (
                  <label
                    key={option.value}
                    className={`${styles.optionCard} ${selected ? styles.optionCardSelected : ""}`}
                  >
                    <input
                      className={styles.checkbox}
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleMode(option.value)}
                    />
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <label
            className={`${styles.toggleRow} ${value.isAcceptingHealies ? styles.toggleRowSelected : ""}`}
          >
            <div className={styles.switchWrapper}>
              <input
                className={styles.visuallyHidden}
                type="checkbox"
                checked={value.isAcceptingHealies}
                onChange={(event) =>
                  setValue((current) => ({
                    ...current,
                    isAcceptingHealies: event.target.checked,
                  }))
                }
              />
              <div className={styles.switchSlider} />
            </div>
            <span className={styles.toggleRowLabel}>I am currently accepting new healies on SheHealy</span>
          </label>
        </div>
      </section>

      <div className={styles.formFooter}>
        <div className={styles.footerNoteContainer}>
          <p className={styles.footerNote}>
            Changes update your directory listing and operational healer settings.
          </p>
          {showRequiredFieldMarkers ? (
            <p className={styles.footerNote}>The fields marked as * are mandatory.</p>
          ) : null}
        </div>
        <button
          className={styles.submitButton}
          type="submit"
          disabled={pending || uploadingPhoto || succeeded}
        >
          {pending ? (
            <span className={styles.buttonContent} aria-live="polite">
              <span className={styles.loadingSpinner} aria-hidden="true" />
              <span>Saving...</span>
            </span>
          ) : succeeded ? (
            <span className={styles.buttonContent} aria-live="polite">
              <span className={styles.saveSuccessIcon} aria-hidden="true" />
              <span>Saved</span>
            </span>
          ) : (
            submitLabel
          )}
        </button>
      </div>
    </form>
  );
}
