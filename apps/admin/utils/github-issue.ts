/**
 * Builds a link that opens a new GitHub issue in this repository from an issue template
 * @param params - template file name, plus a title or template field ids to pre-fill
 */
export const newIssueUrl = (
	params: {
		template: 're-ocr.yml' | 'bill-merged-event.yml' | 'lost-vote-event.yml';
	} & Record<string, string>,
) =>
	`https://github.com/wevisdemo/politigraph/issues/new?${new URLSearchParams(params)}`;
