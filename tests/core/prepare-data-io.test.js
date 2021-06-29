import { describe, it, expect, afterEach } from 'vitest';
import { mkdtemp, readFile, rm, writeFile, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
    buildCompactDataset,
    roundTo,
    formatKilobytes,
    summarizeCompactDataset,
    writeCompactDataset,
    main,
} from '../../scripts/prepare-data.mjs';

const tempDirs = [];

async function makeTempDir() {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'covid-prepare-'));
    tempDirs.push(dir);
    return dir;
}

afterEach(async () => {
    while (tempDirs.length > 0) {
        const dir = tempDirs.pop();
        await rm(dir, { recursive: true, force: true });
    }
});

const rawFixture = {
    USA: {
        location: 'United States',
        continent: 'North America',
        population: 331002651,
        data: [
            { date: '2020-01-01', new_cases: 1.23456, total_cases: 1.23456 },
            { date: '2020-01-02', new_cases: 2, total_cases: 3 },
        ],
    },
    IND: {
        location: 'India',
        data: [{ date: '2020-01-02', new_cases: 5, total_cases: 5 }],
    },
};

describe('roundTo', () => {
    it('rounds finite numbers to three decimals by default', () => {
        expect(roundTo(1.23456)).toBe(1.235);
        expect(roundTo(20.55556)).toBe(20.556);
        expect(roundTo(35.60812)).toBe(35.608);
        expect(roundTo(1000.0004)).toBe(1000);
        expect(roundTo(8273304)).toBe(8273304);
        expect(roundTo(0)).toBe(0);
    });

    it('supports a custom decimal count', () => {
        expect(roundTo(1.23456, 2)).toBe(1.23);
        expect(roundTo(1.23456, 4)).toBe(1.2346);
        expect(roundTo(1234.5, 0)).toBe(1235);
    });

    it('normalizes negative zero', () => {
        expect(Object.is(roundTo(-0.00004), 0)).toBe(true);
        expect(Object.is(roundTo(-0), 0)).toBe(true);
    });

    it.each([Number.NaN, Infinity, -Infinity, '1.23', null, undefined, {}])('returns null for %s', (value) => {
        expect(roundTo(value)).toBeNull();
    });
});

describe('formatKilobytes', () => {
    it('formats byte counts with one decimal place', () => {
        expect(formatKilobytes(0)).toBe('0.0 KB');
        expect(formatKilobytes(512)).toBe('0.5 KB');
        expect(formatKilobytes(1536)).toBe('1.5 KB');
        expect(formatKilobytes(10240)).toBe('10.0 KB');
        expect(formatKilobytes(12802939)).toBe('12502.9 KB');
    });

    it.each([-1, Number.NaN, Infinity, '1024', null, undefined])('falls back for invalid size %s', (value) => {
        expect(formatKilobytes(value)).toBe('0.0 KB');
    });
});

describe('summarizeCompactDataset', () => {
    it('counts locations, rows and date bounds and formats the byte size', () => {
        const dataset = buildCompactDataset(rawFixture);
        const summary = summarizeCompactDataset(dataset, 2048);

        expect(summary).toEqual({
            locations: 2,
            rows: 3,
            startDate: '2020-01-01',
            endDate: '2020-01-02',
            bytes: 2048,
            kilobytes: '2.0 KB',
        });
    });

    it('defaults bytes to zero and tolerates missing meta', () => {
        const summary = summarizeCompactDataset({ countries: { USA: { data: [{ date: '2020-01-01' }] } } });
        expect(summary).toEqual({
            locations: 1,
            rows: 1,
            startDate: null,
            endDate: null,
            bytes: 0,
            kilobytes: '0.0 KB',
        });
    });
});

describe('writeCompactDataset', () => {
    it('reads a raw snapshot and writes minified compact JSON to the requested path', async () => {
        const dir = await makeTempDir();
        const sourcePath = path.join(dir, 'raw.json');
        const outputPath = path.join(dir, 'nested', 'data', 'covid-data.json');
        await writeFile(sourcePath, JSON.stringify(rawFixture), 'utf8');

        const result = await writeCompactDataset({ sourcePath, outputPath });

        expect(result.outputPath).toBe(outputPath);
        expect(result.dataset).toEqual(buildCompactDataset(rawFixture));
        expect(result.json).toBe(JSON.stringify(result.dataset));
        expect(result.json).not.toContain('\n');
        expect(result.bytes).toBe(Buffer.byteLength(result.json, 'utf8'));

        const written = await readFile(outputPath, 'utf8');
        expect(written).toBe(result.json);
        expect(JSON.parse(written)).toEqual(result.dataset);
        expect((await stat(outputPath)).size).toBe(result.bytes);
    });

    it('rejects a raw file with an invalid shape', async () => {
        const dir = await makeTempDir();
        const sourcePath = path.join(dir, 'raw.json');
        const outputPath = path.join(dir, 'out.json');
        await writeFile(sourcePath, '{}', 'utf8');

        await expect(writeCompactDataset({ sourcePath, outputPath })).rejects.toThrow(/no countries found/);
    });
});

describe('main', () => {
    it('is exported as a function without running on import', () => {
        expect(typeof main).toBe('function');
        expect(typeof writeCompactDataset).toBe('function');
    });
});
