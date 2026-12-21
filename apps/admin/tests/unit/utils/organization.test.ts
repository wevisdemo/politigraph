import { toOrganizationId } from '~/utils/organization';
import { describe, expect, test } from 'vitest';

describe('toOrganizationId', () => {
	test.each([
		['ประชาชน', 'POLITICAL_PARTY', 'พรรคประชาชน'],
		[' เพื่อไทย ', 'POLITICAL_PARTY', 'พรรคเพื่อไทย'],
		['คณะรัฐมนตรี คณะที่ 66', 'CABINET', 'คณะรัฐมนตรี-66'],
		['รัฐสภาไทย', 'PARLIAMENT', 'รัฐสภาไทย'],
		['บริษัท ตัวอย่าง จำกัด', 'PRIVATE_ORGANIZATION', 'บริษัท-ตัวอย่าง-จำกัด'],
	] as const)('%s (%s) → %s', (name, classification, expected) => {
		expect(toOrganizationId(name, classification)).toBe(expected);
	});
});
