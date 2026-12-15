import { getEmDashCollection } from "emdash";

/** The values of a project's Section field, as the admin stores them. */
export const CURRENT_WORK = "Current work";
export const OLDER_WORK = "Older work";

/**
 * Every published project, newest first. The home page splits them into
 * Current work and Older work by their Section field. The query is
 * request-cached, so the page and the Selected work block share it.
 */
export async function getSelectedWork() {
	return getEmDashCollection("projects", {
		orderBy: { published_at: "desc" },
		limit: 48,
	});
}

/**
 * Splits projects by their Section field. A project with no Section yet
 * counts as current, so new work shows up front until it is moved.
 */
export function splitBySection<T extends { data: { section?: string | null } }>(
	projects: T[],
): { current: T[]; older: T[] } {
	const current: T[] = [];
	const older: T[] = [];
	for (const project of projects) {
		(project.data.section === OLDER_WORK ? older : current).push(project);
	}
	return { current, older };
}
