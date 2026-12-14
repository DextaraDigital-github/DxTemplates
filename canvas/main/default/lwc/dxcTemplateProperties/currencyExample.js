// Currency example formatting for template properties, matching DxCurrencyFormat.cls and per-template style rules.
const SYMBOLS = {
    USD: '$',
    CAD: '$',
    AUD: '$',
    NZD: '$',
    SGD: '$',
    HKD: '$',
    MXN: '$',
    EUR: '€',
    GBP: '£',
    INR: '₹',
    JPY: '¥',
    CNY: '¥',
    THB: '฿',
    TRY: '₺',
    RUB: '₽',
    KRW: '₩',
    VND: '₫',
    NGN: '₦',
    ILS: '₪',
    UAH: '₴',
    PHP: '₱',
    KZT: '₸',
    MNT: '₮',
    GEL: '₾',
    AZN: '₼',
    AMD: '֏',
    BDT: '৳',
    KHR: '៛',
    LAK: '₭',
    PYG: '₲',
    GHS: '₵',
    CRC: '₡'
};

const COUNTRY_SYMBOLS = {
    USD: 'US$',
    CAD: 'C$',
    AUD: 'A$',
    NZD: 'NZ$',
    SGD: 'S$',
    HKD: 'HK$',
    MXN: 'MX$',
    CNY: 'CN¥',
    JPY: 'JP¥'
};

const ZERO_DECIMAL_CURRENCIES = new Set([
    'JPY', 'KRW', 'VND', 'CLP', 'ISK', 'UGX', 'RWF', 'PYG',
    'XAF', 'XOF', 'XPF', 'KMF', 'GNF', 'DJF', 'BIF', 'VUV'
]);

export function prefixForStyle(isoCode, style = 'symbol') {
    const code = String(isoCode || '').trim().toUpperCase();
    if (!code) {
        return '';
    }
    const normalizedStyle = String(style || 'symbol').trim().toLowerCase();
    const effectiveStyle = normalizedStyle === 'code' || normalizedStyle === 'country' || normalizedStyle === 'symbol'
        ? normalizedStyle
        : 'symbol';
    if (effectiveStyle === 'code') {
        return `${code} `;
    }
    if (effectiveStyle === 'country') {
        return COUNTRY_SYMBOLS[code] || SYMBOLS[code] || `${code} `;
    }
    return SYMBOLS[code] || `${code} `;
}

export function formatCurrencyExample(isoCode, style = 'symbol', amount = 1250) {
    const code = String(isoCode || 'USD').trim().toUpperCase() || 'USD';
    const decimals = ZERO_DECIMAL_CURRENCIES.has(code) ? 0 : 2;
    const formattedNumber = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    }).format(amount);
    const prefix = prefixForStyle(code, style);
    return `${prefix}${formattedNumber}`;
}
