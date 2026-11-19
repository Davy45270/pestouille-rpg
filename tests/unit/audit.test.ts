import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { auditErrors, type AuditJson, type Exception } from '../../scripts/audit';

const URL_HIGH = 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc';
const audit: AuditJson = { vulnerabilities: {
    lib: { severity: 'high', via: [{ name: 'lib', url: URL_HIGH, severity: 'high', title: 'faille' }] },
    parent: { severity: 'high', via: ['lib'] },
    doux: { severity: 'moderate', via: [{ name: 'doux', url: 'https://github.com/advisories/GHSA-dddd', severity: 'moderate' }] }
} };
const exception = (patch: Partial<Exception> = {}): Exception =>
    ({ advisory: URL_HIGH, package: 'lib', reason: 'outil de build, jamais embarqué', added: '2026-11-01', expires: '2026-12-01', ...patch });

describe('vulnérabilités et exceptions datées', () => {
    it('[E1042] une vulnérabilité high non exemptée bloque ; une modérée ne bloque pas', () => {
        expect(auditErrors(audit, [], '2026-11-19')).toEqual([`vulnérabilité high non exemptée : lib ${URL_HIGH} faille`]);
        expect(auditErrors({ vulnerabilities: { doux: audit.vulnerabilities!.doux! } }, [], '2026-11-19')).toEqual([]);
    });
    it('[E1010][E1042] une exception en cours lève le blocage, pas pour un autre paquet', () => {
        expect(auditErrors(audit, [exception()], '2026-11-19')).toEqual([]);
        expect(auditErrors(audit, [exception({ package: 'autre' })], '2026-11-19')).toHaveLength(1);
    });
    it('[E1010] une exception expirée, sans raison, mal datée ou de plus de 90 jours fait échouer', () => {
        expect(auditErrors(audit, [exception()], '2026-12-02').join('\n')).toMatch(/expirée le 2026-12-01[\s\S]*non exemptée/);
        expect(auditErrors(audit, [exception()], '2026-12-01')).toEqual([]);
        expect(auditErrors(audit, [exception({ reason: '' })], '2026-11-19')).toEqual([expect.stringContaining('raison absente')]);
        expect(auditErrors(audit, [exception({ expires: 'bientôt' })], '2026-11-19').join('\n')).toContain('AAAA-MM-JJ');
        expect(auditErrors(audit, [exception({ expires: '2027-03-01' })], '2026-11-19')).toEqual([expect.stringContaining('plus de 90 jours')]);
    });
    it('[E1010] le fichier d’exceptions du dépôt est daté et documente sa politique', () => {
        const file = JSON.parse(readFileSync('security/audit-exceptions.json', 'utf8')) as { politique: string; exceptions: Exception[] };
        expect(file.politique).toMatch(/expiration/);
        expect(auditErrors({}, file.exceptions, new Date().toISOString().slice(0, 10))).toEqual([]);
    });
});
