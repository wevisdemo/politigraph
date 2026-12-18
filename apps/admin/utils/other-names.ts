import type {
	AlternatePersonName,
	AlternatePersonNameUpdateInput,
} from '@politigraph/graphql/genql';
import { diffNodes, nodeIdsWhere, type UpdateFields } from './update-input';

export type OtherName = Pick<
	AlternatePersonName,
	'id' | 'firstname' | 'middlename' | 'lastname' | 'description'
>;

/**
 * Splits edited other names into the names to create, delete and update, saving empty optional fields of new names as null
 * @param original - names as saved
 * @param current - names being edited, where a name without an id is new
 */
export const diffOtherNames = (original: OtherName[], current: OtherName[]) => {
	const diff = diffNodes(original, current, [
		'firstname',
		'middlename',
		'lastname',
		'description',
	] satisfies UpdateFields<AlternatePersonNameUpdateInput>);

	return {
		...diff,
		create: diff.create.map(({ node }) => ({
			node: {
				...node,
				middlename: node.middlename || null,
				description: node.description || null,
			},
		})),
	};
};

/**
 * Builds the person's `other_names` update from a diff, or undefined when nothing changed
 */
export const otherNamesUpdate = ({
	create,
	deleteIds,
	updates,
}: ReturnType<typeof diffOtherNames>) =>
	create.length || deleteIds.length || updates.length
		? {
				AlternatePersonName: [
					{
						create: create.length ? create : undefined,
						delete: nodeIdsWhere(deleteIds),
					},
					...updates.map(({ id, update }) => ({
						update: { where: { node: { id: { eq: id } } }, node: update },
					})),
				],
			}
		: undefined;

export const OTHER_NAME_REQUIRED_FIELDS = 'Other Names (Firstname, Lastname)';

export const hasIncompleteOtherName = (names: OtherName[]) =>
	names.some((name) => !name.firstname.trim() || !name.lastname.trim());

/**
 * Whether an other name matches the person's current Thai name, treating empty and null middle names as equal
 */
export const isCurrentName = (
	name: OtherName,
	person: Partial<Pick<OtherName, 'firstname' | 'middlename' | 'lastname'>>,
) =>
	name.firstname === person.firstname &&
	(name.middlename || null) === (person.middlename || null) &&
	name.lastname === person.lastname;
