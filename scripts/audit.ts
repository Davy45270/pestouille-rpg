// Vulnérabilités des dépendances (npm audit) avec politique d'exceptions datées : security/audit-exceptions.json.
// Bloque : un avis high ou critical non exempté, une exception expirée, une exception sans date ou trop longue.
// Rapport : chaque avis trouvé, quelle que soit sa gravité.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export const BLOCKING = ['high', 'critical'];
export const MAX_DAYS = 90;
export interface Exception { advisory: string; package: string; reason: string; added: string; expires: string }
interface Via { source?: number; name?: string; title?: string; url?: string; severity?: string }
export interface AuditJson { vulnerabilities?: Record<string, { severity: string; via: (Via | string)[] }> }
export interface Advisory { package: string; url: string; severity: string; title: string }

const day = (iso: string): number => Date.parse(`${iso}T00:00:00Z`);

export function advisories(audit: AuditJson): Advisory[] {
    const found = new Map<string, Advisory>();
    for (const [name, vuln] of Object.entries(audit.vulnerabilities ?? {})) {
        for (const via of vuln.via) {
            if (typeof via === 'string') continue;
            const url = via.url ?? `source-${via.source ?? '?'}`;
            found.set(`${via.name ?? name} ${url}`, { package: via.name ?? name, url, severity: via.severity ?? vuln.severity, title: via.title ?? '' });
        }
    }
    return [...found.values()].sort((a, b) => a.url.localeCompare(b.url));
}

export function auditErrors(audit: AuditJson, exceptions: Exception[], today: string): string[] {
    const errors: string[] = [];
    const now = day(today);
    for (const e of exceptions) {
        const label = `exception ${e.advisory} (${e.package})`;
        if (!e.reason || e.reason.trim().length < 10) errors.push(`${label} : raison absente`);
        if (Number.isNaN(day(e.added)) || Number.isNaN(day(e.expires))) { errors.push(`${label} : dates added/expires au format AAAA-MM-JJ exigées`); continue; }
        if (day(e.expires) < now) errors.push(`${label} : expirée le ${e.expires}`);
        if (day(e.expires) - day(e.added) > MAX_DAYS * 86_400_000) errors.push(`${label} : plus de ${MAX_DAYS} jours entre ${e.added} et ${e.expires}`);
    }
    const live = exceptions.filter(e => !Number.isNaN(day(e.expires)) && day(e.expires) >= now);
    for (const a of advisories(audit)) {
        if (!BLOCKING.includes(a.severity)) continue;
        if (live.some(e => e.advisory === a.url && e.package === a.package)) continue;
        errors.push(`vulnérabilité ${a.severity} non exemptée : ${a.package} ${a.url} ${a.title}`);
    }
    return errors;
}

if (import.meta.main) {
    let raw: string;
    try { raw = execFileSync('npm', ['audit', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }); }
    catch (error) { raw = (error as { stdout?: string }).stdout ?? ''; }
    const audit = JSON.parse(raw) as AuditJson;
    const { exceptions } = JSON.parse(readFileSync('security/audit-exceptions.json', 'utf8')) as { exceptions: Exception[] };
    for (const a of advisories(audit)) console.log(`${a.severity.padEnd(8)} ${a.package} ${a.url} ${a.title}`);
    const errors = auditErrors(audit, exceptions, new Date().toISOString().slice(0, 10));
    if (errors.length > 0) { console.error(errors.join('\n')); process.exit(1); }
    console.log(`Audit : ${advisories(audit).length} avis, aucun bloquant non exempté ; ${exceptions.length} exception(s) en cours.`);
}
