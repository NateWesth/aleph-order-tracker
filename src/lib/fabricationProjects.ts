export interface FabricationProjectFilters {
  tab: "active" | "history";
  stageFilter: string;
  typeFilter: "all" | "new_build" | "repair";
  query: string;
}

interface FilterableFabricationProject {
  name: string;
  client_name: string | null;
  project_number: string | null;
  project_type?: string;
  stage: string;
}

/** Active defaults to every open project; a chosen stage then narrows that same open list. */
export function fabricationProjectsForView<T extends FilterableFabricationProject>(
  projects: T[],
  { tab, stageFilter, typeFilter, query }: FabricationProjectFilters,
): T[] {
  const normalizedQuery = query.trim().toLowerCase();

  return projects.filter((project) => {
    const inSelectedView = tab === "history" ? project.stage === "completed" : project.stage !== "completed";
    const inSelectedStage = tab === "history" || stageFilter === "all" || project.stage === stageFilter;
    const inSelectedType = typeFilter === "all" || (project.project_type || "new_build") === typeFilter;
    const matchesQuery = !normalizedQuery || [project.name, project.client_name, project.project_number]
      .some((value) => value?.toLowerCase().includes(normalizedQuery));

    return inSelectedView && inSelectedStage && inSelectedType && matchesQuery;
  });
}
