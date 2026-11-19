import type { Failure } from './contracts.ts';
import type { RulesetVersion } from './types.ts';

export const failure = (code: string, message: string): Failure => ({ ok: false, error: { code, message } });

export function isRuleset(version: string): version is RulesetVersion {
    return version === 'v1.0' || version === 'slice-1.1';
}

export const hasSchemaVersion = (value: { schemaVersion: number }): boolean => value.schemaVersion === 1;
