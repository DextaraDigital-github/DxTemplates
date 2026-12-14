/**
 * Verified currency symbols printable by the PDF engine:
 * - Built-in PDF fonts: $, ¢, £, ¥, € and plain ASCII Latin notations (Fr, kr, Rp, RM, R)
 * - DxCurrencyFonts static resource mapped in DisplayPDFController.buildCurrencyFontMap():
 *   U+20A0..U+20C0 (excluding U+20AC Euro which is built-in), U+058F, U+060B, U+09F2, U+09F3, U+0E3F, U+17DB, U+FDFC.
 * Every code point is listed explicitly; no unassigned code points are included.
 */

const ISO_NAME_OVERRIDES = {
    USD: 'US Dollar',
    CAD: 'Canadian Dollar',
    AUD: 'Australian Dollar',
    NZD: 'New Zealand Dollar',
    SGD: 'Singapore Dollar',
    HKD: 'Hong Kong Dollar',
    MXN: 'Mexican Peso',
    ARS: 'Argentine Peso',
    CLP: 'Chilean Peso',
    COP: 'Colombian Peso',
    TWD: 'New Taiwan Dollar',
    EUR: 'Euro',
    GBP: 'British Pound',
    EGP: 'Egyptian Pound',
    LBP: 'Lebanese Pound',
    JPY: 'Japanese Yen',
    CNY: 'Chinese Yuan',
    INR: 'Indian Rupee',
    CHF: 'Swiss Franc',
    TRY: 'Turkish Lira',
    RUB: 'Russian Ruble',
    PKR: 'Pakistani Rupee',
    LKR: 'Sri Lankan Rupee',
    NPR: 'Nepalese Rupee',
    MUR: 'Mauritian Rupee',
    SCR: 'Seychellois Rupee',
    SEK: 'Swedish Krona',
    NOK: 'Norwegian Krone',
    DKK: 'Danish Krone',
    ISK: 'Icelandic Krona',
    SAR: 'Saudi Riyal',
    IRR: 'Iranian Rial',
    OMR: 'Omani Rial',
    YER: 'Yemeni Rial',
    QAR: 'Qatari Riyal'
};

export const COMMON_CURRENCY_CODES = ['USD', 'EUR', 'GBP', 'JPY', 'INR', 'CHF', 'TRY', 'RUB'];

