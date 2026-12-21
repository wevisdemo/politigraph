import type { OrganizationType } from '@politigraph/graphql/genql';

const TERMED_TYPES: OrganizationType[] = [
	'CABINET',
	'HOUSE_OF_REPRESENTATIVE',
	'HOUSE_OF_SENATE',
];

/**
 * Builds an organization id the way existing ones are named: `พรรค` + name for a party,
 * body and term for a cabinet or house (`คณะรัฐมนตรี คณะที่ 66` → `คณะรัฐมนตรี-66`),
 * otherwise the name with spaces as dashes.
 */
export function toOrganizationId(
	name: string,
	classification: OrganizationType,
): string {
	if (classification === 'POLITICAL_PARTY') return `พรรค${name.trim()}`;

	const words = name.trim().split(/\s+/);

	return TERMED_TYPES.includes(classification) && words.length > 1
		? `${words[0]}-${words.at(-1)}`
		: words.join('-');
}

/** Image folder of an organization type, such as `political-parties` */
export function getOrganizationTypePlural(type: string): string {
	const lower = type.toLowerCase().replaceAll('_', '-');
	return lower.endsWith('y') ? lower.slice(0, -1) + 'ies' : lower + 's';
}
