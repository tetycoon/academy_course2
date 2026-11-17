/**
 * Authoritative Indian GST State Directory and Validator (CBIC Rule 46 / Section 12 IGST Act)
 */
export const INDIAN_GST_STATES: Record<string, string> = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '26': 'Dadra & Nagar Haveli and Daman & Diu',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman & Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh (New)',
  '38': 'Ladakh',
  '97': 'Other Territory',
};

export const COMMON_STATE_ALIASES: Record<string, string> = {
  tn: '33',
  'tamil nadu': '33',
  tamilnadu: '33',
  ka: '29',
  karnataka: '29',
  mh: '27',
  maharashtra: '27',
  dl: '07',
  delhi: '07',
  kl: '32',
  kerala: '32',
  tg: '36',
  ts: '36',
  telangana: '36',
  ap: '37',
  'andhra pradesh': '37',
  up: '09',
  'uttar pradesh': '09',
  wb: '19',
  'west bengal': '19',
  gj: '24',
  gujarat: '24',
  mp: '23',
  'madhya pradesh': '23',
  rj: '08',
  rajasthan: '08',
  hr: '06',
  haryana: '06',
  pb: '03',
  punjab: '03',
  or: '21',
  odisha: '21',
  orissa: '21',
};

export interface StateValidationResult {
  isValid: boolean;
  isMissing: boolean;
  isInvalid: boolean;
  isTamilNadu: boolean;
  isInterState: boolean;
  stateCode?: string;
  stateName?: string;
  isB2B: boolean;
  reason?: string;
}

export function validateAndClassifyBillingState(
  stateInput?: string | null,
  gstin?: string | null,
): StateValidationResult {
  const cleanGstin = String(gstin || '').trim().toUpperCase();
  if (/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(cleanGstin)) {
    const code = cleanGstin.substring(0, 2);
    const name = INDIAN_GST_STATES[code] || 'Registered State';
    const isTn = code === '33';
    return {
      isValid: true,
      isMissing: false,
      isInvalid: false,
      isTamilNadu: isTn,
      isInterState: !isTn,
      stateCode: code,
      stateName: name,
      isB2B: true,
    };
  }

  const rawState = String(stateInput || '').trim();
  if (!rawState) {
    return {
      isValid: false,
      isMissing: true,
      isInvalid: false,
      isTamilNadu: false,
      isInterState: false,
      isB2B: false,
      reason: 'MISSING_BILLING_STATE',
    };
  }

  const lower = rawState.toLowerCase();

  // Check alias map
  if (COMMON_STATE_ALIASES[lower]) {
    const code = COMMON_STATE_ALIASES[lower];
    const name = INDIAN_GST_STATES[code];
    const isTn = code === '33';
    return {
      isValid: true,
      isMissing: false,
      isInvalid: false,
      isTamilNadu: isTn,
      isInterState: !isTn,
      stateCode: code,
      stateName: name,
      isB2B: false,
    };
  }

  // Check official 2-digit code
  if (INDIAN_GST_STATES[rawState]) {
    const isTn = rawState === '33';
    return {
      isValid: true,
      isMissing: false,
      isInvalid: false,
      isTamilNadu: isTn,
      isInterState: !isTn,
      stateCode: rawState,
      stateName: INDIAN_GST_STATES[rawState],
      isB2B: false,
    };
  }

  // Check official state names
  for (const [code, name] of Object.entries(INDIAN_GST_STATES)) {
    if (name.toLowerCase() === lower) {
      const isTn = code === '33';
      return {
        isValid: true,
        isMissing: false,
        isInvalid: false,
        isTamilNadu: isTn,
        isInterState: !isTn,
        stateCode: code,
        stateName: name,
        isB2B: false,
      };
    }
  }

  return {
    isValid: false,
    isMissing: false,
    isInvalid: true,
    isTamilNadu: false,
    isInterState: false,
    isB2B: false,
    reason: 'INVALID_BILLING_STATE',
  };
}
