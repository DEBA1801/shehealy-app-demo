export type IndianBankOption = {
  code: string;
  name: string;
};

export const INDIAN_BANK_OPTIONS: IndianBankOption[] = [
  { code: 'AUBL', name: 'AU Small Finance Bank Limited' },
  { code: 'AIRP', name: 'Airtel Payments Bank Limited' },
  { code: 'UTIB', name: 'Axis Bank Limited' },
  { code: 'BDBL', name: 'Bandhan Bank Limited' },
  { code: 'BARB', name: 'Bank of Baroda' },
  { code: 'BKID', name: 'Bank of India' },
  { code: 'MAHB', name: 'Bank of Maharashtra' },
  { code: 'CNRB', name: 'Canara Bank' },
  { code: 'CLBL', name: 'Capital Small Finance Bank Limited' },
  { code: 'CBIN', name: 'Central Bank of India' },
  { code: 'CIUB', name: 'City Union Bank Limited' },
  { code: 'CSBK', name: 'CSB Bank Limited' },
  { code: 'DCBL', name: 'DCB Bank Limited' },
  { code: 'DLXB', name: 'Dhanlaxmi Bank Limited' },
  { code: 'ESFB', name: 'Equitas Small Finance Bank Limited' },
  { code: 'ESMF', name: 'ESAF Small Finance Bank Limited' },
  { code: 'FDRL', name: 'Federal Bank Limited' },
  { code: 'FINF', name: 'Fincare Small Finance Bank Limited' },
  { code: 'FSFB', name: 'Fincare Small Finance Bank Limited' },
  { code: 'HDFC', name: 'HDFC Bank Limited' },
  { code: 'HSBC', name: 'Hongkong and Shanghai Banking Corporation Limited' },
  { code: 'ICIC', name: 'ICICI Bank Limited' },
  { code: 'IBKL', name: 'IDBI Bank Limited' },
  { code: 'IDFB', name: 'IDFC FIRST Bank Limited' },
  { code: 'IDIB', name: 'Indian Bank' },
  { code: 'IOBA', name: 'Indian Overseas Bank' },
  { code: 'INDB', name: 'IndusInd Bank Limited' },
  { code: 'IPPB', name: 'India Post Payments Bank Limited' },
  { code: 'JAKA', name: 'Jammu & Kashmir Bank Limited' },
  { code: 'JSFB', name: 'Jana Small Finance Bank Limited' },
  { code: 'KARB', name: 'Karnataka Bank Limited' },
  { code: 'KVBL', name: 'Karur Vysya Bank Limited' },
  { code: 'KKBK', name: 'Kotak Mahindra Bank Limited' },
  { code: 'NESF', name: 'North East Small Finance Bank Limited' },
  { code: 'NTBL', name: 'Nainital Bank Limited' },
  { code: 'PYTM', name: 'Paytm Payments Bank Limited' },
  { code: 'PSIB', name: 'Punjab & Sind Bank' },
  { code: 'PUNB', name: 'Punjab National Bank' },
  { code: 'RATN', name: 'RBL Bank Limited' },
  { code: 'SBIN', name: 'State Bank of India' },
  { code: 'SIBL', name: 'South Indian Bank Limited' },
  { code: 'SRCB', name: 'Saraswat Co-operative Bank Limited' },
  { code: 'SCBL', name: 'Standard Chartered Bank' },
  { code: 'SURY', name: 'Suryoday Small Finance Bank Limited' },
  { code: 'TMBL', name: 'Tamilnad Mercantile Bank Limited' },
  { code: 'UJVN', name: 'Ujjivan Small Finance Bank Limited' },
  { code: 'UCBA', name: 'UCO Bank' },
  { code: 'UBIN', name: 'Union Bank of India' },
  { code: 'UTKS', name: 'Utkarsh Small Finance Bank Limited' },
  { code: 'YESB', name: 'YES Bank Limited' },
];

const BANK_NAME_BY_IFSC_PREFIX = new Map(
  INDIAN_BANK_OPTIONS.map((bank) => [bank.code, bank.name])
);

export function getBankNameForIfsc(value: string | null | undefined): string | null {
  const ifscCode = value?.trim().toUpperCase() ?? '';

  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
    return null;
  }

  return BANK_NAME_BY_IFSC_PREFIX.get(ifscCode.slice(0, 4)) ?? null;
}