export const CURRENCY_CATALOG = [
    // Built-in PDF fonts
    {
        id: 'U+0024',
        symbol: '$',
        codePoint: 'U+0024',
        isoCodes: ['USD', 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'MXN', 'ARS', 'CLP', 'COP', 'TWD'],
        names: ['US Dollar', 'Dollar Sign', 'Dollar'],
        keywords: ['dollar', 'usa', 'america', 'buck', 'cad', 'aud', 'nzd', 'sgd', 'hkd', 'mxn']
    },
    {
        id: 'U+00A2',
        symbol: '¢',
        codePoint: 'U+00A2',
        isoCodes: ['USD'],
        names: ['Cent Sign', 'Cent'],
        keywords: ['cent', 'cents', 'penny', 'minor']
    },
    {
        id: 'U+00A3',
        symbol: '£',
        codePoint: 'U+00A3',
        isoCodes: ['GBP', 'EGP', 'LBP', 'SDG', 'SYP', 'FKP', 'GIP', 'SHP'],
        names: ['British Pound', 'Pound Sign', 'Pound Sterling'],
        keywords: ['pound', 'sterling', 'uk', 'britain', 'england', 'gbp']
    },
    {
        id: 'U+00A5',
        symbol: '¥',
        codePoint: 'U+00A5',
        isoCodes: ['JPY', 'CNY'],
        names: ['Japanese Yen / Chinese Yuan', 'Yen Sign', 'Yuan Sign'],
        keywords: ['yen', 'yuan', 'japan', 'china', 'renminbi', 'rmb', 'jpy', 'cny']
    },
    {
        id: 'U+20AC',
        symbol: '€',
        codePoint: 'U+20AC',
        isoCodes: ['EUR'],
        names: ['Euro', 'Euro Sign'],
        keywords: ['euro', 'europe', 'eu', 'eur']
    },

    // DxCurrencyFonts: U+20A0..U+20C0 (excluding U+20AC above)
    {
        id: 'U+20A0',
        symbol: '₠',
        codePoint: 'U+20A0',
        isoCodes: ['XEU'],
        names: ['Euro-Currency Sign', 'ECU'],
        keywords: ['ecu', 'european', 'currency']
    },
    {
        id: 'U+20A1',
        symbol: '₡',
        codePoint: 'U+20A1',
        isoCodes: ['CRC', 'SVC'],
        names: ['Costa Rican Colon', 'Colon Sign'],
        keywords: ['colon', 'costa rica', 'el salvador', 'crc']
    },
    {
        id: 'U+20A2',
        symbol: '₢',
        codePoint: 'U+20A2',
        isoCodes: ['BRB'],
        names: ['Cruzeiro Sign', 'Cruzeiro'],
        keywords: ['cruzeiro', 'brazil', 'historical']
    },
    {
        id: 'U+20A3',
        symbol: '₣',
        codePoint: 'U+20A3',
        isoCodes: ['FRF'],
        names: ['French Franc Sign', 'French Franc'],
        keywords: ['franc', 'france', 'historical']
    },
    {
        id: 'U+20A4',
        symbol: '₤',
        codePoint: 'U+20A4',
        isoCodes: ['ITL'],
        names: ['Lira Sign', 'Lira'],
        keywords: ['lira', 'italy', 'malta', 'historical']
    },
    {
        id: 'U+20A5',
        symbol: '₥',
        codePoint: 'U+20A5',
        isoCodes: ['USD'],
        names: ['Mill Sign', 'Mill'],
        keywords: ['mill', 'tenth of a cent']
    },
    {
        id: 'U+20A6',
        symbol: '₦',
        codePoint: 'U+20A6',
        isoCodes: ['NGN'],
        names: ['Nigerian Naira', 'Naira Sign'],
        keywords: ['naira', 'nigeria', 'ngn']
    },
    {
        id: 'U+20A7',
        symbol: '₧',
        codePoint: 'U+20A7',
        isoCodes: ['ESP'],
        names: ['Peseta Sign', 'Peseta'],
        keywords: ['peseta', 'spain', 'historical']
    },
    {
        id: 'U+20A8',
        symbol: '₨',
        codePoint: 'U+20A8',
        isoCodes: ['PKR', 'LKR', 'NPR', 'MUR', 'SCR'],
        names: ['Rupee Sign', 'Rupee'],
        keywords: ['rupee', 'pakistan', 'sri lanka', 'nepal', 'mauritius', 'seychelles', 'rs']
    },
    {
        id: 'U+20A9',
        symbol: '₩',
        codePoint: 'U+20A9',
        isoCodes: ['KRW', 'KPW'],
        names: ['South Korean Won', 'Won Sign'],
        keywords: ['won', 'korea', 'krw']
    },
    {
        id: 'U+20AA',
        symbol: '₪',
        codePoint: 'U+20AA',
        isoCodes: ['ILS'],
        names: ['Israeli New Shekel', 'New Sheqel Sign'],
        keywords: ['shekel', 'sheqel', 'israel', 'ils']
    },
    {
        id: 'U+20AB',
        symbol: '₫',
        codePoint: 'U+20AB',
        isoCodes: ['VND'],
        names: ['Vietnamese Dong', 'Dong Sign'],
        keywords: ['dong', 'vietnam', 'vnd']
    },
    {
        id: 'U+20AD',
        symbol: '₭',
        codePoint: 'U+20AD',
        isoCodes: ['LAK'],
        names: ['Lao Kip', 'Kip Sign'],
        keywords: ['kip', 'laos', 'lak']
    },
    {
        id: 'U+20AE',
        symbol: '₮',
        codePoint: 'U+20AE',
        isoCodes: ['MNT'],
        names: ['Mongolian Tugrik', 'Tugrik Sign'],
        keywords: ['tugrik', 'togrog', 'mongolia', 'mnt']
    },
    {
        id: 'U+20AF',
        symbol: '₯',
        codePoint: 'U+20AF',
        isoCodes: ['GRD'],
        names: ['Drachma Sign', 'Drachma'],
        keywords: ['drachma', 'greece', 'historical']
    },
    {
        id: 'U+20B0',
        symbol: '₰',
        codePoint: 'U+20B0',
        isoCodes: ['DEM'],
        names: ['German Penny Sign', 'Pfennig'],
        keywords: ['penny', 'pfennig', 'germany', 'historical']
    },
    {
        id: 'U+20B1',
        symbol: '₱',
        codePoint: 'U+20B1',
        isoCodes: ['PHP'],
        names: ['Philippine Peso', 'Peso Sign'],
        keywords: ['peso', 'philippines', 'php']
    },
    {
        id: 'U+20B2',
        symbol: '₲',
        codePoint: 'U+20B2',
        isoCodes: ['PYG'],
        names: ['Paraguayan Guarani', 'Guarani Sign'],
        keywords: ['guarani', 'paraguay', 'pyg']
    },
    {
        id: 'U+20B3',
        symbol: '₳',
        codePoint: 'U+20B3',
        isoCodes: ['ARA'],
        names: ['Austral Sign', 'Austral'],
        keywords: ['austral', 'argentina', 'historical']
    },
    {
        id: 'U+20B4',
        symbol: '₴',
        codePoint: 'U+20B4',
        isoCodes: ['UAH'],
        names: ['Ukrainian Hryvnia', 'Hryvnia Sign'],
        keywords: ['hryvnia', 'ukraine', 'uah']
    },
    {
        id: 'U+20B5',
        symbol: '₵',
        codePoint: 'U+20B5',
        isoCodes: ['GHS'],
        names: ['Ghanaian Cedi', 'Cedi Sign'],
        keywords: ['cedi', 'ghana', 'ghs']
    },
    {
        id: 'U+20B6',
        symbol: '₶',
        codePoint: 'U+20B6',
        isoCodes: ['XFO'],
        names: ['Livre Tournois Sign'],
        keywords: ['livre', 'tournois', 'france', 'historical']
    },
    {
        id: 'U+20B7',
        symbol: '₷',
        codePoint: 'U+20B7',
        isoCodes: ['XSM'],
        names: ['Spesmilo Sign', 'Spesmilo'],
        keywords: ['spesmilo', 'esperanto', 'historical']
    },
    {
        id: 'U+20B8',
        symbol: '₸',
        codePoint: 'U+20B8',
        isoCodes: ['KZT'],
        names: ['Kazakhstani Tenge', 'Tenge Sign'],
        keywords: ['tenge', 'kazakhstan', 'kzt']
    },
    {
        id: 'U+20B9',
        symbol: '₹',
        codePoint: 'U+20B9',
        isoCodes: ['INR'],
        names: ['Indian Rupee', 'Indian Rupee Sign', 'Rupee'],
        keywords: ['rupee', 'india', 'inr', 'rs']
    },
    {
        id: 'U+20BA',
        symbol: '₺',
        codePoint: 'U+20BA',
        isoCodes: ['TRY'],
        names: ['Turkish Lira', 'Turkish Lira Sign'],
        keywords: ['lira', 'turkey', 'turkiye', 'try']
    },
    {
        id: 'U+20BB',
        symbol: '₻',
        codePoint: 'U+20BB',
        isoCodes: ['XNM'],
        names: ['Nordic Mark Sign'],
        keywords: ['nordic', 'mark', 'historical']
    },
    {
        id: 'U+20BC',
        symbol: '₼',
        codePoint: 'U+20BC',
        isoCodes: ['AZN'],
        names: ['Azerbaijani Manat', 'Manat Sign'],
        keywords: ['manat', 'azerbaijan', 'azn']
    },
    {
        id: 'U+20BD',
        symbol: '₽',
        codePoint: 'U+20BD',
        isoCodes: ['RUB'],
        names: ['Russian Ruble', 'Ruble Sign'],
        keywords: ['ruble', 'rouble', 'russia', 'rub']
    },
    {
        id: 'U+20BE',
        symbol: '₾',
        codePoint: 'U+20BE',
        isoCodes: ['GEL'],
        names: ['Georgian Lari', 'Lari Sign'],
        keywords: ['lari', 'georgia', 'gel']
    },
    {
        id: 'U+20BF',
        symbol: '₿',
        codePoint: 'U+20BF',
        isoCodes: ['BTC'],
        names: ['Bitcoin', 'Bitcoin Sign'],
        keywords: ['bitcoin', 'crypto', 'btc']
    },
    {
        id: 'U+20C0',
        symbol: '⃀',
        codePoint: 'U+20C0',
        isoCodes: ['KGS'],
        names: ['Kyrgyzstani Som', 'Som Sign'],
        keywords: ['som', 'kyrgyzstan', 'kgs']
    },

    // DxCurrencyFonts: additional script-specific currency code points
    {
        id: 'U+058F',
        symbol: '֏',
        codePoint: 'U+058F',
        isoCodes: ['AMD'],
        names: ['Armenian Dram', 'Armenian Dram Sign'],
        keywords: ['dram', 'armenia', 'amd']
    },
    {
        id: 'U+060B',
        symbol: '؋',
        codePoint: 'U+060B',
        isoCodes: ['AFN'],
        names: ['Afghan Afghani', 'Afghani Sign'],
        keywords: ['afghani', 'afghanistan', 'afn']
    },
    {
        id: 'U+09F2',
        symbol: '৲',
        codePoint: 'U+09F2',
        isoCodes: ['BDT'],
        names: ['Bengali Rupee Mark'],
        keywords: ['rupee', 'bengali', 'bangladesh', 'taka']
    },
    {
        id: 'U+09F3',
        symbol: '৳',
        codePoint: 'U+09F3',
        isoCodes: ['BDT'],
        names: ['Bangladeshi Taka', 'Bengali Rupee Sign'],
        keywords: ['taka', 'rupee', 'bengali', 'bangladesh', 'bdt']
    },
    {
        id: 'U+0E3F',
        symbol: '฿',
        codePoint: 'U+0E3F',
        isoCodes: ['THB'],
        names: ['Thai Baht', 'Baht Sign'],
        keywords: ['baht', 'thailand', 'thb']
    },
    {
        id: 'U+17DB',
        symbol: '៛',
        codePoint: 'U+17DB',
        isoCodes: ['KHR'],
        names: ['Cambodian Riel', 'Khmer Currency Symbol Riel'],
        keywords: ['riel', 'khmer', 'cambodia', 'khr']
    },
    {
        id: 'U+FDFC',
        symbol: '﷼',
        codePoint: 'U+FDFC',
        isoCodes: ['IRR', 'SAR', 'OMR', 'YER', 'QAR'],
        names: ['Rial Sign', 'Rial'],
        keywords: ['rial', 'riyal', 'iran', 'saudi', 'oman', 'yemen', 'qatar', 'irr', 'sar']
    },

    // Plain ASCII Latin notations (natively supported by built-in PDF fonts)
    {
        id: 'LATIN:CHF',
        symbol: 'Fr',
        codePoint: null,
        isoCodes: ['CHF'],
        names: ['Swiss Franc'],
        keywords: ['franc', 'swiss', 'switzerland', 'chf']
    },
    {
        id: 'LATIN:KR',
        symbol: 'kr',
        codePoint: null,
        isoCodes: ['SEK', 'NOK', 'DKK', 'ISK'],
        names: ['Nordic Krona / Krone'],
        keywords: ['krona', 'krone', 'sweden', 'norway', 'denmark', 'iceland', 'sek', 'nok', 'dkk', 'isk']
    },
    {
        id: 'LATIN:IDR',
        symbol: 'Rp',
        codePoint: null,
        isoCodes: ['IDR'],
        names: ['Indonesian Rupiah'],
        keywords: ['rupiah', 'indonesia', 'idr']
    },
    {
        id: 'LATIN:MYR',
        symbol: 'RM',
        codePoint: null,
        isoCodes: ['MYR'],
        names: ['Malaysian Ringgit'],
        keywords: ['ringgit', 'malaysia', 'myr']
    },
    {
        id: 'LATIN:ZAR',
        symbol: 'R',
        codePoint: null,
        isoCodes: ['ZAR'],
        names: ['South African Rand'],
        keywords: ['rand', 'south africa', 'zar']
    }
];

