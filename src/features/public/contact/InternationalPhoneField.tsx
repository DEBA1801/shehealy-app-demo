"use client";

import Image from "next/image";
import {
  KeyboardEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import PhoneInput, {
  Country,
  getCountryCallingCode,
} from "react-phone-number-input";
import en from "react-phone-number-input/locale/en.json";

type CountryOption = {
  value?: Country;
  label: string;
  divider?: boolean;
};

type CountryPickerProps = {
  value?: Country;
  onChange: (value?: Country) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  options: CountryOption[];
  disabled?: boolean;
  readOnly?: boolean;
  name?: string;
  tabIndex?: number | string;
  className?: string;
  "aria-label"?: string;
};

type InternationalPhoneFieldProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

const NUMBER_INPUT_PROPS = {
  className:
    "min-w-0 flex-1 bg-transparent px-3 text-sm text-shehealy-ink outline-none placeholder:text-shehealy-muted/70 sm:px-4",
  inputMode: "tel" as const,
};

function CountryFlag({
  country,
  countryName,
}: {
  country: Country;
  countryName: string;
}) {
  return (
    <span className="inline-flex h-4 w-6 shrink-0 overflow-hidden rounded-[0.2rem] bg-shehealy-lilac-50 shadow-[0_0_0_1px_rgba(49,41,63,0.12)]">
      <Image
        src={`/country-flags/${country}.svg`}
        alt=""
        title={`${countryName} flag`}
        width={24}
        height={16}
        unoptimized
        className="h-full w-full object-cover"
      />
    </span>
  );
}

function CountryPicker({
  value,
  onChange,
  onFocus,
  onBlur,
  options,
  disabled,
  readOnly,
  name,
  tabIndex,
  className,
  "aria-label": ariaLabel = "Phone number country",
}: CountryPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const dialogId = useId();

  const selectableOptions = useMemo(
    () =>
      options.filter(
        (option): option is CountryOption & { value: Country } =>
          Boolean(option.value) && !option.divider,
      ),
    [options],
  );

  const selectedOption =
    selectableOptions.find((option) => option.value === value) ??
    selectableOptions[0];

  const filteredOptions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();

    if (!query) {
      return selectableOptions;
    }

    return selectableOptions.filter((option) => {
      const callingCode = `+${getCountryCallingCode(option.value)}`;
      return (
        option.label.toLocaleLowerCase().includes(query) ||
        option.value.toLocaleLowerCase().includes(query) ||
        callingCode.includes(query)
      );
    });
  }, [search, selectableOptions]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    searchRef.current?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
        setSearch("");
      }
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setSearch("");
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const openPicker = () => {
    if (!disabled && !readOnly) {
      setIsOpen(true);
    }
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openPicker();
    }
  };

  const selectCountry = (country: Country) => {
    onChange(country);
    setIsOpen(false);
    setSearch("");
    triggerRef.current?.focus();
  };

  if (!selectedOption) {
    return null;
  }

  const selectedCallingCode = `+${getCountryCallingCode(
    selectedOption.value,
  )}`;
  const normalizedTabIndex =
    typeof tabIndex === "string" ? Number(tabIndex) : tabIndex;

  return (
    <div
      ref={containerRef}
      className={`relative flex shrink-0 ${className ?? ""}`}
    >
      <input
        type="hidden"
        name={name}
        value={selectedOption.value}
        readOnly
      />
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || readOnly}
        tabIndex={normalizedTabIndex}
        onClick={() => (isOpen ? setIsOpen(false) : openPicker())}
        onKeyDown={handleTriggerKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        aria-label={`${ariaLabel}: ${selectedOption.label}, ${selectedCallingCode}`}
        aria-expanded={isOpen}
        aria-controls={dialogId}
        aria-haspopup="dialog"
        className="flex min-w-[6.5rem] cursor-pointer items-center gap-1.5 rounded-l-2xl border-r border-shehealy-line px-2.5 text-sm font-semibold text-shehealy-ink transition-colors duration-200 hover:bg-shehealy-lilac-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-shehealy-lilac-400 disabled:cursor-not-allowed disabled:opacity-60 sm:min-w-[7.2rem] sm:gap-2 sm:px-3"
      >
        <CountryFlag
          country={selectedOption.value}
          countryName={selectedOption.label}
        />
        <span>{selectedCallingCode}</span>
        <ChevronDown
          aria-hidden="true"
          className={`ml-auto h-4 w-4 text-shehealy-muted transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen ? (
        <div
          id={dialogId}
          role="dialog"
          aria-label="Select phone number country"
          className="absolute left-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-shehealy-line bg-white p-2 shadow-[0_20px_55px_rgba(49,41,63,0.2)]"
        >
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-shehealy-muted"
            />
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search country or code"
              aria-label="Search countries"
              className="min-h-11 w-full rounded-xl border border-shehealy-line bg-shehealy-lilac-50/50 pl-9 pr-3 text-sm text-shehealy-ink outline-none transition focus:border-shehealy-lilac-400 focus:ring-3 focus:ring-shehealy-lilac-100"
            />
          </div>

          <ul
            aria-label="Countries"
            className="mt-2 max-h-72 space-y-0.5 overflow-y-auto overscroll-contain pr-1"
          >
            {filteredOptions.map((option) => {
              const callingCode = `+${getCountryCallingCode(option.value)}`;
              const isSelected = option.value === selectedOption.value;

              return (
                <li key={option.value}>
                  <button
                    type="button"
                    onClick={() => selectCountry(option.value)}
                    className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 ${
                      isSelected
                        ? "bg-shehealy-lilac-100 text-shehealy-ink"
                        : "text-shehealy-ink hover:bg-shehealy-lilac-50"
                    }`}
                  >
                    <CountryFlag
                      country={option.value}
                      countryName={option.label}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {option.label}
                    </span>
                    <span className="shrink-0 font-semibold text-shehealy-muted">
                      {callingCode}
                    </span>
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                      {isSelected ? (
                        <Check
                          aria-hidden="true"
                          className="h-4 w-4 text-shehealy-lilac-500"
                        />
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {filteredOptions.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-shehealy-muted">
              No countries found.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function InternationalPhoneField({
  id,
  value,
  onChange,
  disabled,
}: InternationalPhoneFieldProps) {
  return (
    <PhoneInput
      id={id}
      name="phoneNumber"
      required
      defaultCountry="IN"
      addInternationalOption={false}
      value={value}
      onChange={(nextValue) => onChange(nextValue ?? "")}
      disabled={disabled}
      labels={en}
      countrySelectComponent={CountryPicker}
      numberInputProps={NUMBER_INPUT_PROPS}
      autoComplete="tel"
      placeholder="Enter phone number"
      limitMaxLength
      className="flex min-h-12 min-w-0 w-full max-w-full rounded-2xl border border-shehealy-line bg-white transition focus-within:border-shehealy-lilac-400 focus-within:ring-4 focus-within:ring-shehealy-lilac-100"
    />
  );
}
