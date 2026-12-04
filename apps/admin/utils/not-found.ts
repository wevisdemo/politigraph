export const throwNotFound = (entity: string): never => {
	throw showError({ status: 404, statusText: `${entity} not found` });
};