export function findCatalogEntryByIsoCode(isoCode) {
    const upper = String(isoCode || '').trim().toUpperCase();
    if (!upper) {
        return null;
    }
    return CURRENCY_CATALOG.find(entry => entry.isoCodes.includes(upper)) || null;
}

export function getCommonCatalogEntries() {
    const entries = [];
    for (const code of COMMON_CURRENCY_CODES) {
        const entry = findCatalogEntryByIsoCode(code);
        if (entry) {
            entries.push({ entry, isoCode: code });
        }
    }
    return entries;
}

export function matchesQuery(entry, rawQuery) {
    const query = String(rawQuery || '').trim().toLowerCase();
    if (!query) {
        return true;
    }
    if (entry.symbol.toLowerCase().includes(query)) {
        return true;
    }
    if (entry.isoCodes.some(code => code.toLowerCase().includes(query))) {
        return true;
    }
    if (entry.names.some(name => name.toLowerCase().includes(query))) {
        return true;
    }
    if (entry.keywords.some(kw => kw.toLowerCase().includes(query))) {
        return true;
    }
    if (entry.codePoint) {
        const cpLower = entry.codePoint.toLowerCase();
        const hexOnly = cpLower.replace(/^u\+/, '');
        if (cpLower.includes(query) || hexOnly.includes(query)) {
            return true;
        }
    }
    return false;
}

