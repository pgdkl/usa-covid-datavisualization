/**
 * Deterministic mini dataset for UI tests. Mirrors the prepared dataset
 * shape with seven countries (USA, IND, ITA, GBR, FRA, BRA, NZL) and the
 * World aggregate, twelve daily rows (2020-03-01 to 2020-03-12), some null
 * values and countries that cross 100 cases/deaths on different dates.
 * New Zealand never reaches 100 cases or 100 deaths.
 */

export const FIXTURE_DATES = [
    '2020-03-01',
    '2020-03-02',
    '2020-03-03',
    '2020-03-04',
    '2020-03-05',
    '2020-03-06',
    '2020-03-07',
    '2020-03-08',
    '2020-03-09',
    '2020-03-10',
    '2020-03-11',
    '2020-03-12',
];

/**
 * Round a number to a fixed number of decimals.
 *
 * @param {number} value - Raw number.
 * @param {number} decimals - Decimal places.
 * @returns {number} Rounded value.
 */
function round(value, decimals) {
    const factor = 10 ** decimals;
    return Math.round(value * factor) / factor;
}

const PROFILES = {
    USA: {
        location: 'United States',
        continent: 'North America',
        population: 331002651,
        totalCases: [70, 95, 130, 210, 320, 480, 700, 1000, 1800, 2900, 4000, 5130],
        totalDeaths: [0, 1, 5, 11, 19, 30, 45, 65, 90, 120, 160, 210],
        newCasesSmoothed: [8, null, 24, 42, 66, 95, 132, 180, 214, 232, 250, 265.4],
        newDeathsSmoothed: [0, 0, 1, 2, 4, 6, 9, 13, 18, 22, 27, 32.1],
    },
    ITA: {
        location: 'Italy',
        continent: 'Europe',
        population: 60461826,
        totalCases: [1694, 2036, 2502, 3089, 3858, 4636, 5883, 7375, 9172, 10149, 12462, 15113],
        totalDeaths: [null, 7, 12, 25, 45, 79, 101, 140, 180, 233, 340, 463],
        newCasesSmoothed: [210, 280, 360, 470, 590, 720, 880, 1080, 1290, 1420, 1600, 1768.6],
        newDeathsSmoothed: [2, 3, 4, 6, 10, 16, 22, 30, 38, 50, 66, 82.4],
    },
    IND: {
        location: 'India',
        continent: 'Asia',
        population: 1380004385,
        totalCases: [3, 5, 6, 28, 30, 31, 34, 45, 110, 140, 180, 260],
        totalDeaths: [0, 0, 0, 1, 2, 4, 6, 9, 12, 18, 25, 32],
        newCasesSmoothed: [1, 1, 2, 3, 4, 5, 6, 8, 12, 16, 20, 24],
        newDeathsSmoothed: [0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 4],
    },
    GBR: {
        location: 'United Kingdom',
        continent: 'Europe',
        population: 67886011,
        totalCases: [40, 51, 85, 115, 163, 206, 273, 321, 373, 456, 590, 690],
        totalDeaths: [0, 0, 2, 5, 10, 18, 30, 50, 75, 110, 150, 190],
        newCasesSmoothed: [2, 3, 5, 12, 22, 30, 45, 60, 85, 110, 135, 143.2],
        newDeathsSmoothed: [0, 0, 0, 1, 2, 3, 4, 6, 9, 12, 16, 20.5],
    },
    FRA: {
        location: 'France',
        continent: 'Europe',
        population: 65273511,
        totalCases: [100, 130, 191, 212, 285, 423, 613, 716, 949, 1209, 1784, 2281],
        totalDeaths: [0, 1, 3, 6, 12, 20, 33, 55, 78, 95, 110, 130],
        newCasesSmoothed: [55, 70, 95, 130, 180, 260, 340, 420, 470, 520, 540, 512.8],
        newDeathsSmoothed: [0, 0, 1, 1, 2, 3, 4, 6, 8, 10, 12, 14.2],
    },
    BRA: {
        location: 'Brazil',
        continent: 'South America',
        population: 212559417,
        totalCases: [2, 2, 5, 13, 98, 104, 130, 151, 162, 200, 234, 290],
        totalDeaths: [0, 0, 0, 0, 1, 1, 2, 3, 5, 7, 9, 12],
        newCasesSmoothed: [0, 0, 1, 2, 10, 14, 18, 24, 30, 38, 46, 57.4],
        newDeathsSmoothed: [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1.5, 2.1],
    },
    NZL: {
        location: 'New Zealand',
        continent: 'Oceania',
        population: 4822233,
        totalCases: [5, 5, 5, 5, 5, 5, 5, 5, 5, 20, 28, 60],
        totalDeaths: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        newCasesSmoothed: [0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 5, 7.2],
        newDeathsSmoothed: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    OWID_WRL: {
        location: 'World',
        continent: null,
        population: 7794798739,
        totalCases: [89000, 91000, 93000, 95000, 98000, 101000, 105000, 109000, 114000, 119000, 130000, 142000],
        totalDeaths: [3000, 3100, 3200, 3300, 3450, 3600, 3800, 4000, 4200, 4500, 4900, 5400],
        newCasesSmoothed: [3000, 3200, 3400, 3600, 3800, 4100, 4500, 4900, 5300, 5800, 6500, 7200.5],
        newDeathsSmoothed: [80, 90, 100, 110, 120, 130, 150, 170, 190, 210, 240, 270.5],
    },
};

/**
 * Compute the daily change for a cumulative series.
 *
 * @param {Array<number | null>} series - Cumulative values.
 * @param {number} index - Row index.
 * @returns {number | null} Daily change (or null when the current value is missing).
 */
function dailyChange(series, index) {
    const current = series[index];
    if (current === null || current === undefined) return null;
    let previous = 0;
    for (let back = index - 1; back >= 0; back -= 1) {
        if (series[back] !== null && series[back] !== undefined) {
            previous = series[back];
            break;
        }
    }
    return Math.max(0, current - previous);
}

/**
 * Build one normalised data row for a country profile.
 *
 * @param {object} profile - Country profile arrays.
 * @param {number} index - Row index.
 * @returns {object} Prepared-format row with all 12 metric fields.
 */
function buildRow(profile, index) {
    const totalCases = profile.totalCases[index];
    const totalDeaths = profile.totalDeaths[index];
    const newCases = dailyChange(profile.totalCases, index);
    const newDeaths = dailyChange(profile.totalDeaths, index);
    const newCasesSmoothed = profile.newCasesSmoothed[index];
    const newDeathsSmoothed = profile.newDeathsSmoothed[index];
    const perMillion = (value) =>
        value === null || value === undefined ? null : round((value / profile.population) * 1e6, 3);

    return {
        date: FIXTURE_DATES[index],
        new_cases: newCases,
        new_deaths: newDeaths,
        total_cases: totalCases,
        total_deaths: totalDeaths,
        new_cases_smoothed: newCasesSmoothed,
        new_deaths_smoothed: newDeathsSmoothed,
        new_cases_per_million: perMillion(newCases),
        new_cases_smoothed_per_million: perMillion(newCasesSmoothed),
        new_deaths_per_million: perMillion(newDeaths),
        new_deaths_smoothed_per_million: perMillion(newDeathsSmoothed),
        total_cases_per_million: perMillion(totalCases),
        total_deaths_per_million: perMillion(totalDeaths),
    };
}

/**
 * Create a fresh fixture dataset in the prepared data shape.
 *
 * @returns {{ meta: object, countries: Record<string, object> }} Fixture dataset.
 */
export function createFixture() {
    const countries = {};
    for (const [code, profile] of Object.entries(PROFILES)) {
        countries[code] = {
            location: profile.location,
            continent: profile.continent,
            population: profile.population,
            data: FIXTURE_DATES.map((_, index) => buildRow(profile, index)),
        };
    }
    return {
        meta: {
            source: 'UI test fixture',
            locations: Object.keys(countries).length,
            startDate: FIXTURE_DATES[0],
            endDate: FIXTURE_DATES[FIXTURE_DATES.length - 1],
            fields: [
                'date',
                'new_cases',
                'new_deaths',
                'total_cases',
                'total_deaths',
                'new_cases_smoothed',
                'new_deaths_smoothed',
                'new_cases_per_million',
                'new_cases_smoothed_per_million',
                'new_deaths_per_million',
                'new_deaths_smoothed_per_million',
                'total_cases_per_million',
                'total_deaths_per_million',
            ],
        },
        countries,
    };
}

/** Non-aggregate country codes available in the fixture, sorted by label. */
export const FIXTURE_COUNTRY_CODES = ['BRA', 'FRA', 'GBR', 'IND', 'ITA', 'NZL', 'USA'];