export function filterCurrencyCatalog(rawQuery) {
    // the common currencies first, so that Enter on "rupee" gives the Indian Rupee and not the generic Rupee sign
    const rank = entry => {
        const at = COMMON_CURRENCY_CODES.findIndex(code => entry.isoCodes.includes(code));
        return at === -1 ? COMMON_CURRENCY_CODES.length : at;
    };
    return CURRENCY_CATALOG.filter(entry => matchesQuery(entry, rawQuery)).sort((a, b) => rank(a) - rank(b));
}

export function displayNameForIso(entry, isoCode) {
    const upper = String(isoCode || '').trim().toUpperCase();
    if (upper && ISO_NAME_OVERRIDES[upper]) {
        return ISO_NAME_OVERRIDES[upper];
    }
    return (entry && entry.names && entry.names[0]) || upper;
}

export function formatCurrencyTooltip({ name, isoLabel, codePoint, isCorporate = false }) {
    const base = `${name} (${isoLabel})`;
    if (isCorporate) {
        return codePoint ? `${base} — Org corporate currency — ${codePoint}` : `${base} — Org corporate currency`;
    }
    return codePoint ? `${base} — ${codePoint}` : base;
}

export function buildOrgActiveEntries(activeCurrencies) {
    if (!Array.isArray(activeCurrencies)) {
        return [];
    }
    return activeCurrencies
        .filter(item => item && item.isoCode)
        .map(item => {
            const upper = String(item.isoCode).trim().toUpperCase();
            const entry = findCatalogEntryByIsoCode(upper);
            if (entry) {
                return {
                    entry,
                    isoCode: upper,
                    isCorporate: Boolean(item.isCorporate)
                };
            }
            return {
                entry: {
                    id: `ORG:${upper}`,
                    symbol: upper,
                    codePoint: null,
                    isoCodes: [upper],
                    names: [upper],
                    keywords: [upper.toLowerCase()]
                },
                isoCode: upper,
                isCorporate: Boolean(item.isCorporate)
            };
        });
}
